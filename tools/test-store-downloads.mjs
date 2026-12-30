import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Buffer } from 'node:buffer';

// Test the real deployed entry point, not a rewritten mock of its implementation.
const code = readFileSync(new URL('../functions/download/[app].js', import.meta.url), 'utf8');
const { onRequest } = await import('data:text/javascript;base64,' + Buffer.from(code).toString('base64'));
globalThis.FixedLengthStream ??= class extends TransformStream { constructor(_length) { super(); } };
const prefix = 'downloads/offroad-releases/android/v40/';
const tag = 'a'.repeat(64);
const fixture = { file: 'test-v40.apk', size: 7, etag: tag, targetVersionCode: 40,
  parts: [{ path: prefix+'part-000.bin', size: 4 }, { path: prefix+'part-001.bin', size: 3 }] };
const env = { ASSETS: { async fetch(req) {
  const p = new URL(req.url).pathname.slice(1);
  if (p === prefix+'manifest.json') return Response.json(fixture);
  if (p === prefix+'part-000.bin') return new Response(new Uint8Array([1,2,3,4]));
  if (p === prefix+'part-001.bin') return new Response(new Uint8Array([5,6,7]));
  return new Response(null, { status: 404 });
} } };
const call = (app, query='', method='HEAD', headers={}) => onRequest({
  request: new Request('https://test.invalid/download/'+app+query,{method,headers}), params:{app},env
});
let count=0;
const check = (condition, expected) => { assert.equal(condition, expected); count++; };
let res = await call('offroad','?v=40');
check(res.status,200); check(res.headers.get('Content-Length'),'7'); check(res.headers.get('ETag'),'"'+tag+'"');
res = await call('offroad','?v=40','GET',{Range:'bytes=2-5'});
check(res.status,206); check(res.headers.get('Content-Range'),'bytes 2-5/7');
assert.deepEqual([...new Uint8Array(await res.arrayBuffer())],[3,4,5,6]); count++;
res = await call('offroad','?v=40','GET',{Range:'bytes=-2'});
check(res.status,206); assert.deepEqual([...new Uint8Array(await res.arrayBuffer())],[6,7]); count++;
res = await call('offroad','?v=40','HEAD',{Range:'bytes=20-21'});
check(res.status,416); check(res.headers.get('Content-Range'),'bytes */7');
res = await call('offroad','?v=40','HEAD',{Range:'bytes=1-2','If-Range':'"old"'});
check(res.status,200); check(res.headers.get('Content-Length'),'7');
check((await call('offroad','?v=40&v=40')).status,404);
check((await call('offroad','?v=40','POST')).status,405);
check((await call('offroad','?v=9000')).status,404);
check((await call('unknown')).status,404);
res = await call('offroad');
check(res.status,200); check(res.headers.get('Content-Disposition').includes('v33'),true);
console.log('PASS '+count+' download route assertions (mock assets; no network).');
