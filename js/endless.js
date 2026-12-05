/* Independent inventory snapshots: hourly challenge stock and capacity are untouched. */
const ClearMart={
 rarityWeights:{C:500,UC:300,R:100,SR:50,SSR:30,UR:15,LR:4,SP:1},
 rarityOf(p){return this.rarityWeights[p.rarity]?p.rarity:(PRODUCTS.find(x=>x.id===p.id)?.rarity||'C')},
 draw(choices,rng=Math.random){const groups={};for(const p of choices)(groups[this.rarityOf(p)]??=[]).push(p);const tiers=Object.keys(this.rarityWeights).filter(k=>groups[k]?.length);let roll=rng()*tiers.reduce((s,k)=>s+this.rarityWeights[k],0),tier=tiers[tiers.length-1];for(const k of tiers){roll-=this.rarityWeights[k];if(roll<0){tier=k;break}}const pool=groups[tier];return pool[Math.min(pool.length-1,Math.floor(rng()*pool.length))]},
 create(catalog=PRODUCTS,now=Date.now()){
  const stock=catalog.map(p=>({id:p.id,name:p.name,spec:p.spec,category:p.category,rarity:this.rarityOf(p),unit:p.cents,initial:p.stock,remaining:p.stock}));
  return {version:2,id:'clear-'+now+'-'+Math.random().toString(36).slice(2,8),phase:'running',startedAt:null,createdAt:now,finishedAt:null,stock,total:0,count:0,operations:0,totalUnits:stock.reduce((s,p)=>s+p.initial,0),totalValue:stock.reduce((s,p)=>s+p.initial*p.unit,0),sold:0,items:{},history:[],lastId:null,lastSold:null,maxOrder:0,highest:null,categories:[],achievements:[]};
 },
 available(r){return r.stock.filter(p=>p.remaining>0)},
 batchSize(r){const left=r.totalUnits-r.count;return 1+[98,90,85,80,70,60,50,35,20].filter(t=>left*100<=r.totalUnits*t).length},
 rarest(list){const ranks=Object.keys(this.rarityWeights);return list.reduce((best,p)=>ranks.indexOf(this.rarityOf(p))>ranks.indexOf(best)?this.rarityOf(p):best,'C')},
 previewBatch(r,rng=Math.random){
  const available=this.available(r);if(!available.length)return [];
  if(r.pendingBatch?.length){const saved=r.pendingBatch.map(id=>available.find(p=>p.id===id));if(saved.every(Boolean)&&new Set(r.pendingBatch).size===saved.length)return saved}
  const chosen=[],count=Math.min(this.batchSize(r),available.length);let previous=r.lastId;
  const old=available.find(p=>p.id===r.pendingId&&p.id!==previous);if(old){chosen.push(old);previous=old.id}
  while(chosen.length<count){const unused=available.filter(p=>!chosen.includes(p)),choices=unused.filter(p=>p.id!==previous);const p=this.draw(choices.length?choices:unused,rng);chosen.push(p);previous=p.id}
  r.pendingBatch=chosen.map(p=>p.id);r.pendingId=chosen[0].id;return chosen;
 },
 buyBatch(r,rng=Math.random,now=Date.now()){
  if(r.phase!=='running')return null;
  const list=this.previewBatch(r,rng);if(!list.length)return null;
  const operations=r.operations,maxOrder=r.maxOrder,capacity=this.batchSize(r),finalOnly=this.available(r).length===1,events=[];
  r.pendingBatch=null;
  for(const p of list){r.pendingId=p.id;const event=this.buy(r,rng,now,finalOnly);if(event){events.push(event);r.history[r.history.length-1].operation=operations+1}}
  r.operations=operations+1;r.pendingId=null;
  const subtotal=events.reduce((sum,e)=>sum+e.subtotal,0);r.maxOrder=Math.max(maxOrder,subtotal);
  return {events,products:list,product:(events.find(e=>e.sold)||events[0]).product,quantity:events.reduce((s,e)=>s+e.quantity,0),subtotal,sold:events.some(e=>e.sold),cleared:events.some(e=>e.cleared),unlocked:events.flatMap(e=>e.unlocked),finalOrder:finalOnly,capacity,nextCapacity:this.batchSize(r)};
 },
 stage(r){const left=(r.totalUnits-r.count)/r.totalUnits;return left<=0?6:left<=.15?5:left<=.3?4:left<=.5?3:left<=.75?2:left<=.9?1:0},
 preview(r,rng=Math.random){const available=this.available(r);if(!available.length)return null;const pending=available.find(p=>p.id===r.pendingId&&p.id!==r.lastId);if(pending)return pending;const choices=available.length===1?available:available.filter(p=>p.id!==r.lastId);const p=this.draw(choices,rng);p.rarity=this.rarityOf(p);r.pendingId=p.id;return p},
 buy(r,rng=Math.random,now=Date.now(),allowBulk=true){
  if(r.phase!=='running')return null;
  const available=this.available(r);if(!available.length)return null;
  const p=this.preview(r,rng),quantity=allowBulk&&available.length===1?p.remaining:1,subtotal=p.unit*quantity;r.pendingId=null;
  if(r.startedAt===null)r.startedAt=now;
  const repeated=!!r.items[p.id];p.remaining-=quantity;r.total+=subtotal;r.count+=quantity;r.operations++;r.lastId=p.id;r.maxOrder=Math.max(r.maxOrder,subtotal);
  if(!r.highest||p.unit>r.highest.unit)r.highest={id:p.id,name:p.name,unit:p.unit};
  const item=r.items[p.id]||(r.items[p.id]={id:p.id,name:p.name,spec:p.spec,unit:p.unit,quantity:0,subtotal:0});item.quantity+=quantity;item.subtotal+=subtotal;
  const order={id:p.id,quantity,subtotal,at:now};r.history.push(order);
  const sold=p.remaining===0;if(sold){r.sold++;r.lastSold=p.id}
  const cleared=sold&&!r.categories.includes(p.category)&&r.stock.every(x=>x.category!==p.category||x.remaining===0);
  if(cleared)r.categories.push(p.category);
  const unlocked=[],unlock=(id,title,condition)=>{if(condition&&!r.achievements.some(a=>a.id===id)){const a={id,title,at:now};r.achievements.push(a);unlocked.push(a)}};
  [1,10,50,100,500,1000,2000,r.totalUnits].forEach((n,i)=>unlock('units-'+n,['第一单','熟客','常客','采购专员','采购经理','超级顾客','清仓专家','最终采购商'][i],r.count>=n));
  [1,50,100,400,600,r.stock.length-200,r.stock.length-10,r.stock.length].forEach((n,i)=>unlock('sold-'+i,['第一次售罄','小范围清仓','百种清仓','半数清仓','大面积缺货','最后200种','最后10种','全店售罄'][i],n>0&&r.sold>=n));
  if(cleared)unlock('category-'+p.category,p.category+'区已清空',true);
  [.05,.1,.2,.35,.5,.65,.8,.9,.95,1].forEach((n,i)=>unlock('money-v3-'+i,['初次大采购','消费新贵','金牌消费者','超级采购商','半数财富','大额采购','采购大亨','巨额清仓','最终消费冲刺','全部库存价值'][i],r.total>=r.totalValue*n));
  if(r.count===r.totalUnits)this.finish(r,now,'clear');
  return {product:p,quantity,subtotal,sold,cleared,unlocked,repeated,finalOrder:available.length===1};
 },
 finish(r,now=Date.now(),reason='manual'){if(r.phase!=='running')return;r.phase='finished';r.reason=reason;r.finishedAt=now;r.elapsed=Math.max(0,now-(r.startedAt??now))},
 compare(type,a,b){if(type==='clear')return a.elapsed-b.elapsed||a.operations-b.operations||a.finishedAt-b.finishedAt;if(type==='progress')return b.sold-a.sold||b.count-a.count||b.total-a.total||a.elapsed-b.elapsed;return b.total-a.total||a.elapsed-b.elapsed},
 best(list,type){return list.filter(r=>r.phase==='finished'&&(type==='clear'?r.reason==='clear':type==='spend'?r.reason==='manual':true)).sort((a,b)=>this.compare(type,a,b))[0]||null}
};
