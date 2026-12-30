// v36+ explicitly versioned full and differential payloads; old routes untouched.
async function stagedVersions(request,env,app,defaultVersion=null) {
  if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  const q=new URL(request.url).searchParams;
  const isDelta=app.endsWith("-delta"),kind=app.includes("windows")?"windows":"android";
  const v=q.get("v")||defaultVersion,from=q.get("from");
  const version=x=>typeof x==="string"&&/^([1-9][0-9]{0,8})$/.test(x);
  if(!version(v)||Number(v)<36||(isDelta?(!version(from)||Number(from)>=Number(v)||q.size!==2):([...q.keys()].some(k=>k!=="v"&&k!=="native")||q.getAll("v").length>1||q.getAll("native").length>1||q.has("native")&&q.get("native")!=="1")))
    return new Response("Version not available",{status:404,headers:{"Cache-Control":"no-store"}});
  const prefix=isDelta?"downloads/offroad-deltas/"+kind+"/v"+v+"-from"+from+"/":"downloads/offroad-releases/"+kind+"/v"+v+"/";
  let item;
  try {
    const response=await env.ASSETS.fetch(new Request(new URL("/"+prefix+"manifest.json",request.url)));
    if(response.status===404||response.status===410||response.ok&&/text\/html/i.test(response.headers.get("Content-Type")||""))return new Response("Release not available",{status:404,headers:{"Cache-Control":"no-store"}});
    if(!response.ok)throw Error("Release metadata fetch failed");
    item=await response.json();
    const ext=kind==="windows"?".zip":isDelta?(v==="40"&&from==="38"?".amapd":".amdelta"):".apk";
    if(!item||typeof item.file!=="string"||!item.file.endsWith(ext)||!/^[A-Za-z0-9._-]+$/.test(item.file)||
      !/^[a-f0-9]{64}$/.test(item.etag)||!Number.isSafeInteger(item.size)||item.size<=0||item.size>524288000||
      item.targetVersionCode!==Number(v)||(isDelta&&item.baseVersionCode!==Number(from))||!Array.isArray(item.parts)||!item.parts.length||item.parts.length>180)
      throw Error("Invalid release metadata");
    let total=0;
    for(const [i,p] of item.parts.entries()){
      const exact=prefix+"part-"+String(i).padStart(3,"0")+".bin";
      if(!p||p.path!==exact||!Number.isSafeInteger(p.size)||p.size<=0||p.size>6000000)throw Error("Invalid release part");
      total+=p.size;
    }
    if(total!==item.size)throw Error("Incomplete release metadata");
    return localDownload(request,env,{file:item.file,size:item.size,etag:item.etag,mime:kind==="windows"?"application/zip":isDelta?"application/octet-stream":"application/vnd.android.package-archive",stream:true,parts:item.parts});
  }catch(e){return new Response("Release temporarily unavailable",{status:503,headers:{"Retry-After":"3","Cache-Control":"no-store"}});}
}


