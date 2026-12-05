/* Bounded prefetching prioritizes the tutorial while caching every image revision. */
window.GameAssets=(function(){
 const status={done:0,total:GAME_ASSET_MANIFEST.length,failed:0,persistent:false,finished:false,message:''};
 let task=null,cache=null,completed=new Set();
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
 function loadImage(url){
  return new Promise((resolve,reject)=>{
   const image=new Image(),timer=setTimeout(()=>{image.src='';reject(Error('图片加载超时'))},30000);
   image.onload=()=>{clearTimeout(timer);resolve()};image.onerror=()=>{clearTimeout(timer);reject(Error('图片加载失败'))};image.src=url;
  });
 }
 async function load(asset){
  const url=key(asset);
  if(cache){try{if(await cache.match(url))return}catch{cache=null;status.persistent=false;status.message='图片缓存暂不可读，将重新加载素材。'}}
  if(location.protocol==='file:'){await loadImage(new URL(asset.url,document.baseURI).href);return}
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),30000);
  try{
   const response=await fetch(url,{signal:controller.signal});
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
  if(!task)await setup();
  const order=new Map(priority.map((url,i)=>[url,i]));
  const queue=GAME_ASSET_MANIFEST.filter(a=>!completed.has(a.url)).slice().sort((a,b)=>(order.get(a.url)??Infinity)-(order.get(b.url)??Infinity));
  let cursor=0;
  async function worker(){
   while(cursor<queue.length){
    const asset=queue[cursor++];let loaded=false;
    for(let attempt=0;attempt<2&&!loaded;attempt++){try{await load(asset);loaded=true}catch{}}
    if(loaded){completed.add(asset.url);status.done=completed.size}else status.failed++;
    emit();
   }
  }
  await Promise.all(Array.from({length:6},worker));
  status.finished=true;emit();return {...status};
 }
 return {status,start(priority=[]){if(task&&!status.finished)return task;task=run(priority);return task}};
})();
