const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.join(__dirname,'../..');
const html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const css = fs.readFileSync(path.join(root,'winter-neon.css'),'utf8');
assert.equal((html.match(/class="eg-frost-cap" aria-hidden="true"/g)||[]).length,7);
assert.equal((html.match(/class="eg-neon-pulse pulse-[abc]"/g)||[]).length,3);
assert.equal((html.match(/class="eg-winter-flakes" aria-hidden="true"/g)||[]).length,1);
assert.match(html,/winter-neon\.css\?v=1/);
assert.equal((html.match(/<article class="app-card/g)||[]).length,5);
assert.doesNotMatch(html,/class="(?:winter-snowfall|hero-lamp-scene|circuit-layer)"/);
assert.doesNotMatch(css,/position:\s*fixed|transform\s*:|filter\s*:|will-change\s*:/);
for(const state of ['scroll-priority','media-priority','download-priority','document-hidden','eg-intro-active','eg-embedded','performance-lite']) {
  assert.match(css,new RegExp('html\\.'+state+' \\.eg-winter-flakes'));
  assert.match(css,new RegExp('html\\.'+state+' \\.eg-neon-pulse'));
}
assert.match(css,/prefers-reduced-motion: reduce/);
assert.match(css,/pointer-events: none/);
console.log('PASS: 7 frost caps, 3 neon pulses, 1 snowfall tile, static WebView/reduced-motion fallback, all 5 catalog entries retained.');
