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
