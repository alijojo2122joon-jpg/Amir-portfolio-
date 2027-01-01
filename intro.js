/* Independent 12-second kinetic identity. No dependencies or audio. */
(()=>{
'use strict';
const D=12000,KEY='econogreen-intro-2027-v1';
if(matchMedia('(prefers-reduced-motion: reduce)').matches||location.hash&&location.hash!=='#top')return;
try{if(sessionStorage.getItem(KEY))return;}catch{}
const root=document.documentElement;
const overlay=document.createElement('section');overlay.className='eg-intro';overlay.setAttribute('role','dialog');overlay.setAttribute('aria-label','Econogreen Apps introduction');overlay.setAttribute('aria-modal','true');
overlay.innerHTML='<canvas aria-hidden="true"></canvas><div class="eg-intro-top" aria-hidden="true"><b>ECONOGREEN / 01</b> DIGITAL WORLDS IN MOTION</div><button class="eg-intro-skip" type="button">Skip intro&nbsp; ↗</button><div class="eg-intro-label" aria-hidden="true"><h2>Econogreen <span>Apps</span></h2><p>Independent software studio</p></div><div class="eg-intro-progress" aria-hidden="true"><span>INITIALIZING</span><i></i><span>00%</span></div>';
const canvas=overlay.querySelector('canvas'),ctx=canvas.getContext('2d',{alpha:true});if(!ctx)return;
const skip=overlay.querySelector('button'),label=overlay.querySelector('.eg-intro-label'),progress=overlay.querySelector('.eg-intro-progress'),counter=progress.lastElementChild;
const before=document.activeElement;let restored=false,frame=0,watchdog,start=performance.now();const siblings=[];
function finish(){if(restored)return;restored=true;cancelAnimationFrame(frame);clearTimeout(watchdog);window.removeEventListener('resize',resize);document.removeEventListener('keydown',keys);document.removeEventListener('visibilitychange',visibility);window.removeEventListener('pageshow',pageshow);overlay.remove();root.classList.remove('eg-intro-active');for(const e of siblings)e.inert=false;try{sessionStorage.setItem(KEY,'1');}catch{}if(before&&before!==document.body&&document.contains(before))before.focus({preventScroll:true});}
function keys(e){if(e.key==='Escape'){e.preventDefault();finish();}else if(e.key==='Tab'){e.preventDefault();skip.focus({preventScroll:true});}}
function visibility(){if(document.hidden)finish();}function pageshow(e){if(e.persisted)finish();}
let w=0,h=0,dpr=1,unit=1;function resize(){w=innerWidth;h=innerHeight;dpr=Math.min(devicePixelRatio||1,w<700?1.5:2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);unit=Math.min(w*.36,h*.31,330);}
const rnd=(()=>{let s=2712027;return()=>((s=(s*1664525+1013904223)>>>0)/4294967296)})();const TAU=Math.PI*2,lerp=(a,b,t)=>a+(b-a)*t,clamp=t=>Math.max(0,Math.min(1,t));const ease=t=>{t=clamp(t);return t*t*(3-2*t)};
const count=matchMedia('(max-width: 700px)').matches?5200:8500;const mask=atob('AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAACAAAAAAAAAAIAAAQAAAAABgAABAAAAAAEAAAEAAAAAAwAAAYAAAAADAAABgAAAAB4AAAGAAAAAPwBgAcAAAAA/gPgDwAAAAD+B/APAAAAAP8P+B8AAAAA/w/4HwAAAAD/H/wfAAAAAP8f/D8AAAAA/z/+PwAAAAD/P/4/AAAAAP8//h8AAAAA/z/+HwAAEAD+P/8fAAgwAP4//x8ABCAA/j/+DwACYAD8P/4PAAPAAPg//geAAYA/+B/+A/4AgH/wH/wD/wDA/+AP+ID/AMD/AQMAwP8AwP8DAADg/wDA/wcAAOD/AMD/BwAA8P8AwP8HAADw/wDA/w/AAfD/AID/D/gP+H8AgP8P/D/4fwAA/w/+f/g/AAD+j///8R8AAPyH///zDwAA+Mf//+cHAADg4f//zwAAAADw//8PAAAAAPgP+B8AAAAA+AfwPwAAAAD8B+A/AAAAAP4H4H8AAAAA/g/w/wAAAAD+P/7/AAAAAP////8AAAAA/////wAAAAD/////AAAAAP///38AAAAA////PwAAAAD///AfAAAAAP4fAAMAAAAA/AEAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='),paw=[];for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(mask.charCodeAt((y*64+x)>>3)&(1<<((y*64+x)&7)))paw.push([x,y]);
const points=[];for(let i=0;i<count;i++){
 const a=rnd()*TAU,v=2*rnd()-1,l=Math.sqrt(1-v*v),r=.78+.24*rnd(),sphere=[Math.cos(a)*l*r,v*r,Math.sin(a)*l*r];
 const orbit=1.6+rnd()*1.9,initial=[Math.cos(a)*orbit, v*2.0, Math.sin(a)*orbit];
 // Glass-like miniature device: perimeter, tiled display, side layers and wireframe base.
 const side=i%8,u=rnd()*2-1,j=rnd()*2-1; let device;
 if(side<2)device=[(side===0?-1:1)*.86,u*1.12,j*.13];else if(side<4)device=[u*.86,(side===2?-1:1)*1.12,j*.13];else if(side<6){let c=i%5,col=c%2,row=Math.floor(c/2);device=[(col-.5)*.72+u*.29,(row-1)*.54+j*.20,.19];}else device=[u*.83,j*1.09,-.15];
 const c=i%5,ang=-Math.PI/2+c*TAU/5,center=[Math.cos(ang)*.92,Math.sin(ang)*.62,Math.sin(ang)*.35];let tile=[center[0]+u*.24,center[1]+j*.22,center[2]+(rnd()-.5)*.30];
 const p=paw[Math.floor(rnd()*paw.length)];const logo=[(p[0]-31.5+(.5-rnd()))/29, (p[1]-31.5+(.5-rnd()))/29,(rnd()-.5)*.12];
 points.push({a,seed:rnd()*TAU,initial,sphere,device,tile,logo,shade:i%6,size:.65+rnd()*1.5,drift:.5+rnd()});
}
// Pre-render code-glyph particles; the main loop uses small sprites rather than costly fillText.
const palette=['#94eac4','#45bf9a','#f5d39b','#c0f5d3','#5890bd','#dcebe9'];const glyphs=['·','0','1','+','/','◇'];const sprites=palette.map((col,i)=>{let s=document.createElement('canvas');s.width=s.height=24;let c=s.getContext('2d');c.shadowColor=col;c.shadowBlur=4;c.font='16px monospace';c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(glyphs[i],12,12);return s;});
function rotate(x,y,z,rx,ry){let a=Math.cos(ry),b=Math.sin(ry), xx=x*a+z*b,zz=-x*b+z*a;let c=Math.cos(rx),d=Math.sin(rx);return [xx,y*c-zz*d,y*d+zz*c];}
function draw(now){if(restored)return;let ms=now-start,t=ms/1000;if(ms>=D){finish();return;}ctx.clearRect(0,0,w,h);const cx=w/2,cy=h*.44;
 const bloom=ctx.createRadialGradient(cx,cy,0,cx,cy,unit*1.65);bloom.addColorStop(0,"rgba(73,181,147,.10)");bloom.addColorStop(.6,"rgba(82,104,149,.045)");bloom.addColorStop(1,"rgba(35,49,92,0)");ctx.fillStyle=bloom;ctx.fillRect(0,0,w,h);let from,to,m,ry,rx,spread=0;
 if(t<2.35){from='initial';to='sphere';m=ease(t/2.35);ry=t*.8;rx=.18;}
 else if(t<5.55){from='sphere';to='device';m=ease((t-2.35)/2.4);ry=lerp(1.88,.33,ease((t-2.35)/3.2));rx=lerp(.18,-.15,m);}
 else if(t<8.25){from='device';to='tile';m=ease((t-5.55)/1.8);ry=.33+.55*Math.sin((t-5.55)*1.7);rx=-.15+.18*Math.sin(t);}
 else{from='tile';to='logo';m=ease((t-8.25)/2.15);ry=lerp(.78,0,ease((t-8.25)/2.5));rx=lerp(.08,0,m);spread=ease((t-10.95)/1.05);}
 // Fine atmospheric rings project behind the forming object.
 const ringAlpha=(.13+.04*Math.sin(t*2))*(1-spread);ctx.strokeStyle=`rgba(134,218,195,${ringAlpha})`;ctx.lineWidth=.7;for(let k=0;k<3;k++){ctx.beginPath();ctx.ellipse(cx,cy,Math.min(unit*(1.32+k*.18),w*.52),unit*(.33+k*.08),-.16+k*.11,0,TAU);ctx.stroke();}
 for(const p of points){const A=p[from],B=p[to];let x=lerp(A[0],B[0],m),y=lerp(A[1],B[1],m),z=lerp(A[2],B[2],m);let wiggle=(.012+Math.sin(m*Math.PI)*.105)*(1-m*.6);x+=Math.sin(t*2.8+p.seed)*wiggle;y+=Math.cos(t*2.1+p.seed)*wiggle;z+=Math.sin(t*1.9+p.a)*wiggle;x+=spread*Math.cos(p.a)*2.9;y+=spread*Math.sin(p.a)*2.9;z+=spread*p.drift;let q=rotate(x,y,z,rx,ry),pers=3.9/(3.9+q[2]),px=cx+q[0]*unit*pers,py=cy+q[1]*unit*pers;let alpha=(.65+.32*clamp((1.5-q[2])/3))*(.5+.5*ease(t/.65))*(1-spread*.85),sz=(1.4+p.size)*pers*(.9+.15*Math.sin(t*4+p.seed));ctx.globalAlpha=alpha;if(iAmGlyph(p)){ctx.drawImage(sprites[p.shade],px-sz*1.65,py-sz*1.65,sz*3.3,sz*3.3);}else{ctx.fillStyle=palette[p.shade];ctx.fillRect(px,py,sz*.78,sz*.78);}}
 ctx.globalAlpha=1;if(t>9.65)label.classList.add('eg-show');if(t>11.15)overlay.classList.add('eg-out');let pc=Math.min(100,Math.floor(ms/D*100));progress.style.setProperty('--eg-progress',pc/100);counter.textContent=String(pc).padStart(2,'0')+'%';progress.firstElementChild.textContent=t<2.35?'INITIALIZING':t<5.55?'ASSEMBLING':t<8.25?'CONNECTING':t<11.15?'ECONOGREEN':'READY';frame=requestAnimationFrame(draw);
}
function iAmGlyph(p){return p.shade===1||p.shade===2||p.shade===4;}
try{document.body.append(overlay);for(const el of document.body.children){if(el!==overlay&&!el.inert){siblings.push(el);el.inert=true;}}root.classList.add('eg-intro-active');resize();skip.addEventListener('click',finish,{once:true});skip.focus({preventScroll:true});window.addEventListener('resize',resize);document.addEventListener('keydown',keys);document.addEventListener('visibilitychange',visibility);window.addEventListener('pageshow',pageshow);watchdog=setTimeout(finish,D+500);start=performance.now();frame=requestAnimationFrame(draw);}catch(e){finish();console.warn('Entrance unavailable',e);}
})();
