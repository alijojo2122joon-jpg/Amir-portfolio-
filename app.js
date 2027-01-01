/* Storefront catalog, gallery and verified release downloads. */
(()=>{
  // Catalog content is visible immediately; no scroll observer can hide products.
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
      finally{ctr=null;link.removeAttribute('aria-busy');if(!document.querySelector('a[data-apk][aria-busy=true]'))document.documentElement.classList.remove('download-priority');if(received<total){pause.textContent='Resume';pause.hidden=false}else pause.hidden=true;paint(finalMessage||(received===total&&saveReady?'100% · '+mb(total)+' MB saved. Tap Save file to finish; if the in-app browser cannot save, use the browser download link in Chrome.':savedText()))}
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
      }finally{ctr=null;cancel.hidden=true;link.removeAttribute('aria-busy');if(!document.querySelector('a[data-apk][aria-busy=true]'))document.documentElement.classList.remove('download-priority')}
    });
  });
})();
