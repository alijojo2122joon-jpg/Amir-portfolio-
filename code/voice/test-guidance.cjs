const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../../voice-guidance.js'), 'utf8');
const mediaDir = path.join(__dirname, '../../media/voice');
class Element {
  constructor(id='', selectors=[], dataset={}) {this.id=id;this.selectors=selectors;this.dataset=dataset;this.attrs={};this.handlers={};this.textContent='';this.nodeType=1;this.span={textContent:''};this.hidden=false;}
  setAttribute(k,v){this.attrs[k]=v;}getAttribute(k){return this.attrs[k]??null;}
  addEventListener(k,f){(this.handlers[k]??=[]).push(f)} emit(k,e={}){for(const f of this.handlers[k]||[])f({isTrusted:true,currentTarget:this,target:this,...e})}
  matches(q){return this.selectors.includes(q)}closest(q){if(q==='#voice-guidance-toggle')return this.id==='voice-guidance-toggle'?this:null;if(q==='a,button,summary,input[type="search"]')return this;return this.matches(q)?this:null;}
  querySelector(){return this.span;}
}
let player,obs,downloadBusy=false,stored=null;
class Audio extends Element {constructor(){super();player=this;this.paused=true;this.history=[];}pause(){this.paused=true;}play(){this.paused=false;this.history.push(this.src);return Promise.resolve();}}
class Observer{constructor(cb){obs=cb;}observe(){}disconnect(){}}
const button=new Element('voice-guidance-toggle'), music=new Element('background-music'), musicToggle=new Element('background-music-toggle'), search=new Element('search'), noResults=new Element('no-results'), status=new Element('', ['.download-status']);music.volume=.9;
const els={ 'voice-guidance-toggle':button,'background-music':music,'background-music-toggle':musicToggle,'search':search,'no-results':noResults };const handlers={};
const document={hidden:false,body:{append(el){assert.equal(el.id,'voice-guidance-audio')}},getElementById(id){return els[id]||null;},querySelector(){return downloadBusy?{}:null;},querySelectorAll(q){return q==='.download-status'?[status]:[];},addEventListener(k,f){handlers[k]=f;}};
vm.runInNewContext(source,{document,window:{addEventListener(){}},localStorage:{getItem(){return stored},setItem(k,v){stored=v}},Audio,Element,MutationObserver:Observer,setTimeout,clearTimeout,console});
function click(el){handlers.click({isTrusted:true,target:el});}
function clip(name){assert.ok(player.src.endsWith('/'+name+'.mp3'),player.src);assert.ok(fs.existsSync(path.join(mediaDir,name+'.mp3')),name);}
assert.equal(button.getAttribute('aria-pressed'),'true');
click(new Element('', ['button[data-filter]'],{filter:'creative'}));clip('creative');assert.equal(music.volume,.18);
const d=new Element('', ['a[data-apk]'],{name:'AmiriOffroad-v40.apk'});click(d);clip('download_android');
// Completion remains silent until the download instruction has finished.
status.textContent='100% · File received.';obs([{target:status}]);clip('download_android');player.paused=true;player.emit('ended');clip('complete');
player.paused=true;player.emit('ended');assert.equal(music.volume,.9);
const w=new Element('', ['a[data-apk]'],{name:'AmiriOffroad-Windows.zip',mime:'application/zip'});click(w);clip('download_windows');
status.textContent='Paused · 25% saved.';obs([{target:status}]);clip('paused');
const r=new Element('', ['button.cancel-download:not(.clear-download)']);r.textContent='Resume';click(r);clip('resume');
status.textContent='Download cancelled.';obs([{target:status}]);clip('cancel');
status.textContent='File unavailable. Try the browser download link.';obs([{target:status}]);clip('error');
button.emit('click');clip('voice_off');assert.equal(stored,'off');let count=player.history.length;click(new Element('', ['button[data-gallery]']));assert.equal(player.history.length,count);
button.emit('click');clip('voice_on');assert.equal(stored,'on');click(new Element('', ['button[data-gallery]']));clip('gallery');
musicToggle.setAttribute('aria-pressed','true');musicToggle.emit('click');clip('music_on');
musicToggle.setAttribute('aria-pressed','false');musicToggle.emit('click');clip('music_off');
click(new Element('', ['a[href="#about"]']));clip('about');click(new Element('', ['a[href="#downloads"]']));clip('apps');click(search);clip('search');
assert.equal(player.history.every(s=>fs.existsSync(path.join(mediaDir,s.split('/').pop()))),true);console.log('PASS: navigation, filters, gallery, search, download routing, real statuses, completion queue, music ducking, voice on/off.');
