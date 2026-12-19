import path from 'node:path';
import { readdir, open } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { repo, hashFile, sha, optionalJson, readJson, writeJson } from './memory-suite-io.mjs';
import { verifySuite, dependencyStatus } from './memory-suite.mjs';
import { MemoryRequestGate } from '../../src/benchmark/memory-evidence.ts';
import { createCampaignMemoryAdapter } from '../../src/benchmark/memory-campaign-facts.ts';
import { answerMemoryQuestion } from '../../src/benchmark/memory-adapters.ts';
import { bm25History, judgePrompt, parseJudgeLabel } from '../../src/benchmark/memory-data.ts';
import { assertCompletedModelResponse } from '../../src/providers/capabilities.ts';
import { createProviderRuntime } from '../../src/providers/openai-compatible.ts';

export async function runBatch(root, key, testing = {}) {
  const verify = testing.verify ?? verifySuite;
  const m = await verify(root);
  if (!testing.provider && await dependencyStatus(m.after) !== 'ready') throw Error('dependency_not_ready');
  const job = m.jobs.find(j => j.key === key);
  if (!job) throw Error('unknown_batch');
  const b = m.benchmarks.find(b => b.id === job.benchmark);
  const g = b.groups.find(g => g.key === job.group);
  const base = path.join(root, 'benchmarks', b.id), dir = path.join(root, 'batches', key);
  const input = path.join(base, 'inputs', g.key + '.json'), refsFile = path.join(base, 'grader', g.key + '.json');
  if (await hashFile(input) !== g.dataHash || await hashFile(refsFile) !== g.referencesHash) throw Error('dataset_identity_changed');
  const group = await readJson(input), references = await readJson(refsFile);
  const questions = group.questions.slice(job.offset, job.offset + job.count);
  if (questions.length !== job.count) throw Error('batch_coverage_changed');
  const gate = new MemoryRequestGate(path.join(dir, 'requests'), m.concurrency);
  await gate.validateRecovery();
  if (await optionalJson(path.join(dir, 'result.json'))) throw Error('batch_already_settled');
  await writeJson(path.join(dir, 'process.json'), { pid: process.pid, at: new Date().toISOString(), key });
  const cancel = () => gate.stop('cancelled');
  process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
  let controlChecking = false, identityChecking = false, identityCheck;
  const controlTimer = setInterval(async () => {
    if (controlChecking) return; controlChecking = true;
    try {
      if (await optionalJson(path.join(dir, 'cancel.request'))) cancel();
      await writeJson(path.join(dir, 'heartbeat.json'), { pid: process.pid, at: new Date().toISOString(), stopReason: gate.stopReason ?? null });
    } catch { gate.stop('storage_failed'); } finally { controlChecking = false; }
  }, 1000);
  const identityTimer = setInterval(() => {
    if (identityChecking) return; identityChecking = true;
    identityCheck = verify(root).catch(() => gate.stop('identity_changed')).finally(() => { identityChecking = false; });
  }, 30000);
  let provider, failure, scored = [], rows = [];
  const assertGate = () => { if (gate.stopReason) throw Error(gate.stopReason); };
  try {
    assertGate();
    const { ModelRegistry } = await import('../../src/storage/model-registry.ts');
    const { SystemAuthStorage } = await import('../../src/storage/auth-storage.ts');
    const model = testing.provider ? { model_name: 'offline-fixture' } : (await new ModelRegistry({ authStorage: new SystemAuthStorage() }).resolveAll()).available.find(v => v.id === m.model.modelId && v.model_name === m.model.rawModelId && v.base_url.replace(/\/+$/u, '') === m.model.endpoint);
    if (!model) throw Error('model_registration_changed');
    provider = testing.provider ?? createProviderRuntime(model.base_url, model.api_key, { reasoningEffort: 'high', maxOutputTokens: 32768 }, model.model_name, 'deepseek');
    const templates = await readJson(path.join(root, 'judge-templates.json'));
    const storeRoot = path.join(base, 'stores', g.key);
    const adapter = createCampaignMemoryAdapter('facts', 'learned-memory', storeRoot, model.model_name, provider, gate, g.key);
    try {
      for (const cutoff of new Set(questions.map(q => q.cutoff))) {
        const cohort = questions.filter(q => q.cutoff === cutoff);
        const tasks = cohort.flatMap(q => [1,2,3].flatMap(repetition => m.arms.map((_, i) => {
          const arm = m.arms[(i + repetition - 1) % m.arms.length];
          return { q, repetition, arm, key: sha(`${q.id}:${repetition}:${arm}`) };
        })));
        const pending = [];
        for (const t of tasks) {
          const saved = await optionalJson(path.join(dir, 'answers', t.key + '.json'));
          if (saved) { if (saved.questionId !== t.q.id || saved.arm !== t.arm || saved.repetition !== t.repetition) throw Error('answer_identity_changed'); rows.push(saved); }
          else pending.push(t);
        }
        if (!pending.length) continue;
        const checkpoint = await optionalJson(path.join(storeRoot, 'fact-build.json'));
        if (checkpoint?.next > cutoff) throw Error('future_history_leakage_blocked');
        const history = group.history.slice(0, cutoff);
        await adapter.build(history, gate.controller.signal);
        assertGate();
        let cursor = 0;
        const worker = async () => {
          while (cursor < pending.length && !gate.stopReason) {
            const t = pending[cursor++], { q, arm, repetition } = t;
            const retrieval = arm === 'no-memory' ? { text: '', sources: [] } : arm === 'bm25-history' ? bm25History(history, q.question) : await adapter.retrieve(q.question);
            const answerClient = gate.client(provider, t.key + ':answer', 'answer');
            const hypothesis = await answerMemoryQuestion(answerClient, model.model_name, q.question, q.date, retrieval.text, gate.controller.signal);
            assertGate();
            const reference = references[q.id];
            let score;
            if (reference.metric === 'longmemeval-ds-judge') {
              const answer = Array.isArray(reference.answer) ? reference.answer.flat(Infinity).join('; ') : reference.answer;
              const response = await gate.request(provider, t.key + ':judge', 'judge', { model: model.model_name, store: false,
                input: judgePrompt(templates, { ...q, id: q.judgeId ?? q.id }, answer, hypothesis), reasoning: { effort: 'none' }, max_output_tokens: 16 },
                { signal: gate.controller.signal, timeout: 30000 });
              assertGate(); assertCompletedModelResponse(response, 'doctor'); score = Number(parseJudgeLabel(response.output_text));
            }
            const row = { key: t.key, questionId: q.id, type: q.type, arm, repetition, cutoff, hypothesis, retrieval, metric: reference.metric, ...(score === undefined ? {} : { score }) };
            await writeJson(path.join(dir, 'answers', t.key + '.json'), row, true);
            rows.push(row);
            console.log(JSON.stringify({ at: new Date().toISOString(), batch: key, questionId: q.id, arm, repetition, answered: rows.length, planned: job.count * 9 }));
          }
        };
        const guardedWorker = () => worker().catch(error => { gate.stop('worker_failed'); throw error; });
        const results = await Promise.allSettled([guardedWorker(), guardedWorker()]);
        if (results.some(r => r.status === 'rejected')) { gate.stop('worker_failed'); throw Error('worker_failed'); }
        assertGate();
      }
    } finally { await adapter.dispose(); }
    if (rows.length !== job.count * 9) throw Error('missing_answers');
    const offline = rows.filter(r => r.score === undefined);
    const scoringFile = path.join(dir, 'score-input.json'), scoresFile = path.join(dir, 'offline-scores.json');
    if (offline.length && !await optionalJson(scoresFile)) {
      const entities = b.adapter === 'memoryagentbench' ? path.join(base, 'raw/entity2id.json') : undefined;
      if (entities && await hashFile(entities) !== b.assets.find(a => a.name === 'entity2id.json').sha256) throw Error('entities_changed');
      await writeJson(scoringFile, { output: scoresFile, entities, rows: offline.map(r => ({ key: r.key, prediction: r.hypothesis, reference: references[r.questionId] })) });
      const log = await open(path.join(dir, 'score.log'), 'a');
      try {
        const child = spawn(m.python, [path.join(repo, 'scripts/benchmark/memory-suite-data.py'), 'score', scoringFile], { cwd: repo, windowsHide: true, stdio: ['ignore', log.fd, log.fd] });
        const timer = setTimeout(() => child.kill(), 60000);
        try { if (await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); }) !== 0) throw Error('offline_scoring_failed'); }
        finally { clearTimeout(timer); }
      } finally { await log.close(); }
    }
    const offlineScores = new Map((offline.length ? await readJson(scoresFile) : []).map(r => [r.key, r]));
    scored = rows.map(r => ({ key: r.key, questionId: r.questionId, type: r.type, arm: r.arm, repetition: r.repetition, metric: r.metric, score: r.score ?? offlineScores.get(r.key)?.score }));
    if (scored.some(r => !Number.isFinite(r.score) || r.score < 0 || r.score > 1)) throw Error('invalid_scores');
    assertGate(); await verify(root);
    await writeJson(path.join(dir, 'scores.json'), scored, true);
  } catch (error) {
    failure = /^[a-z_]+$/u.test(error.message) ? error.message : error.name;
    gate.stop(failure);
  } finally {
    clearInterval(controlTimer); clearInterval(identityTimer); await identityCheck;
    try { await provider?.dispose?.(); } catch { gate.stop('cleanup_failed'); }
    process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel);
    const requests = [];
    try { for (const file of await readdir(path.join(dir, 'requests'))) if (file.endsWith('.json')) requests.push(await readJson(path.join(dir, 'requests', file))); }
    catch (e) { if (e.code !== 'ENOENT') gate.stop('request_audit_failed'); }
    const unknown = requests.filter(r => r.state !== 'settled' || r.openRequests || !r.usage.complete).length;
    if (unknown) gate.stop('usage_unknown');
    const status = gate.stopReason ? 'failed' : 'completed';
    await writeJson(path.join(dir, 'result.json'), { status, at: new Date().toISOString(), batch: key, benchmark: b.id, rows: rows.length, scored: scored.length,
      failure: gate.stopReason ?? failure ?? null, requests: requests.length, unknown,
      knownTokens: requests.reduce((n,r) => n+r.usage.inputTokens+r.usage.outputTokens, 0) }, true);
    if (status !== 'completed' && !testing.provider) process.exitCode = 1;
  }
  return gate.stopReason ? 'failed' : 'completed';
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv.includes('--live')) throw Error('explicit_live_required');
  await runBatch(path.resolve(process.argv[2]), process.argv[3]).catch(error => {
    console.error(JSON.stringify({ error: error.name, reason: /^[a-z_]+$/u.test(error.message) ? error.message : 'worker_startup_failed' }));
    process.exitCode = 1;
  });
}
