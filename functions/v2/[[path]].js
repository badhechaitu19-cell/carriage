export function onRequest({request,env}) {
 const url=new URL(request.url);
 if(request.headers.get("Origin")!==url.origin || !/^\/v2\/(socket|poll)$/.test(url.pathname)) return new Response("Forbidden",{status:403});
 const headers=new Headers(request.headers);
 headers.set("X-Carriage-IP",request.headers.get("CF-Connecting-IP") || "");
 return env.ALPHA.fetch(new Request(request,{headers}));
}