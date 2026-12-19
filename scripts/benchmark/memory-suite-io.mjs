import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { open, mkdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { withPublicResponse } from '../../src/network/public-http.ts';
export { writeJson, optionalJson, readJson } from '../../src/benchmark/memory-evidence.ts';
export const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const sha = value => createHash('sha256').update(value).digest('hex');
export async function hashFile(file) {
  const h = createHash('sha256');
  for await (const bytes of createReadStream(file)) h.update(bytes);
  return h.digest('hex');
}
export async function download(url, file, signal) {
  await mkdir(path.dirname(file), { recursive: true });
  let current = new URL(url);
  for (let n = 0; n < 10; n++) {
    const next = await withPublicResponse(current, { signal }, {}, async response => {
      if ([301,302,303,307,308].includes(response.status)) {
        const location = response.headers.get('location');
        await response.body?.cancel();
        if (!location) throw Error('download_redirect_without_location');
        return new URL(location, current);
      }
      if (!response.ok || !response.body) throw Error(`download_http_${response.status}`);
      const handle = await open(file, 'wx');
      let size = 0;
      try {
        for await (const bytes of response.body) {
          size += bytes.length;
          if (size > 4 * 1024 ** 3) throw Error('download_size_limit');
          await handle.writeFile(bytes);
        }
        await handle.sync();
      } finally { await handle.close(); }
      return null;
    });
    if (!next) return { url, bytes: (await stat(file)).size, sha256: await hashFile(file) };
    current = next;
  }
  throw Error('download_redirect_limit');
}
export function assetsFor(benchmark) {
  if (benchmark.assets) return benchmark.assets;
  const base = `${benchmark.source}/resolve/${benchmark.revision}`;
  if (benchmark.adapter === 'personamem') return [
    { name:'questions.csv', url:`${base}/questions_${benchmark.size}.csv` },
    { name:'contexts.jsonl', url:`${base}/shared_contexts_${benchmark.size}.jsonl` }
  ];
  if (benchmark.adapter === 'memoryagentbench') return [...benchmark.splits.map(split => ({ name:`${split}.parquet`, url:`${base}/data/${split}-00000-of-00001.parquet` })), { name:'entity2id.json', url:`${base}/entity2id.json` }];
  throw Error('unknown_adapter');
}
export const scriptNames = ['run-memory-suite.sh','memory-suite.mjs','memory-suite-io.mjs','memory-suite-worker.mjs','memory-suite-data.py','memory-suite-catalog.json','memory-suite-requirements.txt'];
export async function scriptHashes() {
  return Object.fromEntries(await Promise.all(scriptNames.map(async name => [name, await hashFile(path.join(repo, 'scripts/benchmark', name))])));
}
export async function readLines(file) {
  return (await readFile(file, 'utf8')).split('\n').filter(Boolean).map(JSON.parse);
}
