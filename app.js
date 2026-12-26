(()=>{
  if('IntersectionObserver' in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const observer=new IntersectionObserver(entries=>{for(const e of entries){if(e.isIntersecting){e.target.classList.add('revealed');observer.unobserve(e.target)}}},{threshold:.08});document.querySelectorAll('.app-card,.about').forEach(el=>{el.classList.add('reveal-ready');observer.observe(el)});}
  const cards=[...document.querySelectorAll('.app-card')], chips=[...document.querySelectorAll('.chip')], search=document.getElementById('search'); let filter='all';
  function applyFilter(){const q=search.value.trim().toLowerCase();let count=0;for(const card of cards){const match=(filter==='all'||card.dataset.category===filter)&&(!q||card.dataset.search.includes(q));card.hidden=!match;if(match)count++;}document.getElementById('no-results').hidden=count>0;}
  chips.forEach(b=>b.addEventListener('click',()=>{filter=b.dataset.filter;chips.forEach(c=>{c.classList.toggle('active',c===b);c.setAttribute('aria-pressed',String(c===b))});applyFilter()}));search.addEventListener('input',applyFilter);
  const dialog=document.getElementById('lightbox'), img=document.getElementById('lightbox-image'), cap=document.getElementById('lightbox-caption');let group=[],i=0,previousFocus=null;
  function render(){const button=group[i];if(!button)return;img.src=button.dataset.image;img.alt=button.querySelector('img').alt;cap.textContent=img.alt+' · '+(i+1)+' / '+group.length;}
  document.querySelectorAll('[data-gallery]').forEach(b=>b.addEventListener('click',()=>{if(!dialog.showModal)return;previousFocus=b;group=[...document.querySelectorAll('[data-gallery="'+b.dataset.gallery+'"]')];i=group.indexOf(b);render();dialog.showModal();document.getElementById('close-lightbox').focus()}));
  const step=d=>{i=(i+d+group.length)%group.length;render()};document.getElementById('prev-image').onclick=()=>step(-1);document.getElementById('next-image').onclick=()=>step(1);document.getElementById('close-lightbox').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});dialog.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'){step(-1);e.preventDefault()}if(e.key==='ArrowRight'){step(1);e.preventDefault()}});dialog.addEventListener('close',()=>{img.removeAttribute('src');previousFocus?.focus()});
  // No autoplay. Play one preview at a time. Files use preload=none to save mobile bandwidth.
  document.querySelectorAll('video').forEach(vid=>vid.addEventListener('play',()=>document.querySelectorAll('video').forEach(v=>{if(v!==vid)v.pause()})));
  document.querySelectorAll('a[data-apk]').forEach(link=>{const box=link.nextElementSibling,bar=box.querySelector('progress'),status=box.querySelector('.download-status'),cancel=box.querySelector('.cancel-download');let ctr=null;
    cancel.addEventListener('click',()=>ctr?.abort());link.addEventListener('click',async e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!window.fetch||!window.ReadableStream)return;
      if(ctr){e.preventDefault();return}e.preventDefault();ctr=new AbortController();link.setAttribute('aria-busy','true');box.hidden=false;bar.hidden=false;bar.removeAttribute('value');status.textContent='Connecting…';cancel.hidden=false;
      let received=0;let writer=null;const total=Number(link.dataset.size);const started=performance.now();
      try{
        // On capable desktop browsers stream large APKs straight to disk instead of buffering.
        if(total>100000000&&window.showSaveFilePicker){try{const handle=await window.showSaveFilePicker({suggestedName:link.dataset.name});writer=await handle.createWritable()}catch(err){if(err.name==='AbortError')throw err;writer=null}}
        // A direct browser download avoids holding a large Blob in very low-memory phones.
        if(!writer&&total>100000000&&navigator.deviceMemory&&navigator.deviceMemory<=2){status.textContent='Opened browser download to save memory. Check your browser for progress.';bar.hidden=true;window.location.assign(link.href);return}
        const res=await fetch(link.href,{signal:ctr.signal,mode:'cors',credentials:'omit'});if(!res.ok||!res.body)throw Error('Download unavailable');const expected=Number(res.headers.get('Content-Length'))||total||0;
        if(total&&expected&&total!==expected)throw Error('Unexpected file size');const reader=res.body.getReader(),parts=[];
        while(true){const item=await reader.read();if(item.done)break;received+=item.value.byteLength;if(writer)await writer.write(item.value);else parts.push(item.value);const mb=(received/1048576).toFixed(1),sec=Math.max(.3,(performance.now()-started)/1000),speed=(received/1048576/sec).toFixed(1);if(expected){const pct=Math.min(99,Math.floor(received/expected*100));bar.value=pct;status.textContent=`${pct}% · ${mb} MB · ${speed} MB/s`;}else status.textContent=`${mb} MB received`;}
        if(expected&&received!==expected)throw Error('Incomplete download');if(writer){await writer.close();writer=null}else{const blob=new Blob(parts,{type:'application/vnd.android.package-archive'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=link.dataset.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000)}bar.value=100;status.textContent='100% · File received. Open it from your downloads.';
      }catch(err){if(writer){try{await writer.abort()}catch(_){}writer=null}if(ctr.signal.aborted||err.name==='AbortError'){status.textContent='Download cancelled.';bar.removeAttribute('value')}else if(received===0){status.textContent='Opened direct browser download. Check the browser download manager.';bar.hidden=true;window.location.assign(link.href)}else{status.textContent='Download interrupted. Retry when your connection is ready.';bar.removeAttribute('value')}}finally{ctr=null;cancel.hidden=true;link.removeAttribute('aria-busy')}
    });
  });
})();

/* Scroll seam: one continuous, stationary code plane visible through a swept paper slit.
   The page's native scrolling is untouched; all input listeners are passive. */
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');

  
  // The music file is attenuated offline for mobile browsers.
  const soundButton=document.getElementById('paper-sound-toggle');
  let soundOn=true, audioCtx=null, ripBuffer=null, activeRip=null;
  try{soundOn=localStorage.getItem('econogreen-paper-sound')!=='off'}catch(_){}
  function soundUI(){
    if(!soundButton)return;
    soundButton.setAttribute('aria-pressed',String(soundOn));
    soundButton.setAttribute('title',soundOn?'Music and paper sound on (tap to mute)':'Music and paper sound off (tap to enable)');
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
  const music=new Audio();
  music.preload='none';
  music.loop=true;
  const promos=[...document.querySelectorAll('video')];
  let interacted=false;
  function syncMusic(){
    if(!interacted || !soundOn || document.hidden || promos.some(v=>!v.paused&&!v.ended)){
      music.pause();
      return;
    }
    if(!music.src)music.src='media/winter.m4a';
    if(music.paused)music.play().catch(()=>{ /* Retry on the next user gesture. */ });
  }
  function activate(e){
    if(!e.isTrusted)return;
    interacted=true;
    if(e.target.closest?.('video'))return;
    syncMusic();
  }
  document.addEventListener('click',activate);
  document.addEventListener('keydown',e=>{
    if(!e.repeat && !e.target.closest?.('button,input') && ['Enter',' '].includes(e.key))activate(e);
  });
  for(const v of promos)for(const event of ['play','pause','ended','emptied'])v.addEventListener(event,syncMusic);
  document.addEventListener('visibilitychange',syncMusic);
  window.addEventListener('pagehide',()=>music.pause());
  window.addEventListener('pageshow',syncMusic);
  if(reduced.matches)return;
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

/* Suspend display effects when the opening artwork is offscreen. */
(()=>{
  const hero=document.querySelector('.hero');
  if(!hero||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  const activate=()=>hero.classList.add('effects-active');
  if(!('IntersectionObserver' in window)){activate();return}
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries)entry.target.classList.toggle('effects-active',entry.isIntersecting);
  },{threshold:.08});
  observer.observe(hero);
})();


/* Winter surfaces: static snow and genuine independently falling droplets. */
(()=>{
  const NS='http://www.w3.org/2000/svg',reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let snowKey=0,dropKey=0;
  // Deliberately decorate only exposed, outer surfaces. Media and nested controls stay clean.
  const snowShapes=[
    'M2 24 Q7 20 13 21 Q18 15 25 17 Q28 10 34 11 Q37 3 45 5 Q52 1 58 10 Q65 7 71 14 Q79 12 85 19 Q91 16 99 21 Q108 19 117 24 C107 27 99 27 94 25 C79 28 70 25 59 27 C42 28 28 25 19 27 Q8 29 2 24Z',
    'M2 24 Q8 19 16 20 Q19 12 26 13 Q30 6 39 9 Q44 7 51 13 Q53 15 59 15 Q66 13 71 21 Q77 21 81 24 Q70 27 60 25 Q45 29 33 25 Q17 28 2 24Z M91 24 Q97 19 103 21 Q108 14 114 19 Q118 20 119 24 Q110 27 91 24Z',
    'M4 24 Q9 21 17 21 Q21 16 27 16 Q30 7 38 9 Q44 1 53 6 Q62 5 66 13 Q74 9 80 15 Q85 16 89 21 Q101 19 108 23 L117 24 Q108 28 99 26 Q85 29 72 26 Q60 31 49 26 Q34 28 23 26 Q11 29 4 24Z',
    'M4 24 Q11 17 21 19 Q24 12 33 15 Q37 7 45 12 Q49 14 52 19 Q59 19 64 24 Q48 27 33 25 Q16 28 4 24Z M76 24 Q81 19 88 20 Q91 11 99 15 Q104 12 110 20 Q115 20 119 24 Q100 28 76 24Z'
  ];
  function snow(node,side,shape){
    const id='winter-snow-'+(++snowKey),svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','winter-cap winter-cap-'+side);svg.setAttribute('viewBox','0 0 120 32');svg.setAttribute('preserveAspectRatio','xMidYMid meet');
    svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.innerHTML='<defs><linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".62" stop-color="#f7fdff"/><stop offset="1" stop-color="#b7deec"/></linearGradient></defs><path d="'+snowShapes[shape%snowShapes.length]+'" fill="url(#'+id+')" stroke="#d2ecf6" stroke-width=".25"/>';
    node.classList.add('winter-surface');node.append(svg);
  }
  document.querySelectorAll('.nav').forEach(node=>{snow(node,'left',1);snow(node,'right',3)});
  document.querySelectorAll('.primary').forEach(node=>snow(node,'right',0));
  document.querySelectorAll('.float').forEach(node=>snow(node,node.classList.contains('fcut')?'left':'right',node.classList.contains('fcut')?2:1));
  document.querySelectorAll('.app-card').forEach((node,i)=>snow(node,i%2?'right':'left',i%4));
  document.querySelectorAll('.about').forEach(node=>snow(node,'left',3));
  // No snow on .hero-image, .video-frame, .game-feature, galleries,
  // inner buttons, search fields or controls layered inside other shapes.
  if(reduce.matches)return;
  const base="M24 1 C10 1 1 11 1 26 L1 74 C1 89 10 99 24 99 C36 99 42 99 48 99 C52 99 55 99 58 99 C62 99 64 99 66 99 C70 99 75 99 82 99 C94 99 108 99 113 99 C115 99 117 99 119 99 C123 99 126 99 130 99 C134 99 140 99 146 99 C155 99 164 99 168 99 C171 99 173 99 176 99 C179 99 181 99 184 99 C188 99 191 99 196 99 C209 99 219 89 219 74 L219 26 C219 11 209 1 196 1 Z",neck="M-10 93 C-8 95 -5 98 -4 98 C-3 99 -8 99 0 99 C8 99 3 99 4 98 C5 98 8 95 10 93 Z",drop="M0 143 C-2 150 -7 154 -7 159 C-7 165 -4 169 0 169 C4 169 7 165 7 159 C7 154 2 150 0 143 Z";
  function contour(node,badge){
    const id='liquid-fill-'+(++dropKey),svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','fluid-contour');svg.setAttribute('viewBox','0 0 220 100');svg.setAttribute('preserveAspectRatio','none');svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    const colors=badge?['#8f9bccd9','#303a5fe8']:node.classList.contains('chip')?['#8496b9','#526184']:['#a2b4fd','#777ae8'];
    const counts=[1,3,4],n=badge?(node.classList.contains('fcut')?1:4):counts[dropKey%3];
    const pos=n===1?[110]:n===3?[40,109,177]:[31,81,139,188];
    const droplets=pos.map((x,i)=>{
      const period=(4.8+Math.random()*2.8).toFixed(2),delay=(-(i*1.28+Math.random()*.63)).toFixed(2),press=(i*.16+Math.random()*.07).toFixed(2),dx=Math.round(x+(Math.random()-.5)*8);
      return '<g transform="translate('+dx+' 0)" style="--period:'+period+'s;--delay:'+delay+'s;--press-delay:'+press+'s"><path class="drip-neck" d="'+neck+'" fill="url(#'+id+')"/><path class="fall-drop" d="'+drop+'" fill="url(#'+id+')"/></g>'
    }).join('');
    svg.innerHTML='<defs><linearGradient id="'+id+'" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="100"><stop stop-color="'+colors[0]+'"/><stop offset="1" stop-color="'+colors[1]+'"/></linearGradient></defs><path class="fluid-body" d="'+base+'" fill="url(#'+id+')"/>'+droplets;
    node.insertBefore(svg,node.firstChild);node.classList.add(badge?'fluid-badge':'fluid-button');
    if(badge)return;
    if(node.matches('.primary,.download')){const light=document.createElement('span');light.className='fluid-light';light.setAttribute('aria-hidden','true');node.append(light)}
    let timer=0,pressFrame=0;
    node.addEventListener('pointerdown',e=>{
      if(e.button!==0&&e.pointerType==='mouse')return;
      clearTimeout(timer);if(pressFrame)cancelAnimationFrame(pressFrame);node.classList.remove('fluid-pressed');
      pressFrame=requestAnimationFrame(()=>{pressFrame=0;node.classList.add('fluid-pressed');timer=setTimeout(()=>node.classList.remove('fluid-pressed'),2100)});
    },{passive:true});
    node.addEventListener('pointercancel',()=>{clearTimeout(timer);if(pressFrame)cancelAnimationFrame(pressFrame);pressFrame=0;node.classList.remove('fluid-pressed')},{passive:true});
  }
  document.querySelectorAll('.float').forEach(node=>contour(node,true));
  document.querySelectorAll('.primary,.download,.chip').forEach(node=>contour(node,false));
  const root=document.documentElement;let scrollTimer=0,scrolling=false;
  function scrollBudget(){
    if(!scrolling){scrolling=true;root.classList.add('scroll-priority')}
    clearTimeout(scrollTimer);scrollTimer=setTimeout(()=>{scrolling=false;root.classList.remove('scroll-priority')},180);
  }
  window.addEventListener('scroll',scrollBudget,{passive:true});
  const conn=navigator.connection;
  if(conn?.saveData||(navigator.deviceMemory&&navigator.deviceMemory<=3)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=3))root.classList.add('performance-lite');
  if(!root.classList.contains('performance-lite')){
    let last=0,slow=0,count=0;function sample(now){if(last){count++;if(now-last>29)slow++}last=now;if(count<22){requestAnimationFrame(sample)}else if(slow>=9)root.classList.add('performance-lite')}requestAnimationFrame(sample);
  }
})();

/* Pause background motion while media takes priority and when the tab is hidden. */
(()=>{
  const root=document.documentElement,videos=[...document.querySelectorAll('video')];
  function mediaBudget(){root.classList.toggle('media-priority',videos.some(v=>!v.paused&&!v.ended))}
  for(const v of videos)for(const type of ['play','pause','ended','emptied'])v.addEventListener(type,mediaBudget);
  document.addEventListener('visibilitychange',()=>root.classList.toggle('document-hidden',document.hidden));
})();

// Route the background through the gutters when cards move or resize.
(()=>{
  const layer=document.createElement('div');
  layer.className='circuit';
  layer.setAttribute('aria-hidden','true');
  document.body.prepend(layer);
  const nodes=[...document.querySelectorAll('.brand,.primary,.hero-image,.float,.search,.chip,.app-card,.about')];
  function layout(){
    const w=document.body.clientWidth;
    const origin=document.body.getBoundingClientRect();
    const boxes=nodes.map(el=>el.getBoundingClientRect()).filter(b=>b.width);
    const paths=[];
    for(const side of [0,1]){
      const x=side?w-Math.max(7,(w-1200)*.23):Math.max(7,(w-1200)*.23);
      const points=boxes.filter(b=>Number(b.left+b.width/2>w/2)===side||b.width>w*.69)
        .map(b=>[Math.round((side?b.right:b.left)-origin.left),Math.round(b.top-origin.top+b.height*.38)])
        .sort((a,b)=>a[1]-b[1]);
      let prev;
      for(const [edge,y] of points){
        const bend=Math.min(18,Math.floor(Math.abs(edge-x)/2));
        const corner=x+(side?-bend:bend);
        if(prev && y-prev.y>prev.bend+bend+8)
          paths.push('M'+prev.edge+' '+prev.y+' H'+prev.corner+' L'+x+' '+(prev.y+prev.bend)+' V'+(y-bend)+' L'+corner+' '+y+' H'+edge);
        prev={edge,y,bend,corner};
      }
    }
    layer.innerHTML='<svg width="100%" height="100%">'+paths.map(d=>'<path d="'+d+'"/>').join('')+'</svg>';
    paths.forEach((d,i)=>{
      const beam=document.createElement('i');
      beam.style.offsetPath='path("'+d+'")';
      beam.style.animationDelay=-(i*.83)+'s';
      beam.style.animationDuration=(4+i%4)+'s';
      layer.append(beam);
    });
  }
  const observer=new ResizeObserver(layout);
  for(const el of [document.body,...nodes])observer.observe(el);
})();
