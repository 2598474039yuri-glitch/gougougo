const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
const manifest=Array.from({length:10},(_,i)=>({url:'assets/test-'+i+'.png',revision:'rev'+i,bytes:4}));
function setup(shared=new Map(),options={}){
 let active=0,peak=0;const requests=[],events=[];
 const cache={
  async match(url){return shared.get(String(url))?.clone()},
  async put(url,response){if(options.quota)throw Error('quota');await response.arrayBuffer();shared.set(String(url),new Response('data',{headers:{'content-type':'image/png'}}))}
 };
 const ctx=vm.createContext({
  console,URL,Response,AbortController,setTimeout,clearTimeout,
  GAME_ASSET_MANIFEST:manifest,PRODUCTS:[{image:'assets/test-0.png'}],CHARACTER_SHEETS:[{src:'assets/test-1.png'}],
  document:{baseURI:'https://game.example/sub/index.html'},
  location:{protocol:'https:'},isSecureContext:true,caches:{open:async()=>cache},
  navigator:{serviceWorker:{register:async(url,settings)=>{assert.equal(String(url),'https://game.example/sub/image-worker.js');assert.equal(settings.updateViaCache,'none');return {}}},storage:{persist:async()=>false}},
  CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},
  dispatchEvent:e=>events.push(e),
  fetch:async url=>{
   requests.push(String(url));active++;peak=Math.max(peak,active);
   await Promise.resolve();active--;
   return new Response(options.fail?'missing':'data',{status:options.fail?404:200,headers:{'content-type':'image/png'}});
  }
 });
 ctx.window=ctx;
 vm.runInContext(read('js/assets-cache.js'),ctx);
 return {ctx,requests,shared,events,get peak(){return peak}};
}
(async()=>{
 // Foreground image completion, rather than queue order alone, gates prefetch.
 const staged=setup(),images=[];
 const element=(url,tagName='IMG')=>({tagName,nodeType:1,parentElement:null,hidden:false,currentSrc:'',getAttribute:name=>name==='src'||name==='href'?url:null,getBoundingClientRect:()=>({width:100,height:100,top:0,left:0,bottom:100,right:100})});
 const screen=[element('assets/test-0.png'),element('assets/test-1.png','image')];
 staged.ctx.document.querySelectorAll=selector=>selector==='dialog[open]'?[]:screen;
 staged.ctx.innerWidth=400;staged.ctx.innerHeight=800;
 staged.ctx.getComputedStyle=()=>({display:'block',visibility:'visible',opacity:'1'});
 staged.ctx.Image=class{set src(url){this.url=url;if(url)images.push(this)}async decode(){}};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 const loading=staged.ctx.GameAssets.start();await tick();
 assert.equal(images.length,1);assert.equal(images[0].url,'assets/test-1.png');assert.equal(images[0].fetchPriority,'high');
 assert.equal(staged.requests.length,0,'no cache requests while portrait is loading');
 images[0].onload();await tick();assert.equal(images.length,2);assert.equal(images[1].url,'assets/test-0.png');
 assert.equal(staged.requests.length,0,'wait for the rest of the visible screen');
 images[1].onerror();await loading;
 assert.equal(staged.requests.length,10,'failed foreground image must not stall background work');
 assert.ok(staged.peak<=2);
 console.log('PASS: visible character first, visible-image completion barrier, failure fallback, two background workers.');
 const first=setup();
 const a=first.ctx.GameAssets.start(['assets/test-8.png','assets/test-9.png']);
 assert.equal(first.ctx.GameAssets.start(),a,'duplicate start shares download work');
 const result=await a;
 assert.equal(result.done,10);assert.equal(result.failed,0);assert.equal(result.persistent,true);assert.ok(first.peak<=2);
 assert.equal(first.requests.length,10);assert.ok(first.requests[0].includes('test-8.png'));assert.ok(first.requests[1].includes('test-9.png'));
 assert.ok(first.requests.every(url=>url.includes('asset-version=')));
 const again=setup(first.shared);await again.ctx.GameAssets.start();
 assert.equal(again.requests.length,0,'repeat visit reuses every cached image');
 const revised=setup(first.shared);revised.ctx.GAME_ASSET_MANIFEST=manifest.map((a,i)=>i===0?{...a,revision:'new'}:a);
 await revised.ctx.GameAssets.start();assert.equal(revised.requests.length,1,'only modified resources need downloading');
 const failed=setup(new Map(),{fail:true});let error=await failed.ctx.GameAssets.start();
 assert.equal(error.done,0);assert.equal(error.failed,10);assert.equal(failed.requests.length,20,'two attempts per failed image');
 const quota=setup(new Map(),{quota:true});const low=await quota.ctx.GameAssets.start();
 assert.equal(low.done,10);assert.equal(low.persistent,false);assert.ok(low.message.includes('存储'));
 const embedded=setup();embedded.ctx.PRODUCTS=[{image:'data:image/png;base64,aa'}];embedded.ctx.CHARACTER_SHEETS=[{src:'data:image/png;base64,aa'}];
 const inline=await embedded.ctx.GameAssets.start();assert.equal(embedded.requests.length,0);assert.equal(inline.done,10);
 // Check the actual manifest and cache worker routing without touching browser storage.
 const actual=vm.runInNewContext(read('data/asset-manifest.js')+';GAME_ASSET_MANIFEST');
 assert.equal(new Set(actual.map(a=>a.url)).size,actual.length);
 for(const asset of actual)assert.equal(fs.statSync(asset.url).size,asset.bytes);
 const products=vm.runInNewContext(read('data/products.js')+';PRODUCTS');
 for(const product of products)assert.ok(actual.some(a=>a.url===product.image),product.image);
 const listeners={},network=[],store=new Map(),workerCache={
  match:async key=>store.get(key)?.clone(),
  put:async(key,response)=>store.set(key,response.clone()),
  keys:async()=>[...store.keys()].map(url=>({url})),
  delete:async key=>store.delete(typeof key==='string'?key:key.url)
 };
 const worker=vm.createContext({
  URL,Response,
  self:{registration:{scope:'https://game.example/sub/'},location:{origin:'https://game.example'},skipWaiting:async()=>{},clients:{claim:async()=>{}},addEventListener:(name,fn)=>listeners[name]=fn},
  caches:{open:async()=>workerCache},
  fetch:async url=>{network.push(url);return new Response('png',{headers:{'content-type':'image/png'}})},
  importScripts(){}
 });
 worker.GAME_ASSET_MANIFEST=manifest;
 vm.runInContext(read('image-worker.js'),worker);
 async function request(url){
  let promise=null;listeners.fetch({request:{url,method:'GET'},respondWith:p=>promise=p});
  return promise;
 }
 assert.equal(await request('https://game.example/sub/index.html'),null);
 assert.equal(await request('https://other.example/sub/assets/test-0.png'),null);
 const image='https://game.example/sub/assets/test-0.png';
 assert.equal(await (await request(image)).text(),'png');
 assert.equal(await (await request(image)).text(),'png');
 assert.equal(network.length,1,'worker serves subsequent image reads from persistent cache');
 assert.equal(await request(image+'?asset-version=old'),null,'old version URLs are not served new bytes');
 console.log('PASS: all asset references indexed, two-request limit, priorities, repeated-visit cache hits, per-image updates, retries, quota fallback, standalone mode and image-only service worker routing.');
})().catch(error=>{console.error(error);process.exitCode=1});
