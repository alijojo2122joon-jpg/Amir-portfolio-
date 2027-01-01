const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.join(__dirname, '../../intro.js'), 'utf8');
function run(mode) {
  let callback, time = 0, saved = false, removed = false, onSkip;
  const rootClasses = new Set(), main = { inert: false };
  const ctx = { setTransform(){if(mode==="resize-fail")throw Error("resize failed")}, clearRect(){}, drawImage(){if(mode==="draw-fail")throw Error("draw failed")}, fillRect(){}, createRadialGradient(){ return {addColorStop(){}}; } };
  let canvas;
  function createCanvas(){return { getContext(type){return type==='2d'?ctx:null;}, setAttribute(){},addEventListener(){},replaceWith(v){canvas=v;} };}
  canvas = createCanvas();
  const overlay = { classList:{add(){}},setAttribute(){},querySelector(s){return s==='canvas'?canvas:{addEventListener(_,f){onSkip=f;},focus(){}};},remove(){removed=true;} };
  const body = {children:[main], append(e){this.children.push(e);}};
  vm.runInNewContext(source, {
    URLSearchParams, atob, console, innerWidth:390, innerHeight:844, devicePixelRatio:1,
    location:{hash:mode==='deep'?'#downloads':'',search:mode==='replay'?'?replay-intro=1':''},
    matchMedia:()=>({matches:mode==='reduced'}),
    sessionStorage:{getItem:()=>mode==='repeat'||mode==='replay'?'1':null,setItem(){saved=true;}},
    document:{body,documentElement:{classList:{contains(x){return x==="eg-embedded"&&mode==="embedded";},add(x){rootClasses.add(x);},remove(x){rootClasses.delete(x);}}},createElement(t){return t==='canvas'?createCanvas():overlay;},addEventListener(){},removeEventListener(){}},
    window:{addEventListener(){},removeEventListener(){}}, performance:{now:()=>time},
    setTimeout:()=>1,clearTimeout(){},requestAnimationFrame(f){callback=f;return 1;},cancelAnimationFrame(){}
  });
  if(['deep','reduced','repeat'].includes(mode)){assert.equal(callback,undefined);assert.equal(main.inert,false);return;}
  if(mode==='resize-fail'){assert.equal(removed,true);assert.equal(main.inert,false);assert.equal(rootClasses.size,0);return;}
  assert.ok(callback);assert.equal(main.inert,true);assert.match(overlay.innerHTML,/eg-board/);assert.match(overlay.innerHTML,/eg-intro-skip/);assert.doesNotMatch(overlay.innerHTML,/eg-intro-label|INITIALIZING|<text>/);
  if(mode==='draw-fail'){time=100;callback(time);}else if(mode==='skip'){onSkip();}else{time=5999;callback(time);assert.equal(removed,false);time=6000;callback(time);}
  assert.equal(removed,true);assert.equal(main.inert,false);assert.equal(saved,true);assert.equal(rootClasses.size,0);
}
for(const mode of ['full','skip','deep','reduced','repeat','replay','draw-fail','resize-fail','embedded']){run(mode);console.log('PASS',mode);}
