/** Fixed 100-question breadth evaluation; one shared fact library per question, three readers. */
import { mkdir, readFile, readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { randomUUID } from "node:crypto";
import { memoryIdentity } from "./memory-campaign.js";
import { digest, QUESTION_TYPES, judgePrompt, parseJudgeLabel, type MemoryQuestion, type MemoryReference } from "./memory-data.js";
import { readJson, writeJson, optionalJson, jsonFiles, MemoryRequestGate, EvidenceStorageError, type MemoryRequestRecord } from "./memory-evidence.js";
import { memoryServiceAdmission, memorySampleGate } from "./memory-service.js";
import { createFactMemoryAdapter, READER_INSTRUCTIONS } from "./memory-adapters.js";
import { RecallBudget, recallRequest, recallFactsFile, semanticRecallContext } from "./memory-recall-pilot.js";
import { verifyReaderInputs, validateReaderContext, type ReaderCase } from "./memory-reader-pilot.js";
import { loadLocalEncoder, verifySemanticAssets, semanticRuntimeFiles, BGE_BASE_MODEL } from "../memory/local-encoder.js";
import { normalizeFact, FACT_EXTRACTION_INSTRUCTIONS } from "../memory/facts.js";
import { readWithMemory, PREFERENCE_READER_INSTRUCTIONS, EVIDENCE_SELECTION_INSTRUCTIONS, type ReaderProfile } from "../memory/reader.js";
import type { ResponsesClientLike } from "../agent/model-protocol.js";
import { assertCompletedModelResponse } from "../providers/capabilities.js";

const PROFILES: ReaderProfile[] = ["original", "preference", "evidence-preference"];
const STRATEGY = "semantic-protected-bge-mmr";
type Metadata = Omit<MemoryQuestion, "history">;
interface Manifest {
  schema: 1; kind: "wide-100"; budget: null; seed: 16716; repetitions: 1; servicePolicy: "cooldown-unrun";
  identity: Awaited<ReturnType<typeof memoryIdentity>>; files: Record<string, string>; inputs: Record<string, string>;
  model: { modelId: string; rawModelId: string; endpoint: string }; encoder: { directory: string; identity: string };
  questions: Metadata[]; reusedIds: string[]; priorStudiedIds: string[]; partialExcluded: string[];
  reusedFactSnapshot: { identity: Manifest["identity"]; casesSHA256: string };
  continuation?: { parentRoot: string; parentIdentity: Manifest["identity"]; parentStopReason: string };
}
interface Item { key: string; questionId: string; profile: ReaderProfile; smoke: boolean }
interface Result extends Item { status: "completed" | "failed" | "skipped"; correct: boolean | null; hypothesis?: string; evidenceIds?: string[]; durationMs?: number; failure?: string }
interface BuildResult { questionId: string; reused: boolean; status: "completed" | "failed"; durationMs: number; facts?: number; completedSessions?: number; totalSessions: number; failure?: string }

/** A known truncated extraction is a failed sample, not a broken evidence store. */
export class WideExtractionResponseError extends Error {
  constructor() { super("Extraction output incomplete or empty"); this.name = "WideExtractionResponseError"; }
}
export function assertWideExtractionResponse(response: { status?: string; output_text?: string }): void {
  if (response.status === "incomplete" || response.status === "completed" && !response.output_text?.trim()) throw new WideExtractionResponseError();
}

/** Never rerun a touched history, even when it has no reader result yet. */
export function wideUnrunQuestions(plan: Item[], rows: Result[], records: MemoryRequestRecord[], builds: BuildResult[], touched: string[]): string[] {
  if (records.some(r => r.state !== "settled" || r.openRequests !== 0) || new Set(records.map(r => r.key)).size !== records.length) throw Error("Parent requests unresolved or duplicated");
  if (new Set(plan.map(i => i.key)).size !== plan.length || new Set(rows.map(r => r.key)).size !== rows.length || rows.some(r => {
    const item = plan.find(i => i.key === r.key);
    return !item || Object.entries(item).some(([k, v]) => r[k as keyof Item] !== v)
      || r.status === "skipped" && records.some(v => v.key.startsWith(r.key + ":"))
      || r.status === "completed" && !wideBillingComplete([r], records.filter(v => v.key.startsWith(r.key + ":")));
  })) throw Error("Parent result identity invalid");
  const smoke = plan.filter(p => p.smoke);
  if (smoke.length !== 30 || smoke.some(p => !rows.some(r => r.key === p.key && r.status === "completed" && r.correct === true))) throw Error("Parent smoke incomplete");
  const blocked = new Set([...touched, ...builds.map(b => b.questionId), ...rows.filter(r => !r.smoke && r.status !== "skipped").map(r => r.questionId)]);
  for (const item of plan.filter(p => !p.smoke)) {
    if (records.some(r => r.key.startsWith(item.key + ":") || r.key.startsWith(`build:${item.questionId}:`))) blocked.add(item.questionId);
  }
  return [...new Set(plan.filter(p => !p.smoke).map(p => p.questionId))].filter(id => !blocked.has(id));
}

async function wideEvidence(root: string, m: Manifest) {
  const own = async <T>(directory: string) => Promise.all((await jsonFiles(path.join(root, directory))).map(f => readJson<T>(f)));
  const parent = m.continuation ? await readJson<{ rows: Result[]; records: MemoryRequestRecord[]; builds: BuildResult[]; pauses: unknown[] }>(path.join(root, "parent-evidence.json")) : { rows: [], records: [], builds: [], pauses: [] };
  return { rows: [...parent.rows.filter(r => r.status !== "skipped"), ...await own<Result>("results")], records: [...parent.records, ...await own<MemoryRequestRecord>("requests")],
    builds: [...parent.builds, ...await own<BuildResult>("build-results")], pauses: [...parent.pauses, ...await own<unknown>("service-pauses")] };
}

/** Select by metadata only, never by answers, source hits or prior scores. */
export function selectWide100(pool: Metadata[], holdout: Metadata[], reused: string[], excluded: string[] = []): Metadata[] {
  const forbidden = new Set(holdout.map(q => q.historyHash)), used = new Set<string>(), selected: Metadata[] = [];
  if (new Set(pool.map(q => q.id)).size !== pool.length || new Set(reused).size !== 11 || pool.some(q => !/^[a-zA-Z0-9_-]{1,80}$/u.test(q.id) || !QUESTION_TYPES.includes(q.type as typeof QUESTION_TYPES[number]))) throw Error("Duplicate/invalid pool or invalid reuse set");
  for (const id of reused) {
    const q = pool.find(q => q.id === id);
    if (!q || forbidden.has(q.historyHash) || used.has(q.historyHash) || excluded.includes(id)) throw Error("Reused question crosses a protected cluster");
    selected.push(q); used.add(q.historyHash);
  }
  for (const type of QUESTION_TYPES) {
    const quota = type === "single-session-preference" ? 10 : 18;
    const ordered = pool.filter(q => q.type === type && !excluded.includes(q.id) && !forbidden.has(q.historyHash))
      .sort((a, b) => digest(`16716:${a.id}`).localeCompare(digest(`16716:${b.id}`)));
    for (const q of ordered) {
      if (selected.filter(q => q.type === type).length >= quota) break;
      if (used.has(q.historyHash)) continue;
      selected.push(q); used.add(q.historyHash);
    }
    if (selected.filter(q => q.type === type).length !== quota) throw Error(`Insufficient protected-split capacity: ${type}`);
  }
  if (selected.length !== 100) throw Error("Expected 100 distinct questions");
  return selected.sort((a, b) => Number(reused.includes(b.id)) - Number(reused.includes(a.id)) || digest(`16716:${a.id}`).localeCompare(digest(`16716:${b.id}`)));
}

export function widePlan(questions: Metadata[], smoke: ReaderCase[]): Item[] {
  return [smoke.map(c => c.question), questions].flatMap((group, section) => group.flatMap((q, index) => PROFILES.map((_, i) => {
    const profile = PROFILES[(i + index) % 3]!;
    return { key: `${section ? "qa" : "smoke"}:${q.id}:${profile}`, questionId: q.id, profile, smoke: !section };
  })));
}

export function wideHistoryProjection(history: MemoryQuestion["history"]): MemoryQuestion["history"] {
  return history.map(s => ({ id: s.id, date: s.date, messages: s.messages.map(m => ({ role: m.role, content: m.content })) }));
}

export async function completedWideFacts(sample: string, totalSessions: number) {
  const checkpoint = await readJson<{ next: number }>(path.join(sample, "fact-build.json"));
  if (!Number.isSafeInteger(checkpoint.next) || totalSessions <= 0 || checkpoint.next !== totalSessions) throw Error("Incomplete fact store");
  const raw = await optionalJson<unknown>(recallFactsFile(sample));
  if (raw !== undefined && !Array.isArray(raw)) throw Error("Invalid fact store");
  return { next: checkpoint.next, facts: (raw ?? []).map(normalizeFact) };
}

export async function wideStoreHash(directory: string): Promise<string> {
  return digest(JSON.stringify(await Promise.all((await jsonFiles(directory)).sort().map(async file => [file, digest(await readFile(file))]))));
}

export function wideBillingComplete(rows: Result[], records: MemoryRequestRecord[]): boolean {
  if (new Set(records.map(r => r.key)).size !== records.length || records.some(r => !r.usage.complete || r.state !== "settled" || r.openRequests !== 0)) return false;
  return rows.every(row => row.status === "completed" && ["answer", "judge", ...(row.profile === "evidence-preference" ? ["evidence"] : [])].every(phase => {
    const r = records.find(r => r.key === `${row.key}:${phase}` && r.phase === phase);
    return r?.response?.status === "completed";
  }));
}

export async function verifyWide(root: string, currentIdentity = true): Promise<Manifest> {
  const bytes = await readFile(path.join(root, "manifest.json"));
  if (digest(bytes) !== (await readJson<{ sha256: string }>(path.join(root, "manifest-hash.json"))).sha256) throw Error("Wide manifest changed");
  const m = JSON.parse(bytes.toString("utf8")) as Manifest;
  if (m.schema !== 1 || m.kind !== "wide-100" || m.budget !== null || m.seed !== 16716 || m.repetitions !== 1 || m.servicePolicy !== "cooldown-unrun" || m.questions.length !== 100
    || m.model.rawModelId !== "deepseek-v4.1-flash" || m.model.endpoint !== "https://opencode.ai/inference/go/openai/v1") throw Error("Unreviewed wide configuration");
  if (currentIdentity && JSON.stringify(m.identity) !== JSON.stringify(await memoryIdentity())) throw Error("Wide candidate identity changed");
  for (const [file, hash] of Object.entries({ ...m.inputs, ...Object.fromEntries(Object.entries(m.files).map(([f, h]) => [path.join(root, f), h])) })) {
    if (digest(await readFile(file)) !== hash) throw Error("Wide frozen input changed");
  }
  return m;
}

export async function prepareWide(root: string, preparation: string, source: string, encoderDirectory: string): Promise<void> {
  if (!path.isAbsolute(root) || [preparation, source, encoderDirectory].some(p => root === p || root.startsWith(p + path.sep))) throw Error("Use a new independent output");
  await mkdir(path.dirname(root), { recursive: true }); await mkdir(root);
  const identity = await memoryIdentity(), inputs: Record<string, string> = {}, files: Record<string, string> = {};
  const frozen = async <T>(file: string): Promise<T> => { const bytes = await readFile(file); inputs[file] = digest(bytes); return JSON.parse(bytes.toString("utf8")) as T; };
  const receipt = await frozen<{ files: Record<string, string> }>(path.join(preparation, "receipt.json"));
  const checked = async <T>(name: string): Promise<T> => {
    const file = path.join(preparation, name), value = await frozen<T>(file);
    if (inputs[file] !== receipt.files[name]) throw Error("Preparation receipt differs"); return value;
  };
  const old = await verifyReaderInputs(source, false);
  const oldCases = await frozen<ReaderCase[]>(path.join(source, "cases.json"));
  const oldState = await frozen<{ stoppedAt: string }>(path.join(source, "run-state.json"));
  if (!oldState.stoppedAt) throw Error("Source still running");
  for (const f of await jsonFiles(path.join(source, "requests"))) {
    const record = await readJson<MemoryRequestRecord>(f);
    if (record.state !== "settled" || record.openRequests) throw Error("Source has pending requests");
  }
  const development = await checked<Metadata[]>("development/questions.json"), unused = await checked<Metadata[]>("unused/questions.json");
  const holdout = await checked<Metadata[]>("holdout/questions.json");
  const questions = selectWide100([...development, ...unused], holdout, oldCases.map(c => c.question.id), old.partial);
  const buildInputs = [...await checked<Array<{ historyHash: string; history: MemoryQuestion["history"] }>>("development/build-inputs.json"), ...await checked<Array<{ historyHash: string; history: MemoryQuestion["history"] }>>("unused/build-inputs.json")];
  const histories = Object.fromEntries(questions.map(q => {
    const history = buildInputs.find(h => h.historyHash === q.historyHash)?.history;
    if (!history || digest(JSON.stringify(history)) !== q.historyHash) throw Error("History identity differs");
    return [q.id, wideHistoryProjection(history)];
  }));
  const smoke = await frozen<ReaderCase[]>(path.join(source, "smoke.json"));
  if (smoke.length !== 10) throw Error("Ten fixed smoke cases required");
  for (const c of [...oldCases, ...smoke]) validateReaderContext(c);
  const assets = await verifySemanticAssets(encoderDirectory);
  if (assets.model !== BGE_BASE_MODEL) throw Error("Pinned BGE base model required");
  Object.assign(inputs, assets.files, await semanticRuntimeFiles());
  const selection = { questions, holdoutIdsExcluded: holdout.map(q => q.id), reusedIds: oldCases.map(c => c.question.id), partialExcluded: old.partial };
  // Selection and build projection are fixed before grader data is parsed.
  for (const [name, value] of Object.entries({ "selection.json": selection, "histories.json": histories, "reused-cases.json": oldCases, "smoke.json": smoke, "plan.json": widePlan(questions, smoke),
    "prompts.json": { original: READER_INSTRUCTIONS, preference: PREFERENCE_READER_INSTRUCTIONS, evidence: EVIDENCE_SELECTION_INSTRUCTIONS, extraction: FACT_EXTRACTION_INSTRUCTIONS, retrieval: STRATEGY,
      reasoning: "high", answerOutput: 32768, selectionOutput: 4096, extractionOutput: 4096, judgeOutput: 16, bodyChars: 8000 },
    "authorization.json": { budget: null, liveAuthorized: true, scope: "100 distinct development/unused questions, three readers once each, 89 new fact stores; user approved cooldown-unrun, no failed request retries" } })) {
    await writeJson(path.join(root, name), value, true); files[name] = digest(await readFile(path.join(root, name)));
  }
  const refs = [...await checked<MemoryReference[]>("grader/development-references.json"), ...await checked<MemoryReference[]>("grader/unused-references.json")].filter(r => questions.some(q => q.id === r.id));
  const smokeIds = new Set(smoke.map(c => c.question.id));
  refs.push(...(await frozen<MemoryReference[]>(path.join(source, "references.json"))).filter(r => smokeIds.has(r.id)));
  const templates = await frozen<string[]>(path.join(source, "judge-templates.json"));
  for (const [name, value] of Object.entries({ "references.json": refs, "judge-templates.json": templates })) {
    await writeJson(path.join(root, name), value, true); files[name] = digest(await readFile(path.join(root, name)));
  }
  const sourcePreparation = await checked<{ auditedQuestionIds: string[] }>("manifest.json");
  const manifest: Manifest = { schema: 1, kind: "wide-100", budget: null, seed: 16716, repetitions: 1, servicePolicy: "cooldown-unrun", identity, files, inputs,
    model: old.model, encoder: { directory: encoderDirectory, identity: assets.identity }, questions, reusedIds: oldCases.map(c => c.question.id), priorStudiedIds: sourcePreparation.auditedQuestionIds, partialExcluded: old.partial,
    reusedFactSnapshot: { identity: old.identity, casesSHA256: inputs[path.join(source, "cases.json")]! } };
  await writeJson(path.join(root, "manifest.json"), manifest, true);
  await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(await readFile(path.join(root, "manifest.json"))) }, true);
  await preflightWide(root);
}

/** Explicit new batch for untouched questions; never restores a failed sample. */
export async function prepareWideUnrun(root: string, source: string): Promise<void> {
  if (!path.isAbsolute(root) || root === source || root.startsWith(source + path.sep)) throw Error("Use a new independent output");
  const old = await verifyWide(source, false);
  const state = await readJson<{ stoppedAt: string; stopReason: string; peak: number }>(path.join(source, "run-state.json"));
  const parent = await wideEvidence(source, old);
  if (old.continuation || !state.stoppedAt || state.stopReason !== "build_or_encoding_failed"
    || !parent.records.some(r => r.phase === "extract" && r.response?.status === "incomplete" && r.usage.complete)) throw Error("Parent does not have the reviewed extraction-output stop");
  const touched = (await readdir(path.join(source, "samples"), { withFileTypes: true })).map(d => d.name);
  const plan = await readJson<Item[]>(path.join(source, "plan.json"));
  const unrun = wideUnrunQuestions(plan, parent.rows, parent.records, parent.builds, touched);
  if (!unrun.length) throw Error("No untouched wide questions");
  const prompts = await readJson(path.join(source, "prompts.json"));
  if (JSON.stringify(prompts) !== JSON.stringify({ original: READER_INSTRUCTIONS, preference: PREFERENCE_READER_INSTRUCTIONS, evidence: EVIDENCE_SELECTION_INSTRUCTIONS, extraction: FACT_EXTRACTION_INSTRUCTIONS, retrieval: STRATEGY,
    reasoning: "high", answerOutput: 32768, selectionOutput: 4096, extractionOutput: 4096, judgeOutput: 16, bodyChars: 8000 })) throw Error("Continuation prompts changed");
  await mkdir(path.dirname(root), { recursive: true }); await mkdir(root);
  const identity = await memoryIdentity(), files: Record<string, string> = {}, inputs = { ...old.inputs };
  for (const f of ["manifest.json", "manifest-hash.json", "run-state.json", ...Object.keys(old.files)]) {
    const file = path.join(source, f); inputs[file] = digest(await readFile(file));
  }
  for (const dir of ["requests", "results", "build-results", "contexts", "service-pauses"]) {
    for (const file of await jsonFiles(path.join(source, dir))) inputs[file] = digest(await readFile(file));
  }
  // Freeze the untouched schedule before copying grader inputs. Public scores never select it.
  for (const [name, value] of Object.entries({ "unrun-questions.json": unrun, "parent-touched.json": touched, "parent-evidence.json": parent,
    "parent-state.json": state, "authorization.json": { liveAuthorized: true, budget: null, scope: "Only untouched questions from the fixed 100; retain old failed requests and unknown usage; no retry" } })) {
    await writeJson(path.join(root, name), value, true); files[name] = digest(await readFile(path.join(root, name)));
  }
  for (const name of Object.keys(old.files).filter(n => n !== "authorization.json")) {
    await writeJson(path.join(root, name), await readJson(path.join(source, name)), true); files[name] = digest(await readFile(path.join(root, name)));
  }
  const manifest: Manifest = { ...old, identity, files, inputs, continuation: { parentRoot: source, parentIdentity: old.identity, parentStopReason: state.stopReason } };
  await writeJson(path.join(root, "manifest.json"), manifest, true);
  await writeJson(path.join(root, "manifest-hash.json"), { sha256: digest(await readFile(path.join(root, "manifest.json"))) }, true);
  await preflightWide(root);
}

export async function preflightWide(root: string): Promise<void> {
  const m = await verifyWide(root), smoke = await readJson<ReaderCase[]>(path.join(root, "smoke.json"));
  if (JSON.stringify(widePlan(m.questions, smoke)) !== JSON.stringify(await readJson(path.join(root, "plan.json")))) throw Error("Wide plan changed");
  if (m.continuation) {
    const parent = await readJson<Awaited<ReturnType<typeof wideEvidence>>>(path.join(root, "parent-evidence.json"));
    const touched = await readJson<string[]>(path.join(root, "parent-touched.json"));
    if (JSON.stringify(wideUnrunQuestions(await readJson(path.join(root, "plan.json")), parent.rows, parent.records, parent.builds, touched)) !== JSON.stringify(await readJson(path.join(root, "unrun-questions.json")))) throw Error("Wide continuation plan changed");
  }
  if (await optionalJson(path.join(root, "started.json")) || (await Promise.all(["requests", "results", "samples", "contexts", "build-results"].map(d => jsonFiles(path.join(root, d))))).some(files => files.length)) throw Error("Wide output exists; no implicit resume");
  const receipt = { manifestHash: digest(await readFile(path.join(root, "manifest.json"))) };
  const previous = await optionalJson(path.join(root, "preflight.json"));
  if (previous && JSON.stringify(previous) !== JSON.stringify(receipt)) throw Error("Wide preflight changed");
  if (!previous) await writeJson(path.join(root, "preflight.json"), receipt, true);
  const scheduled = m.continuation ? (await readJson<string[]>(path.join(root, "unrun-questions.json"))).length : 100;
  console.log(JSON.stringify({ preflight: true, questions: 100, publicAnswers: 300, smokeAnswers: 30, reusedStores: m.reusedIds.length, newStores: 100 - m.reusedIds.length, scheduledQuestions: scheduled, scheduledPublicAnswers: scheduled * 3, scheduledSmokeAnswers: m.continuation ? 0 : 30, budget: null }));
}

export async function runWide(root: string): Promise<void> {
  await preflightWide(root); const m = await verifyWide(root);
  await writeJson(path.join(root, "started.json"), { at: new Date().toISOString(), budget: null }, true);
  const { ModelRegistry } = await import("../storage/model-registry.js"), { SystemAuthStorage } = await import("../storage/auth-storage.js");
  const model = (await new ModelRegistry({ authStorage: new SystemAuthStorage() }).resolveAll()).available.find(v => v.id === m.model.modelId && v.model_name === m.model.rawModelId && v.base_url.replace(/\/+$/u, "") === m.model.endpoint);
  if (!model) throw Error("Frozen Go registration unavailable");
  const { createProviderRuntime } = await import("../providers/openai-compatible.js");
  const provider = createProviderRuntime(model.base_url, model.api_key, { reasoningEffort: "high", maxOutputTokens: 32768 }, model.model_name, "deepseek");
  const campaign: MemoryRequestGate = new MemoryRequestGate(path.join(root, "requests"), 2, { onStop: () => admission.stop() });
  const budget = new RecallBudget(null);
  const admission = memoryServiceAdmission(root, () => campaign.stopReason, error => campaign.failStorage(error));
  const cancel = () => { campaign.stop("cancelled"); admission.stop(); }; process.once("SIGINT", cancel); process.once("SIGTERM", cancel);
  const histories = await readJson<Record<string, MemoryQuestion["history"]>>(path.join(root, "histories.json"));
  const reused = new Map((await readJson<ReaderCase[]>(path.join(root, "reused-cases.json"))).map(c => [c.question.id, c]));
  const smoke = await readJson<ReaderCase[]>(path.join(root, "smoke.json")), plan = await readJson<Item[]>(path.join(root, "plan.json"));
  const templates = await readJson<string[]>(path.join(root, "judge-templates.json"));
  let local: Awaited<ReturnType<typeof loadLocalEncoder>> | undefined;
  const save = async (item: Item, row: Result) => {
    try { await writeJson(path.join(root, "results", `${digest(item.key)}.json`), row, true); } catch (error) { campaign.failStorage(error); throw error; }
    console.log(JSON.stringify({ key: item.key, status: row.status, correct: row.correct, knownTokens: budget.spent, stopReason: campaign.stopReason ?? null }));
  };
  const reader = async (item: Item, q: Metadata, context: ReaderCase["context"], gate: MemoryRequestGate, verifyContext: () => Promise<unknown>) => {
    const row: Result = { ...item, status: "failed", correct: null }, start = performance.now();
    const client = (phase: "answer" | "judge" | "evidence"): ResponsesClientLike => ({ responses: { create: (params, options) => recallRequest(gate, provider, budget, item.key, phase, params, options, verifyContext) } });
    try {
      const result = await readWithMemory({ question: q.question, date: q.date, text: context.text, ids: context.ids }, item.profile, READER_INSTRUCTIONS, model.model_name, client, campaign.controller.signal, verifyContext);
      row.hypothesis = result.answer; if (result.evidenceIds) row.evidenceIds = result.evidenceIds;
      const reference = (await readJson<MemoryReference[]>(path.join(root, "references.json"))).find(r => r.id === q.id);
      if (!reference) throw Error("Missing grader reference");
      const judged = await client("judge").responses.create({ model: model.model_name, store: false, input: judgePrompt(templates, q as MemoryQuestion, reference.answer, row.hypothesis), reasoning: { effort: "none" }, max_output_tokens: 16 }, { signal: campaign.controller.signal, maxRetries: 0, timeout: 30000 });
      assertCompletedModelResponse(judged, "doctor"); row.correct = parseJudgeLabel(judged.output_text); row.status = "completed";
      if (item.smoke && !row.correct) campaign.stop("smoke_failed");
    } catch (error) {
      row.failure = error instanceof Error ? error.name : "unknown";
      if (item.smoke) campaign.stop("smoke_failed");
      else if (!gate.serviceStopped && !campaign.stopReason && !(error instanceof Error && ["ModelResponseError", "InvalidMemoryJudgeLabelError"].includes(error.name))) campaign.stop("reader_runtime_error");
    }
    row.durationMs = performance.now() - start; await save(item, row);
  };
  try {
    local = await loadLocalEncoder(m.encoder.directory);
    if (local.identity !== m.encoder.identity) throw Error("Loaded encoder identity changed");
    for (const item of plan.filter(i => i.smoke && !m.continuation)) {
      if (campaign.stopReason) break;
      const c = smoke.find(c => c.question.id === item.questionId)!;
      await reader(item, c.question, c.context, campaign, () => verifyWide(root));
    }
    const unrun = m.continuation ? await readJson<string[]>(path.join(root, "unrun-questions.json")) : m.questions.map(q => q.id);
    const scheduled = m.questions.filter(q => unrun.includes(q.id)); let cursor = 0;
    const worker = async () => {
      while (cursor < scheduled.length && !campaign.stopReason) {
        const q = scheduled[cursor++]!, sample = path.join(root, "samples", q.id), started = performance.now();
        const build: BuildResult = { questionId: q.id, reused: reused.has(q.id), status: "failed", totalSessions: histories[q.id]!.length, durationMs: 0 };
        const gate = memorySampleGate(path.join(root, "requests"), `build:${q.id}`, campaign, admission);
        let context: ReaderCase["context"] | undefined;
        try {
          await verifyWide(root);
          if (reused.has(q.id)) { const c = reused.get(q.id)!; context = c.context; build.facts = c.facts.length; build.completedSessions = build.totalSessions; }
          else {
            let index = 0;
            const client: ResponsesClientLike = { responses: { create: async (params, options) => {
              const response = await recallRequest(gate, provider, budget, `build:${q.id}:${index++}`, "extract", params, options, () => verifyWide(root));
              assertWideExtractionResponse(response); return response;
            } } };
            const adapter = createFactMemoryAdapter(sample, model.model_name, client, `wide:${q.id}`);
            try { await adapter.build(histories[q.id]!, campaign.controller.signal); } finally { await adapter.dispose(); }
            const storeBeforeEncoding = await wideStoreHash(path.join(sample, "store"));
            const { next, facts } = await completedWideFacts(sample, build.totalSessions);
            build.completedSessions = next; build.facts = facts.length;
            context = await semanticRecallContext(facts, q.question, new Date(), STRATEGY, local!);
            if (await wideStoreHash(path.join(sample, "store")) !== storeBeforeEncoding) throw Error("Memory changed during encoding");
            validateReaderContext({ question: q, facts, context });
          }
          await writeJson(path.join(root, "contexts", `${q.id}.json`), context, true); build.status = "completed";
        } catch (error) {
          build.failure = error instanceof Error ? error.name : "unknown";
          if (error instanceof EvidenceStorageError || error && typeof error === "object" && "code" in error && /^E[A-Z]+$/u.test(String(error.code))) campaign.failStorage(error);
          else if (!gate.serviceStopped && !campaign.stopReason && !(error instanceof WideExtractionResponseError) && !(error instanceof Error && error.name === "MemoryExtractionError")) campaign.stop("build_or_encoding_failed");
        }
        build.durationMs = performance.now() - started;
        try { await writeJson(path.join(root, "build-results", `${q.id}.json`), build, true); } catch (error) { campaign.failStorage(error); throw error; }
        console.log(JSON.stringify({ build: q.id, ...build, knownTokens: budget.spent, stopReason: campaign.stopReason ?? null }));
        if (!context || build.status !== "completed") {
          for (const item of plan.filter(i => !i.smoke && i.questionId === q.id)) await save(item, { ...item, status: "failed", correct: null, failure: "fact_build_failed" });
          continue;
        }
        const contextFile = path.join(root, "contexts", `${q.id}.json`), contextHash = digest(await readFile(contextFile));
        const storeHash = await wideStoreHash(path.join(sample, "store"));
        const verifyContext = async () => {
          await verifyWide(root);
          if (digest(await readFile(contextFile)) !== contextHash || await wideStoreHash(path.join(sample, "store")) !== storeHash) throw Error("Question context or memory eligibility changed");
        };
        for (const item of plan.filter(i => !i.smoke && i.questionId === q.id)) {
          if (campaign.stopReason) break;
          await reader(item, q, context, memorySampleGate(path.join(root, "requests"), item.key, campaign, admission), verifyContext);
        }
      }
    };
    const outcomes = await Promise.allSettled([worker(), worker()]);
    if (outcomes.some(r => r.status === "rejected")) campaign.stop("worker_or_storage_failed");
  } catch (error) {
    campaign.stop(error instanceof EvidenceStorageError ? "storage_failed" : "wide_runtime_failed"); throw error;
  } finally {
    await admission.close().catch(() => campaign.stop("unresolved_requests"));
    await local?.dispose().catch(() => campaign.stop("cleanup_failed"));
    await provider.dispose?.().catch(() => campaign.stop("cleanup_failed"));
    process.removeListener("SIGINT", cancel); process.removeListener("SIGTERM", cancel);
    await verifyWide(root).catch(() => campaign.stop("identity_changed"));
    await writeJson(path.join(root, "run-state.json"), { stoppedAt: new Date().toISOString(), stopReason: campaign.stopReason ?? null, peak: Math.max(campaign.peak, admission.peak), knownTokens: budget.spent }, true);
    await reportWide(root);
  }
}

export async function reportWide(root: string) {
  const m = await verifyWide(root, false), plan = await readJson<Item[]>(path.join(root, "plan.json"));
  const evidence = await wideEvidence(root, m), saved = evidence.rows;
  if (new Set(saved.map(r => r.key)).size !== saved.length || saved.some(r => !plan.some(i => i.key === r.key && i.questionId === r.questionId && i.profile === r.profile && i.smoke === r.smoke))) throw Error("Wide result identity differs");
  const rows = plan.map(p => saved.find(r => r.key === p.key) ?? { ...p, status: "skipped" as const, correct: null });
  const records = evidence.records;
  if (new Set(records.map(r => r.key)).size !== records.length) throw Error("Duplicate wide requests");
  const usage = (rs: MemoryRequestRecord[]) => ({ requests: rs.length, input: rs.reduce((n, r) => n + r.usage.inputTokens, 0), output: rs.reduce((n, r) => n + r.usage.outputTokens, 0), unknown: rs.filter(r => !r.usage.complete).length, pending: rs.filter(r => r.state !== "settled" || r.openRequests).length });
  const groups = PROFILES.map(profile => ({ profile, splits: ["all", "new-89", "reused-11"].map(split => {
    const rr = rows.filter(r => !r.smoke && r.profile === profile && (split === "all" || m.reusedIds.includes(r.questionId) === (split === "reused-11")));
    return { split, planned: rr.length, completed: rr.filter(r => r.status === "completed").length, correct: rr.filter(r => r.correct === true).length, failed: rr.filter(r => r.status === "failed").length, skipped: rr.filter(r => r.status === "skipped").length };
  }) }));
  const byType = QUESTION_TYPES.map(type => ({ type, profiles: PROFILES.map(profile => {
    const rr = rows.filter(r => !r.smoke && r.profile === profile && m.questions.find(q => q.id === r.questionId)?.type === type);
    return { profile, planned: rr.length, correct: rr.filter(r => r.correct === true).length, completed: rr.filter(r => r.status === "completed").length, failed: rr.filter(r => r.status === "failed").length, skipped: rr.filter(r => r.status === "skipped").length };
  }) }));
  const paired = PROFILES.slice(1).map(profile => {
    const pairs = rows.filter(r => !r.smoke && r.profile === "original").map(a => ({ a, b: rows.find(b => b.key === `qa:${a.questionId}:${profile}`)! }));
    const both = pairs.filter(p => p.a.status === "completed" && p.b.status === "completed");
    return { profile, bothCompleted: both.length, gains: both.filter(p => !p.a.correct && p.b.correct).map(p => p.a.questionId), regressions: both.filter(p => p.a.correct && !p.b.correct).map(p => p.a.questionId), incompletePairs: pairs.length - both.length };
  });
  const state = await optionalJson<{ stopReason: string | null; peak: number }>(path.join(root, "run-state.json"));
  const allUsage = usage(records), meteringComplete = wideBillingComplete(rows, records);
  const complete = !!state && !state.stopReason && rows.every(r => r.status === "completed") && meteringComplete;
  const builds = evidence.builds;
  if (new Set(builds.map(b => b.questionId)).size !== builds.length) throw Error("Duplicate wide builds");
  const ownRecords = await Promise.all((await jsonFiles(path.join(root, "requests"))).map(f => readJson<MemoryRequestRecord>(f)));
  const result = { identity: m.identity, reusedFactSnapshot: m.reusedFactSnapshot, budget: m.budget, servicePolicy: m.servicePolicy, groups, byType, paired, rows, builds, usage: allUsage,
    phases: Object.fromEntries(["extract", "evidence", "answer", "judge"].map(phase => [phase, usage(records.filter(r => r.phase === phase))])),
    smokeCorrect: rows.filter(r => r.smoke && r.correct).length, smokePlanned: 30, distinctQuestionsAttempted: new Set(rows.filter(r => !r.smoke && r.status !== "skipped").map(r => r.questionId)).size,
    scheduleSettled: !!state && !state.stopReason && rows.every(r => r.status !== "skipped"), complete, meteringComplete, stopReason: state?.stopReason ?? null, peak: state?.peak ?? 0,
    servicePauses: evidence.pauses, ownUsage: usage(ownRecords), inheritedUsage: usage(records.filter(r => !ownRecords.some(o => o.key === r.key))),
    continuation: m.continuation ?? null,
    priorStudiedIds: m.priorStudiedIds.filter(id => m.questions.some(q => q.id === id)), partialExcluded: m.partialExcluded, humanReviewed: false, formalIntervals: null, adoptionEligible: false };
  const reportRoot = path.join(root, `report-${randomUUID()}`); await mkdir(reportRoot); await writeJson(path.join(reportRoot, "report.json"), result, true);
  console.log(JSON.stringify({ reportRoot, ...result, rows: undefined, builds: undefined })); return result;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, root, preparation, source, encoder] = process.argv.slice(2);
  if (!root || !path.isAbsolute(root)) throw Error("Supply a new absolute wide evidence root");
  if (command === "prepare" && preparation && source && encoder) await prepareWide(root, path.resolve(preparation), path.resolve(source), path.resolve(encoder));
  else if (command === "prepare-unrun" && preparation && !source && !encoder) await prepareWideUnrun(root, path.resolve(preparation));
  else if (command === "preflight") await preflightWide(root);
  else if (command === "run" && preparation === "--live") await runWide(root);
  else if (command === "report") await reportWide(root);
  else throw Error("Use prepare <new-root> <preparation-root> <reader-source> <BGE-assets>, prepare-unrun <new-root> <settled-wide-source>, preflight <root>, run <root> --live, or report <root>");
}
