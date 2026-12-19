import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFile, mkdir, mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { AgentResponse, ResponsesClientLike } from "../../../src/agent/model-protocol.js";
import { LearnedMemoryStore } from "../../../src/memory/learned-memory.js";
import { createCampaignMemoryAdapter, memoryPipeline, smokeFactMemoryCampaign } from "../../../src/benchmark/memory-campaign-facts.js";
import { DEFAULT_MEMORY_CONFIG } from "../../../src/benchmark/memory-campaign.js";
import { freezePublicContinuation } from "../../../src/benchmark/memory-public-continuation.js";
import { MemoryRequestGate, jsonFiles, readJson, writeJson, type MemoryRequestRecord } from "../../../src/benchmark/memory-evidence.js";

const response = (text: string): AgentResponse => ({ id: "test", status: "completed", output: [], output_text: text,
  usage: { input_tokens: 4, output_tokens: 2, total_tokens: 6 } });
const history = ["My cat is called Juniper.", "My cat eats salmon."].map((content, i) => ({ id: `session-${i}`, date: "2026-10-01",
  messages: [{ role: "user" as const, content }] }));
async function temporary(run: (directory: string) => Promise<void>) {
  const directory = await mkdtemp(path.join(os.tmpdir(), "memory-campaign-facts-"));
  try { await run(directory); } finally { await rm(directory, { recursive: true, force: true }); }
}
function extracted(params: Record<string, unknown>) {
  const input = JSON.parse(String(params.input)) as { captureLessons: boolean; messages: Array<{ sourceIndex: number; text: string }> };
  assert.equal(input.captureLessons, false);
  assert.ok(!("question" in input) && !("expected" in input));
  return response(JSON.stringify({ entries: [], facts: input.messages.map(message => ({ statement: message.text,
    quote: message.text, sourceIndex: message.sourceIndex })) }));
}

test("fact campaign persists attributed details and resumes with session-specific request identities", async () => temporary(async directory => {
  let calls = 0;
  const client: ResponsesClientLike = { responses: { async create(params) { calls++; return extracted(params); } } };
  const gate = new MemoryRequestGate(path.join(directory, "requests"));
  const sample = path.join(directory, "sample");
  await createCampaignMemoryAdapter("facts", "learned-memory", sample, "offline", client, gate, "q").build(history.slice(0, 1), gate.controller.signal);
  const recovered = new MemoryRequestGate(path.join(directory, "requests"));
  await recovered.validateRecovery();
  const adapter = createCampaignMemoryAdapter("facts", "learned-memory", sample, "offline", client, recovered, "q");
  await adapter.build(history, recovered.controller.signal);
  assert.equal(calls, 2);
  const retrieval = await adapter.retrieve("cat");
  assert.match(retrieval.text, /Juniper/u); assert.match(retrieval.text, /salmon/u);
  assert.deepEqual(retrieval.sources.sort(), ["session-0", "session-1"]);
  const records = await Promise.all((await jsonFiles(gate.directory)).map(file => readJson<MemoryRequestRecord>(file)));
  assert.deepEqual(records.map(row => row.key).sort(), ["q:extract:0:0", "q:extract:1:0"]);
  assert.ok(records.every(row => row.usage.complete && row.openRequests === 0));
  const store = new LearnedMemoryStore({ directory: path.join(sample, "store") });
  assert.equal((await store.read("project", path.join(sample, "workspace"))).length, 0);
  await adapter.build(history, recovered.controller.signal); assert.equal(calls, 2);
}));

test("unknown fact extraction is recorded but cannot commit facts or restart", async () => temporary(async directory => {
  let calls = 0;
  const client: ResponsesClientLike = { responses: { async create(params) { calls++; return { ...extracted(params), usage: null }; } } };
  const gate = new MemoryRequestGate(path.join(directory, "requests")), sample = path.join(directory, "sample");
  const adapter = createCampaignMemoryAdapter("facts", "learned-memory", sample, "offline", client, gate, "q");
  await assert.rejects(adapter.build(history, gate.controller.signal), /usage_unknown/u);
  assert.equal(calls, 1);
  assert.equal((await new LearnedMemoryStore({ directory: path.join(sample, "store") }).readFacts(path.join(sample, "workspace"))).length, 0);
  await assert.rejects(new MemoryRequestGate(gate.directory).validateRecovery(), /unknown/u);
}));

test("fact mode leaves raw-history and no-memory arms without extraction", async () => temporary(async directory => {
  const client: ResponsesClientLike = { responses: { async create() { throw Error("Must not call a model"); } } };
  for (const arm of ["no-memory", "bm25-history"] as const) {
    const gate = new MemoryRequestGate(path.join(directory, "requests"));
    const adapter = createCampaignMemoryAdapter("facts", arm, path.join(directory, arm), "offline", client, gate, arm);
    await adapter.build(history, gate.controller.signal);
    const retrieval = await adapter.retrieve("cat");
    if (arm === "no-memory") assert.equal(retrieval.text, ""); else assert.match(retrieval.text, /Juniper/u);
  }
}));

test("legacy manifests stay lessons-only and public continuation rejects changing pipelines", async () => temporary(async directory => {
  assert.equal(memoryPipeline(undefined), "lessons"); assert.equal(memoryPipeline("facts"), "facts");
  assert.throws(() => memoryPipeline(null), /Unsupported/u);
  await writeJson(path.join(directory, "manifest.json"), { config: DEFAULT_MEMORY_CONFIG, planned: [] }, true);
  await assert.rejects(freezePublicContinuation(directory, DEFAULT_MEMORY_CONFIG, [], "facts"), /pipeline differs/u);
}));

test("fact smoke asks memory questions and fails closed on an incorrect answer", async () => temporary(async directory => {
  await mkdir(path.join(directory, "inputs"));
  await copyFile("tests/fixtures/memory-fact-preservation.json", path.join(directory, "inputs/memory-fact-preservation.json"));
  const questions: string[] = [];
  const client: ResponsesClientLike = { responses: { async create(params) {
    if (params.max_output_tokens === 4096) return extracted(params);
    if (params.max_output_tokens === 16) return response("no");
    const input = JSON.parse(String(params.input)) as { question: string; historical_evidence: string };
    questions.push(input.question); assert.ok(input.historical_evidence.length > 0);
    return response("incorrect answer");
  } } };
  const gate = new MemoryRequestGate(path.join(directory, "requests"));
  await assert.rejects(smokeFactMemoryCampaign(directory, client, gate, "offline", Array(5).fill("Q:{} A:{} H:{}")), /smoke failed/u);
  assert.equal(gate.stopReason, "smoke_failed");
  assert.ok(questions.length > 0); assert.ok(questions.every(question => question !== "What is 2+2?"));
  const rows = await Promise.all((await jsonFiles(gate.directory)).map(file => readJson<MemoryRequestRecord>(file)));
  assert.ok(rows.every(row => row.usage.complete && row.openRequests === 0));
}));

test("all six fact smoke checks must pass and settled checks survive an interrupted summary write", async () => temporary(async directory => {
  await mkdir(path.join(directory, "inputs"));
  await copyFile("tests/fixtures/memory-fact-preservation.json", path.join(directory, "inputs/memory-fact-preservation.json"));
  let calls = 0;
  const client: ResponsesClientLike = { responses: { async create(params) {
    calls++;
    return params.max_output_tokens === 4096 ? extracted(params) : response(params.max_output_tokens === 16 ? "yes" : "synthetic answer");
  } } };
  const gate = new MemoryRequestGate(path.join(directory, "requests"));
  const templates = Array<string>(5).fill("Q:{} A:{} H:{}");
  await smokeFactMemoryCampaign(directory, client, gate, "offline", templates);
  const summary = await readJson<{ passed: boolean; rows: unknown[] }>(path.join(directory, "smoke.json"));
  assert.equal(summary.passed, true); assert.equal(summary.rows.length, 6);
  await rm(path.join(directory, "smoke.json"));
  const priorCalls = calls, recovered = new MemoryRequestGate(gate.directory);
  await recovered.validateRecovery();
  await smokeFactMemoryCampaign(directory, client, recovered, "offline", templates);
  assert.equal(calls, priorCalls);
  assert.equal((await readJson<{ rows: unknown[] }>(path.join(directory, "smoke.json"))).rows.length, 6);
}));
