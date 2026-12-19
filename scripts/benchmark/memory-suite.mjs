import path from 'node:path';
import { mkdir, readFile, rename, writeFile, open, copyFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import lockfile from 'proper-lockfile';
import { repo, sha, hashFile, download, assetsFor, scriptHashes, readJson, optionalJson, writeJson, readLines } from './memory-suite-io.mjs';
import { memoryIdentity } from '../../src/benchmark/memory-campaign.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const stamp = () => new Date().toISOString();
export const alive = pid => { try { process.kill(pid, 0); return true; } catch { return false; } };
export function batchPlan(benchmarks, size = 25) {
  const lists = benchmarks.map(b => b.groups.flatMap(g => Array.from({ length: Math.ceil(g.questions / size) }, (_, i) => ({
    benchmark: b.id, group: g.key, offset: i * size, count: Math.min(size, g.questions - i * size)
  }))));
  const result = [];
  for (let i = 0; lists.some(list => i < list.length); i++) for (const list of lists) if (list[i]) result.push({ ...list[i], key: `batch-${String(result.length + 1).padStart(6, '0')}` });
  return result;
}

// Exit code alone is insufficient: the dependency must cover its whole plan.
export async function dependencyStatus(root) {
  const proc = await optionalJson(path.join(root, 'process.json'));
  const exit = await optionalJson(path.join(root, 'process-exit.json'));
  if (!exit) return proc && alive(proc.pid) ? 'waiting' : 'blocked_missing_dependency_process';
  const state = await optionalJson(path.join(root, 'run-state.json'));
  if (exit.exitCode !== 0 || !state || state.stopReason !== null) return 'blocked_dependency_failed';
  const manifest = await readJson(path.join(root, 'manifest.json'));
  for (const item of manifest.planned) {
    const row = await optionalJson(path.join(root, 'samples', item.key, 'result.json'));
    if (row?.status !== 'completed') return 'blocked_dependency_incomplete';
  }
  const coding = await optionalJson(path.join(root, 'coding/live-result.json'));
  if (!coding || coding.stopReason !== null || !(await readJson(path.join(root, 'smoke.json'))).passed) return 'blocked_dependency_incomplete';
  const plan = await readJson(path.join(root, 'coding/plan.json'));
  const rows = [...plan.continuation?.retained ?? [], ...await readLines(path.join(root, 'coding/results.jsonl'))];
  if (rows.length !== 72 || rows.some(r => !['passed', 'completed'].includes(r.result.status) || !r.result.usage?.complete)) return 'blocked_dependency_incomplete';
  return 'ready';
}

export async function verifySuite(root) {
  const m = await readJson(path.join(root, 'manifest.json'));
  if (sha(JSON.stringify(m)) !== (await readFile(path.join(root, 'manifest.sha256'), 'utf8')).trim()) throw Error('suite_manifest_changed');
  if (JSON.stringify(m.scripts) !== JSON.stringify(await scriptHashes())) throw Error('suite_scripts_changed');
  if (JSON.stringify(m.identity) !== JSON.stringify(await memoryIdentity())) throw Error('candidate_identity_changed');
  if (await hashFile(path.join(root, 'judge-templates.json')) !== m.templatesHash) throw Error('judge_templates_changed');
  if (await hashFile(path.join(m.after, 'manifest.json')) !== m.dependencyManifestHash) throw Error('dependency_manifest_changed');
  if (await hashFile(path.join(m.after, 'preflight.json')) !== m.dependencyPreflightHash) throw Error('dependency_preflight_changed');
  return m;
}

async function command(executable, args, cwd, log, timeoutMs, cancelFile, signal) {
  const handle = await open(log, 'wx');
  let child;
  try {
    child = spawn(executable, args, { cwd, stdio: ['ignore', handle.fd, handle.fd], windowsHide: true, shell: false });
    let timedOut = false, cancelled = false, killTimer;
    const cancel = () => {
      if (cancelled) return;
      cancelled = true;
      if (cancelFile) void writeJson(cancelFile, { at: stamp() }, true).catch(() => {});
      else child.kill();
      killTimer = setTimeout(() => child.kill('SIGKILL'), 30_000);
    };
    const timer = setTimeout(() => { timedOut = true; cancel(); }, timeoutMs);
    signal?.addEventListener('abort', cancel, { once: true });
    if (signal?.aborted) cancel();
    try {
      const code = await new Promise((resolve, reject) => { child.once('error', reject); child.once('close', resolve); });
      if (timedOut || cancelled || code !== 0) throw Error(timedOut ? 'child_timeout' : cancelled ? 'cancelled' : 'child_failed');
    } finally { clearTimeout(timer); clearTimeout(killTimer); signal?.removeEventListener('abort', cancel); }
  } finally { await handle.close(); }
}

async function prepare(root, after, python, cache) {
  await mkdir(path.dirname(root), { recursive: true });
  await mkdir(root); // Never overwrite an attempt, including a partial preparation.
  const initialIdentity = await memoryIdentity();
  const parent = await readJson(path.join(after, 'manifest.json'));
  const preflight = await readJson(path.join(after, 'preflight.json'));
  if (JSON.stringify(initialIdentity) !== JSON.stringify(preflight.identity)) throw Error('dependency_candidate_changed');
  if (parent.memoryPipeline !== 'facts' || parent.config.responsesProfile !== 'deepseek') throw Error('requires_fact_deepseek_baseline');
  const catalog = await readJson(path.join(here, 'memory-suite-catalog.json'));
  const benchmarks = [];
  const scripts = await scriptHashes();
  await writeJson(path.join(root, 'catalog.json'), catalog, true);
  await command(python, ['-m', 'pip', 'freeze'], repo, path.join(root, 'python-packages.txt'), 60000);
  for (const b of catalog.benchmarks) {
    if (b.blocked) { benchmarks.push({ ...b, groups: [], status: 'blocked' }); continue; }
    const directory = path.join(root, 'benchmarks', b.id);
    await mkdir(directory, { recursive: true });
    await writeJson(path.join(root, 'preparation-state.json'), { at: stamp(), benchmark: b.id, phase: 'download' });
    const assets = [];
    for (const a of assetsFor(b)) {
      const file = path.join(directory, 'raw', a.name);
      console.log(JSON.stringify({ at: stamp(), phase: 'download', benchmark: b.id, asset: a.name }));
      const cachedFile = cache ? path.join(cache, 'benchmarks', b.id, 'raw', a.name) : null;
      const cached = cachedFile ? await optionalJson(cachedFile + '.receipt.json') : null;
      let receipt;
      if (cached && cached.url === a.url && await hashFile(cachedFile) === cached.sha256) {
        await mkdir(path.dirname(file), { recursive: true });
        await copyFile(cachedFile, file, constants.COPYFILE_EXCL);
        receipt = { ...cached, sourceCache: cachedFile };
      } else {
        receipt = await download(a.url, file + '.partial', AbortSignal.timeout(3600000));
        await rename(file + '.partial', file);
      }
      assets.push({ name: a.name, ...receipt });
      await writeJson(file + '.receipt.json', receipt, true);
    }
    await writeJson(path.join(root, 'preparation-state.json'), { at: stamp(), benchmark: b.id, phase: 'project' });
    await command(python, [path.join(here, 'memory-suite-data.py'), 'prepare', b.adapter, directory], repo, path.join(directory, 'prepare.log'), 3600000);
    const index = await readJson(path.join(directory, 'index.json'));
    if (!index.questionCount || (b.expectedQuestions && index.questionCount !== b.expectedQuestions)) throw Error('dataset_coverage_changed');
    benchmarks.push({ ...b, ...index, assets, indexHash: await hashFile(path.join(directory, 'index.json')), status: 'ready' });
    console.log(JSON.stringify({ at: stamp(), phase: 'ready', benchmark: b.id, questions: index.questionCount, groups: index.groups.length }));
  }
  const templates = await readJson(path.join(after, 'judge-templates.json'));
  await writeJson(path.join(root, 'judge-templates.json'), templates, true);
  const manifest = {
    schema: 1, createdAt: stamp(), protocol: catalog.protocol, after, python,
    model: parent.config, identity: initialIdentity, scripts,
    pythonPackagesHash: await hashFile(path.join(root, 'python-packages.txt')),
    dependencyManifestHash: await hashFile(path.join(after, 'manifest.json')),
    dependencyPreflightHash: await hashFile(path.join(after, 'preflight.json')),
    historicalLineage: (await optionalJson(path.join(after, 'continuation.json')))?.historical ?? null,
    templatesHash: await hashFile(path.join(root, 'judge-templates.json')),
    tokenBudget: null, repetitions: 3, concurrency: 2, batchQuestions: 25,
    batchTimeoutMs: 24 * 3600000, arms: ['no-memory', 'learned-memory', 'bm25-history'],
    benchmarks, jobs: batchPlan(benchmarks),
    caveats: ['One shared chronological build; repetitions measure reader variability, not extraction variability.',
      'LoCoMo is text plus supplied captions QA only.',
      'MAB uses lossless 12000-character chunks and concise adapted prompts; diagnostic protocol, not leaderboard reproduction.',
      'MAB summarization uses token F1, not the official LLM summary metric; recommendation uses strict title Recall@5, not upstream fuzzy title matching.',
      'Undated PersonaMem/MAB records use explicitly marked synthetic ordinal timestamps; these are not calendar event dates.',
      'LongMemEval judges use DeepSeek; do not equate with original paper judge scores.']
  };
  if (JSON.stringify(scripts) !== JSON.stringify(await scriptHashes()) || JSON.stringify(initialIdentity) !== JSON.stringify(await memoryIdentity())) throw Error('identity_changed_during_prepare');
  await writeJson(path.join(root, 'manifest.json'), manifest, true);
  await writeFile(path.join(root, 'manifest.sha256'), sha(JSON.stringify(manifest)), { flag: 'wx' });
  await writeJson(path.join(root, 'state.json'), { phase: 'prepared', at: stamp(), jobs: manifest.jobs.length });
  console.log(JSON.stringify({ prepared: true, jobs: manifest.jobs.length, questions: benchmarks.reduce((n,b) => n + (b.questionCount ?? 0), 0) }));
}

async function run(root) {
  const controller = new AbortController();
  const release = await lockfile.lock(root, { stale: 60000, update: 10000, retries: 0, onCompromised: () => controller.abort() });
  const cancel = () => controller.abort();
  process.once('SIGINT', cancel); process.once('SIGTERM', cancel);
  let checking = false;
  const timer = setInterval(async () => {
    if (checking) return; checking = true;
    try { if (await optionalJson(path.join(root, 'cancel.request'))) cancel(); }
    catch { cancel(); } finally { checking = false; }
  }, 1000);
  const launch = stamp().replaceAll(/[:.]/gu, '-');
  let phase = 'starting', current;
  const state = async extra => writeJson(path.join(root, 'state.json'), { at: stamp(), pid: process.pid, launch, phase, current, ...extra });
  try {
    const old = await optionalJson(path.join(root, 'state.json'));
    if (old?.phase === 'failed') throw Error('failed_attempt_requires_new_reviewed_suite');
    const m = await verifySuite(root);
    await writeJson(path.join(root, 'launches', launch + '.json'), { pid: process.pid, startedAt: stamp(), manifestHash: sha(JSON.stringify(m)) }, true);
    // Downloads are finished; no model credential is read while waiting.
    for (;;) {
      controller.signal.throwIfAborted();
      if (await optionalJson(path.join(root, 'pause.request'))) { phase = 'paused'; await state(); return; }
      const dependency = await dependencyStatus(m.after);
      if (dependency === 'ready') break;
      if (dependency !== 'waiting') throw Error(dependency);
      phase = 'waiting_dependency'; await state({ dependency: m.after });
      await delay(15000, undefined, { signal: controller.signal });
    }
    for (const job of m.jobs) {
      controller.signal.throwIfAborted();
      if (await optionalJson(path.join(root, 'pause.request'))) { phase = 'paused'; await state(); return; }
      current = job.key;
      const result = await optionalJson(path.join(root, 'batches', job.key, 'result.json'));
      if (result) { if (result.status !== 'completed') throw Error('failed_batch_no_auto_retry'); continue; }
      await verifySuite(root);
      const dir = path.join(root, 'batches', job.key);
      const existing = await optionalJson(path.join(dir, 'process.json'));
      if (existing && alive(existing.pid)) throw Error('batch_process_still_alive');
      phase = 'running'; await state({ benchmark: job.benchmark });
      await mkdir(dir, { recursive: true });
      await command(process.execPath, ['--import','tsx',path.join(here, 'memory-suite-worker.mjs'),root,job.key,'--live'], repo,
        path.join(dir, 'worker-' + launch + '.log'), m.batchTimeoutMs, path.join(dir, 'cancel.request'), controller.signal);
      const completed = await readJson(path.join(dir, 'result.json'));
      if (completed.status !== 'completed' || completed.rows !== job.count * m.arms.length * m.repetitions) throw Error('batch_incomplete');
    }
    phase = m.benchmarks.some(b => b.blocked) ? 'completed_ready_benchmarks_with_blockers' : 'completed';
    await state();
  } catch (error) {
    phase = controller.signal.aborted ? 'cancelled' : 'failed';
    await state({ failure: error.name, reason: /^[a-z_]+$/u.test(error.message) ? error.message : 'see_batch_evidence' });
    process.exitCode = 1;
  } finally {
    clearInterval(timer); process.removeListener('SIGINT', cancel); process.removeListener('SIGTERM', cancel);
    await writeJson(path.join(root, 'launches', launch + '.exit.json'), { pid: process.pid, endedAt: stamp(), phase }, true);
    await release();
  }
}

async function status(root) {
  const m = await optionalJson(path.join(root, 'manifest.json'));
  const state = await optionalJson(path.join(root, 'state.json'));
  const completed = [];
  if (m) for (const j of m.jobs) { const r = await optionalJson(path.join(root, 'batches', j.key, 'result.json')); if (r) completed.push(r); }
  const reports = [];
  if (m) for (const b of m.benchmarks) {
    const rows = [];
    for (const j of m.jobs.filter(j => j.benchmark === b.id)) {
      if (completed.some(r => r.batch === j.key && r.status === 'completed')) rows.push(...await readJson(path.join(root, 'batches', j.key, 'scores.json')));
    }
    reports.push({ benchmark: b.id, questions: b.questionCount ?? null, status: b.status, blocker: b.blocked,
      scored: rows.length, metrics: Object.fromEntries([...new Set(rows.map(r => `${r.arm}/${r.metric}`))].map(key => { const subset = rows.filter(r => `${r.arm}/${r.metric}` === key); return [key, { n: subset.length, mean: subset.reduce((n,r) => n+r.score,0)/subset.length }]; })) });
  }
  console.log(JSON.stringify({ at: stamp(), state, alive: !!state?.pid && alive(state.pid), preparation: await optionalJson(path.join(root, 'preparation-state.json')),
    activeHeartbeat: state?.current ? await optionalJson(path.join(root, 'batches', state.current, 'heartbeat.json')) : null,
    plannedBatches: m?.jobs.length ?? null, completedBatches: completed.filter(r => r.status === 'completed').length,
    failedBatches: completed.filter(r => r.status !== 'completed').length, knownTokens: completed.reduce((n,r) => n + (r.knownTokens ?? 0), 0), reports }, null, 2));
}

async function main() {
  const [action, target, after, python, cache] = process.argv.slice(2);
  if (!target) throw Error('Usage: run-memory-suite.sh prepare ROOT AFTER PYTHON | run/resume ROOT --live | status/pause/stop ROOT');
  const root = path.resolve(target);
  if (action === 'prepare' && after && python) await prepare(root, path.resolve(after), path.resolve(python), cache ? path.resolve(cache) : undefined);
  else if (action === 'run' && after === '--live') await run(root);
  else if (action === 'resume' && after === '--live') {
    const state = await readJson(path.join(root, 'state.json'));
    if (state.phase !== 'paused' || alive(state.pid)) throw Error('resume_requires_exited_paused_runner');
    await rename(path.join(root, 'pause.request'), path.join(root, 'launches', 'pause-' + Date.now() + '.json'));
    await run(root);
  }
  else if (action === 'status') await status(root);
  else if (action === 'pause') await writeJson(path.join(root, 'pause.request'), { at: stamp() }, true);
  else if (action === 'stop') await writeJson(path.join(root, 'cancel.request'), { at: stamp() }, true);
  else throw Error('invalid_command');
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main().catch(error => {
  console.error(JSON.stringify({ error: error.name, reason: /^[a-z_]+$/u.test(error.message) ? error.message : 'command_failed' })); process.exitCode = 1;
});
