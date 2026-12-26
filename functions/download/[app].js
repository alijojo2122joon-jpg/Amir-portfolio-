const APPS = {
  cut: { url: "https://github.com/alijojo2122joon-jpg/Amiri-video-edit/releases/download/v1.1.0-build40/AmiriCut-1.1.0.apk", file: "AmiriCut-1.1.0.apk" },
  offroad: { url: "https://github.com/alijojo2122joon-jpg/amiri-offroad-native/releases/download/localtest-v26/AmiriOffroad-LocalTest-v26.apk", file: "AmiriOffroad-LocalTest-v26.apk" }
};
const DNS_SIZE=96172,DNS_ETAG='"7ba37d9ab53104949494329544c23e92c1262f6fd64a6c762ce5f750e0ca3"';
async function dnsDownload(request,env){
  if(!["GET","HEAD"].includes(request.method))return new Response("Method not allowed",{status:405,headers:{Allow:"GET, HEAD"}});
  const h=new Headers({"Content-Type":"application/vnd.android.package-archive","Content-Disposition":'attachment; filename="Amiri-DNS-2.0.0.apk"',"Accept-Ranges":"bytes","ETag":DNS_ETAG,"Cache-Control":"public, max-age=3600, no-transform","X-Content-Type-Options":"nosniff"});
  let start=0,end=DNS_SIZE-1,range=request.headers.get("Range"),ifRange=request.headers.get("If-Range"),status=200;
  if(range&&(!ifRange||ifRange===DNS_ETAG)){
    const match=/^bytes=(\d*)-(\d*)$/.exec(range);
    if(match&&(match[1]||match[2])){
      if(!match[1])start=Math.max(0,DNS_SIZE-Number(match[2]));
      else {start=Number(match[1]);if(match[2])end=Math.min(end,Number(match[2]))}
    }else start=DNS_SIZE;
    if(!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=DNS_SIZE||start>end){h.set("Content-Range","bytes */"+DNS_SIZE);return new Response(null,{status:416,headers:h})}
    status=206;h.set("Content-Range","bytes "+start+"-"+end+"/"+DNS_SIZE);
  }
  h.set("Content-Length",String(end-start+1));
  if(request.method==="HEAD")return new Response(null,{status,headers:h});
  const upstream=await env.ASSETS.fetch(new Request(new URL("/downloads/Amiri-DNS-2.0.0.apk",request.url)));
  if(!upstream.ok)return new Response("Download temporarily unavailable",{status:503});
  const bytes=await upstream.arrayBuffer();
  if(bytes.byteLength!==DNS_SIZE)return new Response("Download temporarily unavailable",{status:503});
  return new Response(bytes.slice(start,end+1),{status,headers:h});
}
export async function onRequest({ request, params, env }) {
  if(params.app==="dns")return dnsDownload(request,env);
  const item = APPS[params.app];
  if (!item) return new Response("Not found", {status:404});
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", {status:405,headers:{"Allow":"GET, HEAD"}});
  // Keep the public URL stable across retries, including native browser resumes.
  const headers = new Headers();
  const range = request.headers.get("Range");
  if (range) {
    if (!/^bytes=\d*-\d*$/.test(range)) return new Response("Invalid range",{status:416});
    headers.set("Range",range);
    const ifRange=request.headers.get("If-Range");if(ifRange)headers.set("If-Range",ifRange);
  }
  try {
    const upstream = await fetch(item.url,{method:request.method,redirect:"follow",headers});
    if (!upstream.ok && upstream.status!==416) { if (upstream.body) await upstream.body.cancel(); return new Response("Download temporarily unavailable. Retry.",{status:503,headers:{"Retry-After":"3","Cache-Control":"no-store"}}); }
    const h = new Headers({"Content-Type":"application/vnd.android.package-archive","Content-Disposition":'attachment; filename="'+item.file+'"',"X-Content-Type-Options":"nosniff","Cache-Control":"public, max-age=3600, no-transform"});
    for(const name of ["Content-Length","Content-Range","Accept-Ranges","ETag","Last-Modified"]) {const v=upstream.headers.get(name);if(v)h.set(name,v);}
    return new Response(request.method==="HEAD"?null:upstream.body,{status:upstream.status,headers:h});
  } catch(e) { return new Response("Download temporarily unavailable. Retry.",{status:503,headers:{"Retry-After":"3","Cache-Control":"no-store"}}); }
}
