/** Fixed-context reader ablation. Never extracts, retrieves anew, retries, or resumes. */
import { mkdir, readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { memoryIdentity, MEMORY_REPOSITORY } from "./memory-campaign.js";
import { digest, judgePrompt, parseJudgeLabel, type MemoryQuestion, type MemoryReference } from "./memory-data.js";
import { readJson, writeJson, jsonFiles, optionalJson, MemoryRequestGate, type MemoryRequestRecord } from "./memory-evidence.js";
import { RecallBudget, recallRequest, verifyRecallInputs } from "./memory-recall-pilot.js";
import { READER_INSTRUCTIONS } from "./memory-adapters.js";
import { normalizeFact, type MemoryFact } from "../memory/facts.js";
import { memoryEntryLine, memorySelectionText } from "../memory/retrieval.js";
import { memoryEntryHasProvenance } from "../memory/learned-memory.js";
import { readWithMemory, PREFERENCE_READER_INSTRUCTIONS, EVIDENCE_SELECTION_INSTRUCTIONS, type ReaderProfile } from "../memory/reader.js";
import { assertCompletedModelResponse } from "../providers/capabilities.js";
import type { ResponsesClientLike } from "../agent/model-protocol.js";

const RETRIEVAL = "semantic-protected-bge-mmr";
const FURNITURE = "57f827a0", MAGAZINE = "1a8a66a6";
const profiles: ReaderProfile[] = ["original", "preference", "evidence-preference"];
interface Context { text: string; ids: string[]; bodyChars: number }
interface SourceCase { question: Omit<MemoryQuestion, "history">; facts: MemoryFact[]; contexts: Record<string, Context> }
export interface ReaderCase { question: Omit<MemoryQuestion, "history">; facts: MemoryFact[]; context: Context }
interface Item { key: string; questionId: string; arm: string; profile: ReaderProfile; economy: boolean; repetition: number; smoke: boolean }
interface Row extends Item { status: "completed" | "failed" | "skipped"; correct: boolean | null; hypothesis?: string; evidenceIds?: string[]; durationMs?: number; failure?: string }
interface UseAudit { key: string; answerSHA256: string; replacement: boolean; style: boolean; actionable: boolean; rationale: string }
interface Manifest {
  schema: 1; kind: "capability" | "economy"; budget: number | null; seed: 16716;
  identity: Awaited<ReturnType<typeof memoryIdentity>>; files: Record<string, string>; inputHashes: Record<string, string>;
  model: { modelId: string; rawModelId: string; endpoint: string }; partial: string[];
  parentKnownTokens: number; parentUnknown: number; retrieval: typeof RETRIEVAL;
  winner?: ReaderProfile; sourceRoot: string;
  continuation?: { parentRoot: string; parentIdentity: Manifest["identity"] };
}

export function explicitReaderBudget(value: unknown): number | null {
  if (value === null) return null;
  if (typeof value !== "number" || !Number.isSafeInteger(value) || value <= 0) throw Error("Explicit positive budget or null required");
  return value;
}

export function validateReaderContext(c: ReaderCase): void {
  const selected = c.context.ids.map(id => c.facts.find(f => f.id === id));
  if (new Set(c.context.ids).size !== c.context.ids.length || selected.some(f => !f || f.status !== "active" || !memoryEntryHasProvenance(f))) throw Error("Unreadable context evidence");
  const facts = selected as MemoryFact[];
  if (c.context.text !== memorySelectionText(facts) || c.context.bodyChars !== facts.map(memoryEntryLine).join("\n").length || c.context.bodyChars > 8000) throw Error("Context changed or over budget");
}

export function readerPlan(cases: ReaderCase[], smoke: ReaderCase[], winner?: ReaderProfile): Item[] {
  const arms = winner ? [{ arm: "quality", profile: winner, economy: false }, { arm: "economy", profile: winner, economy: true }]
    : profiles.map(profile => ({ arm: profile, profile, economy: false }));
  const ordered = [...cases].sort((a, b) => digest(`16716:${a.question.id}`).localeCompare(digest(`16716:${b.question.id}`)));
  return [smoke, ordered].flatMap((group, section) => group.flatMap((c, index) => Array.from({ length: section ? 3 : 1 }, (_, r) => {
    const repetition = r + 1, offset = (index + r) % arms.length;
    return arms.map((_, i) => { const arm = arms[(i + offset) % arms.length]!;
      return { ...arm, key: `${section ? "qa" : "smoke"}:${c.question.id}:${repetition}:${arm.arm}`, questionId: c.question.id, repetition, smoke: !section }; });
  }).flat()));
}

/** Explicit continuation never schedules a row that has any previous request. */
export function readerUnrun(plan: Item[], rows: Row[], records: MemoryRequestRecord[]): Item[] {
  if (rows.length !== plan.length || new Set(rows.map(r => r.key)).size !== plan.length || rows.some(r => {
    const p = plan.find(p => p.key === r.key);
    return !p || Object.entries(p).some(([k, v]) => r[k as keyof Item] !== v) || !["completed", "failed", "skipped"].includes(r.status);
  })) throw Error("Parent row coverage differs");
  if (new Set(records.map(r => r.key)).size !== records.length) throw Error("Duplicate parent request");
  for (const r of records) {
    const row = rows.find(row => ["answer", "judge", "evidence"].some(phase => r.key === `${row.key}:${phase}` && r.phase === phase));
    if (r.state !== "settled" || r.openRequests !== 0 || !row || row.status === "skipped" || r.phase === "evidence" && row.profile !== "evidence-preference"
      || !r.usage.complete && row.status !== "failed") throw Error("Unresolved or unbound parent request");
  }
  for (const row of rows.filter(r => r.status === "completed")) {
    for (const phase of ["answer", "judge", ...(row.profile === "evidence-preference" ? ["evidence"] : [])]) {
      const r = records.find(r => r.key === `${row.key}:${phase}`);
      if (!r?.usage.complete || r.response?.status !== "completed") throw Error("Completed parent row lacks billing evidence");
    }
  }
  if (rows.filter(r => r.smoke).some(r => r.status !== "completed" || !r.correct)) throw Error("Parent smoke not passed");
  return plan.filter(p => rows.find(r => r.key === p.key)!.status === "skipped");
}

export async function prepareReaderUnrun(root: string, source: string): Promise<void> {
  if (!path.isAbsolute(root) || !path.isAbsolute(source) || root === source || root.startsWith(source + path.sep)) throw Error("Use a new absolute continuation directory");
  const old = await verifyReaderInputs(source, false);
  if (old.continuation) throw Error("Nested continuation requires a separately reviewed protocol");
  const state = await readJson<{ stopReason: string | null }>(path.join(source, "run-state.json"));
  if (!["service_error", "usage_unknown"].includes(state.stopReason ?? "")) throw Error("Only a settled service/usage stop can continue");
  const parent = await readerReport(source, undefined, false);
  const records = await Promise.all((await jsonFiles(path.join(source, "requests"))).map(f => readJson<MemoryRequestRecord>(f)));
  const plan = await readJson<Item[]>(path.join(source, "plan.json"));
  const runPlan = readerUnrun(plan, parent.rows, records);
  if (!runPlan.length) throw Error("No unrun items");
  const prompts = await readJson<Record<string, unknown>>(path.join(source, "prompts.json"));
  if (prompts.original !== READER_INSTRUCTIONS || prompts.preference !== PREFERENCE_READER_INSTRUCTIONS || prompts.evidence !== EVIDENCE_SELECTION_INSTRUCTIONS) throw Error("Reader policy changed");
  await mkdir(path.dirname(root), { recursive: true }); await mkdir(root);
  const identity = await memoryIdentity(), inputHashes = { ...old.inputHashes };
  for (const f of [...Object.keys(old.files).map(f => path.join(source, f)), path.join(source, "manifest.json"), path.join(source, "manifest-hash.json"), path.join(source, "run-state.json"),
    ...await jsonFiles(path.join(source, "requests")), ...await jsonFiles(path.join(source, "results"))]) inputHashes[f] = digest(await readFile(f));
  const files: Record<string, string> = {};
  for (const name of ["cases.json", "smoke.json", "references.json", "judge-templates.json", "plan.json", "prompts.json"]) {
    await writeJson(path.join(root, name), await readJson(path.join(source, name)), true); files[name] = digest(await readFile(path.join(root, name)));
  }
  for (const [name, value] of Object.entries({ "parent-rows.json": parent.rows, "parent-requests.json": records, "run-plan.json": runPlan,
    "authorization.json": { liveAuthorized: true, tokenBudget: old.budget, scope: "User explicitly requested continuation of unrun reader items; preserve failed rows and unknown usage; no retries" } })) {
    await writeJson(path.join(root, name), value, true); files[name] = digest(await readFile(path.join(root, name)));
  }
  const manifest: Manifest = { ...old, identity, files, inputHashes, sourceRoot: source, continuation: { parentRoot: source, parentIdentity: old.identity } };
  await verifyReaderInputs(source, false);
  await writeJson(path.join(root, "manifest.json"), manifest, true);
  await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(await readFile(path.join(root, "manifest.json"))) }, true);
  await preflightReader(root);
}

async function newSmoke(): Promise<{ cases: ReaderCase[]; references: MemoryReference[] }> {
  const fixture = await readJson<{ cases: Array<{ id: string; question: string; messages: Array<{ role: "user" | "assistant"; date: string; text: string }>; answer: string }> }>(path.join(MEMORY_REPOSITORY, "tests/fixtures/memory-reader-preferences.json"));
  const cases = fixture.cases.map(c => {
    const facts = c.messages.map((m, i) => normalizeFact({ id: `fact-${digest(`${c.id}:${i}`).slice(0, 24)}`, scope: "project", lesson: m.text, createdAt: m.date,
      fact: { speaker: m.role, quote: m.text, messageTime: m.date, sourceId: `${c.id}:${i}`, sessionId: c.id, sourceMessageHash: digest(m.text) } }));
    return { question: { id: `smoke-${c.id}`, question: c.question, date: "2026-01-04", type: "single-session-preference", historyHash: digest(JSON.stringify(c.messages)) },
      facts, context: { ids: facts.map(f => f.id), text: memorySelectionText(facts), bodyChars: facts.map(memoryEntryLine).join("\n").length } };
  });
  return { cases, references: fixture.cases.map(c => ({ id: `smoke-${c.id}`, answer: c.answer, evidence: [] })) };
}

export async function verifyReaderInputs(root: string, identity = true): Promise<Manifest> {
  const bytes = await readFile(path.join(root, "manifest.json"));
  if (digest(bytes) !== (await readJson<{ sha256: string }>(path.join(root, "manifest-hash.json"))).sha256) throw Error("Manifest changed");
  const m = JSON.parse(bytes.toString("utf8")) as Manifest;
  explicitReaderBudget(m.budget);
  if (m.schema !== 1 || !["capability", "economy"].includes(m.kind) || m.seed !== 16716 || m.retrieval !== RETRIEVAL
    || m.model.rawModelId !== "deepseek-v4.1-flash" || m.model.endpoint !== "https://opencode.ai/inference/go/openai/v1"
    || m.kind === "economy" && (!m.winner || !profiles.includes(m.winner) || m.winner === "original")) throw Error("Unreviewed reader configuration");
  if (identity && JSON.stringify(m.identity) !== JSON.stringify(await memoryIdentity())) throw Error("Candidate identity changed");
  for (const [file, hash] of Object.entries({ ...m.inputHashes, ...Object.fromEntries(Object.entries(m.files).map(([f, h]) => [path.join(root, f), h])) })) {
    if (digest(await readFile(file)) !== hash) throw Error("Frozen reader input changed");
  }
  return m;
}

export async function prepareReader(root: string, source: string, budget: number | null, economyReport?: string): Promise<void> {
  explicitReaderBudget(budget);
  if (!path.isAbsolute(root) || !path.isAbsolute(source) || root === source || root.startsWith(source + path.sep)) throw Error("Use a new absolute output outside the source");
  await mkdir(path.dirname(root), { recursive: true }); await mkdir(root);
  const identity = await memoryIdentity(), inputHashes: Record<string, string> = {};
  const frozen = async <T>(file: string): Promise<T> => { const bytes = await readFile(file); inputHashes[file] = digest(bytes); return JSON.parse(bytes.toString("utf8")) as T; };
  let cases: ReaderCase[], smoke: ReaderCase[], refs: MemoryReference[], templates: string[], winner: ReaderProfile | undefined;
  let model: Manifest["model"], partial: string[], parentKnownTokens: number, parentUnknown: number;
  if (economyReport) {
    const old = await verifyReaderInputs(source);
    if (old.kind !== "capability") throw Error("Economy requires capability source");
    const result = await frozen<{ winner: ReaderProfile | null; complete: boolean; auditFile: string | null }>(economyReport);
    if (!result.complete || !result.winner || !result.auditFile) throw Error("Capability has no reviewed winner");
    const reproduced = await readerReport(source, result.auditFile, false);
    if (reproduced.winner !== result.winner || !reproduced.complete) throw Error("Capability report differs");
    winner = result.winner;
    Object.assign(inputHashes, old.inputHashes, Object.fromEntries(Object.entries(old.files).map(([f, h]) => [path.join(source, f), h])));
    await frozen(path.join(source, "manifest.json")); await frozen(path.join(source, "manifest-hash.json"));
    cases = await frozen(path.join(source, "cases.json")); smoke = await frozen(path.join(source, "smoke.json"));
    refs = await frozen(path.join(source, "references.json")); templates = await frozen(path.join(source, "judge-templates.json"));
    for (const file of [...await jsonFiles(path.join(source, "requests")), ...await jsonFiles(path.join(source, "results")), result.auditFile, path.join(source, "run-state.json")]) await frozen(file);
    ({ model, partial, parentKnownTokens, parentUnknown } = old);
  } else {
    const old = await verifyRecallInputs(source, false);
    if (old.selected !== RETRIEVAL || old.selectionPolicy !== "semantic-model-gain") throw Error("Source must be accepted BGE/MMR");
    const stop = await frozen<{ stopReason: string | null }>(path.join(source, "run-state.json"));
    if (stop.stopReason) throw Error("Source not successfully settled");
    Object.assign(inputHashes, old.inputHashes, Object.fromEntries(Object.entries(old.files).map(([f, h]) => [path.join(source, f), h])));
    await frozen(path.join(source, "manifest.json")); await frozen(path.join(source, "manifest-hash.json"));
    for (const file of await jsonFiles(path.join(source, "requests"))) {
      const record = await frozen<MemoryRequestRecord>(file);
      if (record.state !== "settled" || record.openRequests || !record.usage.complete) throw Error("Source has unresolved requests");
    }
    const sourceCases = await frozen<SourceCase[]>(path.join(source, "cases.json"));
    const project = (c: SourceCase): ReaderCase => ({ question: c.question, facts: c.facts, context: c.contexts[RETRIEVAL]! });
    cases = sourceCases.map(project);
    smoke = (await frozen<SourceCase[]>(path.join(source, "smoke.json"))).map(project);
    // Finish all context construction before loading audit/reference labels.
    const added = await newSmoke(); smoke.push(...added.cases);
    for (const c of [...cases, ...smoke]) validateReaderContext(c);
    const audit = await frozen<Array<{ questionId: string; necessary: string[]; anchor?: string; semanticRequired?: string[] }>>(path.join(source, "audit.json"));
    if (audit.filter(a => a.anchor).length !== 4 || audit.length !== 11) throw Error("Audit coverage differs");
    for (const a of audit) {
      const c = cases.find(c => c.question.id === a.questionId);
      if (!c || a.necessary.some(id => !c.context.ids.includes(id))) throw Error("Necessary evidence lost");
    }
    const originalRefs = await frozen<MemoryReference[]>(path.join(source, "references.json"));
    refs = [...originalRefs, ...added.references]; templates = await frozen(path.join(source, "judge-templates.json"));
    const fixture = path.join(MEMORY_REPOSITORY, "tests/fixtures/memory-reader-preferences.json");
    await frozen(fixture);
    ({ model, partial, parentKnownTokens, parentUnknown } = old);
  }
  if (cases.length !== 11 || smoke.length !== 10 || partial.length !== 1 || new Set([...cases, ...smoke].map(c => c.question.id)).size !== 21) throw Error("Fixed sample differs");
  const files: Record<string, string> = {};
  const values = { "cases.json": cases, "smoke.json": smoke, "references.json": refs, "judge-templates.json": templates,
    "plan.json": readerPlan(cases, smoke, winner), "prompts.json": { original: READER_INSTRUCTIONS, preference: PREFERENCE_READER_INSTRUCTIONS, evidence: EVIDENCE_SELECTION_INSTRUCTIONS,
      answerReasoning: winner ? ["high", "low"] : ["high"], answerOutput: winner ? [32768, 4096] : [32768], selectionReasoning: "high", selectionOutput: 4096, judgeReasoning: "none", judgeOutput: 16 },
    "authorization.json": { liveAuthorized: true, tokenBudget: budget, scope: "Fixed capability and conditional economy reader experiments; no extraction, no retry, no full dataset" } };
  for (const [name, value] of Object.entries(values)) { await writeJson(path.join(root, name), value, true); files[name] = digest(await readFile(path.join(root, name))); }
  if (JSON.stringify(identity) !== JSON.stringify(await memoryIdentity())) throw Error("Candidate changed during prepare");
  const manifest: Manifest = { schema: 1, kind: winner ? "economy" : "capability", budget, identity, files, inputHashes, model, partial,
    parentKnownTokens, parentUnknown, retrieval: RETRIEVAL, seed: 16716, sourceRoot: source, ...(winner ? { winner } : {}) };
  await writeJson(path.join(root, "manifest.json"), manifest, true);
  await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(await readFile(path.join(root, "manifest.json"))) }, true);
  await preflightReader(root);
}

export async function preflightReader(root: string): Promise<void> {
  const m = await verifyReaderInputs(root);
  const cases = await readJson<ReaderCase[]>(path.join(root, "cases.json")), smoke = await readJson<ReaderCase[]>(path.join(root, "smoke.json"));
  for (const c of [...cases, ...smoke]) validateReaderContext(c);
  if (JSON.stringify(readerPlan(cases, smoke, m.winner)) !== JSON.stringify(await readJson(path.join(root, "plan.json")))) throw Error("Reader plan differs");
  if (m.continuation) {
    const unrun = readerUnrun(await readJson(path.join(root, "plan.json")), await readJson(path.join(root, "parent-rows.json")), await readJson(path.join(root, "parent-requests.json")));
    if (JSON.stringify(unrun) !== JSON.stringify(await readJson(path.join(root, "run-plan.json")))) throw Error("Continuation plan differs");
  }
  await new MemoryRequestGate(path.join(root, "requests")).validateRecovery();
  if ((await jsonFiles(path.join(root, "requests"))).length || (await jsonFiles(path.join(root, "results"))).length) throw Error("Reader output already exists; cannot resume");
  if (await optionalJson(path.join(root, "started.json"))) throw Error("Reader cannot resume");
  const receipt = { manifestHash: digest(await readFile(path.join(root, "manifest.json"))) };
  const existing = await optionalJson(path.join(root, "preflight.json"));
  if (existing && JSON.stringify(existing) !== JSON.stringify(receipt)) throw Error("Preflight differs");
  if (!existing) await writeJson(path.join(root, "preflight.json"), receipt, true);
  console.log(JSON.stringify({ preflight: true, kind: m.kind, budget: m.budget, publicAnswers: cases.length * 3 * (m.winner ? 2 : 3), smokeAnswers: smoke.length * (m.winner ? 2 : 3),
    scheduledAnswers: m.continuation ? (await readJson<Item[]>(path.join(root, "run-plan.json"))).length : (cases.length * 3 + smoke.length) * (m.winner ? 2 : 3), extractionRequests: 0 }));
}

export async function runReader(root: string): Promise<void> {
  await preflightReader(root);
  const m = await verifyReaderInputs(root);
  await writeJson(path.join(root, "started.json"), { at: new Date().toISOString(), budget: m.budget }, true);
  const { ModelRegistry } = await import("../storage/model-registry.js"), { SystemAuthStorage } = await import("../storage/auth-storage.js");
  const model = (await new ModelRegistry({ authStorage: new SystemAuthStorage() }).resolveAll()).available.find(v => v.id === m.model.modelId && v.model_name === m.model.rawModelId && v.base_url.replace(/\/+$/u, "") === m.model.endpoint);
  if (!model) throw Error("Frozen registration unavailable");
  const { createProviderRuntime } = await import("../providers/openai-compatible.js");
  const provider = createProviderRuntime(model.base_url, model.api_key, { reasoningEffort: "high", maxOutputTokens: 32768 }, model.model_name, "deepseek");
  const gate = new MemoryRequestGate(path.join(root, "requests"), 2), budget = new RecallBudget(m.budget);
  const cancel = () => gate.stop("cancelled"); process.once("SIGINT", cancel); process.once("SIGTERM", cancel);
  const cases = new Map([...await readJson<ReaderCase[]>(path.join(root, "cases.json")), ...await readJson<ReaderCase[]>(path.join(root, "smoke.json"))].map(c => [c.question.id, c]));
  const refs = new Map((await readJson<MemoryReference[]>(path.join(root, "references.json"))).map(r => [r.id, r]));
  const templates = await readJson<string[]>(path.join(root, "judge-templates.json")), plan = await readJson<Item[]>(path.join(root, m.continuation ? "run-plan.json" : "plan.json"));
  const sample = async (item: Item) => {
    const row: Row = { ...item, status: "skipped", correct: null };
    const start = performance.now();
    try {
      if (gate.stopReason) return;
      row.status = "failed";
      const c = cases.get(item.questionId)!;
      const client = (phase: "answer" | "judge" | "evidence"): ResponsesClientLike => ({ responses: { create: (params, options) => recallRequest(gate, provider, budget, item.key, phase, params, options, () => verifyReaderInputs(root)) } });
      const result = await readWithMemory({ question: c.question.question, date: c.question.date, text: c.context.text, ids: c.context.ids }, item.profile, READER_INSTRUCTIONS,
        model.model_name, client, gate.controller.signal, () => verifyReaderInputs(root), item.economy);
      row.hypothesis = result.answer; if (result.evidenceIds) row.evidenceIds = result.evidenceIds;
      const judged = await client("judge").responses.create({ model: model.model_name, store: false,
        input: judgePrompt(templates, c.question as MemoryQuestion, refs.get(item.questionId)!.answer, row.hypothesis), reasoning: { effort: "none" }, max_output_tokens: 16 },
      { signal: gate.controller.signal, maxRetries: 0, timeout: 30000 });
      assertCompletedModelResponse(judged, "doctor"); row.correct = parseJudgeLabel(judged.output_text); row.status = "completed";
      if (item.smoke && !row.correct) gate.stop("smoke_failed");
    } catch (error) { row.failure = error instanceof Error ? error.name : "unknown"; gate.stop(item.smoke ? "smoke_failed" : "sample_failed"); }
    finally {
      row.durationMs = performance.now() - start;
      try { await writeJson(path.join(root, "results", `${digest(item.key)}.json`), row, true); } catch (error) {
        gate.failStorage(error);
        // oxlint-disable-next-line no-unsafe-finally -- Missing durable results must override an otherwise successful answer.
        throw error;
      }
      console.log(JSON.stringify({ key: row.key, status: row.status, correct: row.correct, knownTokens: budget.spent, stopReason: gate.stopReason ?? null }));
    }
  };
  try {
    for (const item of plan.filter(p => p.smoke)) await sample(item);
    const qa = plan.filter(p => !p.smoke); let cursor = 0;
    const worker = async () => { while (cursor < qa.length) await sample(qa[cursor++]!); };
    const workers = await Promise.allSettled([worker(), worker()]);
    if (workers.some(r => r.status === "rejected")) gate.failStorage();
  } finally {
    try { await provider.dispose?.(); } catch { gate.stop("cleanup_failed"); }
    process.removeListener("SIGINT", cancel); process.removeListener("SIGTERM", cancel);
    try { await verifyReaderInputs(root); } catch { gate.stop("identity_changed"); }
    await writeJson(path.join(root, "run-state.json"), { stoppedAt: new Date().toISOString(), stopReason: gate.stopReason ?? null, spent: budget.spent, peak: gate.peak }, true);
    await readerReport(root);
  }
}

const usage = (records: MemoryRequestRecord[]) => ({ requests: records.length, input: records.reduce((n, r) => n + r.usage.inputTokens, 0), output: records.reduce((n, r) => n + r.usage.outputTokens, 0),
  unknown: records.filter(r => !r.usage.complete).length, pending: records.filter(r => r.state !== "settled" || r.openRequests !== 0).length });

export async function readerReport(root: string, auditFile?: string, persist = true) {
  const m = await verifyReaderInputs(root, false), plan = await readJson<Item[]>(path.join(root, "plan.json"));
  const ownRows = await Promise.all((await jsonFiles(path.join(root, "results"))).map(f => readJson<Row>(f)));
  const retainedRows = m.continuation ? (await readJson<Row[]>(path.join(root, "parent-rows.json"))).filter(r => r.status !== "skipped") : [];
  const saved = [...retainedRows, ...ownRows];
  if (new Set(saved.map(r => r.key)).size !== saved.length || saved.some(r => {
    const item = plan.find(p => p.key === r.key);
    return !item || Object.entries(item).some(([key, value]) => r[key as keyof Item] !== value);
  })) throw Error("Result identity differs from plan");
  const rows: Row[] = plan.map(p => saved.find(r => r.key === p.key) ?? { ...p, status: "skipped", correct: null });
  const ownRecords = await Promise.all((await jsonFiles(path.join(root, "requests"))).map(f => readJson<MemoryRequestRecord>(f)));
  const retainedRecords = m.continuation ? await readJson<MemoryRequestRecord[]>(path.join(root, "parent-requests.json")) : [];
  const records = [...retainedRecords, ...ownRecords];
  const state = await optionalJson<{ stopReason: string | null; peak: number }>(path.join(root, "run-state.json"));
  const allUsage = usage(records);
  const expectedRequests = plan.flatMap(p => ["answer", "judge", ...(p.profile === "evidence-preference" ? ["evidence"] : [])].map(phase => `${p.key}:${phase}`));
  const meteringComplete = records.length === expectedRequests.length && new Set(records.map(r => r.key)).size === records.length
    && records.every(r => expectedRequests.includes(r.key) && r.response?.status === "completed" && r.usage.complete && r.state === "settled" && r.openRequests === 0);
  const complete = !!state && !state.stopReason && rows.every(r => r.status === "completed") && meteringComplete && !allUsage.unknown && !allUsage.pending;
  let audits: UseAudit[] = [];
  if (auditFile) {
    audits = await readJson<UseAudit[]>(auditFile);
    const target = rows.filter(r => !r.smoke && r.questionId === FURNITURE);
    if (audits.length !== target.length || new Set(audits.map(a => a.key)).size !== target.length || audits.some(a => {
      const row = target.find(r => r.key === a.key);
      return !row?.hypothesis || a.answerSHA256 !== digest(row.hypothesis) || !a.rationale || [a.replacement, a.style, a.actionable].some(v => typeof v !== "boolean");
    })) throw Error("Evidence-use audit does not match answers");
  }
  const armNames = [...new Set(plan.map(p => p.arm))], qa = rows.filter(r => !r.smoke);
  const groups = armNames.map(arm => {
    const samples = qa.filter(r => r.arm === arm), keys = new Set(samples.map(r => r.key));
    const flowUsage = usage(records.filter(r => r.phase !== "judge" && [...keys].some(key => r.key.startsWith(key + ":"))));
    const furniture = samples.filter(r => r.questionId === FURNITURE), magazine = samples.filter(r => r.questionId === MAGAZINE);
    return { arm, planned: samples.length, completed: samples.filter(r => r.status === "completed").length, correct: samples.filter(r => r.correct).length,
      failed: samples.filter(r => r.status === "failed").length, skipped: samples.filter(r => r.status === "skipped").length,
      furnitureCorrect: furniture.filter(r => r.correct).length, furnitureEvidenceUse: furniture.filter(r => audits.some(a => a.key === r.key && a.replacement && a.style && a.actionable)).length,
      magazineCorrect: magazine.filter(r => r.correct).length, smokeCorrect: rows.filter(r => r.smoke && r.arm === arm && r.correct).length,
      flowUsage, flowTokens: flowUsage.input + flowUsage.output,
      meanDurationMs: samples.filter(r => r.status === "completed").reduce((n, r) => n + (r.durationMs ?? 0), 0) / (samples.filter(r => r.status === "completed").length || 1) };
  });
  const baseline = groups[0]!;
  const paired = groups.slice(1).map(g => {
    const pairs = qa.filter(r => r.arm === baseline.arm).map(a => ({ a, b: qa.find(b => b.questionId === a.questionId && b.repetition === a.repetition && b.arm === g.arm)! }));
    const regressions = pairs.filter(({ a, b }) => a.correct === true && b.correct !== true).map(({ a }) => `${a.questionId}:${a.repetition}`);
    const gains = pairs.filter(({ a, b }) => a.correct !== true && b.correct === true).map(({ a }) => `${a.questionId}:${a.repetition}`);
    const ratio = baseline.flowTokens > 0 ? g.flowTokens / baseline.flowTokens : null;
    const eligible = complete && groups.every(v => v.smokeCorrect === 10) && !regressions.length && g.furnitureCorrect === 3 && g.furnitureEvidenceUse === 3 && g.magazineCorrect === 3
      && (m.kind === "capability" ? g.correct > baseline.correct : ratio !== null && ratio <= 0.8);
    return { arm: g.arm, gains, regressions, flowTokenRatio: ratio, eligible };
  });
  const winner = m.kind === "capability" ? groups.slice(1).filter(g => paired.find(p => p.arm === g.arm)?.eligible).sort((a, b) => b.correct - a.correct || b.furnitureEvidenceUse - a.furnitureEvidenceUse || profiles.indexOf(a.arm as ReaderProfile) - profiles.indexOf(b.arm as ReaderProfile))[0]?.arm as ReaderProfile | undefined : undefined;
  const result = { kind: m.kind, identity: m.identity, budget: m.budget, complete, meteringComplete, groups, paired, winner: winner ?? null,
    economyEligible: m.kind === "economy" && paired.some(p => p.eligible), auditFile: auditFile ? path.resolve(auditFile) : null,
    agentEvidenceAudit: audits, humanReviewed: false, rows, usage: allUsage, phases: Object.fromEntries(["evidence", "answer", "judge"].map(phase => [phase, usage(records.filter(r => r.phase === phase))])),
    stopReason: state?.stopReason ?? null, peak: state?.peak ?? 0, parentKnownTokens: m.parentKnownTokens, parentUnknown: m.parentUnknown,
    newUsage: usage(ownRecords), retainedReaderUsage: usage(retainedRecords), continuation: m.continuation ?? null,
    scheduleSettled: !!state && !state.stopReason && rows.every(r => r.status !== "skipped"),
    extractionRequests: 0, formalIntervals: null };
  if (persist) {
    const reportRoot = path.join(root, `report-${randomUUID()}`); await mkdir(reportRoot);
    await writeJson(path.join(reportRoot, "report.json"), result, true);
    console.log(JSON.stringify({ reportRoot, ...result, rows: undefined, agentEvidenceAudit: undefined }));
  }
  return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, root, source, flag, budget] = process.argv.slice(2);
  if (!root || !path.isAbsolute(root)) throw Error("Supply an absolute new evidence root");
  if (command === "prepare" && source && flag === "--budget" && budget) await prepareReader(root, path.resolve(source), budget === "null" ? null : explicitReaderBudget(Number(budget)));
  else if (command === "prepare-unrun" && source) await prepareReaderUnrun(root, path.resolve(source));
  else if (command === "prepare-economy" && source && flag) await prepareReader(root, path.resolve(source), null, path.resolve(flag));
  else if (command === "preflight") await preflightReader(root);
  else if (command === "run" && source === "--live") await runReader(root);
  else if (command === "report") await readerReport(root, source ? path.resolve(source) : undefined);
  else throw Error("Use prepare <new-root> <BGE-root> --budget <number|null>, prepare-unrun <new-root> <stopped-reader-root>, prepare-economy <new-root> <capability-root> <reviewed-report.json>, preflight <root>, run <root> --live, or report <root> [evidence-use-audit.json]");
}
