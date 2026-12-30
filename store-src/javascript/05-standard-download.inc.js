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

