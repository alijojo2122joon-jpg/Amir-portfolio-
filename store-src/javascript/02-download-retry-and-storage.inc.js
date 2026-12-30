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
