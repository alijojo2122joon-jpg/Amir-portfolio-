export async function onRequest({ request, params, env }) {
  const v=new URL(request.url).searchParams.get("v");
  if(params.app==="offroad"&&v==="37")return stagedVersions(request,env,params.app);
  if(params.app==="offroad"&&v==="38")return stagedVersions(request,env,params.app);
  if(params.app==="offroad"&&v==="40")return stagedVersions(request,env,params.app);
  if(params.app==="offroad-android-delta"&&v==="40"&&new URL(request.url).searchParams.get("from")==="38")return stagedVersions(request,env,params.app);
  if(params.app==="offroad-windows"&&v==="38")return stagedVersions(request,env,params.app);
  if(params.app==="offroad-windows"&&v==="40")return stagedVersions(request,env,params.app);
  if(params.app==="offroad" && v && v!=="33"){
    if(Object.hasOwn(OFFROAD_HISTORY,v))return localDownload(request,env,OFFROAD_HISTORY[v]);
    return new Response("Version not available",{status:404,headers:{"Cache-Control":"no-store"}});
  }
  if(params.app==="offroad-windows"){
    if(v==="35")return localDownload(request,env,{
  "file": "AmiriOffroad-Windows-v35-x64.zip",
  "size": 163325636,
  "etag": "ce271858d657a9e1dc91ac91933606a2955120703490c9435b5dce7c32a6c0c8",
  "mime": "application/zip",
  "stream": true,
  "parts": [
    {
      "path": "downloads/offroad-windows-v35/part-000.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-001.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-002.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-003.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-004.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-005.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-006.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-007.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-008.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-009.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-010.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-011.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-012.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-013.bin",
      "size": 37914
    },
    {
      "path": "downloads/offroad-windows-v34/part-26.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-27.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-28.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-29.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-30.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-31.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-32.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-33.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-34.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-35.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-36.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-37.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-38.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-39.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-40.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-41.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-42.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-43.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-44.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-45.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-014.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-015.bin",
      "size": 5999275
    },
    {
      "path": "downloads/offroad-windows-v34/part-50.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-51.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-52.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-53.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v35/part-016.bin",
      "size": 1288447
    }
  ]
});
    if(v && v!=="34")return new Response("Version not available",{status:404,headers:{"Cache-Control":"no-store"}});
    return localDownload(request,env,{
  "file": "AmiriOffroad-Windows-v34-x64.zip",
  "size": 163292965,
  "etag": "26ad65df961689fdd7244aa3a867f8d9a351901e269f354da05192cde6ba477f",
  "mime": "application/zip",
  "stream": true,
  "parts": [
    {
      "path": "downloads/offroad-windows-v34/merged-0.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-1.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-2.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-3.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-4.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-5.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/merged-6.bin",
      "size": 6000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-14.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-15.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-16.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-17.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-18.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-19.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-20.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-21.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-22.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-23.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-24.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-25.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-26.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-27.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-28.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-29.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-30.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-31.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-32.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-33.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-34.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-35.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-36.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-37.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-38.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-39.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-40.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-41.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-42.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-43.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-44.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-45.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-46.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-47.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-48.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-49.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-50.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-51.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-52.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-53.bin",
      "size": 3000000
    },
    {
      "path": "downloads/offroad-windows-v34/part-54.bin",
      "size": 1292965
    }
  ]
});
  }
  if(Object.hasOwn(LOCAL_APPS,params.app))return localDownload(request,env,LOCAL_APPS[params.app]);
  const item = Object.hasOwn(APPS,params.app)?APPS[params.app]:null;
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
