
const CACHE='sara-study-gh-v1';
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const c=await caches.open(CACHE),base=self.registration.scope;
 const page=await fetch(new URL('index.html',base),{cache:'reload'});if(!page.ok)throw Error('page');
 await c.put(new URL('index.html',base),page.clone());await c.put(base,page);
 await c.addAll(['manifest.webmanifest','icon-192.png','icon-512.png']);
 // Preserve previously saved course files, without re-downloading.
 for(const k of (await caches.keys()).filter(k=>/^sara-study-gh-v[0-9]+$/.test(k)).reverse()){
  const prev=await caches.open(k);
  for(const req of await prev.keys()){
   if(!/\.(mp3|pdf|lrec)$/i.test(new URL(req.url).pathname))continue;
   if(!req.url.startsWith(base)||await c.match(req))continue;
   const r=await prev.match(req);if(r&&r.status===200)await c.put(req,r);
  }
 }
 await self.skipWaiting();
})()));
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const req=event.request,u=new URL(req.url);
 if(req.method!=='GET'||u.origin!==self.location.origin)return;
 // Safari must make its own native media range requests. Offline audio uses a local Blob URL.
 if(/\.mp3$/i.test(u.pathname))return;
 event.respondWith((async()=>{
  const c=await caches.open(CACHE);
  let cached=await c.match(req.url);
  // Only serve the matching version's entry from cache; other version queries can refresh.
  if(!cached&&req.mode==='navigate'&&u.pathname===new URL(self.registration.scope).pathname)cached=await c.match(self.registration.scope);
  const range=req.headers.get('Range');
  if(cached&&range){
   const b=await cached.blob(),m=/^bytes=(\d*)-(\d*)$/.exec(range);
   if(!m)return new Response(null,{status:416});
   let start=m[1]?Number(m[1]):Math.max(0,b.size-Number(m[2])),end=m[1]?(m[2]?Math.min(Number(m[2]),b.size-1):b.size-1):b.size-1;
   if(start>end||start>=b.size)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+b.size}});
   return new Response(b.slice(start,end+1),{status:206,headers:{'Content-Type':cached.headers.get('Content-Type')||'application/octet-stream','Content-Range':'bytes '+start+'-'+end+'/'+b.size,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
  }
  if(cached)return cached;
  try{return await fetch(req);}catch(e){if(req.mode==='navigate'){const page=await c.match(new URL('index.html',self.registration.scope).href);if(page)return page;}return new Response('Offline: save this file first',{status:503});}
 })());
});
