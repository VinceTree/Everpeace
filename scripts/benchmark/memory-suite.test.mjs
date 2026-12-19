import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtemp, readFile } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import { batchPlan, dependencyStatus } from './memory-suite.mjs';
import { runBatch } from './memory-suite-worker.mjs';
import { writeJson, readJson, hashFile } from './memory-suite-io.mjs';

test('batch plan is round robin and preserves all questions and per-history order', () => {
  const plan = batchPlan([{ id:'a', groups:[{ key:'x', questions:52 }] }, { id:'b', groups:[{ key:'y', questions:30 }] }]);
  assert.deepEqual(plan.map(j => [j.benchmark,j.offset,j.count]), [['a',0,25],['b',0,25],['a',25,25],['b',25,5],['a',50,2]]);
  assert.equal(plan.reduce((n,j) => n+j.count,0),82);
});

test('dependency PID and zero exit code cannot masquerade as full coverage', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(),'memory-suite-dependency-'));
  assert.equal(await dependencyStatus(root),'blocked_missing_dependency_process');
  await writeJson(path.join(root,'process.json'),{ pid:process.pid });
  assert.equal(await dependencyStatus(root),'waiting');
  await writeJson(path.join(root,'process-exit.json'),{ exitCode:0 });
  assert.equal(await dependencyStatus(root),'blocked_dependency_failed');
  await writeJson(path.join(root,'run-state.json'),{ stopReason:null });
  await writeJson(path.join(root,'manifest.json'),{ planned:[{key:'missing'}] });
  assert.equal(await dependencyStatus(root),'blocked_dependency_incomplete');
  await writeJson(path.join(root,'samples/missing/result.json'),{status:'completed'});
  await writeJson(path.join(root,'coding/live-result.json'),{stopReason:null});
  await writeJson(path.join(root,'smoke.json'),{passed:true});
  const passed = {result:{status:'passed',usage:{complete:true}}};
  await writeJson(path.join(root,'coding/plan.json'),{continuation:{retained:Array(24).fill(passed)}});
  const { writeFile } = await import('node:fs/promises');
  await writeFile(path.join(root,'coding/results.jsonl'),Array(48).fill(JSON.stringify(passed)).join('\n'));
  assert.equal(await dependencyStatus(root),'ready');
});

async function fixture() {
  const root = await mkdtemp(path.join(os.tmpdir(),'memory-suite-worker-'));
  const base = path.join(root,'benchmarks','synthetic');
  const group = { id:'synthetic', history:[{ id:'one',date:'2026-11-01',messages:[{role:'user',content:'My cat is named Juniper.'}] },
    { id:'two',date:'2026-11-02',messages:[{role:'user',content:'My cat is now named Hazel.'}] }],
    questions:[{id:'early',type:'knowledge-update',question:'Name of my cat?',date:'2026-11-01',cutoff:1},
      {id:'late',type:'knowledge-update',question:'Current cat name?',date:'2026-11-02',cutoff:2}] };
  await writeJson(path.join(base,'inputs/g.json'),group);
  await writeJson(path.join(base,'grader/g.json'),{early:{metric:'longmemeval-ds-judge',answer:'Juniper'},late:{metric:'longmemeval-ds-judge',answer:'Hazel'}});
  await writeJson(path.join(root,'judge-templates.json'),Array(5).fill('Q:{} A:{} H:{}'));
  const manifest = { model:{}, concurrency:2, arms:['no-memory','learned-memory','bm25-history'], jobs:[
    {key:'first',benchmark:'synthetic',group:'g',offset:0,count:1}, {key:'second',benchmark:'synthetic',group:'g',offset:1,count:1}],
    benchmarks:[{id:'synthetic',groups:[{key:'g', dataHash:await hashFile(path.join(base,'inputs/g.json')),referencesHash:await hashFile(path.join(base,'grader/g.json'))}]}] };
  return { root, manifest, base };
}

test('real fact pipeline shares builds across batches while earlier answers cannot see later facts', async () => {
  const {root,manifest} = await fixture();
  let extract = 0, stage = 1, calls = 0;
  const provider = { responses:{ async create(params) {
    calls++;
    let text;
    if (params.max_output_tokens === 4096) {
      extract++;
      const input = JSON.parse(params.input);
      assert.equal(input.captureLessons,false);
      assert.ok(!('question' in input) && !('answer' in input));
      if (stage === 1) assert.ok(!params.input.includes('Hazel'));
      text = JSON.stringify({entries:[],facts:input.messages.map(m => ({statement:m.text,quote:m.text,sourceIndex:m.sourceIndex}))});
    } else if (params.max_output_tokens === 16) text = 'yes';
    else {
      const input = JSON.parse(params.input);
      if (stage === 1) assert.ok(!input.historical_evidence.includes('Hazel'));
      text = stage === 1 ? 'Juniper' : 'Hazel';
    }
    return {id:'fixture',status:'completed',output:[],output_text:text,usage:{input_tokens:4,output_tokens:2,total_tokens:6}};
  } } };
  const testing = { verify:async()=>manifest, provider };
  assert.equal(await runBatch(root,'first',testing),'completed');
  assert.equal(extract,1);
  stage = 2;
  assert.equal(await runBatch(root,'second',testing),'completed');
  assert.equal(extract,2);
  assert.equal(calls,38); // Two builds + 18 answers + 18 judges.
  assert.equal((await readJson(path.join(root,'batches/first/result.json'))).knownTokens,114);
  await assert.rejects(runBatch(root,'second',testing),/already_settled/);
});

test('unknown extraction usage stops before answers and cannot be resumed', async () => {
  const {root,manifest,base} = await fixture();
  let calls = 0;
  const testing = { verify:async()=>manifest, provider:{ responses:{ async create() {
    calls++;
    return {id:'unknown',status:'completed',output:[],output_text:'{"entries":[],"facts":[]}',usage:null};
  } } } };
  assert.equal(await runBatch(root,'first',testing),'failed');
  assert.equal(calls,1);
  assert.equal((await readJson(path.join(root,'batches/first/result.json'))).unknown,1);
  await assert.rejects(readFile(path.join(base,'stores/g/fact-build.json')),/ENOENT/);
  await assert.rejects(runBatch(root,'first',testing),/unknown/);
  assert.equal(calls,1);
});

test('input hash mismatch blocks a batch before provider use', async () => {
  const {root,manifest,base} = await fixture();
  await writeJson(path.join(base,'inputs/g.json'),{});
  await assert.rejects(runBatch(root,'first',{verify:async()=>manifest,provider:{}}),/dataset_identity_changed/);
});
