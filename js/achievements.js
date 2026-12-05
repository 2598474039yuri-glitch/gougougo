/* Persistent, idempotent achievement rules. Money is always integer cents. */
const AchievementRules={
 key:'gougo-achievements-v1',
 categories:['生鲜','食品','冷藏','饮品','洗护','家居','母婴宠物','鞋服','文具玩具','数码'],
 day:time=>new Date(time+8*3600000).toISOString().slice(0,10),
 streak(days){let longest=0,current=0,last=null;for(const day of [...new Set(days)].sort()){const n=Date.parse(day+'T00:00:00Z')/86400000;current=n===last+1?current+1:1;longest=Math.max(longest,current);last=n}return longest},
 create(saved,catalog,clock=Date.now){
  const d=Object.assign({version:1,unlocked:{},progress:{},formal:{},clearRuns:{},reveals:{},ranks:{},collection:{},soldSkus:{},days:{},hours:{},clearSpend:0,clearUnits:0,clearCompletions:0,discountCount:0,discountSaved:0,blindCount:0,blindSkus:{},blindCategories:{},mysteryCount:0,mysterySkus:{},mysteryRuns:{},clearCategories:{}},saved?.version===1?saved:{});
  d.evidence??={};
  const products=Object.fromEntries(catalog.map(p=>[p.id,p])),definitions=Object.fromEntries(ACHIEVEMENTS.map(a=>[a.id,a]));let newly=[],evidence=null;
  const reach=(id,value,target=1)=>{value=Math.max(0,Number(value)||0);d.progress[id]={value:Math.min(value,target),target};if(value>=target&&!d.unlocked[id]){d.unlocked[id]={at:clock()};if(evidence){d.evidence[evidence.id]=evidence;d.unlocked[id].source=evidence.id}newly.push(id)}};
  const bool=(id,test)=>reach(id,test?1:0);
  const collect=(id,category)=>{const p=products[id];if(p)d.collection[id]=p.category;else if(category&&id)d.collection[id]=category};
  function collections(){const counts=Object.fromEntries(AchievementRules.categories.map(c=>[c,0]));Object.values(d.collection).forEach(c=>{if(c in counts)counts[c]++});AchievementRules.categories.forEach((c,i)=>reach('G'+String(i+1).padStart(3,'0'),counts[c],10));reach('G011',Object.values(counts).filter(Boolean).length,10);reach('G013',Object.values(counts).filter(n=>n>=10).length,10)}
  function special(){reach('S001',d.discountCount);reach('S002',d.discountCount,10);[100,500,1000].forEach((n,i)=>reach('S00'+(i+3),d.discountSaved,n*100));reach('S007',d.mysteryCount);reach('S008',d.mysteryCount,10);reach('S009',Object.keys(d.mysterySkus).length,5);reach('S011',d.blindCount);reach('S012',d.blindCount,20);reach('S013',Object.keys(d.blindSkus).length,10);reach('S014',Object.keys(d.blindCategories).length,5)}
  function reveal(e){
   if(!e||e.mode==='test'||e.mode==='trial'||e.achievementEligible===false||!e.id||!e.runId||e.revealed!==true||!['blindbox','mystery'].includes(e.kind)||!Number.isInteger(e.quantity)||e.quantity<1||!products[e.productId]||d.reveals[e.id])return false;
   const previous=evidence;evidence={id:'reveal:'+e.id,type:e.kind,runId:e.runId,quantity:e.quantity,at:clock(),items:[{name:products[e.productId].name,quantity:e.quantity}]};
   d.reveals[e.id]=true;const p=products[e.productId];collect(p.id,p.category);
   if(e.kind==='blindbox'){d.blindCount+=e.quantity;d.blindSkus[p.id]=true;d.blindCategories[p.category]=true}
   else{d.mysteryCount+=e.quantity;d.mysterySkus[p.id]=true;d.mysteryRuns[e.runId]=(d.mysteryRuns[e.runId]||0)+e.quantity;reach('H003',d.mysteryRuns[e.runId],5)}
   special();collections();evidence=previous;return true;
  }
  function formal(c){
   if(!c||!c.id||c.stage!=='finished'||(c.mode&&c.mode!=='formal')||c.achievementEligible===false||c.test===true||(!Number.isInteger(c.target)||c.target<=0)||!Array.isArray(c.items)||d.formal[c.id])return false;
   if(c.items.some(p=>!Number.isInteger(p.quantity)||p.quantity<1||!Number.isInteger(p.subtotal)||p.subtotal<0))return false;
   const amount=c.items.reduce((s,p)=>s+p.subtotal,0),diff=Math.abs(amount-c.target),within=percent=>diff*100<=c.target*percent;
   evidence={id:'formal:'+c.id,type:'formal',runId:c.id,at:c.submittedAt||clock(),amount,target:c.target,quantity:c.items.reduce((s,p)=>s+p.quantity,0),items:c.items.map(p=>({name:p.blindBox?.productName||p.name||products[p.id]?.name||p.id,quantity:p.quantity,subtotal:p.subtotal}))};
   const ids=new Set(),categories=new Set();let discounted=false,blind=false,mystery=false;
   c.items.forEach((p,index)=>{
    const id=p.blindBox?.productId||p.mystery?.productId||p.id,product=products[id];if(product){ids.add(id);categories.add(product.category);collect(id,product.category)}
    const savings=Number.isInteger(p.originalUnit)&&Number.isInteger(p.unit)?Math.max(0,p.originalUnit-p.unit)*p.quantity:0;
    if(p.discountRate>0&&p.discountRate<100&&savings>0){discounted=true;d.discountCount+=p.quantity;d.discountSaved+=savings;if(p.discountRate<=50)bool('S006',true)}
    for(const [field,kind] of [['blindBox','blindbox'],['mystery','mystery']])if(p[field]?.productId){if(kind==='blindbox')blind=true;else mystery=true;reveal({id:c.id+':'+index+':'+kind,runId:c.id,kind,productId:p[field].productId,quantity:p.quantity,revealed:true})}
   });
   d.formal[c.id]=true;reach('F001',Object.keys(d.formal).length);
   [20,10,5,2,1,.5].forEach((n,i)=>bool('F'+String(i+2).padStart(3,'0'),within(n)));
   bool('F008',amount===c.target);bool('F009',amount<=c.target&&within(1));bool('F010',ids.size>0&&ids.size<=3&&within(5));bool('F011',ids.size>=20&&within(5));bool('F012',categories.size>=7&&within(5));reach('F013',categories.size,10);bool('F014',ids.size>=10&&within(1));
   bool('S010',mystery&&within(5));bool('S015',discounted&&blind&&mystery);bool('S016',(discounted||blind||mystery)&&within(1));bool('H001',within(.1));bool('H002',ids.size===1&&within(1));bool('H004',discounted&&blind&&mystery&&within(5));bool('H006',categories.size===10&&within(1));
   const time=Number(c.submittedAt);if(Number.isFinite(time)&&time>0){const date=AchievementRules.day(time);const old=d.days[date]||{ten:false,five:false};old.ten||=within(10);old.five||=within(5);d.days[date]=old;d.hours[new Date(time+8*3600000).getUTCHours()]=true}
   const days=Object.keys(d.days),streak=AchievementRules.streak(days);[3,7,30].forEach((n,i)=>reach('L00'+(i+1),streak,n));reach('L004',Object.keys(d.formal).length,100);reach('L005',Object.keys(d.formal).length,365);reach('L006',AchievementRules.streak(days.filter(day=>d.days[day].ten)),3);reach('L007',AchievementRules.streak(days.filter(day=>d.days[day].five)),7);reach('L008',Object.keys(d.hours).length,12);reach('L009',Object.keys(d.hours).length,24);
   special();collections();return true;
  }
  function clear(r,event={}){
   if(!r?.id||!Array.isArray(r.stock)||!r.stock.length||!(r.totalUnits>0)||!Number.isInteger(r.count)||r.count<0||!Number.isInteger(r.total)||r.total<0)return false;
   if(r.stock.some(p=>!Number.isInteger(p.initial)||!Number.isInteger(p.remaining)||p.remaining<0||p.remaining>p.initial)||r.stock.reduce((s,p)=>s+p.initial-p.remaining,0)!==r.count||r.stock.reduce((s,p)=>s+p.initial,0)!==r.totalUnits)return false;
   const old=d.clearRuns[r.id]||{count:0,total:0,complete:false};if(r.count<old.count||r.total<old.total)return false;
   evidence={id:'clear:'+r.id+':'+r.count,type:'clear',runId:r.id,at:clock(),amount:r.total,quantity:r.count,remaining:r.totalUnits-r.count,items:(event.events||[]).map(e=>({name:e.product.name,quantity:e.quantity,subtotal:e.subtotal})),purchaseAmount:event.subtotal};
   d.clearSpend+=r.total-old.total;d.clearUnits+=r.count-old.count;const complete=r.count===r.totalUnits&&r.stock.every(p=>p.remaining===0);
   if(complete&&!old.complete)d.clearCompletions++;
   d.clearRuns[r.id]={count:r.count,total:r.total,complete:old.complete||complete};
   const categories=new Set(),inventory={};for(const p of r.stock){const section=inventory[p.category]??={initial:0,remaining:0};section.initial+=p.initial;section.remaining+=p.remaining;if(p.remaining<p.initial){collect(p.id,p.category);categories.add(p.category)}if(p.initial>0&&p.remaining===0)d.soldSkus[p.id]=true}
   d.currentClear={id:r.id,count:r.count,totalUnits:r.totalUnits,inventory};
   reach('C001',d.clearUnits);[10,50,100,300,500].forEach((n,i)=>reach('C00'+(i+2),r.count,n));
   [10,25,50,70].forEach((n,i)=>reach('C'+String(i+7).padStart(3,'0'),r.count*100/r.totalUnits,n));
   if(!complete)reach('C011',r.count*100/r.totalUnits,85);else if(!d.unlocked.C011)reach('C011',0,85);bool('C012',complete);
   [1,10,100,500].forEach((n,i)=>reach('C0'+(i+13),Object.keys(d.soldSkus).length,n));[100,1000,10000].forEach((n,i)=>reach('C0'+(i+17),d.clearSpend,n*100));
   reach('G012',categories.size,10);for(const [category,p] of Object.entries(inventory))if(p.initial>0&&p.remaining===0)d.clearCategories[category]=true;reach('G014',Object.keys(d.clearCategories).length);
   if(event.finalOrder===true&&complete)bool('H005',true);collections();return true;
  }
  function rank(e){
   if(!e||e.finalized!==true||!e.boardId||!['hourly','daily'].includes(e.kind)||!Number.isInteger(e.rank)||e.rank<1||!Number.isInteger(e.participants)||e.participants<(e.kind==='hourly'?10:20)||e.rank>e.participants||!/^\d{4}-\d{2}-\d{2}$/.test(e.day)||!Number.isFinite(e.endedAt)||e.endedAt>clock())return false;
   const key=e.kind+':'+(e.kind==='daily'?e.day:Math.floor((e.endedAt-1)/3600000));if(d.ranks[key]||Object.values(d.ranks).some(r=>r.kind===e.kind&&r.boardId===e.boardId))return false;d.ranks[key]={boardId:e.boardId,kind:e.kind,day:e.day,rank:e.rank};evidence={id:'rank:'+key,type:'rank',at:e.endedAt,kind:e.kind,rank:e.rank,participants:e.participants};
   const rows=Object.values(d.ranks),hourly=rows.filter(x=>x.kind==='hourly'),daily=rows.filter(x=>x.kind==='daily'),hTop=hourly.filter(x=>x.rank<=10),dTop=daily.filter(x=>x.rank<=10),hChamp=hourly.filter(x=>x.rank===1),dChamp=daily.filter(x=>x.rank===1);
   reach('R001',hTop.length);bool('R002',hourly.some(x=>x.rank<=3));reach('R003',hChamp.length);reach('R004',hChamp.length,3);reach('R005',hChamp.length,10);reach('R006',hTop.length,10);reach('R007',dTop.length);bool('R008',daily.some(x=>x.rank<=3));reach('R009',dChamp.length);bool('R010',dTop.some(x=>hTop.some(h=>h.day===x.day)));reach('R011',dTop.length,10);reach('R012',AchievementRules.streak(dChamp.map(x=>x.day)),3);reach('R013',AchievementRules.streak(dChamp.map(x=>x.day)),7);return true;
  }
  return {data:d,formal,clear,reveal,rank,claim(){let changed=false;for(const [id,entry] of Object.entries(d.unlocked))if(definitions[id]&&!entry.claimedAt){entry.claimedAt=clock();changed=true}return changed},drain(){const result=newly;newly=[];return result},points(){return Object.keys(d.unlocked).reduce((s,id)=>s+(definitions[id]?.points||0),0)}};
 }
};
