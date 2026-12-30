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
