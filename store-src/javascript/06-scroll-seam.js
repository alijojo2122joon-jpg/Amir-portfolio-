/* Scroll seam: one continuous, stationary code plane visible through a swept paper slit.
   The page's native scrolling is untouched; all input listeners are passive. */
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches)return;
  
  // A tiny procedural paper-rip sound: no MP3, downloads or background audio.
  const soundButton=document.getElementById('paper-sound-toggle');
  let soundOn=true, audioCtx=null, ripBuffer=null, activeRip=null;
  try{soundOn=localStorage.getItem('econogreen-paper-sound')!=='off'}catch(_){}
  function soundUI(){
    if(!soundButton)return;
    soundButton.setAttribute('aria-pressed',String(soundOn));
    soundButton.setAttribute('title',soundOn?'Paper sound on (tap to mute)':'Paper sound off (tap to enable)');
  }
  function unlockSound(){
    if(!soundOn||reduced.matches)return;
    try{
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      if(!audioCtx)audioCtx=new Audio();
      if(audioCtx.state==='suspended')audioCtx.resume().catch(()=>{});
    }catch(_){}
  }
  function ripSound(strength){
    if(!soundOn||!audioCtx||audioCtx.state!=='running'||reduced.matches)return;
    try{
      if(activeRip){try{activeRip.stop()}catch(_){}}
      if(!ripBuffer){
        const rate=audioCtx.sampleRate,len=Math.floor(rate*.34);
        ripBuffer=audioCtx.createBuffer(1,len,rate);
        const b=ripBuffer.getChannelData(0);let last=0,grain=0,rng=8421;
        const rnd=()=>{rng=(Math.imul(1664525,rng)+1013904223)>>>0;return rng/4294967296};
        for(let i=0;i<len;i++){
          const t=i/rate,u=i/len;
          if(i%Math.floor(rate*.008)===0)grain=.25+.75*rnd();
          const n=rnd()*2-1,sharp=n-last;last=n;
          const attack=Math.min(1,t/.012),release=Math.pow(1-u,.78);
          const flutter=.35+.65*Math.pow(Math.max(0,Math.sin(t*2*Math.PI*78+Math.sin(t*47))),2);
          const snap=rnd()>.985?(rnd()*2-1)*.9:0;
          b[i]=(n*.32+sharp*.16+snap)*grain*flutter*attack*release;
        }
      }
      const source=audioCtx.createBufferSource(),filter=audioCtx.createBiquadFilter(),gain=audioCtx.createGain();
      filter.type='bandpass';filter.frequency.value=1850;filter.Q.value=.42;
      source.buffer=ripBuffer;source.playbackRate.value=.9+Math.min(.22,strength/700);
      gain.gain.value=.43;source.connect(filter);filter.connect(gain);gain.connect(audioCtx.destination);
      activeRip=source;source.onended=()=>{source.disconnect();filter.disconnect();gain.disconnect();if(activeRip===source)activeRip=null};
      source.start();
    }catch(_){}
  }
  soundUI();
  if(soundButton)soundButton.addEventListener('click',()=>{
    soundOn=!soundOn;
    try{localStorage.setItem('econogreen-paper-sound',soundOn?'on':'off')}catch(_){}
    soundUI();if(soundOn)unlockSound();else if(activeRip){try{activeRip.stop()}catch(_){}}
  });
  document.addEventListener('pointerdown',unlockSound,{passive:true});
  document.addEventListener('touchstart',unlockSound,{passive:true});

  const NS='http://www.w3.org/2000/svg';
  const seam=document.createElementNS(NS,'svg');
  seam.setAttribute('class','paper-seam');
  seam.setAttribute('aria-hidden','true');
  seam.setAttribute('focusable','false');
  seam.setAttribute('width','1');
  seam.setAttribute('height','1');
  const rowsA=['01010110 10100101 01001011','from pathlib import Path','def render(frame):','    return scene.update(frame)','11001010 00110110 11001010','for item in assets:','    print(item.name)','00110101 10110010 10010011','# build • connect • create'];
  const rowsB=['10100101 01011010 10101101','import math, asyncio','async def connect(nodes):','    for node in nodes:','        await node.sync()','00101101 11101000 01010010','if __name__ == "__main__":','    asyncio.run(main())','11001010 00010110 01100101'];
  const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  const pattern=(id,lines)=>'<pattern id="'+id+'" patternUnits="userSpaceOnUse" width="292" height="152"><rect width="292" height="152" fill="#071713"/>'+lines.map((line,i)=>'<text x="8" y="'+(14+16*i)+'" fill="'+(i%3===0?'#81ffad':i%3===1?'#5ebcb1':'#b4e6cc')+'" font-size="10.5" font-family="ui-monospace,Consolas,monospace" xml:space="preserve">'+esc(line)+'</text>').join('')+'</pattern>';
  seam.innerHTML='<defs>'+pattern('econocode-a',rowsA)+pattern('econocode-b',rowsB)+
  '<clipPath id="econoseam-cut" clipPathUnits="userSpaceOnUse"><path id="econoseam-aperture"/></clipPath>'+
  '<linearGradient id="econoseam-edge" x1="0" y1="0" x2=".8" y2="1"><stop stop-color="#f5fbf8"/><stop offset=".45" stop-color="#b9d1d2"/><stop offset="1" stop-color="#dbe8e4"/></linearGradient>'+
  '<linearGradient id="econoseam-roll" x1="0" y1="0" x2="1" y2="0"><stop stop-color="#667b82"/><stop offset=".22" stop-color="#ecf6f5"/><stop offset=".48" stop-color="#fff"/><stop offset=".74" stop-color="#bac8ca"/><stop offset="1" stop-color="#627680"/></linearGradient></defs>'+
  '<path id="econoseam-depth" fill="#040a0c" stroke="#02080c" stroke-width="7" stroke-linejoin="round" opacity=".82"/>'+
  '<g clip-path="url(#econoseam-cut)"><rect id="econoseam-code" class="paper-flow" x="0" y="-152" width="1" height="305" fill="url(#econocode-a)"/></g>'+
  '<path id="econoseam-fiber" fill="none" stroke="url(#econoseam-edge)" stroke-width="2.8" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>'+
  '<g id="econoseam-tip"><path d="M-7 -18 Q3 -21 11 -15 L12 15 Q3 22 -7 18 Q-1 10 -2 0 Q-1 -10 -7 -18Z" fill="#04100d" opacity=".6" transform="translate(2 2)"/><path d="M-7 -18 Q3 -21 11 -15 L12 15 Q3 22 -7 18 Q-1 10 -2 0 Q-1 -10 -7 -18Z" fill="url(#econoseam-roll)"/><path d="M-5 -18 Q4 -19 10 -15 M-5 18 Q4 19 11 15" fill="none" stroke="#f8ffff" stroke-width=".9" opacity=".85"/><path d="M-7 18 Q1 24 7 18 Q0 14 -7 18Z" fill="#33474c" opacity=".9"/></g>';
  document.body.append(seam);
  const aperture=seam.querySelector('#econoseam-aperture'),depth=seam.querySelector('#econoseam-depth'),fiber=seam.querySelector('#econoseam-fiber'),plane=seam.querySelector('#econoseam-code'),tip=seam.querySelector('#econoseam-tip'),patternA=seam.querySelector('#econocode-a'),patternB=seam.querySelector('#econocode-b');
  let origin=null,point=null,displayPoint=null,frame=0,hideTimer=0,wheelLength=0,wheelAt=0,gestureSeed=0,lastBounds='';
  const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  const coord=n=>Math.round(n*10)/10;
  function makeSlit(a,b,seed){
    let dx=b.x-a.x,dy=b.y-a.y,dist=Math.hypot(dx,dy);
    if(dist<13)return null;
    const ux=dx/dist,uy=dy/dist,nx=-uy,ny=ux;
    // Never move the tail: the slit starts at the original contact point.
    const width=clamp(dist*.085,6,25),steps=clamp(Math.round(dist/13),7,24);
    const top=[],bottom=[];
    for(let i=0;i<=steps;i++){
      const t=i/steps;
      const swell=Math.pow(t,.66)*(.7+.3*Math.sin(t*Math.PI*.9));
      const center=Math.sin(t*7+seed)*3*Math.sin(t*Math.PI)+Math.sin(t*17+seed)*1.15*Math.sin(t*Math.PI);
      const ra=Math.sin(i*2.83+seed)*1.7+Math.sin(i*6.1+seed)*.7;
      const rb=Math.sin(i*3.33+seed+2)*1.6+Math.sin(i*5.7)*.65;
      const upper=i===0?0:Math.max(1,width*swell+ra);
      const lower=i===0?0:Math.max(1,width*swell+rb);
      const cx=a.x+ux*dist*t+nx*center,cy=a.y+uy*dist*t+ny*center;
      top.push(coord(cx+nx*upper)+','+coord(cy+ny*upper));
      bottom.push(coord(cx-nx*lower)+','+coord(cy-ny*lower));
    }
    return {d:'M'+top.join(' L')+' L'+bottom.reverse().join(' L')+' Z',angle:Math.atan2(uy,ux)*180/Math.PI,tipScale:clamp(width/18,.45,1.33)};
  }
  function draw(now){
    frame=0;
    if(!origin||!point||reduced.matches)return;
    // Coalesce touch events and interpolate the leading edge at display refresh.
    if(!displayPoint)displayPoint={x:point.x,y:point.y};
    const gap=Math.hypot(point.x-displayPoint.x,point.y-displayPoint.y);
    const mix=gap<1.0?1:.66;
    displayPoint={x:displayPoint.x+(point.x-displayPoint.x)*mix,y:displayPoint.y+(point.y-displayPoint.y)*mix};
    const p=displayPoint,margin=35;
    const left=Math.max(0,Math.floor(Math.min(origin.x,p.x)-margin));
    const top=Math.max(0,Math.floor(Math.min(origin.y,p.y)-margin));
    const right=Math.min(innerWidth,Math.ceil(Math.max(origin.x,p.x)+margin));
    const bottom=Math.min(innerHeight,Math.ceil(Math.max(origin.y,p.y)+margin));
    const w=Math.max(1,right-left),h=Math.max(1,bottom-top);
    const a={x:origin.x-left,y:origin.y-top},b={x:p.x-left,y:p.y-top};
    const shape=makeSlit(a,b,gestureSeed);
    if(!shape){if(gap>1)frame=requestAnimationFrame(draw);return}
    // Only paint the slit-sized region, rather than repainting a full-phone SVG.
    const bounds=left+','+top+','+w+','+h;
    if(bounds!==lastBounds){
      lastBounds=bounds;
      seam.style.transform='translate3d('+left+'px,'+top+'px,0)';
      seam.setAttribute('width',String(w));seam.setAttribute('height',String(h));
      plane.setAttribute('width',String(w));plane.setAttribute('height',String(h+304));
      // Stationary world-space code texture: no card travelling with the finger.
      const anchor='translate('+(-left)+' '+(-top)+')';
      patternA.setAttribute('patternTransform',anchor);patternB.setAttribute('patternTransform',anchor);
    }
    for(const el of [aperture,depth,fiber])el.setAttribute('d',shape.d);
    tip.setAttribute('transform','translate('+coord(b.x)+' '+coord(b.y)+') rotate('+coord(shape.angle)+') scale('+coord(shape.tipScale)+')');
    if(!seam.classList.contains('is-visible')){
      seam.classList.add('is-visible');
      ripSound(Math.hypot(point.x-origin.x,point.y-origin.y));
    }
    if(gap>1)frame=requestAnimationFrame(draw);
  }
  function hide(){
    seam.classList.remove('is-visible');clearTimeout(hideTimer);
    if(frame){cancelAnimationFrame(frame);frame=0}
    displayPoint=null;
  }
  function reveal(p,hold=420){
    point=p;if(!frame)frame=requestAnimationFrame(draw);
    clearTimeout(hideTimer);hideTimer=setTimeout(hide,hold);
  }
  function ignored(t){return t instanceof Element&&!!t.closest('input,textarea,select,video,dialog,[contenteditable],.gallery')}
  document.addEventListener('touchstart',e=>{
    if(e.touches.length!==1||ignored(e.target)){origin=null;hide();return}
    const t=e.touches[0];hide();origin={x:t.clientX,y:t.clientY};point=null;displayPoint=null;gestureSeed=(origin.x*.014+origin.y*.016)%7;
  },{passive:true});
  document.addEventListener('touchmove',e=>{
    if(!origin||e.touches.length!==1){hide();return}
    const t=e.touches[0],dx=t.clientX-origin.x,dy=t.clientY-origin.y;
    if(Math.abs(dy)>13&&Math.abs(dy)>Math.abs(dx)*.8)reveal({x:t.clientX,y:t.clientY});
  },{passive:true});
  for(const type of ['touchend','touchcancel'])document.addEventListener(type,()=>{
    if(frame){cancelAnimationFrame(frame);frame=0}if(point&&origin){displayPoint=point;draw(performance.now())}origin=null;clearTimeout(hideTimer);hideTimer=setTimeout(hide,260);
  },{passive:true});
  document.addEventListener('wheel',e=>{
    if(e.ctrlKey||ignored(e.target)||Math.abs(e.deltaY)<Math.abs(e.deltaX)||Math.abs(e.deltaY)<2)return;
    const now=performance.now(),direction=e.deltaY>0?-1:1;
    wheelLength=now-wheelAt>320?48:Math.min(238,wheelLength+Math.min(54,Math.abs(e.deltaY)*.34));
    if(now-wheelAt>320)displayPoint=null;wheelAt=now;gestureSeed=(e.clientX*.014+e.clientY*.016)%7;
    origin={x:e.clientX,y:clamp(e.clientY-direction*wheelLength,4,innerHeight-4)};
    let target={x:e.clientX,y:e.clientY};
    if(Math.abs(target.y-origin.y)<20){origin={x:e.clientX,y:e.clientY};target={x:e.clientX,y:clamp(e.clientY+direction*wheelLength,4,innerHeight-4)}}
    reveal(target,450);
  },{passive:true});
  reduced.addEventListener?.('change',()=>{if(reduced.matches)hide()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)hide()});
})();

