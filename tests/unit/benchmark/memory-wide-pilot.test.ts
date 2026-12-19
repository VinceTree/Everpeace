import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { selectWide100, widePlan, wideHistoryProjection, wideBillingComplete, completedWideFacts, wideStoreHash, wideUnrunQuestions, assertWideExtractionResponse, WideExtractionResponseError } from "../../../src/benchmark/memory-wide-pilot.js";
import { createFactMemoryAdapter } from "../../../src/benchmark/memory-adapters.js";
import { writeJson } from "../../../src/benchmark/memory-evidence.js";
import { QUESTION_TYPES, digest } from "../../../src/benchmark/memory-data.js";
import { MemoryRequestGate, readJson, type MemoryRequestRecord } from "../../../src/benchmark/memory-evidence.js";

const pool = () => QUESTION_TYPES.flatMap((type, t) => Array.from({ length: 25 }, (_, i) => ({ id: `q${t}_${i}`, type, question: `Question ${t} ${i}`, date: "2026-11-05", historyHash: digest(`${t}:${i}`) })));
const reused = () => pool().slice(0, 6).map(q => q.id).concat(QUESTION_TYPES.slice(1).map((_, i) => `q${i + 1}_0`));

test("100 distinct questions use fixed quotas, exclude holdout clusters, and retain exactly eleven known libraries", () => {
  const p = pool(), holdout = [{ ...p[10]!, id: "holdout-same-cluster" }];
  const selected = selectWide100(p, holdout, reused(), [p[11]!.id]);
  assert.equal(selected.length, 100); assert.equal(new Set(selected.map(q => q.historyHash)).size, 100);
  assert.equal(selected.some(q => q.historyHash === holdout[0]!.historyHash || q.id === p[11]!.id), false);
  assert.deepEqual(selected.slice(0, 11).map(q => q.id).sort(), reused().sort());
  for (const type of QUESTION_TYPES) assert.equal(selected.filter(q => q.type === type).length, type === "single-session-preference" ? 10 : 18);
  assert.deepEqual(selected, selectWide100(p.reverse(), holdout, reused(), [p.find(q => q.id === "q0_11")!.id]));
});

test("selection rejects a protected reuse, insufficient capacity, duplicates and unsafe identifiers", () => {
  const p = pool();
  assert.throws(() => selectWide100(p, [p[0]!], reused()));
  assert.throws(() => selectWide100(p.filter(q => q.type !== "single-session-preference" || q.id === "q2_0"), [], reused()));
  assert.throws(() => selectWide100([...p, p[0]!], [], reused()));
  assert.throws(() => selectWide100([{ ...p[0]!, id: "../escape" }, ...p.slice(1)], [], reused()));
});

test("breadth means 100 unique questions once per reader, not repeated answers counted as questions", () => {
  const q = selectWide100(pool(), [], reused());
  const plan = widePlan(q, []);
  assert.equal(plan.length, 300); assert.equal(new Set(plan.map(i => i.questionId)).size, 100);
  assert.equal(new Set(plan.map(i => i.key)).size, 300);
  for (const profile of ["original", "preference", "evidence-preference"]) assert.equal(plan.filter(i => i.profile === profile).length, 100);
  assert.deepEqual(plan.slice(0, 3).map(i => i.profile), ["original", "preference", "evidence-preference"]);
  assert.deepEqual(plan.slice(3, 6).map(i => i.profile), ["preference", "evidence-preference", "original"]);
});

test("build projection excludes question, answer, type and gold provenance at all nested levels", () => {
  const history = [{ id: "session", date: "2026-11-01", question: "LEAK", answer: "LEAK", messages: [{ role: "user" as const, content: "I like linen.", gold: "LEAK" }] }];
  const projected = wideHistoryProjection(history);
  assert.deepEqual(projected, [{ id: "session", date: "2026-11-01", messages: [{ role: "user", content: "I like linen." }] }]);
  assert.equal(JSON.stringify(projected).includes("LEAK"), false);
});

test("complete accounting requires every reader phase and cannot hide an extraction usage gap", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "wide-billing-"));
  try {
    const gate = new MemoryRequestGate(root);
    await gate.request({ responses: { create: async () => ({ id: "fixed", status: "completed", output: [], output_text: "yes", usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } }) } }, "seed", "answer", {});
    const record = await readJson<MemoryRequestRecord>(path.join(root, `${digest("seed")}.json`));
    const item = { key: "qa:test:evidence-preference", questionId: "test", profile: "evidence-preference" as const, smoke: false, status: "completed" as const, correct: true };
    const records = ["evidence", "answer", "judge"].map(phase => ({ ...record, key: `${item.key}:${phase}`, phase }));
    assert.equal(wideBillingComplete([item], records), true);
    assert.equal(wideBillingComplete([item], records.slice(1)), false);
    assert.equal(wideBillingComplete([item], [...records, { ...record, key: "build:test:0:extract", phase: "extract", usage: { ...record.usage, complete: false } }]), false);
    assert.equal(wideBillingComplete([item], [...records, records[0]!]), false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("a complete empty production store is valid; incomplete stores and permission changes are rejected", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "wide-empty-store-"));
  try {
    const adapter = createFactMemoryAdapter(root, "fixed", { responses: { create: async () => ({ id: "fixed", status: "completed", output: [], output_text: '{"entries":[],"facts":[]}', usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } }) } }, "synthetic");
    await adapter.build([{ id: "s", date: "2026-11-05", messages: [{ role: "user", content: "Hello." }] }], new AbortController().signal);
    await adapter.dispose();
    assert.deepEqual(await completedWideFacts(root, 1), { next: 1, facts: [] });
    await assert.rejects(completedWideFacts(root, 2), /Incomplete/u);
    const directory = path.join(root, "store"), before = await wideStoreHash(directory);
    await writeJson(path.join(directory, "memory-control.json"), { enabled: false, epoch: 1 });
    assert.notEqual(await wideStoreHash(directory), before);
    const { recallFactsFile } = await import("../../../src/benchmark/memory-recall-pilot.js");
    const file = recallFactsFile(root); await import("node:fs/promises").then(fs => fs.mkdir(path.dirname(file), { recursive: true }));
    await writeFile(file, "{}"); await assert.rejects(completedWideFacts(root, 1), /Invalid fact/u);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("known incomplete extraction fails only that store, preserves usage and is never retried", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "wide-output-"));
  try {
    const gate = new MemoryRequestGate(path.join(root, "requests")); let calls = 0;
    const client = { responses: { create: async () => {
      calls++;
      const response = await gate.request({ responses: { create: async () => ({ id: "truncated", status: "incomplete", output: [], output_text: '{"entries":[],"facts":[', usage: { input_tokens: 10, output_tokens: 4096, total_tokens: 4106 } }) } }, "build:truncated:0:extract", "extract", {});
      assertWideExtractionResponse(response); return response;
    } } };
    const history = [{ id: "session", date: "2026-11-05", messages: [{ role: "user" as const, content: "Synthetic statement." }] }];
    const adapter = createFactMemoryAdapter(path.join(root, "failed"), "fixed", client, "fixed");
    await assert.rejects(adapter.build(history, new AbortController().signal), WideExtractionResponseError);
    await adapter.dispose(); assert.equal(calls, 1); assert.equal(gate.stopReason, undefined);
    const record = await readJson<MemoryRequestRecord>(path.join(root, "requests", `${digest("build:truncated:0:extract")}.json`));
    assert.equal(record.usage.complete, true); assert.equal(record.usage.outputTokens, 4096); assert.equal(record.state, "settled");
    const next = createFactMemoryAdapter(path.join(root, "untouched"), "fixed", { responses: { create: async () => ({ id: "next", status: "completed", output: [], output_text: '{"entries":[],"facts":[]}' }) } }, "new");
    await next.build(history, new AbortController().signal); await next.dispose(); assert.equal(calls, 1);
    assert.deepEqual(await completedWideFacts(path.join(root, "untouched"), 1), { next: 1, facts: [] });
    assert.throws(() => assertWideExtractionResponse({ status: "completed", output_text: " " }), WideExtractionResponseError);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("explicit wide continuation excludes every touched question and retains closed unknown failures", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "wide-unrun-"));
  try {
    const gate = new MemoryRequestGate(root);
    await gate.request({ responses: { create: async () => ({ id: "fixed", status: "completed", output: [], output_text: "yes", usage: { input_tokens: 1, output_tokens: 1, total_tokens: 2 } }) } }, "seed", "answer", {});
    const record = await readJson<MemoryRequestRecord>(path.join(root, `${digest("seed")}.json`));
    type Item = Parameters<typeof wideUnrunQuestions>[0][number];
    const profiles = ["original", "preference", "evidence-preference"] as const;
    const smoke: Item[] = Array.from({ length: 10 }, (_, i) => profiles.map(profile => ({ key: `smoke:s${i}:${profile}`, questionId: `s${i}`, profile, smoke: true }))).flat();
    const plan = [...smoke, ...Array.from({ length: 5 }, (_, i) => profiles.map(profile => ({ key: `qa:q${i}:${profile}`, questionId: `q${i}`, profile, smoke: false }))).flat()];
    const rows = smoke.map(i => ({ ...i, status: "completed" as const, correct: true }));
    const records = smoke.flatMap(i => ["answer", "judge", ...(i.profile === "evidence-preference" ? ["evidence"] : [])].map(phase => ({ ...record, key: `${i.key}:${phase}`, phase })));
    const unknown = { ...record, key: "qa:q0:original:answer", usage: { ...record.usage, complete: false } };
    const all = [...records, unknown, { ...record, key: "build:q1:0:extract", phase: "extract" }];
    const build = { questionId: "q2", reused: false, status: "failed" as const, durationMs: 1, totalSessions: 1 };
    assert.deepEqual(wideUnrunQuestions(plan, rows, all, [build], ["q3"]), ["q4"]);
    assert.equal(unknown.usage.complete, false);
    assert.throws(() => wideUnrunQuestions(plan, rows, [...all, { ...record, key: "pending", state: "pending", openRequests: 1 }], [], []), /unresolved/u);
    assert.throws(() => wideUnrunQuestions(plan, rows, [...all, unknown], [], []), /duplicated/u);
    assert.throws(() => wideUnrunQuestions(plan, rows.slice(1), all, [], []), /smoke/u);
    assert.throws(() => wideUnrunQuestions(plan, [{ ...rows[0]!, questionId: "forged" }, ...rows.slice(1)], all, [], []), /identity/u);
    assert.throws(() => wideUnrunQuestions(plan, rows, records.slice(1), [], []), /identity/u);
    assert.throws(() => wideUnrunQuestions(plan, [...rows, { ...plan[30]!, status: "skipped", correct: null }], all, [], []), /identity/u);
  } finally { await rm(root, { recursive: true, force: true }); }
});
