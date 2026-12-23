const cacheName="dh-public-offline-2027-v1";
self.addEventListener("install",event=>event.waitUntil((async()=>{
 const cache=await caches.open(cacheName);
 await cache.addAll(["/offline.html","/offline.js"]);
 await self.skipWaiting();
})()));
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{
 const request=event.request,url=new URL(request.url);
 if(url.origin!==location.origin||request.method!=="GET")return;
 if(request.mode==="navigate" && url.pathname==="/" && !url.search)
   event.respondWith(fetch(request).catch(()=>caches.match("/offline.html",{cacheName})));
 if(url.pathname==="/offline.js")event.respondWith(caches.match("/offline.js",{cacheName}).then(r=>r||fetch(request)));
});
