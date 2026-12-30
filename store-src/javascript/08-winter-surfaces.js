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
      const period=(4.3+Math.random()*2.6).toFixed(2),delay=(-(i*1.28+Math.random()*.63)).toFixed(2),press=(i*.16+Math.random()*.07).toFixed(2),dx=Math.round(x+(Math.random()-.5)*8);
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
  if(conn?.saveData||['slow-2g','2g'].includes(conn?.effectiveType)||(navigator.deviceMemory&&navigator.deviceMemory<=3)||(navigator.hardwareConcurrency&&navigator.hardwareConcurrency<=3))root.classList.add('performance-lite');
  if(!root.classList.contains('performance-lite')){
    let last=0,slow=0,count=0;function sample(now){if(last){count++;if(now-last>29)slow++}last=now;if(count<22){requestAnimationFrame(sample)}else if(slow>=9)root.classList.add('performance-lite')}requestAnimationFrame(sample);
  }
})();

