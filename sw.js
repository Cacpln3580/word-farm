// Word Farm PWA: public application shell only; never cache auth, database or dictionary requests.
const PREFIX='word-farm-shell-', CACHE=PREFIX+'v0102-1';
const ROOT=new URL('./',self.location.href).href;
const ASSETS=['manifest.webmanifest','icon-192.png','icon-512.png','icon-maskable.png'];
self.addEventListener('install',e=>{e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll([ROOT,...ASSETS.map(x=>new URL(x,ROOT).href)]);await self.skipWaiting()})())});
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(k.startsWith(PREFIX)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
self.addEventListener('fetch',e=>{const r=e.request,u=new URL(r.url);if(r.method!=='GET'||u.origin!==self.location.origin)return;
 const canonical=u.href===ROOT||u.href===new URL('index.html',ROOT).href;
 if(r.mode==='navigate'&&canonical){e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r,{cache:'no-cache'});if(res.ok){try{await c.put(ROOT,res.clone())}catch{}}return res}catch{return (await c.match(ROOT))||Response.error()}})());return;}
 if(ASSETS.some(x=>u.href===new URL(x,ROOT).href))e.respondWith((async()=>{const c=await caches.open(CACHE);try{const res=await fetch(r);if(res.ok){try{await c.put(r,res.clone())}catch{}}return res}catch{return (await c.match(r))||Response.error()}})());
});
