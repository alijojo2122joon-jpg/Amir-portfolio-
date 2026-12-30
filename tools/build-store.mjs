import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const manifest = JSON.parse(readFileSync(resolve(root, 'store-src/manifest.json'), 'utf8'));
const check = process.argv.includes('--check');
let failed = false;
for (const [target, sources] of Object.entries(manifest)) {
  const generated = Buffer.concat(sources.map(source => readFileSync(resolve(root, source))));
  const path = resolve(root, target);
  if (check) {
    const current = readFileSync(path);
    if (!current.equals(generated)) {
      console.error('STALE ' + target + ': run node tools/build-store.mjs');
      failed = true;
      continue;
    }
  } else {
    writeFileSync(path, generated);
  }
  console.log((check ? 'OK ' : 'BUILT ') + target + ' ' + createHash('sha256').update(generated).digest('hex'));
}
if (failed) process.exitCode = 1;
