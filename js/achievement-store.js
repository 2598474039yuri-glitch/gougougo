/* Local persistence. Online ranks must come from finalized server records, never the local score list. */
(function(){
 const key=AchievementRules.key,read=(name,fallback)=>{try{return JSON.parse(localStorage.getItem(name))??fallback}catch{return fallback}};
 let engine=AchievementRules.create(read(key,null),PRODUCTS),lastSaved=null,unsaved=false;
 try{lastSaved=localStorage.getItem(key)}catch{}
 function apply(method,args,silent=false){
  try{
   if(!unsaved){try{const raw=localStorage.getItem(key);if(raw!==lastSaved){engine=AchievementRules.create(raw?JSON.parse(raw):null,PRODUCTS);lastSaved=raw}}catch{unsaved=true}}
   if(!engine[method](...args)&&!unsaved)return false;
   try{lastSaved=JSON.stringify(engine.data);localStorage.setItem(key,lastSaved);unsaved=false}catch{unsaved=true}
   const ids=engine.drain();window.dispatchEvent(new CustomEvent('gougo-achievements-changed',{detail:{ids:silent?[]:ids,unsaved}}));return true;
  }catch(error){console.warn('Achievement update unavailable',error);return false}
 }
 function clearSnapshot(r){
  if(!r)return null;if(r.stock)return r;
  if(r.achievementStock)return {...r,stock:r.achievementStock};
  // Old archives omit stock: only reconstruct against the same complete inventory.
  if(r.productCount!==PRODUCTS.length||r.totalUnits!==PRODUCTS.reduce((s,p)=>s+p.stock,0)||!r.items)return null;
  return {...r,stock:PRODUCTS.map(p=>({id:p.id,category:p.category,initial:p.stock,remaining:p.stock-(r.items[p.id]?.quantity||0)}))};
 }
 window.GameAchievements={
  get data(){return engine.data},get unsaved(){return unsaved},points:()=>engine.points(),
  formal:c=>apply('formal',[c]),clear:(r,event)=>apply('clear',[r,event]),
  reveal:e=>apply('reveal',[e]),finalizedRank:e=>apply('rank',[e]),claim:()=>apply('claim',[]),
  // Adapter returns [{boardId,kind:'hourly'|'daily',day:'YYYY-MM-DD',endedAt,rank,participants,finalized:true}].
  async syncRanks(){const adapter=window.GO_GO_LEADERBOARD;if(typeof adapter?.fetchFinalizedAchievements!=='function')return 'pending';try{const events=await adapter.fetchFinalizedAchievements();if(!Array.isArray(events))throw Error('Invalid finalized rank records');for(const e of events)apply('rank',[e]);return 'ready'}catch{return 'error'}},
  hydrate(){
   if(typeof state!=='undefined'&&state.phase==='done'&&state.checkout?.stage==='finished')apply('formal',[state.checkout],true);
   const history=read('gougo-receipts-v1',[]);if(Array.isArray(history))for(const r of history){if(!Number.isFinite(r.submittedAt)||!Array.isArray(r.items))continue;apply('formal',[{...r,stage:'finished'}],true)}
   const list=read('gougo-clear-history-v2',[]),active=read('gougo-clear-active-v2',null);
   for(const r of [...(Array.isArray(list)?list:[]),active]){const snapshot=clearSnapshot(r);if(snapshot)apply('clear',[snapshot,{finalOrder:r.finalBulkClear===true}],true)}
  }
 };
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null){if(!unsaved){engine=AchievementRules.create(read(key,null),PRODUCTS);try{lastSaved=localStorage.getItem(key)}catch{}window.dispatchEvent(new CustomEvent('gougo-achievements-changed',{detail:{ids:[],unsaved}}))}}});
 GameAchievements.hydrate();
})();
