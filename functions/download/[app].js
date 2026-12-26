const APPS = {
  cut: { url: "https://github.com/alijojo2122joon-jpg/Amiri-video-edit/releases/download/v1.1.0-build40/AmiriCut-1.1.0.apk", file: "AmiriCut-1.1.0.apk" },
  offroad: { url: "https://github.com/alijojo2122joon-jpg/amiri-offroad-native/releases/download/localtest-v26/AmiriOffroad-LocalTest-v26.apk", file: "AmiriOffroad-LocalTest-v26.apk" }
};
export async function onRequest({ request, params }) {
  const item = APPS[params.app];
  if (!item) return new Response("Not found", {status:404});
  if (!["GET", "HEAD"].includes(request.method)) return new Response("Method not allowed", {status:405,headers:{"Allow":"GET, HEAD"}});
  if (new URL(request.url).searchParams.has("native")) return Response.redirect(item.url,302);
  const headers = new Headers();
  const range = request.headers.get("Range");
  if (range) {
    if (!/^bytes=\d*-\d*$/.test(range)) return new Response("Invalid range",{status:416});
    headers.set("Range",range);
  }
  try {
    const upstream = await fetch(item.url,{method:request.method,redirect:"follow",headers});
    if (!upstream.ok && upstream.status!==416) { if (upstream.body) await upstream.body.cancel(); return Response.redirect(item.url,302); }
    const h = new Headers({"Content-Type":"application/vnd.android.package-archive","Content-Disposition":'attachment; filename="'+item.file+'"',"X-Content-Type-Options":"nosniff","Cache-Control":"public, max-age=3600"});
    for(const name of ["Content-Length","Content-Range","Accept-Ranges"]) {const v=upstream.headers.get(name);if(v)h.set(name,v);}
    return new Response(request.method==="HEAD"?null:upstream.body,{status:upstream.status,headers:h});
  } catch(e) { return Response.redirect(item.url,302); }
}
