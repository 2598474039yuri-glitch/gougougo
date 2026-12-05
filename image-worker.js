/* Cache only project images. User progress remains in localStorage. */
importScripts('data/asset-manifest.js');
const IMAGE_CACHE='gougo-images-v1';
const images=new Map(GAME_ASSET_MANIFEST.map(asset=>[new URL(asset.url,self.registration.scope).pathname,asset]));
function cacheKey(asset){const url=new URL(asset.url,self.registration.scope);url.searchParams.set('asset-version',asset.revision);return url.href}
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const cache=await caches.open(IMAGE_CACHE),allowed=new Set(GAME_ASSET_MANIFEST.map(cacheKey));
 for(const request of await cache.keys()){
  const url=new URL(request.url);
  if(url.origin===self.location.origin&&url.pathname.startsWith(new URL(self.registration.scope).pathname)&&!allowed.has(request.url))await cache.delete(request);
 }
 await self.clients.claim();
})()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url),asset=images.get(url.pathname);
 if(event.request.method!=='GET'||url.origin!==self.location.origin||!asset)return;
 // Requests from an older tab must keep their explicitly requested revision.
 if(url.searchParams.has('asset-version')&&url.searchParams.get('asset-version')!==asset.revision)return;
 event.respondWith((async()=>{
  let cache;try{cache=await caches.open(IMAGE_CACHE);const saved=await cache.match(cacheKey(asset));if(saved)return saved}catch{}
  const response=await fetch(cacheKey(asset));
  if(response.ok&&!response.headers.get('content-type')?.includes('text/html')){
   try{await cache?.put(cacheKey(asset),response.clone())}catch{}
  }
  return response;
 })());
});
