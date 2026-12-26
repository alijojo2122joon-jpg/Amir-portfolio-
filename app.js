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

/* Decorative paper-tear reveal. It never intercepts touch, wheel, or clicks. */
(()=>{
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  if(reduced.matches)return;
  const tear=document.createElement('div');tear.className='scroll-tear';tear.setAttribute('aria-hidden','true');
  tear.innerHTML='<div class="tear-paper"><div class="tear-core"><div class="tear-code"></div><div class="tear-scan"></div></div></div>';
  document.body.append(tear);
  const code=tear.querySelector('.tear-code');
  const snippets=[
    '01011010 11010001\nimport math\nfor frame in range(60):\n    value = math.sin(frame)\n    render(value)\n11010101 00110010\n# build / explore / create',
    '10110001 00101110\ndef connect(nodes):\n    for node in nodes:\n        yield node.id\n01001010 01110101\n# private by design',
    '00110001 01000110\nfrom pathlib import Path\nassets = Path("media")\nfor item in assets.iterdir():\n    print(item.name)\n11100010 10001001'
  ];
  let x=0,y=0,raf=0,hideTimer=0,lastCode=0,step=0,origin=null;
  function update(now){
    raf=0;
    if(reduced.matches)return;
    tear.style.transform='translate3d('+Math.round(x)+'px,'+Math.round(y)+'px,0)';
    if(now-lastCode>210){code.textContent=snippets[step++%snippets.length];lastCode=now}
    tear.classList.add('is-visible');
  }
  function dismiss(){tear.classList.remove('is-visible');clearTimeout(hideTimer);if(raf){cancelAnimationFrame(raf);raf=0}}
  function show(cx,cy){
    if(reduced.matches)return;
    x=cx;y=cy;
    if(!raf)raf=requestAnimationFrame(update);
    clearTimeout(hideTimer);hideTimer=setTimeout(dismiss,280);
  }
  function ignored(t){return t instanceof Element&&!!t.closest('input,textarea,select,video,dialog,[contenteditable],.gallery')}
  document.addEventListener('touchstart',e=>{if(e.touches.length!==1||ignored(e.target)){origin=null;return}const t=e.touches[0];origin={x:t.clientX,y:t.clientY}},{passive:true});
  document.addEventListener('touchmove',e=>{if(!origin||e.touches.length!==1){dismiss();return}const t=e.touches[0],dx=t.clientX-origin.x,dy=t.clientY-origin.y;if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*.9)show(t.clientX,t.clientY)},{passive:true});
  for(const type of ['touchend','touchcancel'])document.addEventListener(type,()=>{origin=null;clearTimeout(hideTimer);hideTimer=setTimeout(dismiss,120)},{passive:true});
  document.addEventListener('wheel',e=>{if(!e.ctrlKey&&!ignored(e.target)&&Math.abs(e.deltaY)>Math.abs(e.deltaX)&&Math.abs(e.deltaY)>2)show(e.clientX,e.clientY)},{passive:true});
  reduced.addEventListener?.('change',()=>{if(reduced.matches)dismiss()});
  document.addEventListener('visibilitychange',()=>{if(document.hidden)dismiss()});
})();
