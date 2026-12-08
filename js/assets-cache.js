/* Bounded prefetching prioritizes the tutorial while caching every image revision. */
window.GameAssets=(function(){
 const status={done:0,total:GAME_ASSET_MANIFEST.length,failed:0,persistent:false,finished:false,message:''};
 let task=null,cache=null,completed=new Set();
 const foreground=new Map();
 let screenTask=null;
 const emit=()=>window.dispatchEvent(new CustomEvent('gougo-assets-progress',{detail:{...status}}));
 const key=asset=>{const url=new URL(asset.url,document.baseURI);url.searchParams.set('asset-version',asset.revision);return url.href};
 async function setup(){
  if(location.protocol==='file:'||!window.isSecureContext||!('caches' in window)||!navigator.serviceWorker){
   status.message='当前打开方式使用浏览器临时缓存，持久图片缓存需要 HTTPS 或 localhost。';return;
  }
  try{
   cache=await caches.open('gougo-images-v1');
   await navigator.serviceWorker.register(new URL('image-worker.js',document.baseURI),{scope:new URL('.',document.baseURI).pathname,updateViaCache:'none'});
   status.persistent=true;
   // Browsers may grant persistence automatically, or retain best-effort storage.
   navigator.storage?.persist?.().catch(()=>{});
  }catch{status.message='持久缓存暂不可用，图片仍会继续加载。';cache=null}
 }
 function loadImage(url,priority='auto'){
  return new Promise((resolve,reject)=>{
   const image=new Image(),timer=setTimeout(()=>{image.src='';reject(Error('图片加载超时'))},30000);
   image.fetchPriority=priority;
   image.onload=async()=>{try{await image.decode?.()}catch{}clearTimeout(timer);resolve()};image.onerror=()=>{clearTimeout(timer);reject(Error('图片加载失败'))};image.src=url;
  });
 }
 // Inspect after the synchronous UI render, including SVG character portraits.
 function visibleImages(){
  if(!document.querySelectorAll)return [];
  const modal=[...document.querySelectorAll('dialog[open]')].pop();
  return [...(modal||document).querySelectorAll('img,svg image')].filter(el=>{
   const rect=el.getBoundingClientRect();
   if(!rect.width||!rect.height||rect.bottom<=0||rect.right<=0||rect.top>=window.innerHeight||rect.left>=window.innerWidth)return false;
   for(let node=el;node&&node.nodeType===1;node=node.parentElement){
    const style=getComputedStyle(node);
    if(node.hidden||style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
   }
   return true;
  }).map(el=>{
   const url=el.currentSrc||el.getAttribute('src')||el.getAttribute('href')||el.getAttribute('xlink:href');
   const character=el.tagName.toLowerCase()==='image'||CHARACTER_SHEETS.some(c=>new URL(c.src,document.baseURI).href===new URL(url||'',document.baseURI).href);
   if(character&&el.tagName.toLowerCase()==='img')el.fetchPriority='high';
   return {url,character};
  }).filter(item=>item.url);
 }
 function waitForScreen(){
  if(!screenTask)screenTask=loadScreen().finally(()=>{screenTask=null});
  return screenTask;
 }
 async function loadScreen(){
  // Recheck after each group: the player may advance the tutorial during loading.
  for(;;){
   const pending=visibleImages().filter(item=>!foreground.has(item.url));
   const group=pending.some(item=>item.character)?pending.filter(item=>item.character):pending;
   if(!group.length){await Promise.all(visibleImages().map(item=>foreground.get(item.url)));return}
   await Promise.all(group.map(item=>{
    const promise=loadImage(item.url,item.character?'high':'auto').catch(()=>{});
    foreground.set(item.url,promise);return promise;
   }));
  }
 }
 async function load(asset){
  const url=key(asset);
  if(cache){try{if(await cache.match(url))return}catch{cache=null;status.persistent=false;status.message='图片缓存暂不可读，将重新加载素材。'}}
  if(location.protocol==='file:'){await loadImage(new URL(asset.url,document.baseURI).href);return}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{
   const response=await fetch(url,{signal:controller.signal,priority:'low'});
   if(!response.ok||response.headers.get('content-type')?.includes('text/html'))throw Error('图片请求失败');
   if(cache){
    try{await cache.put(url,response.clone())}catch{
     cache=null;status.persistent=false;status.message='存储空间不足或缓存不可写，本次已下载图片可能需要在下次重新加载。';
     await response.blob();
    }
   }else await response.blob();
  }finally{clearTimeout(timer)}
 }
 async function run(priority){
  status.finished=false;status.failed=0;emit();
  if(PRODUCTS.every(p=>p.image.startsWith('data:'))&&CHARACTER_SHEETS.every(c=>c.src.startsWith('data:'))){
   status.done=status.total;status.finished=true;status.message='图片素材已内嵌，可直接使用。';emit();return {...status};
  }
  await Promise.resolve(); // Let the first screen (especially tutorial portraits) render.
  await waitForScreen();
  await setup();
  const order=new Map(priority.map((url,i)=>[url,i]));
  const queue=GAME_ASSET_MANIFEST.filter(a=>!completed.has(a.url)).slice().sort((a,b)=>(order.get(a.url)??Infinity)-(order.get(b.url)??Infinity));
  let cursor=0;
  async function worker(){
   while(cursor<queue.length){
    await waitForScreen();
    if(cursor>=queue.length)return;
    const asset=queue[cursor++];let loaded=false;
    for(let attempt=0;attempt<2&&!loaded;attempt++){try{await load(asset);loaded=true}catch{}}
    if(loaded){completed.add(asset.url);status.done=completed.size}else status.failed++;
    emit();
   }
  }
  await Promise.all(Array.from({length:2},worker));
  status.finished=true;emit();return {...status};
 }
 return {status,start(priority=[]){if(task&&!status.finished)return task;task=run(priority);return task}};
})();
