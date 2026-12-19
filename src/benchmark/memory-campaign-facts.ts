import path from "node:path";
import type { ResponsesClientLike } from "../agent/model-protocol.js";
import { assertCompletedModelResponse } from "../providers/capabilities.js";
import { createFactMemoryAdapter, createMemoryAdapter, answerMemoryQuestion } from "./memory-adapters.js";
import { judgePrompt, parseJudgeLabel, type MemoryArm, type HistorySession } from "./memory-data.js";
import { EvidenceFailure, MemoryRequestGate, optionalJson, readJson, writeJson } from "./memory-evidence.js";

export type MemoryPipeline = "lessons" | "facts";

/** Missing means the historical lessons protocol, never the current facts protocol. */
export function memoryPipeline(value: unknown): MemoryPipeline {
  if (value === undefined || value === "lessons") return "lessons";
  if (value === "facts") return "facts";
  throw new EvidenceFailure("Unsupported memory pipeline");
}

export function createCampaignMemoryAdapter(pipeline: MemoryPipeline, arm: MemoryArm, directory: string,
  model: string, client: ResponsesClientLike, gate: MemoryRequestGate, namespace: string) {
  if (pipeline !== "facts" || arm !== "learned-memory") return createMemoryAdapter(arm, directory, model, client, gate, namespace);
  return createFactMemoryAdapter(directory, model, client, namespace, sessionIndex => {
    // Checkpoints skip completed sessions. Keep each remaining session's request
    // numbering independent so resume cannot reuse the first session's response.
    const sessionClient = gate.client(client, `${namespace}:extract:${sessionIndex}`, "extract");
    return { responses: { async create(params, options) {
      const response = await sessionClient.responses.create(params, options);
      // Usage is durable before return; unknown usage must not commit facts.
      if (gate.stopReason) throw new EvidenceFailure(gate.stopReason);
      return response;
    } } };
  });
}

interface SmokeTask {
  id: string; question: string; questionDate: string; history: HistorySession[];
  expected: { answer: string | null };
}

/** Exercise remembered details, updates, multi-session recall and abstention. */
export async function smokeFactMemoryCampaign(root: string, client: ResponsesClientLike,
  gate: MemoryRequestGate, model: string, templates: string[]): Promise<void> {
  const fixture = await readJson<{ tasks: SmokeTask[] }>(path.join(root, "inputs/memory-fact-preservation.json"));
  const ids = ["detail-cat-en", "detail-beer", "detail-count", "update-current", "cross-two-counts", "insufficient-no-name"];
  const tasks = ids.map(id => {
    const task = fixture.tasks.find(row => row.id === id);
    if (!task) throw new EvidenceFailure("Missing fact-memory smoke task");
    return task;
  });
  const rows: Array<{ id: string; correct: boolean; hypothesis: string }> = [];
  let cursor = 0;
  const worker = async () => {
    while (cursor < tasks.length && !gate.stopReason) {
      const task = tasks[cursor++]!, key = `smoke-facts-${task.id}`;
      const resultFile = path.join(root, "smoke", task.id, "result.json");
      const saved = await optionalJson<{ id: string; correct: boolean; hypothesis: string }>(resultFile);
      if (saved) {
        if (saved.id !== task.id || saved.correct !== true || typeof saved.hypothesis !== "string") {
          gate.stop("smoke_failed"); throw new EvidenceFailure("Invalid fact-memory smoke checkpoint");
        }
        rows.push(saved); continue;
      }
      const adapter = createCampaignMemoryAdapter("facts", "learned-memory", path.join(root, "smoke", task.id), model, client, gate, key);
      try {
        const history = task.history.map(session => ({ id: session.id, date: session.date,
          messages: session.messages.map(message => ({ role: message.role, content: message.content })) }));
        await adapter.build(history, gate.controller.signal);
        const retrieval = await adapter.retrieve(task.question);
        const hypothesis = await answerMemoryQuestion(gate.client(client, `${key}:answer`, "answer"), model,
          task.question, task.questionDate, retrieval.text, gate.controller.signal);
        const judged = await gate.request(client, `${key}:judge`, "judge", { model, store: false,
          input: judgePrompt(templates, { id: task.expected.answer === null ? `${key}_abs` : key,
            type: "single-session-user", question: task.question },
          task.expected.answer ?? "Not enough information is available to answer.", hypothesis),
          reasoning: { effort: "none" }, max_output_tokens: 16 }, { signal: gate.controller.signal, timeout: 30000 });
        if (gate.stopReason) throw new EvidenceFailure(gate.stopReason);
        assertCompletedModelResponse(judged, "doctor");
        const correct = parseJudgeLabel(judged.output_text);
        rows.push({ id: task.id, correct, hypothesis });
        await writeJson(resultFile, { id: task.id, correct, hypothesis, retrieval }, true);
        if (!correct) gate.stop("smoke_failed");
      } catch (error) {
        gate.stop("smoke_failed");
        throw error;
      } finally { await adapter.dispose(); }
    }
  };
  const settled = await Promise.allSettled([worker(), worker()]);
  if (settled.some(row => row.status === "rejected") || gate.stopReason || rows.length !== ids.length || rows.some(row => !row.correct)) {
    throw new EvidenceFailure("Live fact-memory smoke failed; retain requests and stop");
  }
  await writeJson(path.join(root, "smoke.json"), { memoryPipeline: "facts", rows, peakConcurrentRequests: gate.peak, passed: true }, true);
}
