async function localDownload(request,env,item){
  if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  const etag='"'+item.etag+'"',size=item.size;
  const h=new Headers({"Content-Type":item.mime||"application/vnd.android.package-archive","Content-Disposition":'attachment; filename="'+item.file+'"',"Accept-Ranges":"bytes","ETag":etag,"Cache-Control":"public, max-age=3600, no-transform","X-Content-Type-Options":"nosniff"});
  let start=0,end=size-1,range=request.headers.get("Range"),ifRange=request.headers.get("If-Range"),status=200;
  if(range&&(!ifRange||ifRange===etag)){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(match&&(match[1]||match[2])){
      if(!match[1])start=Math.max(0,size-Number(match[2]));
      else {start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}
    }else start=size;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=size||start>end){h.set("Content-Range","bytes */"+size);return new Response(null,{status:416,headers:h})}
    status=206;h.set("Content-Range","bytes "+start+"-"+end+"/"+size);
  }
  h.set("Content-Length",String(end-start+1));
  if(request.method==="HEAD")return new Response(null,{status,headers:h});
  if(item.stream){
    const stream=new FixedLengthStream(end-start+1);
    const writer=stream.writable.getWriter();
    async function sendParts(){
      let base=0;
      try{
        for(const part of item.parts){
          const first=base;
          base+=part.size;
          if(first>end)break;
          if(base<=start)continue;
          const response=await env.ASSETS.fetch(new Request(new URL("/"+part.path,request.url)));
          if(!response.ok)throw Error("Missing release part");
          const bytes=new Uint8Array(await response.arrayBuffer());
          if(bytes.length!==part.size)throw Error("Wrong release part size");
          await writer.write(bytes.subarray(Math.max(0,start-first),Math.min(part.size,end-first+1)));
        }
        await writer.close();
      }catch(error){await writer.abort(error).catch(()=>{});}
    }
    void sendParts();
    return new Response(stream.readable,{status,headers:h});
  }
  try{
    const out=new Uint8Array(end-start+1);let base=0,written=0;
    for(const part of item.parts){
      const pstart=base,pend=base+part.size-1;base+=part.size;
      if(pend<start||pstart>end)continue;
      const res=await env.ASSETS.fetch(new Request(new URL("/"+part.path,request.url)));
      if(!res.ok)throw Error("part unavailable");
      const bytes=new Uint8Array(await res.arrayBuffer());if(bytes.byteLength!==part.size)throw Error("part size mismatch");
      const from=Math.max(start,pstart)-pstart,to=Math.min(end,pend)-pstart+1;
      const segment=bytes.subarray(from,to);out.set(segment,written);written+=segment.length;
    }
    if(written!==out.length)throw Error("incomplete range");
    return new Response(out,{status,headers:h});
  }catch(e){return new Response("Download temporarily unavailable",{status:503,headers:{"Retry-After":"3","Cache-Control":"no-store"}})}
}
