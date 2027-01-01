const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '../..');
const read = f => fs.readFileSync(path.join(root,f),'utf8');
const html = read('index.html');
for (const script of ['intro.js','app.js','storefront-ui.js','storefront-media.js','leather-motion.js','voice-guidance.js']) {
  assert.ok(html.includes('src="'+script+'?v='));
  new vm.Script(read(script));
}
assert.match(html,/Instagram\|FBAN\|FBAV/);
assert.match(read('intro.css'),/visibility: hidden !important/);
assert.match(read('intro.js'),/contains\("eg-embedded"\) \? null : makeGpu/);
assert.equal((html.match(/<article class="app-card/g)||[]).length,5);
assert.doesNotMatch(html,/class="(?:winter-snowfall|hero-lamp-scene|tech-bg|circuit-layer)"/);
assert.doesNotMatch(html,/<img[^>]*data-src="media\//);
assert.doesNotMatch(read('app.js'),/classList.add\('reveal-ready'\)|winter-snow-|function localCircuit/);
assert.match(read('leather.css'),/\[hidden\] \{ display: none !important; \}/);
assert.equal((read('app.js').match(/if\(!document\.querySelector\('a\[data-apk\]\[aria-busy=true\]'\)\)document.documentElement.classList.remove\('download-priority'\)/g)||[]).length,2);
// The small UI budget must clear properly, including hidden-tab state.
const classes=new Set(), win={},doc={},vEvents={}; let timeout;
const video={paused:true,ended:false,addEventListener:(key,fn)=>vEvents[key]=fn};
const document={hidden:false,documentElement:{classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),toggle:(k,on)=>on?classes.add(k):classes.delete(k)}},querySelectorAll:()=>[video],addEventListener:(k,fn)=>doc[k]=fn};
vm.runInNewContext(read('storefront-ui.js'),{document,window:{addEventListener:(k,fn,opt)=>{assert.equal(opt.passive,true);win[k]=fn}},navigator:{connection:{saveData:true}},setTimeout:fn=>{timeout=fn;return 1},clearTimeout:()=>{}});
assert.ok(classes.has('performance-lite'));
win.scroll();assert.ok(classes.has('scroll-priority'));timeout();assert.ok(!classes.has('scroll-priority'));
video.paused=false;vEvents.play();assert.ok(classes.has('media-priority'));video.paused=true;vEvents.pause();assert.ok(!classes.has('media-priority'));
win.scroll();document.hidden=true;doc.visibilitychange();assert.ok(!classes.has('scroll-priority')&&classes.has('document-hidden'));
console.log('PASS: six modular scripts, five catalog products, no legacy decorations, native lazy images, shared download budget, hidden-tab cleanup.');
