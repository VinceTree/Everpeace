import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtemp, rm, readFile, unlink } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { explicitReaderBudget, readerPlan, readerUnrun, validateReaderContext, verifyReaderInputs, readerReport, type ReaderCase } from "../../../src/benchmark/memory-reader-pilot.js";
import { RecallBudget, recallRequest } from "../../../src/benchmark/memory-recall-pilot.js";
import { readWithMemory, parseEvidenceIds } from "../../../src/memory/reader.js";
import { MemoryRequestGate, writeJson, readJson, type MemoryRequestRecord } from "../../../src/benchmark/memory-evidence.js";
import { digest } from "../../../src/benchmark/memory-data.js";
import { normalizeFact } from "../../../src/memory/facts.js";
import { memoryEntryLine, memorySelectionText } from "../../../src/memory/retrieval.js";
import type { ResponsesClientLike } from "../../../src/agent/model-protocol.js";

const response = (text: string) => ({ id: "fixed", status: "completed", output: [], output_text: text, usage: { input_tokens: 10, output_tokens: 2, total_tokens: 12 } });
const example = (id = "example"): ReaderCase => {
  const text = "I prefer a standing desk and warm lights. I plan to replace my desk.";
  const f = normalizeFact({ id: `fact-${digest(id).slice(0, 24)}`, lesson: text, createdAt: "2026-01-01", fact: { speaker: "user", quote: text, sourceId: id, sessionId: id, messageTime: "2026-01-01", sourceMessageHash: digest(text) } });
  return { question: { id, question: "How should I arrange my study?", date: "2026-01-04", type: "single-session-preference", historyHash: "frozen" }, facts: [f],
    context: { text: memorySelectionText([f]), ids: [f.id], bodyChars: memoryEntryLine(f).length } };
};
const input = (c: ReaderCase) => ({ question: c.question.question, date: c.question.date, text: c.context.text, ids: c.context.ids });

test("unlimited requires explicit null; positive caps still reserve and release", () => {
  assert.equal(explicitReaderBudget(null), null); assert.equal(explicitReaderBudget(500000), 500000);
  for (const value of [undefined, 0, -1, NaN, Infinity, "null", {}, 1.1]) assert.throws(() => explicitReaderBudget(value));
  const b = new RecallBudget(null); b.spent = 10000000;
  const release = b.reserve({ max_output_tokens: 32768 }); assert.ok(b.reserved > 32768); release(); release(); assert.equal(b.reserved, 0);
  assert.throws(() => new RecallBudget(10).reserve({ max_output_tokens: 16 }), /budget_exhausted/u);
});

test("fixed plan contains three repetitions, interleaves arms, and never reuses a key", () => {
  const cases = Array.from({ length: 11 }, (_, i) => example(`q${i}`)), smoke = Array.from({ length: 10 }, (_, i) => example(`s${i}`));
  const p = readerPlan(cases, smoke); assert.equal(p.length, 129); assert.equal(p.filter(p => !p.smoke).length, 99);
  assert.equal(new Set(p.map(p => p.key)).size, 129); assert.deepEqual(p, readerPlan(cases, smoke));
  assert.equal(p.reduce((n, r) => n + (r.profile === "evidence-preference" ? 3 : 2), 0), 301);
  const economy = readerPlan(cases, smoke, "preference"); assert.equal(economy.length, 86);
  assert.equal(economy.filter(p => p.economy).length, 43);
});

test("selection rejects invented IDs, duplicates, extra claims, malformed JSON and oversized arrays", () => {
  assert.deepEqual(parseEvidenceIds('{"evidenceIds":[]}', ["a"]), []);
  assert.deepEqual(parseEvidenceIds('{"evidenceIds":["a"]}', ["a"]), ["a"]);
  for (const bad of ['{}', '[]', 'null', '{"evidenceIds":["b"]}', '{"evidenceIds":["a","a"]}', '{"evidenceIds":[],"answer":"claim"}', '```json\n{}\n```', JSON.stringify({ evidenceIds: Array.from({ length: 9 }, (_, i) => String(i)) })]) assert.throws(() => parseEvidenceIds(bad, ["a", ...Array.from({ length: 9 }, (_, i) => String(i))]));
});

test("context validation rejects changed quotations, removed facts, ineligible facts and budget overflow", () => {
  const c = example(); validateReaderContext(c);
  assert.throws(() => validateReaderContext({ ...c, context: { ...c.context, text: "changed" } }));
  assert.throws(() => validateReaderContext({ ...c, facts: [] }));
  assert.throws(() => validateReaderContext({ ...c, facts: [{ ...c.facts[0]!, status: "archived" }] }));
  assert.throws(() => validateReaderContext({ ...c, context: { ...c.context, bodyChars: 8001 } }));
});

test("three reader profiles preserve full evidence; labels and question type cannot reach provider", async () => {
  const c = example(), sent: Array<Record<string, unknown>> = [];
  for (const profile of ["original", "preference", "evidence-preference"] as const) {
    const client = (phase: "answer" | "evidence"): ResponsesClientLike => ({ responses: { create: async params => { sent.push(params); return response(phase === "evidence" ? JSON.stringify({ evidenceIds: c.context.ids }) : "Use a standing desk with warm lights."); } } });
    const result = await readWithMemory(input(c), profile, "original prompt", "test", client, new AbortController().signal, async () => {});
    assert.ok(result.answer); if (profile === "evidence-preference") assert.deepEqual(result.evidenceIds, c.context.ids);
  }
  assert.equal(sent.length, 4);
  for (const params of sent) { const payload = JSON.parse(String(params.input)); assert.equal(payload.historical_evidence, c.context.text); assert.equal(payload.question, c.question.question); assert.ok(!("type" in payload)); assert.ok(!("answer" in payload)); assert.ok(!("reference" in payload)); }
  assert.equal(sent[0]!.instructions, "original prompt");
});

test("revocation or cancellation after selection prevents the answer request; invalid selection never falls back", async () => {
  for (const failure of ["revoked", "cancelled", "invalid"] as const) {
    const c = example(), controller = new AbortController(); let calls = 0, revoked = false;
    const provider: ResponsesClientLike = { responses: { create: async () => { calls++; if (failure === "cancelled") controller.abort(); if (failure === "revoked") revoked = true;
      return response(JSON.stringify({ evidenceIds: failure === "invalid" ? ["invented"] : c.context.ids })); } } };
    await assert.rejects(readWithMemory(input(c), "evidence-preference", "original", "test", () => provider, controller.signal, async () => { if (revoked) throw Error("permission revoked"); }));
    assert.equal(calls, 1);
  }
});

test("position changes and temporal/assistant evidence pass through intact; economy only reduces answer effort and cap", async () => {
  const c = example();
  for (const text of [c.context.text, c.context.text.split("\n").reverse().join("\n"), "user at Jan 1: likes velvet\nassistant: buy metal\nuser at Jan 3: now prefers linen"]) {
    const sent: Array<Record<string, unknown>> = [];
    await readWithMemory({ ...input(c), text }, "evidence-preference", "old", "test", phase => ({ responses: { create: async params => { sent.push(params); return response(phase === "evidence" ? '{"evidenceIds":[]}' : "Use linen."); } } }), new AbortController().signal, async () => {}, true);
    assert.equal(JSON.parse(String(sent[1]!.input)).historical_evidence, text);
    assert.deepEqual(sent[0]!.reasoning, { effort: "high" }); assert.deepEqual(sent[1]!.reasoning, { effort: "low" }); assert.equal(sent[1]!.max_output_tokens, 4096);
  }
});

test("reader manifests reject missing budgets and changed bytes without needing current build identity", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "reader-seal-"));
  try {
    const bytes = { schema: 1, kind: "capability", seed: 16716, retrieval: "semantic-protected-bge-mmr", model: { rawModelId: "deepseek-v4.1-flash", endpoint: "https://opencode.ai/inference/go/openai/v1" }, files: {}, inputHashes: {} };
    await writeJson(path.join(root, "manifest.json"), bytes, true);
    const raw = await import("node:fs/promises").then(fs => fs.readFile(path.join(root, "manifest.json")));
    await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(raw) }, true);
    await assert.rejects(verifyReaderInputs(root, false), /Explicit/u);
    await writeJson(path.join(root, "manifest.json"), { ...bytes, budget: null });
    await assert.rejects(verifyReaderInputs(root, false), /Manifest changed/u);
    await assert.rejects(writeJson(path.join(root, "manifest.json"), {}, true));
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("evidence phase is metered once and unknown closes new admission, including answer and judge", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "reader-ledger-"));
  try {
    const gate = new MemoryRequestGate(root), budget = new RecallBudget(null); let calls = 0;
    const provider: ResponsesClientLike = { responses: { create: async () => { calls++; return { id: "unknown", output: [], output_text: '{"evidenceIds":[]}' }; } } };
    await assert.rejects(recallRequest(gate, provider, budget, "sample", "evidence", { max_output_tokens: 4096 }));
    await assert.rejects(recallRequest(gate, provider, budget, "sample", "answer", { max_output_tokens: 4096 }));
    assert.equal(calls, 1); assert.equal(gate.stopReason, "usage_unknown"); assert.equal(budget.reserved, 0);
    const r = await readJson<MemoryRequestRecord>(path.join(root, `${digest("sample:evidence")}.json`)); assert.equal(r.state, "settled"); assert.equal(r.usage.complete, false);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("selection and answers share a concurrency-two gate and each settle exactly once", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "reader-concurrency-"));
  try {
    const gate = new MemoryRequestGate(root, 2), budget = new RecallBudget(null);
    let active = 0, peak = 0, entered = 0;
    let both!: () => void; const barrier = new Promise<void>(resolve => { both = resolve; });
    const provider: ResponsesClientLike = { responses: { create: async () => {
      active++; peak = Math.max(peak, active); if (++entered === 2) both(); await barrier; active--; return response("fixed");
    } } };
    await Promise.all(["one", "two"].map(async key => {
      await recallRequest(gate, provider, budget, key, "evidence", { max_output_tokens: 4096 });
      await recallRequest(gate, provider, budget, key, "answer", { max_output_tokens: 32768 });
    }));
    assert.equal(peak, 2); assert.equal(gate.peak, 2); assert.equal(entered, 4); assert.equal(budget.spent, 48); assert.equal(budget.reserved, 0);
    await assert.rejects(recallRequest(gate, provider, budget, "one", "evidence", { max_output_tokens: 4096 })); assert.equal(entered, 4);
  } finally { await rm(root, { recursive: true, force: true }); }
});

test("capability choice requires bound evidence audits and complete per-phase metering; ties prefer one call", async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), "reader-report-"));
  try {
    const cases = [example("57f827a0"), example("1a8a66a6"), ...Array.from({ length: 9 }, (_, i) => example(`q${i}`))];
    const smoke = Array.from({ length: 10 }, (_, i) => example(`s${i}`)), plan = readerPlan(cases, smoke);
    await writeJson(path.join(root, "plan.json"), plan, true);
    const manifest = { schema: 1, kind: "capability", budget: null, seed: 16716, retrieval: "semantic-protected-bge-mmr", model: { rawModelId: "deepseek-v4.1-flash", endpoint: "https://opencode.ai/inference/go/openai/v1" },
      files: { "plan.json": digest(await readFile(path.join(root, "plan.json"))) }, inputHashes: {} };
    await writeJson(path.join(root, "manifest.json"), manifest, true);
    await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(await readFile(path.join(root, "manifest.json"))) }, true);
    const gate = new MemoryRequestGate(path.join(root, "seed"));
    await gate.request({ responses: { create: async () => response("fixed") } }, "seed", "answer", {});
    const record = await readJson<MemoryRequestRecord>(path.join(root, "seed", `${digest("seed")}.json`));
    const audits = [];
    for (const item of plan) {
      const hypothesis = "Replacement desk and warm lights with clear walking space.";
      await writeJson(path.join(root, "results", `${digest(item.key)}.json`), { ...item, status: "completed", correct: item.smoke || item.profile !== "original" || item.questionId !== "57f827a0", hypothesis }, true);
      if (!item.smoke && item.questionId === "57f827a0") audits.push({ key: item.key, answerSHA256: digest(hypothesis), replacement: true, style: true, actionable: true, rationale: "synthetic bound audit" });
      for (const phase of ["answer", "judge", ...(item.profile === "evidence-preference" ? ["evidence"] : [])]) {
        const key = `${item.key}:${phase}`; await writeJson(path.join(root, "requests", `${digest(key)}.json`), { ...record, key, phase }, true);
      }
    }
    await writeJson(path.join(root, "run-state.json"), { stopReason: null, peak: 2 }, true);
    const auditFile = path.join(root, "audit.json"); await writeJson(auditFile, audits, true);
    assert.equal((await readerReport(root, undefined, false)).winner, null);
    const result = await readerReport(root, auditFile, false); assert.equal(result.complete, true); assert.equal(result.winner, "preference");
    const recordFiles = await import("node:fs/promises").then(fs => fs.readdir(path.join(root, "requests")));
    const records = await Promise.all(recordFiles.map(f => readJson<MemoryRequestRecord>(path.join(root, "requests", f))));
    const completeRows = await Promise.all(plan.map(p => readJson<Parameters<typeof readerUnrun>[1][number]>(path.join(root, "results", `${digest(p.key)}.json`))));
    const unrunItem = plan.find(p => !p.smoke && p.profile === "original")!;
    const failedItem = plan.find(p => !p.smoke && p.profile === "preference")!;
    const parentRows = completeRows.map(r => r.key === unrunItem.key ? { ...r, status: "skipped" as const, correct: null } : r.key === failedItem.key ? { ...r, status: "failed" as const, correct: null } : r);
    const parentRecords = records.filter(r => !r.key.startsWith(unrunItem.key + ":")).map(r => {
      if (r.key !== `${failedItem.key}:judge`) return r;
      const { response: _response, ...rest } = r;
      return { ...rest, failure: "Error", usage: { ...r.usage, complete: false } };
    });
    assert.deepEqual(readerUnrun(plan, parentRows, parentRecords), [unrunItem]);
    assert.throws(() => readerUnrun(plan, parentRows, [...parentRecords, { ...record, key: `${unrunItem.key}:answer` }]));
    assert.throws(() => readerUnrun(plan, parentRows, parentRecords.map((r, i) => i ? r : { ...r, openRequests: 1 })));
    assert.throws(() => readerUnrun(plan, parentRows.slice(1), parentRecords));
    assert.throws(() => readerUnrun(plan, parentRows.map(r => r.key === failedItem.key ? { ...r, status: "completed" as const } : r), parentRecords));
    const child = path.join(root, "child");
    await writeJson(path.join(child, "plan.json"), plan, true);
    await writeJson(path.join(child, "parent-rows.json"), parentRows, true);
    await writeJson(path.join(child, "parent-requests.json"), parentRecords, true);
    const childManifest = { ...manifest, continuation: { parentRoot: root, parentIdentity: { sourceDigest: "old-source" } },
      files: Object.fromEntries(await Promise.all(["plan.json", "parent-rows.json", "parent-requests.json"].map(async f => [f, digest(await readFile(path.join(child, f)))]))) };
    await writeJson(path.join(child, "manifest.json"), childManifest, true);
    await writeJson(path.join(child, "manifest-hash.json"), { sha256: digest(await readFile(path.join(child, "manifest.json"))) }, true);
    await writeJson(path.join(child, "results", `${digest(unrunItem.key)}.json`), completeRows.find(r => r.key === unrunItem.key), true);
    for (const phase of ["answer", "judge"]) { const key = `${unrunItem.key}:${phase}`; await writeJson(path.join(child, "requests", `${digest(key)}.json`), { ...record, key, phase }, true); }
    await writeJson(path.join(child, "run-state.json"), { stopReason: null, peak: 2 }, true);
    const continued = await readerReport(child, undefined, false);
    assert.equal(continued.newUsage.requests, 2); assert.equal(continued.retainedReaderUsage.unknown, 1);
    assert.equal(continued.usage.unknown, 1); assert.equal(continued.scheduleSettled, true);
    assert.equal(continued.complete, false); assert.equal(continued.winner, null);
    await unlink(path.join(root, "requests", `${digest(`${plan[0]!.key}:answer`)}.json`));
    assert.equal((await readerReport(root, auditFile, false)).complete, false);
    await writeJson(auditFile, audits.map((a, i) => i ? a : { ...a, answerSHA256: "changed" }));
    await assert.rejects(readerReport(root, auditFile, false), /audit does not match/u);
  } finally { await rm(root, { recursive: true, force: true }); }
});
