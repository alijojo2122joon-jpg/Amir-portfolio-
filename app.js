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
  // Resume interrupted transfers from the last verified byte. No restart on transient network loss.
  const abortError=()=>new DOMException('Cancelled','AbortError');
  const waitRetry=(ms,signal)=>new Promise((resolve,reject)=>{
    if(signal.aborted){reject(abortError());return}
    let timer;
    const clear=()=>{clearTimeout(timer);window.removeEventListener('online',finish);signal.removeEventListener('abort',stop)};
    const finish=()=>{clear();resolve()},stop=()=>{clear();reject(abortError())};
    window.addEventListener('online',finish,{once:true});signal.addEventListener('abort',stop,{once:true});timer=setTimeout(finish,ms);
  });
  // Verified Offroad release transfers: 1 MiB chunks, exact ranges and durable
  // IndexedDB commits. A network interruption discards only the current chunk.
  // Storage survives reload on ordinary browsers, but private/WebViews may evict it.
  const RANGE_CHUNK=1024*1024;
  let rangeDBPromise;
  function rangeDB(){
    if(rangeDBPromise)return rangeDBPromise;
    rangeDBPromise=new Promise(resolve=>{
      if(!window.indexedDB){resolve(null);return}
      let finished=false;const finish=v=>{if(finished){if(v)v.close();return}finished=true;clearTimeout(timer);resolve(v)};
      const timer=setTimeout(()=>finish(null),8000);
      try{
        const req=indexedDB.open('econogreen-range-downloads-v1',1);
        req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('meta'))db.createObjectStore('meta',{keyPath:'key'});if(!db.objectStoreNames.contains('chunks'))db.createObjectStore('chunks',{keyPath:['key','offset']})};
        req.onsuccess=()=>finish(req.result);req.onerror=req.onblocked=()=>finish(null);
      }catch(_){finish(null)}
    });
    return rangeDBPromise;
  }
  function rangeRead(db,store,key){
    return new Promise((resolve,reject)=>{try{const tx=db.transaction(store,'readonly'),req=tx.objectStore(store).get(key);req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error)}catch(e){reject(e)}});
  }
  function rangeRecords(db,key,total){
    return new Promise((resolve,reject)=>{try{const tx=db.transaction('chunks','readonly'),req=tx.objectStore('chunks').getAll(IDBKeyRange.bound([key,0],[key,total],false,true));req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);tx.onabort=()=>reject(tx.error)}catch(e){reject(e)}});
  }
  function rangeCommit(db,key,total,sha,offset,blob){
    return new Promise((resolve,reject)=>{
      try{
        const tx=db.transaction(['meta','chunks'],'readwrite'),metas=tx.objectStore('meta'),chunks=tx.objectStore('chunks'),req=metas.get(key);let saved=offset;
        req.onsuccess=()=>{
          const old=req.result,previous=old?.received||0;
          if(previous>offset){saved=previous;return}
          if(previous!==offset){tx.abort();return}
          chunks.put({key,offset,blob});saved=offset+blob.size;metas.put({key,total,sha,received:saved,updatedAt:Date.now()});
        };
        tx.oncomplete=()=>resolve(saved);tx.onerror=tx.onabort=()=>reject(tx.error||new Error('Storage transaction interrupted'));
      }catch(e){reject(e)}
    });
  }
  function rangeRepair(db,key,total,sha,received){
    return new Promise((resolve,reject)=>{try{const tx=db.transaction('meta','readwrite');tx.objectStore('meta').put({key,total,sha,received,updatedAt:Date.now()});tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error)}catch(e){reject(e)}});
  }
  function rangeClear(db,key,total){
    return new Promise((resolve,reject)=>{try{const tx=db.transaction(['meta','chunks'],'readwrite');tx.objectStore('chunks').delete(IDBKeyRange.bound([key,0],[key,total],false,true));tx.objectStore('meta').delete(key);tx.oncomplete=resolve;tx.onerror=tx.onabort=()=>reject(tx.error)}catch(e){reject(e)}});
  }
  const rangeFatal=message=>Object.assign(new Error(message),{fatal:true});
  async function fetchVerifiedRange(link,offset,total,etag,signal){
    const end=Math.min(total-1,offset+RANGE_CHUNK-1),expected=end-offset+1,attempt=new AbortController();
    let watchdog,reader=null,filled=0;
    const output=new Uint8Array(expected),stop=()=>attempt.abort(),arm=()=>{clearTimeout(watchdog);watchdog=setTimeout(stop,60000)};
    signal.addEventListener('abort',stop,{once:true});if(signal.aborted)stop();arm();
    try{
      const res=await fetch(link.href,{signal:attempt.signal,credentials:'omit',cache:'no-store',headers:{Range:'bytes='+offset+'-'+end,'If-Range':etag}});
      if([401,403,404,410].includes(res.status))throw rangeFatal('File unavailable. Try the browser download link.');
      if(res.status===200||res.status===416)throw rangeFatal('Release changed or resume unavailable. Reload the site or use the browser download link.');
      if(res.status!==206)throw Error('Server temporarily unavailable');
      const r=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers.get('Content-Range')||'');
      if(!r||Number(r[1])!==offset||Number(r[2])!==end||Number(r[3])!==total||res.headers.get('ETag')!==etag)throw rangeFatal('Release range could not be verified. Try the browser download link.');
      const length=res.headers.get('Content-Length');if(length!==null&&Number(length)!==expected)throw Error('Incomplete range');
      if(!res.body)throw Error('Empty response');
      reader=res.body.getReader();
      while(true){arm();const item=await reader.read();clearTimeout(watchdog);if(item.done)break;if(signal.aborted)throw abortError();if(filled+item.value.byteLength>expected)throw rangeFatal('Unexpected range size. Try the browser download link.');output.set(item.value,filled);filled+=item.value.byteLength}
      if(filled!==expected)throw Error('Connection interrupted');
      return new Blob([output]);
    }finally{clearTimeout(watchdog);signal.removeEventListener('abort',stop);if(reader)try{await reader.cancel()}catch(_){}attempt.abort()}
  }
  document.querySelectorAll('a[data-apk][data-sha256]').forEach(link=>{
    const box=link.nextElementSibling,bar=box.querySelector('progress'),status=box.querySelector('.download-status'),pause=box.querySelector('.cancel-download');
    const total=Number(link.dataset.size),sha=link.dataset.sha256,etag='"'+sha+'"',key=link.dataset.name+':'+total+':'+sha,mime=link.dataset.mime||'application/vnd.android.package-archive';
    let db=null,received=0,ctr=null,starting=false,saveURL=null,saveReady=false,memoryParts=new Map(),saving=false,cacheBad=false;
    const save=document.createElement('a');save.className='native save-download';save.textContent='Save file';save.download=link.dataset.name;save.hidden=true;box.append(save);
    const clear=document.createElement('button');clear.type='button';clear.className='cancel-download clear-download';clear.textContent='Clear saved data';clear.hidden=true;box.append(clear);
    const mb=n=>(n/1000000).toFixed(2),pct=()=>Math.min(100,Math.floor(received/total*100));
    const savedText=()=>pct()+'% · '+mb(received)+' / '+mb(total)+' MB'+(db?' saved in this browser':' saved for this open page');
    function paint(message){box.hidden=false;bar.hidden=false;bar.value=pct();status.textContent=message||savedText();clear.hidden=!!ctr||saving||(received===0&&!cacheBad)}
    async function getChunk(offset){return db?(await rangeRead(db,'chunks',[key,offset]))?.blob:memoryParts.get(offset)}
    async function recover(){
      db=await rangeDB();
      if(!db)return;
      let meta;
      try{
        meta=await rangeRead(db,'meta',key);
        if(!meta)return;
        if(meta.sha!==sha||meta.total!==total||!Number.isSafeInteger(meta.received)||meta.received<0||meta.received>total)throw Error('Invalid download record');
        const records=await rangeRecords(db,key,total);let contiguous=0;
        for(const row of records){if(row?.key!==key||row.offset!==contiguous||!row.blob||row.blob.size!==Math.min(RANGE_CHUNK,total-contiguous))break;contiguous+=row.blob.size}
        received=contiguous;
        if(received!==meta.received)await rangeRepair(db,key,total,sha,received);
      }catch(e){if(meta){cacheBad=true;paint('Saved data could not be checked. Use the browser download or clear the saved copy.');throw rangeFatal('Saved download could not be read. Try the browser download link or Clear saved data.')}db=null}
    }
    const initialized=recover().then(async()=>{
      if(received===total){await prepareSave()}
      else if(received>0){pause.textContent='Resume';pause.hidden=false;paint(savedText()+' · Tap Resume to continue.')}
    }).catch(e=>{paint(e.message||'Saved download could not be restored. Try the browser download link.')});
    async function prepareSave(){
      if(saveReady)return;
      const parts=[],records=db?await rangeRecords(db,key,total):null;
      for(let offset=0,index=0;offset<total;offset+=RANGE_CHUNK,index++){const row=records?.[index],blob=db?(row?.offset===offset?row.blob:null):memoryParts.get(offset);if(!blob||blob.size!==Math.min(RANGE_CHUNK,total-offset))throw rangeFatal('Saved data incomplete. Resume or use the browser download link.');parts.push(blob)}
      const file=new Blob(parts,{type:mime});if(file.size!==total)throw rangeFatal('Saved data incomplete. Try the browser download link.');
      if(saveURL)URL.revokeObjectURL(saveURL);saveURL=URL.createObjectURL(file);save.href=saveURL;save.hidden=false;saveReady=true;pause.hidden=true;paint('100% · '+mb(total)+' MB saved. Tap Save file to finish; if the in-app browser cannot save, use the browser download link in Chrome.');
    }
    async function begin(){
      if(ctr||starting||document.querySelector('a[data-apk][aria-busy=true]'))return;
      starting=true;await initialized;starting=false;
      if(cacheBad){paint('Saved data could not be read. Clear saved data or use the browser download link.');return}
      if(received===total){try{await prepareSave()}catch(e){paint(e.message)}return}
      if(ctr||document.querySelector('a[data-apk][aria-busy=true]'))return;
      ctr=new AbortController();const signal=ctr.signal;link.setAttribute('aria-busy','true');document.documentElement.classList.add('download-priority');pause.textContent='Pause';pause.hidden=false;let retries=0,finalMessage=null;
      paint(db?savedText():'Temporary browser storage only; keep this page open. '+savedText());
      try{
        while(received<total){
          if(signal.aborted)throw abortError();
          if(navigator.onLine===false){paint('Offline · '+savedText()+' · Waiting for internet…');await waitRetry(10000,signal);continue}
          const offset=received;
          try{
            const blob=await fetchVerifiedRange(link,offset,total,etag,signal);
            if(signal.aborted)throw abortError();
            if(db){
              try{received=await rangeCommit(db,key,total,sha,offset,blob)}catch(e){throw rangeFatal('Browser storage could not save this chunk. Free storage and Resume, or use the browser download link. Earlier saved chunks remain.')}
            }else{memoryParts.set(offset,blob);received=offset+blob.size}
            retries=0;paint();
          }catch(e){
            if(signal.aborted)throw abortError();if(e.fatal)throw e;
            retries++;const delay=Math.min(30000,1500*Math.pow(1.75,Math.min(retries-1,7)));
            paint('Reconnecting in '+Math.ceil(delay/1000)+'s · '+savedText());
            await waitRetry(delay,signal);
          }
        }
        if(signal.aborted)throw abortError();
        await prepareSave();
      }catch(e){finalMessage=signal.aborted||e.name==='AbortError'?'Paused · '+savedText()+' · Tap Resume to continue.':(e.fatal?e.message:'Download paused. Earlier saved chunks are retained; tap Resume or use the browser download link.')}
      finally{ctr=null;link.removeAttribute('aria-busy');document.documentElement.classList.remove('download-priority');if(received<total){pause.textContent='Resume';pause.hidden=false}else pause.hidden=true;paint(finalMessage||(received===total&&saveReady?'100% · '+mb(total)+' MB saved. Tap Save file to finish; if the in-app browser cannot save, use the browser download link in Chrome.':savedText()))}
    }
    link.addEventListener('click',e=>{if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!window.fetch||!window.ReadableStream)return;e.preventDefault();void begin()});
    pause.addEventListener('click',()=>{if(ctr)ctr.abort();else void begin()});
    save.addEventListener('click',async e=>{
      if(saving){e.preventDefault();return}
      if(!window.showSaveFilePicker)return;
      e.preventDefault();saving=true;let writer=null;clear.hidden=true;
      try{
        const handle=await window.showSaveFilePicker({suggestedName:link.dataset.name});writer=await handle.createWritable();
        for(let offset=0;offset<total;offset+=RANGE_CHUNK){const blob=await getChunk(offset);if(!blob)throw Error('Missing data');await writer.write(blob)}
        await writer.close();writer=null;paint('Saved to your device. The cached copy remains available until you clear it.');
      }catch(err){if(writer)try{await writer.abort()}catch(_){}paint(err.name==='AbortError'?'Save cancelled. The full file remains ready.':'Could not save to the selected location. Try again or use the browser download link.')}
      finally{saving=false;clear.hidden=received===0&&!cacheBad}
    });
    clear.addEventListener('click',async()=>{
      if(ctr||saving||(!received&&!cacheBad))return;if(!window.confirm('Clear the saved download data for this file?'))return;
      try{if(db)await rangeClear(db,key,total);memoryParts.clear();received=0;cacheBad=false;saveReady=false;if(saveURL)URL.revokeObjectURL(saveURL);saveURL=null;save.hidden=true;save.removeAttribute('href');pause.textContent='Resume';pause.hidden=true;paint('Saved data cleared. Tap Download to start.')}
      catch(_){paint('Unable to clear saved data.')}
    });
    window.addEventListener('pagehide',()=>{if(ctr)ctr.abort()});
  });
  document.querySelectorAll('a[data-apk]:not([data-sha256])').forEach(link=>{
    const box=link.nextElementSibling,bar=box.querySelector('progress'),status=box.querySelector('.download-status'),cancel=box.querySelector('.cancel-download');let ctr=null;
    cancel.addEventListener('click',()=>ctr?.abort());
    link.addEventListener('click',async e=>{
      if(e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||!window.fetch||!window.ReadableStream)return;
      if(ctr||document.querySelector('a[data-apk][aria-busy=true]')){e.preventDefault();return}
      e.preventDefault();ctr=new AbortController();const signal=ctr.signal;link.setAttribute('aria-busy','true');document.documentElement.classList.add('download-priority');box.hidden=false;bar.hidden=false;bar.value=0;cancel.hidden=false;status.textContent='Connecting…';
      let received=0,writer=null,dir=null,temp=null,saveHandle=null,retries=0,lastPaint=0;
      const total=Number(link.dataset.size),parts=[],chunkSize=8*1024*1024,mb=n=>(n/1048576).toFixed(1);
      const progress=(force=false)=>{const now=performance.now();if(!force&&now-lastPaint<250)return;lastPaint=now;const pct=Math.min(99,Math.floor(received/total*100));bar.value=pct;status.textContent=pct+'% · '+mb(received)+' / '+mb(total)+' MB'};
      const fail=message=>Object.assign(new Error(message),{fatal:true});
      try{
        if(total>100000000&&window.showSaveFilePicker){try{saveHandle=await window.showSaveFilePicker({suggestedName:link.dataset.name});writer=await saveHandle.createWritable()}catch(err){if(err.name==='AbortError')throw err;saveHandle=null;writer=null}}
        // Store large files on disk where supported, rather than keeping a 186 MB APK in RAM.
        if(!writer&&total>32000000&&navigator.storage?.getDirectory){try{dir=await navigator.storage.getDirectory();temp='econogreen-download-'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.tmp';const h=await dir.getFileHandle(temp,{create:true});writer=await h.createWritable()}catch(_){if(dir&&temp)try{await dir.removeEntry(temp)}catch(_){}dir=null;temp=null;writer=null}}
        while(received<total){
          if(signal.aborted)throw abortError();
          if(navigator.onLine===false){status.textContent='Offline · '+bar.value+'% saved. Waiting for internet…';await waitRetry(15000,signal);continue}
          const offset=received,end=Math.min(total-1,offset+chunkSize-1),attempt=new AbortController();
          let watchdog,reader=null;
          const stop=()=>attempt.abort(),arm=()=>{clearTimeout(watchdog);watchdog=setTimeout(stop,30000)};
          signal.addEventListener('abort',stop,{once:true});arm();
          try{
            const res=await fetch(link.href,{signal:attempt.signal,credentials:'omit',cache:'no-store',headers:{Range:'bytes='+offset+'-'+end}});
            if([401,403,404,410].includes(res.status))throw fail('File unavailable. Try the browser download.');
            if(res.status!==206&&res.status!==200)throw Error('Server temporarily unavailable');
            if(!res.body)throw Error('Empty response');
            const range=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(res.headers.get('Content-Range')||'');
            let limit;
            if(res.status===206){if(!range||Number(range[1])!==offset||Number(range[2])!==end||Number(range[3])!==total)throw Error('Invalid resume response');limit=end+1}
            else{if(offset!==0)throw Error('Server did not honor resume');const length=Number(res.headers.get('Content-Length'));if(length&&length!==total)throw fail('Unexpected file size');limit=total}
            reader=res.body.getReader();
            while(true){
              arm();const item=await reader.read();clearTimeout(watchdog);
              if(item.done)break;
              if(signal.aborted)throw abortError();
              if(received+item.value.byteLength>limit)throw fail('Unexpected file size');
              if(writer){try{await writer.write(item.value)}catch(_){throw fail('Could not save to device. Check free storage.')}}else parts.push(item.value);
              received+=item.value.byteLength;retries=0;progress();
            }
            if(received!==limit)throw Error('Connection interrupted');
            retries=0;progress(true);
          }catch(err){
            if(signal.aborted)throw abortError();if(err.fatal)throw err;
            clearTimeout(watchdog);attempt.abort();if(reader)try{await reader.cancel()}catch(_){}reader=null;
            retries++;progress(true);
            status.textContent='Paused at '+bar.value+'% · Reconnecting automatically…';
            await waitRetry(Math.min(15000,1200*Math.pow(1.7,Math.min(6,retries-1))),signal);
          }finally{clearTimeout(watchdog);signal.removeEventListener('abort',stop);if(reader)try{await reader.cancel()}catch(_){}attempt.abort()}
        }
        if(signal.aborted)throw abortError();
        if(writer){await writer.close();writer=null}
        if(!saveHandle){
          const file=dir?await (await dir.getFileHandle(temp)).getFile():new Blob(parts,{type:link.dataset.mime||'application/vnd.android.package-archive'});
          if(file.size!==total)throw fail('Incomplete file');
          const url=URL.createObjectURL(file),a=document.createElement('a');a.href=url;a.download=link.dataset.name;document.body.append(a);a.click();a.remove();
          const savedDir=dir,savedTemp=temp;dir=null;temp=null;
          setTimeout(()=>{URL.revokeObjectURL(url);if(savedDir&&savedTemp)savedDir.removeEntry(savedTemp).catch(()=>{})},300000);
        }
        bar.value=100;status.textContent='100% · File received. Open it from your downloads.';
      }catch(err){
        if(writer)try{await writer.abort()}catch(_){}
        if(dir&&temp)try{await dir.removeEntry(temp)}catch(_){}
        status.textContent=signal.aborted||err.name==='AbortError'?'Download cancelled.':(err.fatal?err.message:'Unable to save file. Try the browser download.');
      }finally{ctr=null;cancel.hidden=true;link.removeAttribute('aria-busy');document.documentElement.classList.remove('download-priority')}
    });
  });
})();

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

/* Pause background motion while media takes priority and when the tab is hidden. */
(()=>{
  const root=document.documentElement,videos=[...document.querySelectorAll('video')];
  function mediaBudget(){root.classList.toggle('media-priority',videos.some(v=>!v.paused&&!v.ended))}
  for(const v of videos)for(const type of ['play','pause','ended','emptied'])v.addEventListener(type,mediaBudget);
  document.addEventListener('visibilitychange',()=>root.classList.toggle('document-hidden',document.hidden));
})();

/* Responsive PCB bundles: major surfaces and small controls share a connected network.
   Many static wires, at most two travelling pulses per local SVG, no per-scroll drawing. */
(()=>{
  const layer=document.getElementById('circuit-layer');if(!layer)return;
  const NS='http://www.w3.org/2000/svg',pattern=[3,2,1],routeSeed=Math.random()*91;
  let observer=null,localVisibilityObserver=null,timer=0,resizeObserver=null,serial=0,motionRoutes=[],motionFrame=0,heroInView=true,lastMotion=0,lastLayout='',buildEpoch=0,idleJobs=[],idleScheduled=false;const visibleRoutes=new Set();let activeTurn=0;
  const clamp=(v,min,max)=>Math.max(min,Math.min(max,v)),pt=(x,y)=>({x,y});
  function criticalPause(){
    const root=document.documentElement;
    return document.hidden||root.classList.contains('media-priority')||root.classList.contains('download-priority');
  }
  function pauseDecoration(){return criticalPause()||document.documentElement.classList.contains('scroll-priority')}
  function pulseBudget(){
    const root=document.documentElement,visible=[...visibleRoutes].filter(r=>r.isConnected);
    // Only visible moving lights consume compositor resources. Static wires are never repainted.
    const scrolling=root.classList.contains('scroll-priority');
    const max=criticalPause()||matchMedia('(prefers-reduced-motion: reduce)').matches?0:scrolling?2:root.classList.contains('performance-lite')?2:innerWidth<801?3:7;
    const offset=visible.length?activeTurn%visible.length:0;
    let candidates=visible.slice(offset).concat(visible.slice(0,offset));
    if(scrolling)candidates=candidates.filter(r=>r.classList.contains('composite-route')).sort((a,b)=>Number(b.classList.contains('route-visible'))-Number(a.classList.contains('route-visible')));
    const active=new Set(candidates.slice(0,max));
    for(const r of visible){const on=active.has(r);r.classList.toggle('route-visible',on);r.setPulseActive?.(on)}
  }
  function enqueue(job,priority=0){idleJobs.push({job,priority,epoch:buildEpoch})}
  function pump(){
    if(idleScheduled||!idleJobs.length)return;
    idleScheduled=true;
    const run=deadline=>{
      idleScheduled=false;
      if(pauseDecoration()){idleScheduled=true;setTimeout(()=>{idleScheduled=false;pump()},150);return}
      // Every route is a separate small work item. Yield to touch/paint between items.
      const started=performance.now();let n=0;
      while(idleJobs.length&&n<2&&(n===0||performance.now()-started<5)&&(n===0||deadline.timeRemaining()>2)){
        const item=idleJobs.shift();if(item.epoch===buildEpoch)item.job();n++;
      }
      if(idleJobs.length)pump();
    };
    if('requestIdleCallback'in window)requestIdleCallback(run,{timeout:260});else setTimeout(()=>run({timeRemaining:()=>4}),24);
  }

  function box(el,base){
    if(!el||el.hidden)return null;const r=el.getBoundingClientRect();
    if(r.width<4||r.height<4)return null;
    return {l:r.left-base.left,r:r.right-base.left,t:r.top-base.top,b:r.bottom-base.top,w:r.width,h:r.height,el};
  }
  function clean(points){return points.filter((p,i)=>!i||Math.hypot(p.x-points[i-1].x,p.y-points[i-1].y)>.4)}
  function chamfer(points){
    const p=clean(points);if(p.length<2)return '';
    const f=v=>Math.round(v.x*10)/10+' '+Math.round(v.y*10)/10;
    let d='M'+f(p[0]);
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1],b=p[i],c=p[i+1],l1=Math.hypot(a.x-b.x,a.y-b.y),l2=Math.hypot(c.x-b.x,c.y-b.y),k=Math.min(7,l1*.35,l2*.35);
      d+=' L'+f(pt(b.x+(a.x-b.x)*k/l1,b.y+(a.y-b.y)*k/l1))+' L'+f(pt(b.x+(c.x-b.x)*k/l2,b.y+(c.y-b.y)*k/l2));
    }
    return d+' L'+f(p[p.length-1]);
  }
  function offsetPath(points,k){
    const p=clean(points);if(p.length<2)return p;
    const normals=p.slice(1).map((v,i)=>{const dx=v.x-p[i].x,dy=v.y-p[i].y,l=Math.hypot(dx,dy);return pt(-dy/l,dx/l)});
    return p.map((v,i)=>{
      let nx,ny;
      if(!i){nx=normals[0].x;ny=normals[0].y}
      else if(i===p.length-1){nx=normals[i-1].x;ny=normals[i-1].y}
      else{const a=normals[i-1],b=normals[i],denom=1+a.x*b.x+a.y*b.y;if(denom<.15){nx=b.x;ny=b.y}else{nx=(a.x+b.x)/denom;ny=(a.y+b.y)/denom}}
      return pt(v.x+nx*k,v.y+ny*k);
    });
  }
  function separatedTrack(points,k){
    const result=offsetPath(points,k);
    if(result.length<2||Math.abs(k)<.01)return result;
    // Fan out the attachment pins a little more than the intermediate rails.
    // The rails stay distinct, and each wire lands at its own place on the shape.
    const p=clean(points),a=p[0],b=p[1],c=p[p.length-2],d=p[p.length-1];
    const l1=Math.hypot(b.x-a.x,b.y-a.y),l2=Math.hypot(d.x-c.x,d.y-c.y);
    const extra=k*.34;
    result[0]=pt(result[0].x-(b.y-a.y)/l1*extra,result[0].y+(b.x-a.x)/l1*extra);
    result[result.length-1]=pt(result.at(-1).x-(d.y-c.y)/l2*extra,result.at(-1).y+(d.x-c.x)/l2*extra);
    return result;
  }
  // Circuit routes must remain in the gutters; a filled shape is an obstacle.
  const sameRect=(a,b)=>Math.abs(a.l-b.l)<.6&&Math.abs(a.r-b.r)<.6&&Math.abs(a.t-b.t)<.6&&Math.abs(a.b-b.b)<.6;
  function segmentHits(a,b,r,pad){
    const l=r.l-pad,q=r.r+pad,t=r.t-pad,z=r.b+pad;if(l>=q||t>=z)return false;
    let u0=0,u1=1;const dx=b.x-a.x,dy=b.y-a.y;
    for(const [p,d,lo,hi] of [[a.x,dx,l,q],[a.y,dy,t,z]]){
      if(Math.abs(d)<.00001){if(p<=lo||p>=hi)return false;continue}
      let f=(lo-p)/d,g=(hi-p)/d;if(f>g)[f,g]=[g,f];u0=Math.max(u0,f);u1=Math.min(u1,g);if(u1<=u0+1e-6)return false;
    }
    return u1>Math.max(0,u0)+1e-6&&u0<1;
  }
  function clearRoute(points,a,b,obstacles,breadth=0){
    const p=clean(points);
    if(p.length<2)return false;
    for(const rect of obstacles){
      const own=sameRect(rect,a)||sameRect(rect,b);
      // An edge contact is allowed; crossing the interior of any shape isn't.
      const pad=own?-.6:breadth+1.8;
      for(let i=1;i<p.length;i++)if(segmentHits(p[i-1],p[i],rect,pad))return false;
    }
    return true;
  }
  function sidePin(r,side,breadth,ratio=.5){
    const margin=Math.min(Math.max(3,breadth*1.4+2),side==='l'||side==='r'?r.h/2:r.w/2);
    const x=clamp(r.l+r.w*ratio,r.l+margin,r.r-margin),y=clamp(r.t+r.h*ratio,r.t+margin,r.b-margin);
    return side==='l'?pt(r.l,y):side==='r'?pt(r.r,y):side==='t'?pt(x,r.t):pt(x,r.b);
  }
  function leadFrom(pin,side,lead){
    return pt(pin.x+(side==='r'?lead:side==='l'?-lead:0),pin.y+(side==='b'?lead:side==='t'?-lead:0));
  }
  function routeAround(a,b,w,index,opts,initial){
    const obstacles=opts.obstacles||[a,b],breadth=opts.breadth;
    if(clearRoute(initial.points,a,b,obstacles,breadth))return {...initial,branch:null};
    const lead=Math.max(5,breadth+4),limit=Math.max(2,breadth+1),maxY=opts.scopeHeight||1e7;
    const sideOrder=['r','l','t','b'];
    const as=opts.anchorA?[opts.anchorA,...sideOrder.filter(s=>s!==opts.anchorA)]:sideOrder;
    const bs=opts.enterTop||opts.anchorB==='t'?['t','r','l','b']:opts.anchorB?[opts.anchorB,...sideOrder.filter(s=>s!==opts.anchorB)]:['t','b','r','l'];
    const relevant=obstacles.filter(r=>r.b>=Math.min(a.t,b.t)-45&&r.t<=Math.max(a.b,b.b)+45);
    const xs=[...new Set([limit,w-limit,(a.l+b.r)/2,Math.min(a.l,b.l)-lead,Math.max(a.r,b.r)+lead,...relevant.flatMap(r=>[r.l-lead,r.r+lead])].map(v=>Math.round(clamp(v,limit,w-limit)*2)/2))];
    const ys=[...new Set([Math.max(limit,Math.min(a.t,b.t)-lead),(a.b+b.t)/2,Math.max(a.b,b.b)+lead,...relevant.flatMap(r=>[r.t-lead,r.b+lead])].map(v=>Math.round(clamp(v,limit,maxY-limit)*2)/2))];
    let best=null,score=Infinity,trials=0;const budget=opts.local?620:880;
    const choose=(p,sa,sb)=>{
      if(++trials>budget)return;
      p=clean(p);
      if(p.some(v=>v.x<0||v.x>w||v.y<0||v.y>maxY))return;
      let cost=0;for(let i=1;i<p.length;i++)cost+=Math.hypot(p[i].x-p[i-1].x,p[i].y-p[i-1].y);
      cost+=p.length*7+(opts.enterTop&&sb!=='t'?35:0)+(opts.anchorA&&sa!==opts.anchorA?20:0);
      if(cost>=score||!clearRoute(p,a,b,obstacles,breadth))return;
      best={points:p,branch:null};score=cost;
    };
    function scan(sa,sb,ra,rb){
      const pa=sidePin(a,sa,breadth,ra),pb=sidePin(b,sb,breadth,rb),la=leadFrom(pa,sa,lead),lb=leadFrom(pb,sb,lead);
      choose([pa,la,pt(lb.x,la.y),lb,pb],sa,sb);choose([pa,la,pt(la.x,lb.y),lb,pb],sa,sb);
      for(const rail of xs)choose([pa,la,pt(rail,la.y),pt(rail,lb.y),lb,pb],sa,sb);
      for(const rail of ys)choose([pa,la,pt(la.x,rail),pt(lb.x,rail),lb,pb],sa,sb);
    }
    for(const sa of as)for(const sb of bs)scan(sa,sb,.5,.5);
    // Overlapping floating badges can expose only the upper/lower part of a side.
    // Try alternative exposed pins only if the central positions cannot be routed.
    if(!best&&trials<budget){for(const sa of as)for(const sb of bs)for(const r of [.24,.76]){scan(sa,sb,r,.5);scan(sa,sb,.5,r)}if(!best&&(opts.movingA||opts.movingB)&&trials<budget)for(const sa of as)for(const sb of bs)for(const ra of [.24,.76])for(const rb of [.24,.76])scan(sa,sb,ra,rb)}
    return best;
  }
  function geometry(a,b,w,index,opts){
    const gapY=Math.min(a.b,b.b)-Math.max(a.t,b.t),breadth=opts.breadth;
    if(opts.directGap&&b.t>=a.b-1){
      // Fan the connectors out into the visible open space directly above/below controls.
      const margin=Math.min(breadth+5,Math.min(a.w,b.w)*.3);
      const sx=a.w<=b.w?a.l+a.w*.5:clamp(b.l+b.w*.5,a.l+margin,a.r-margin);
      const tx=b.w<=a.w?b.l+b.w*.5:clamp(sx,b.l+margin,b.r-margin);
      const mid=(a.b+b.t)/2;
      return {points:[pt(sx,a.b),pt(sx,mid),pt(tx,mid),pt(tx,b.t)],branch:null};
    }
    if(opts.enterTop){
      const side=opts.anchorA||'r',source=sidePin(a,side,breadth),tx=b.l+b.w*.5,clearance=Math.max(8,breadth+5),rail=side==='r'?Math.min(w-3,a.r+clearance):Math.max(3,a.l-clearance),ry=Math.max(3,b.t-clearance);
      return {points:[source,pt(rail,source.y),pt(rail,ry),pt(tx,ry),pt(tx,b.t)],branch:null};
    }
    if(opts.top){
      const x1=a.l+a.w*.53,x2=b.l+b.w*.48,rail=Math.max(breadth+2,Math.min(a.t,b.t)-Math.max(7,breadth+2));
      return {points:[pt(x1,a.t),pt(x1,rail),pt(x2,rail),pt(x2,b.t)],branch:null};
    }
    if(gapY>Math.min(12,Math.min(a.h,b.h)*.27)&&(a.r<=b.l+1||b.r<=a.l+1)){
      const left=a.r<=b.l+1?a:b,right=left===a?b:a;
      const lo=Math.max(left.t,right.t),hi=Math.min(left.b,right.b),mid=(lo+hi)/2;
      const gap=right.l-left.r;
      if(gap<18){const points=[pt(left.r,mid),pt(right.l,mid)];return {points:left===a?points:points.reverse(),branch:null}}
      const mx=(left.r+right.l)/2,sy=clamp(left.t+left.h*.46,lo+2,hi-2),ty=clamp(right.t+right.h*.54,lo+2,hi-2),points=[pt(left.r,sy),pt(mx,sy),pt(mx,ty),pt(right.l,ty)];
      return {points:left===a?points:points.reverse(),branch:null};
    }
    const down=b.t>=a.t,side=(opts.side||(Math.sin(index*19.73+routeSeed)>0||gapY>0?'r':'l')),margin=Math.max(5,breadth+2);
    const rail=side==='r'?clamp(Math.max(a.r,b.r)+Math.max(10,breadth+2),margin,w-margin):clamp(Math.min(a.l,b.l)-Math.max(10,breadth+2),margin,w-margin);
    const pinMargin=r=>Math.min(r.h/2,Math.max(5,breadth*1.4+3));
    const ay=a.h<65?a.t+a.h/2:clamp(gapY>0?(b.t+b.b)/2:down?a.b-Math.min(29,a.h*.25):a.t+Math.min(29,a.h*.25),a.t+pinMargin(a),a.b-pinMargin(a));
    const by=b.h<65?b.t+b.h/2:clamp(gapY>0?(a.t+a.b)/2:down?b.t+Math.min(28,b.h*.25):b.b-Math.min(28,b.h*.25),b.t+pinMargin(b),b.b-pinMargin(b));
    const ax=a[side],bx=b[side],dir=side==='r'?-1:1,mid=(ay+by)/2;
    return {points:[pt(ax,ay),pt(rail,ay),pt(rail,by),pt(bx,by)],
      branch:!opts.local&&Math.abs(ay-by)>105?[pt(rail,mid),pt(rail+dir*5,mid+7),pt(rail+dir*12,mid+7)]:null};
  }
  function snapPin(p,reference,r){
    const distances=[['l',Math.abs(reference.x-r.l)],['r',Math.abs(reference.x-r.r)],['t',Math.abs(reference.y-r.t)],['b',Math.abs(reference.y-r.b)]].sort((a,b)=>a[1]-b[1]);
    const side=distances[0][0],my=Math.min(10,r.h*.24),mx=Math.min(12,r.w*.24);
    if(side==='l'||side==='r')return pt(r[side],clamp(p.y,r.t+my,r.b-my));
    return pt(clamp(p.x,r.l+mx,r.r-mx),r[side]);
  }
  function pinnedTrack(points,k,a,b){
    const p=separatedTrack(points,k);if(p.length<2)return p;
    p[0]=snapPin(p[0],points[0],a);p[p.length-1]=snapPin(p.at(-1),points.at(-1),b);return p;
  }
  function shiftBox(r,d){return {...r,l:r.l+d.x,r:r.r+d.x,t:r.t+d.y,b:r.b+d.y}}
  // Convert the exact chamfered wire centreline to distance-weighted transform
  // keyframes. The browser animates a tiny HTML light on the compositor rather
  // than re-rasterising a tall SVG stroke-dashoffset and glow every frame.
  function lightFrames(points){
    const p=clean(points),q=[p[0]];
    for(let i=1;i<p.length-1;i++){
      const a=p[i-1],b=p[i],c=p[i+1],l1=Math.hypot(a.x-b.x,a.y-b.y),l2=Math.hypot(c.x-b.x,c.y-b.y),k=Math.min(7,l1*.35,l2*.35);
      q.push(pt(b.x+(a.x-b.x)*k/l1,b.y+(a.y-b.y)*k/l1),pt(b.x+(c.x-b.x)*k/l2,b.y+(c.y-b.y)*k/l2));
    }
    q.push(p.at(-1));const coords=clean(q),dist=[0];
    for(let i=1;i<coords.length;i++)dist.push(dist[i-1]+Math.hypot(coords[i].x-coords[i-1].x,coords[i].y-coords[i-1].y));
    const length=dist.at(-1);if(length<.5)return [];
    // Preserve exact linear speed along each straight/chamfered segment.
    // Coincident keyframes rotate the short, symmetric streak at each corner.
    const frames=[];
    for(let i=1;i<coords.length;i++){
      const a=coords[i-1],b=coords[i],angle=Math.atan2(b.y-a.y,b.x-a.x)*180/Math.PI;
      for(const [v,offset] of [[a,dist[i-1]/length],[b,dist[i]/length]])frames.push({offset,transform:'translate3d('+v.x.toFixed(3)+'px,'+v.y.toFixed(3)+'px,0) rotate('+angle.toFixed(3)+'deg)'});
    }
    return frames;
  }
  function compositeRoute(svg,path,index,opts){
    if(!Element.prototype.animate)return svg;
    const frames=lightFrames(path);if(frames.length<2)return svg;
    const wrap=document.createElement('div'),light=document.createElement('span');
    wrap.className=svg.getAttribute('class')+' composite-route';wrap.setAttribute('aria-hidden','true');
    wrap.style.cssText=svg.style.cssText;wrap.style.width=svg.getAttribute('width')+'px';wrap.style.height=svg.getAttribute('height')+'px';
    svg.removeAttribute('class');svg.removeAttribute('style');svg.classList.add('circuit-static');
    svg.querySelectorAll('.circuit-halo,.circuit-pulse').forEach(el=>el.remove());
    light.className='circuit-light';wrap.append(svg,light);
    const duration=(opts.local?3.15+index%4*.42:3.8+index%4*.72)*1000,reverse=index%2===1;
    const anim=light.animate(frames,{duration,iterations:Infinity,direction:reverse?'alternate-reverse':'alternate',easing:'linear',fill:'both'});
    anim.pause();anim.currentTime=(index*730+(routeSeed%1)*1000)%duration;
    let active=false,timer=0,lastArrival=-1;
    const arm=()=>{
      clearTimeout(timer);if(!active)return;
      const time=Number(anim.currentTime)||0,next=Math.floor(time/duration)+1;
      timer=setTimeout(()=>{
        if(!active||!wrap.isConnected)return;
        const now=Number(anim.currentTime)||0,completed=Math.floor((now+.5)/duration);
        if(completed<next){arm();return}
        if(completed!==lastArrival){lastArrival=completed;wrap.onPulseArrival?.((completed%2===1)!==reverse)}
        arm();
      },Math.max(5,next*duration-time+1));
    };
    wrap.setPulseActive=on=>{
      if(on===active)return;active=on;clearTimeout(timer);
      if(on){anim.play();arm()}else anim.pause();
    };
    wrap.disposePulse=()=>{active=false;clearTimeout(timer);anim.cancel()};
    return wrap;
  }
  function makeRoute(a,b,width,index,opts={}){
    const requested=opts.count||0;
    let count=requested?({1:1,2:2,3:1,4:2,5:2,6:3,7:3}[requested]||2):pattern[index%pattern.length];
    const spacing=opts.local?4.6:(width<700?5.8:8);
    let g=null,tracks=[];
    // Prefer the requested bundle count; use fewer wires rather than draw over an adjacent pill.
    for(;count>=1;count--){
      const breadth=(count-1)*spacing/2,settings={...opts,breadth};
      g=routeAround(a,b,width,index,settings,geometry(a,b,width,index,settings));
      if(!g)continue;
      tracks=Array.from({length:count},(_,i)=>pinnedTrack(g.points,(i-(count-1)/2)*spacing,a,b)).filter(p=>p.length>1);
      if(tracks.length===count&&tracks.every(p=>clearRoute(p,a,b,opts.obstacles||[a,b],0)))break;
      g=null;
    }
    if(!g||!tracks.length||count<1)return null;
    const moving=!!(opts.movingA||opts.movingB)&&!matchMedia('(max-width:800px)').matches,pad=moving?17:7;
    const all=tracks.flat().concat(g.branch||[]),x=Math.max(0,Math.floor(Math.min(...all.map(v=>v.x))-pad)),y=Math.max(0,Math.floor(Math.min(...all.map(v=>v.y))-pad));
    const w=Math.max(10,Math.min(width-x+4,Math.ceil(Math.max(...all.map(v=>v.x))+pad-x))),h=Math.max(10,Math.ceil(Math.max(...all.map(v=>v.y))+pad-y));
    const local=p=>pt(p.x-x,p.y-y),paths=tracks.map(p=>p.map(local)),svg=document.createElementNS(NS,'svg');
    svg.setAttribute('class','circuit-route '+(opts.local?'local-route ':'')+['tone-green','tone-violet','tone-teal'][index%3]+(index%2?' reverse':''));
    svg.setAttribute('width',String(w));svg.setAttribute('height',String(h));svg.setAttribute('viewBox','0 0 '+w+' '+h);svg.setAttribute('aria-hidden','true');svg.setAttribute('focusable','false');
    svg.style.left=x+'px';svg.style.top=y+'px';svg.style.setProperty('--pulse-time',(opts.local?3.15+index%4*.42:3.8+index%4*.72)+'s');svg.style.setProperty('--pulse-delay',(-index*.73-(routeSeed%1))+'s');
    // Batch many fixed wires and pins into a few static SVG path nodes.
    const wires=[0,1].map(parity=>'<path class="circuit-track '+(parity?'wire-alt':'')+'" d="'+paths.filter((_,i)=>i%2===parity).map(chamfer).join(' ')+'"/>').join('');
    const node=(p,center,extra='')=>'<circle class="circuit-node '+extra+'" cx="'+p.x+'" cy="'+p.y+'" r="'+(center?2.1:1.25)+'"/>';
    const pinD=paths.flatMap(p=>[p[0],p.at(-1)]).map(p=>'M'+(p.x+1.15)+' '+p.y+' a1.15 1.15 0 1 0 -2.3 0 a1.15 1.15 0 1 0 2.3 0 Z').join(' ');

    const pulse=(p,secondary=false)=>'<path class="circuit-halo '+(secondary?'secondary-pulse':'')+'" d="'+chamfer(p)+'" pathLength="100"/><path class="circuit-pulse '+(secondary?'secondary-pulse':'')+'" d="'+chamfer(p)+'" pathLength="100"/>';
    const active=index%count,alt=(active+Math.floor(count/2))%count;
    svg.innerHTML=wires+'<path class="circuit-pins" d="'+pinD+'"/>'+node(paths[active][0],true,'wire-start-node')+node(paths[active].at(-1),true,'wire-end-node')+
      
      pulse(paths[active])+(count>=5?pulse(paths[alt],true):'');
    // Only three routes can touch floating badges. Their stationary end never moves.
    // Keep SVG bounds and the central rail fixed; update just local path coordinates.
    if(moving){
      const trackNodes=[...svg.querySelectorAll('.circuit-track')],pins=svg.querySelector('.circuit-pins'),startNode=svg.querySelector('.wire-start-node'),endNode=svg.querySelector('.wire-end-node'),pulseNodes=[...svg.querySelectorAll('.circuit-halo,.circuit-pulse')];
      svg.moveEndpoints=(da,db)=>{
        const p=g.points.map(v=>pt(v.x,v.y)),n=p.length;
        const shift=(v,d)=>{v.x+=d.x;v.y+=d.y};
        if(opts.movingA){
          shift(p[0],da);
          if(n>2){
            const a=g.points[0],b=g.points[1];
            if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))p[1].y+=da.y;else p[1].x+=da.x;
          }
        }
        if(opts.movingB){
          shift(p[n-1],db);
          if(n>2){
            const a=g.points[n-2],b=g.points[n-1];
            if(Math.abs(b.x-a.x)>=Math.abs(b.y-a.y))p[n-2].y+=db.y;else p[n-2].x+=db.x;
          }
        }
        const updated=Array.from({length:count},(_,i)=>pinnedTrack(p,(i-(count-1)/2)*spacing,opts.movingA?shiftBox(a,da):a,opts.movingB?shiftBox(b,db):b).map(local));
        if(updated.some(t=>t.length<2))return;
        for(let parity=0;parity<2;parity++)trackNodes[parity]?.setAttribute('d',updated.filter((_,i)=>i%2===parity).map(chamfer).join(' '));
        pins?.setAttribute('d',updated.flatMap(t=>[t[0],t.at(-1)]).map(v=>'M'+(v.x+1.15)+' '+v.y+' a1.15 1.15 0 1 0 -2.3 0 a1.15 1.15 0 1 0 2.3 0 Z').join(' '));
        for(const [node,v] of [[startNode,updated[active][0]],[endNode,updated[active].at(-1)]]){node?.setAttribute('cx',v.x);node?.setAttribute('cy',v.y)}
        pulseNodes.forEach((node,i)=>node.setAttribute('d',chamfer(updated[i<2?active:alt])));
      };
    }
    return moving?svg:compositeRoute(svg,paths[active],index,opts);
  }
  // A pulse ends at a shape. One second later, wash light over that shape's own label.
  const energyTimers=new WeakMap(),lastEnergy=new WeakMap();
  function labelOf(shape){
    if(!shape)return null;
    if(shape.matches('.app-card'))return shape.querySelector('h3');
    if(shape.matches('.float'))return shape.querySelector('b');
    if(shape.matches('.hero-image'))return shape.querySelector('.image-caption strong');
    if(shape.matches('.nav'))return shape.querySelector('.brand>span:not(.brand-mark)');
    if(shape.matches('.about'))return shape.querySelector('h2');
    if(shape.matches('.guide'))return shape.querySelector('strong');
    if(shape.matches('.search'))return shape.querySelector('input');
    if(shape.matches('.download,.music-toggle'))return shape.querySelector(':scope > span:not(.fluid-light)');
    if(shape.matches('.primary,.chip,.version,.feature-tags > span,.nav nav a')){
      const existing=shape.querySelector(':scope > .energy-label');if(existing)return existing;
      const text=[...shape.childNodes].find(n=>n.nodeType===3&&n.textContent.trim());if(!text)return null;
      const span=document.createElement('span');span.className='energy-label';span.textContent=text.textContent;shape.replaceChild(span,text);return span;
    }
    return null; // Icons and unlabeled shapes have no text to illuminate.
  }
  // Instant glow on arrival. A fixed prepared text node avoids adding nested chips mid-animation.
  let activeEnergy=0;
  function queueEnergy(shape,route){
    if(!shape||criticalPause()||matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const maxEnergy=document.documentElement.classList.contains('scroll-priority')||document.documentElement.classList.contains('performance-lite')?1:innerWidth<800?2:3;
    if(!route.isConnected||!shape.isConnected||activeEnergy>=maxEnergy)return;
    if(performance.now()-(lastEnergy.get(shape)||-1e9)<2200)return;
    const r=shape.getBoundingClientRect();if(r.bottom<=0||r.top>=innerHeight)return;
    const label=labelOf(shape);if(!label)return;
    lastEnergy.set(shape,performance.now());activeEnergy++;
    let done=false;const finish=()=>{if(done)return;done=true;label.classList.remove('energy-input','energy-travel');activeEnergy=Math.max(0,activeEnergy-1)};
    if(label.matches('input')){label.classList.add('energy-input');setTimeout(finish,900);return}
    label.style.setProperty('--energy-ink',getComputedStyle(label).color||'#e7f7ff');
    label.classList.add('energy-travel');label.addEventListener('animationend',finish,{once:true});setTimeout(finish,1000);
  }
  function prepareLabels(){
    for(const node of document.querySelectorAll('.nav,.primary,.download,.chip,.float,.hero-image,.app-card,.version,.feature-tags > span,.guide,.search,.about,.music-toggle,.nav nav a'))labelOf(node);
  }
  function mount(container,links,width,height,extra=[]){
    const anchors=[];
    for(const item of links)for(const r of [item.a,item.b])if(r&&!anchors.some(x=>sameRect(x,r)))anchors.push(r);
    const obstacles=[...anchors];for(const r of extra)if(r&&!obstacles.some(x=>sameRect(x,r)))obstacles.push(r);
    const degree=new Map(anchors.map(r=>[r,0])),find=r=>anchors.find(x=>sameRect(x,r)),mark=r=>{const key=find(r);if(key)degree.set(key,1+(degree.get(key)||0))};
    function connect(link){
      if(!link.a||!link.b||sameRect(link.a,link.b))return false;
      const opts={...(link.opts||{}),obstacles,scopeHeight:height};
      if(link.a.el?.matches('.float'))opts.movingA=link.a.el;if(link.b.el?.matches('.float'))opts.movingB=link.b.el;
      const route=makeRoute(link.a,link.b,width,serial++,opts);
      if(!route)return false;
      container.append(route);mark(link.a);mark(link.b);
      if(route.moveEndpoints)motionRoutes.push({route,a:opts.movingA||null,b:opts.movingB||null,ax:link.a.l,ay:link.a.t,bx:link.b.l,by:link.b.t,last:null});
      if(observer)observer.observe(route);else{route.classList.add('route-in-view');visibleRoutes.add(route);pulseBudget()}
      route.onPulseArrival=forward=>queueEnergy(forward?link.b.el:link.a.el,route);
      const pulse=route.querySelector('.circuit-pulse');
      if(pulse)pulse.addEventListener('animationiteration',event=>{
        const seconds=parseFloat(getComputedStyle(pulse).animationDuration)||4;
        const iteration=Math.round(event.elapsedTime/seconds),forward=(iteration%2===1)!==route.classList.contains('reverse');
        queueEnergy(forward?link.b.el:link.a.el,route);
      });
      return true;
    }
    const preferredY=container.getBoundingClientRect().top;
    for(const link of links){
      const priority=Math.abs(((link.a?.t||0)+(link.b?.t||0))/2+(container.classList.contains('circuit-local')?preferredY:-window.scrollY));
      enqueue(()=>connect(link),priority);
    }
    // Recovery is split as well: no long loop of failed routes in one frame.
    for(const a of anchors)enqueue(()=>{
      if(degree.get(a)>0)return;
      const dist=r=>Math.hypot((a.l+a.r-r.l-r.r)/2,(a.t+a.b-r.t-r.b)/2);
      const nearby=anchors.filter(b=>!sameRect(a,b)).sort((p,q)=>dist(p)-dist(q));
      for(const b of nearby.slice(0,7))if(connect({a,b,opts:{count:1,local:container.classList.contains('circuit-local')}}))break;
    },100000);
    enqueue(()=>{
      container.dataset.circuitAnchorCount=String(anchors.length);container.dataset.circuitConnectedCount=String(anchors.filter(a=>degree.get(a)>0).length);
      container.dataset.circuitUnconnected=anchors.filter(a=>!degree.get(a)).map(a=>a.el?.id||a.el?.className||'shape').join(',');
    },200000);
  }
  function localCircuit(host,links){
    if(!host||!links.length)return;
    let localLayer=host.querySelector(':scope > .circuit-local');
    if(!localLayer){localLayer=document.createElement('div');localLayer.className='circuit-local';localLayer.setAttribute('aria-hidden','true');host.classList.add('circuit-host');host.prepend(localLayer)}
    else localLayer.replaceChildren();
    const base=host.getBoundingClientRect(),width=base.width;
    const localLinks=links.map(([a,b,options])=>({a:box(a,base),b:box(b,base),opts:{local:true,...options}}));
    const textAndMedia=[...host.querySelectorAll('.brand>span:not(.brand-mark),.app-id h3,.app-id p,.app-id .tag,.app-copy h4,.app-copy>p,details,.app-meta,.media-note,.video-frame,.game-feature,.gallery,.guide ol,.guide p')].map(el=>box(el,base)).filter(Boolean);
    mount(localLayer,localLinks,width,base.height,textAndMedia);
  }
  function rebuild(){
    timer=0;
    if(document.hidden)return;
    if(pauseDecoration()){timer=setTimeout(rebuild,220);return}
    prepareLabels();
    const base=document.body.getBoundingClientRect(),w=Math.max(320,document.documentElement.clientWidth);
    const sig=[w,...[...document.querySelectorAll('.nav,.hero-copy,.hero-image,.primary,.music-toggle,.search,.filters .chip,.app-card,.app-icon,.version,.feature-tags > span,.guide,.download,.about')].map(el=>{
      const r=el.getBoundingClientRect();return [r.left-base.left,r.top-base.top,r.width,r.height].map(n=>Math.round(n/2)).join(':');
    })].join('|');
    if(sig===lastLayout)return;
    lastLayout=sig;buildEpoch++;idleJobs=[];serial=0;motionRoutes=[];visibleRoutes.clear();
    const sel=s=>document.querySelector(s),boxes=s=>[...document.querySelectorAll(s)].map(el=>box(el,base)).filter(Boolean);
    const nav=sel('.nav'),hero=sel('.hero-image'),cta=sel('.hero .primary'),music=sel('#background-music-toggle'),search=sel('.search'),about=sel('.about');
    const floats=[...document.querySelectorAll('.hero-visual .float')].map(el=>({el,box:box(el,base)})).filter(f=>f.box),chips=boxes('.filters .chip'),cards=boxes('.app-card:not([hidden])');
    const g=[];
    const link=(a,b,opts={})=>{if(a&&b)g.push({a,b,opts})};
    link(box(nav,base),box(cta,base),{count:7,side:'l'});
    if(music){link(box(cta,base),box(music,base),{count:3});link(box(music,base),box(hero,base),{count:3,side:'l',enterTop:true,anchorA:'l'})}
    else link(box(cta,base),box(hero,base),{count:5});
    floats.forEach((f,i)=>{
      if(i===0&&music)link(box(music,base),f.box,{count:7,side:'r',anchorA:'r',anchorB:'r',movingB:f.el});
      else link(box(hero,base),f.box,{count:4,side:'r',anchorA:'r',anchorB:'r',movingB:f.el});
    });
    if(floats.length>1)link(floats[0].box,floats[1].box,{count:6,side:'r',movingA:floats[0].el,movingB:floats[1].el});

    link(box(hero,base),box(search,base),{count:7,side:'l'});
    if(chips.length){
      const input=box(search,base);
      for(let i=0;i<chips.length;i++)link(input,chips[i],{count:[3,4,5,6][i%4],directGap:true,side:i%2?'r':'l'});
      for(let i=1;i<chips.length;i++)link(chips[i-1],chips[i],{count:3});
    }
    if(cards.length){
      if(chips.length){for(const i of [...new Set([0,chips.length-1])])link(chips[i],cards[0],{count:i?7:5,directGap:true,side:i%2?'r':'l'})}
      else link(box(search,base)||box(hero,base),cards[0],{count:7,side:'r'});
      for(let i=1;i<cards.length;i++)link(cards[i-1],cards[i],{count:i%2?5:7});link(cards.at(-1),box(about,base),{count:5,side:'l'})}
    else link(box(search,base),box(about,base),{count:4});
    observer?.disconnect();document.querySelectorAll('.circuit-route').forEach(el=>el.disposePulse?.());layer.replaceChildren();document.querySelectorAll('.circuit-local').forEach(el=>el.remove());
    if('IntersectionObserver'in window)observer=new IntersectionObserver(entries=>{
      for(const entry of entries){entry.target.classList.toggle('route-in-view',entry.isIntersecting);if(entry.isIntersecting)visibleRoutes.add(entry.target);else{visibleRoutes.delete(entry.target);entry.target.classList.remove('route-visible');entry.target.setPulseActive?.(false)}}
      pulseBudget();
    },{threshold:0});
    const outsideText=boxes('.hero-copy h1,.hero-copy>p,.hero-copy .eyebrow,.hero-note>span,.catalog-head h2,.catalog-head p,.catalog-head .eyebrow,.install-note,.footer');
    mount(layer,g,w,Math.max(document.body.scrollHeight,base.height),outsideText);
    // Small nav shapes form a separate circuit under the glass, not across labels.
    if(nav){const controls=[nav.querySelector('.brand-mark'),...nav.querySelectorAll('nav a,nav button')].filter(Boolean);localCircuit(nav,controls.slice(1).map((el,i)=>[controls[i],el,{count:i?3:4,top:i===0}]))}
    // Connect product icons, version chips, feature pills, metadata and download controls.
    function buildCard(card){
      const icon=card.querySelector('.app-icon'),version=card.querySelector('.version'),tags=[...card.querySelectorAll('.feature-tags > span')],download=card.querySelector('.download'),guide=card.querySelector('.guide'),pairs=[];
      if(icon&&version)pairs.push([icon,version,{top:true,count:4}]);
      if(tags.length){if(version)pairs.push([version,tags[0],{count:3,side:'r',enterTop:true,anchorA:'r'}]);for(let i=1;i<tags.length;i++)pairs.push([tags[i-1],tags[i],{count:i%2?3:4,directGap:true}])}
      if(guide&&tags.length)pairs.push([tags.at(-1),guide,{count:4,side:'r',anchorA:'r',anchorB:'r'}]);
      if(download&&(guide||tags.length||version))pairs.push([guide||tags.at(-1)||version,download,{count:4,side:'r',anchorA:'r',anchorB:'r'}]);
      localCircuit(card,pairs);
    }
    localVisibilityObserver?.disconnect();
    if('IntersectionObserver'in window){
      const epoch=buildEpoch;
      localVisibilityObserver=new IntersectionObserver(entries=>{
        if(epoch!==buildEpoch)return;
        for(const e of entries)if(e.isIntersecting){localVisibilityObserver.unobserve(e.target);buildCard(e.target)}
        idleJobs.sort((a,b)=>a.priority-b.priority);pump();
      },{rootMargin:'480px 0px'});
      for(const card of document.querySelectorAll('.app-card:not([hidden])'))localVisibilityObserver.observe(card);
    }else for(const card of document.querySelectorAll('.app-card:not([hidden])'))buildCard(card);
    idleJobs.sort((a,b)=>a.priority-b.priority);pump();
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(rebuild,260)}
  function motionAllowed(){
    const root=document.documentElement;
    return !matchMedia('(max-width:800px)').matches&&heroInView&&!document.hidden&&!root.classList.contains('scroll-priority')&&!root.classList.contains('media-priority')&&!root.classList.contains('download-priority')&&!root.classList.contains('performance-lite')&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
  }
  function trackMotion(now){
    motionFrame=0;if(!motionAllowed())return;if(now-lastMotion<70){motionFrame=requestAnimationFrame(trackMotion);return}lastMotion=now;
    // Read the two floating bounds first; then update only their four narrow paths.
    const base=document.body.getBoundingClientRect(),cache=new Map();
    const position=el=>{if(!cache.has(el))cache.set(el,box(el,base));return cache.get(el)};
    for(const item of motionRoutes){
      if(!item.route.classList.contains('route-in-view'))continue;
      const a=item.a?position(item.a):null,b=item.b?position(item.b):null;
      const da=a?pt(a.l-item.ax,a.t-item.ay):pt(0,0),db=b?pt(b.l-item.bx,b.t-item.by):pt(0,0);
      const key=[da.x,da.y,db.x,db.y].map(v=>Math.round(v*2)/2).join(',');
      if(key!==item.last){item.last=key;item.route.moveEndpoints(da,db)}
    }
    motionFrame=requestAnimationFrame(trackMotion);
  }
  function syncMotion(){if(motionAllowed()){if(!motionFrame)motionFrame=requestAnimationFrame(trackMotion)}else if(motionFrame){cancelAnimationFrame(motionFrame);motionFrame=0}}
  setTimeout(rebuild,60);
  let layoutWidth=document.documentElement.clientWidth;window.addEventListener('resize',()=>{const w=document.documentElement.clientWidth;if(Math.abs(w-layoutWidth)>1){layoutWidth=w;schedule();syncMotion()}},{passive:true});window.addEventListener('load',schedule,{once:true});
  setInterval(()=>{if(!pauseDecoration()&&visibleRoutes.size>(innerWidth<800?5:9)){activeTurn+=3;pulseBudget()}},6500);
  if('ResizeObserver'in window){resizeObserver=new ResizeObserver(schedule);for(const el of document.querySelectorAll('.nav,.hero,.hero-image,.catalog,.app-card,.about'))resizeObserver.observe(el)}
  if('IntersectionObserver'in window){const hero=document.querySelector('.hero');if(hero)new IntersectionObserver(entries=>{heroInView=entries[0].isIntersecting;syncMotion()},{threshold:0}).observe(hero)}
  if('MutationObserver'in window)new MutationObserver(()=>{syncMotion();pulseBudget()}).observe(document.documentElement,{attributes:true,attributeFilter:['class']});
  document.addEventListener('visibilitychange',()=>{syncMotion();pulseBudget();if(!document.hidden)schedule()});syncMotion();
  document.fonts?.ready.then(schedule).catch(()=>{});
})();
/* Existing soundtrack: try autoplay after 3 seconds. WebViews may require a
   gesture, so use the first real interaction directly, including early taps.
   Preserve explicit mute and pause while video/download activity takes priority. */
(()=>{
  const audio=document.getElementById('background-music'),button=document.getElementById('background-music-toggle');
  if(!audio||!button)return;
  let enabled=true,pending=null,delayElapsed=false,blocked=false,failed=false,sequence=0,lastScrollTry=-Infinity,scrollTried=false;
  try{enabled=localStorage.getItem('econogreen-music')!=='off'}catch(_){}
  audio.volume=.9;
  const label=button.querySelector('span'),media=[...document.querySelectorAll('video')];
  const otherPlaying=()=>media.some(v=>!v.paused&&!v.ended),downloadBusy=()=>!!document.querySelector('a[data-apk][aria-busy=true]');
  function prepare(){
    if(!enabled||audio.getAttribute('src')||!audio.dataset.src)return;
    audio.preload='metadata';audio.src=audio.dataset.src;
  }
  function update(){
    const playing=!audio.paused&&!pending;
    const action=!enabled?'Enable background music':playing?'Mute background music':blocked||failed?'Tap to play background music':'Background music on';
    button.setAttribute('aria-pressed',String(enabled));
    button.setAttribute('aria-label',action);
    button.classList.toggle('is-playing',playing);
    button.title=action;
    if(label)label.textContent=!enabled?'Music off':playing?'Music on':blocked||failed?'Tap for music':'Music';
  }
  function start(trusted=false,allowEarly=false){
    if(!enabled||(!delayElapsed&&!trusted&&!allowEarly)||otherPlaying()||downloadBusy()||document.hidden)return;
    // A real tap can replace a pending automatic attempt. Calling play() on
    // the same element does not create a second soundtrack instance.
    if(pending&&(!trusted||pending==='gesture'))return;
    if(!audio.paused&&!pending)return;
    prepare();const attempt=++sequence;pending=trusted?'gesture':'auto';blocked=false;failed=false;update();
    function fail(error){if(attempt!==sequence)return;blocked=error?.name==='NotAllowedError';failed=!blocked}
    try{
      Promise.resolve(audio.play()).then(()=>{
        if(attempt!==sequence)return;
        if(!enabled||otherPlaying()||downloadBusy()||document.hidden){audio.pause();return}
        blocked=false;failed=false;
      }).catch(fail).finally(()=>{if(attempt===sequence){pending=null;update()}});
    }catch(error){fail(error);if(attempt===sequence){pending=null;update()}}
  }
  function stop(){sequence++;pending=null;audio.pause();update()}
  function remember(){try{localStorage.setItem('econogreen-music',enabled?'on':'off')}catch(_){}}
  button.addEventListener('click',()=>{
    // A blocked or paused track needs a retry, not an accidental persistent mute.
    if(enabled&&!audio.paused&&!pending){enabled=false;remember();stop();return}
    enabled=true;remember();start(true);update();
  });
  function gesture(e){
    if(!e.isTrusted||e.repeat)return;
    if(e.target instanceof Element&&e.target.closest('#background-music-toggle,video,a[data-apk]'))return;
    // Invoke play directly inside the trusted event. Timers lose activation.
    start(true);
  }
  for(const event of ['pointerdown','pointerup','touchend','click'])document.addEventListener(event,gesture,{passive:true,capture:true});
  document.addEventListener('keydown',gesture,{capture:true});
  function scrollGesture(e){
    if(!e.isTrusted||!enabled||pending||!audio.paused)return;
    const now=performance.now(),activation=navigator.userActivation;
    if(now-lastScrollTry<1800)return;
    // Scrolling frequently is not a playback permission. Try once, then rely on
    // a real touch/pointer/key gesture unless the browser reports activation.
    if(scrollTried&&blocked&&!activation?.isActive&&!activation?.hasBeenActive)return;
    lastScrollTry=now;scrollTried=true;start(false,true);
  }
  document.addEventListener('wheel',scrollGesture,{passive:true,capture:true});
  document.addEventListener('scroll',scrollGesture,{passive:true,capture:true});

  prepare();update();
  setTimeout(()=>{delayElapsed=true;start()},Math.max(0,3000-performance.now()));
  for(const v of media){v.addEventListener('play',stop);for(const event of ['pause','ended','emptied'])v.addEventListener(event,()=>start())}
  document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();else start()});
  for(const event of ['play','playing','pause','ended'])audio.addEventListener(event,update);
  audio.addEventListener('error',()=>{failed=true;update()});
  if('MutationObserver'in window){const observer=new MutationObserver(()=>{if(downloadBusy())stop();else start()});for(const link of document.querySelectorAll('a[data-apk]'))observer.observe(link,{attributes:true,attributeFilter:['aria-busy']})}
})();

/* On-demand backdrop and poster loading; the two hero tiles can load first. */
(()=>{
  const root=document.documentElement,tiles=[...document.querySelectorAll('.tech-tile')],videos=[...document.querySelectorAll('video[data-poster]')],images=[...document.querySelectorAll('img[data-src]')];
  let started=false,farReady=false,bgTimer=0;
  function enableFar(){
    if(farReady)return;if(root.classList.contains('download-priority')){clearTimeout(bgTimer);bgTimer=setTimeout(enableFar,2000);return}farReady=true;
    tiles.slice(4).forEach((el,i)=>setTimeout(()=>el.classList.add('bg-ready'),i*270));
  }
  function start(){
    if(started)return;started=true;
    tiles.slice(2,4).forEach((el,i)=>setTimeout(()=>el.classList.add('bg-ready'),120+i*260));
    bgTimer=setTimeout(enableFar,2300);
  }
  function nearScroll(){if(started&&window.scrollY>90){clearTimeout(bgTimer);enableFar();window.removeEventListener('scroll',nearScroll)}}
  window.addEventListener('scroll',nearScroll,{passive:true});
  start();
  const loadMedia=v=>{if(v.dataset.poster&&!v.poster)v.poster=v.dataset.poster;if(v.dataset.src&&v.tagName==='IMG'){v.src=v.dataset.src;v.removeAttribute('data-src')}};
  function observeMedia(){
    if('IntersectionObserver'in window){const io=new IntersectionObserver(entries=>{for(const e of entries)if(e.isIntersecting){loadMedia(e.target);io.unobserve(e.target)}},{rootMargin:'190px 0px'});[...images,...videos].forEach(v=>io.observe(v))}
    else [...images,...videos].forEach(loadMedia);
  }
  observeMedia();
})();
