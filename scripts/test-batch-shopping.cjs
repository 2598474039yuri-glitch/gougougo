const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({});
for(const f of ['data/products.js','js/endless.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const {api,products}=vm.runInContext('({api:ClearMart,products:PRODUCTS})',ctx);
for(const [left,size] of [[100,1],[98,2],[90,3],[85,4],[80,5],[70,6],[60,7],[50,8],[35,9],[20,10]]){
 assert.equal(api.batchSize({totalUnits:10000,count:10000-left*100}),size);
 if(size>1)assert.equal(api.batchSize({totalUnits:10000,count:10000-left*100-1}),size-1);
}
assert.equal(api.rarest([{rarity:'C'},{rarity:'LR'},{rarity:'UC'}]),'LR');assert.equal(api.rarest([{rarity:'SP'},{rarity:'LR'}]),'SP');
const original=JSON.stringify(products);let run=api.create(products,0),seed=71,clicks=0,maxOrder=0,now=1000;
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
while(run.phase==='running'){
 const stockBefore=api.available(run).length,lastId=run.lastId,list=api.previewBatch(run,rng),ids=list.map(p=>p.id),beforeCount=run.count,beforeTotal=run.total;
 assert.equal(new Set(ids).size,ids.length);assert.equal(ids.length,Math.min(stockBefore,api.batchSize(run)));
 if(stockBefore>1)assert.notEqual(ids[0],lastId);
 if(clicks%37===0){run=JSON.parse(JSON.stringify(run));assert.equal(JSON.stringify(api.previewBatch(run,rng).map(p=>p.id)),JSON.stringify(ids))}
 const event=api.buyBatch(run,rng,now+=137);clicks++;assert.equal(run.operations,clicks);assert.equal(event.events.length,list.length);assert.equal(event.quantity,run.count-beforeCount);assert.equal(event.subtotal,run.total-beforeTotal);
 for(const e of event.events){assert.ok(ids.includes(e.product.id));assert.ok(e.product.remaining>=0);if(stockBefore>1)assert.equal(e.quantity,1)}
 maxOrder=Math.max(maxOrder,event.subtotal);assert.equal(run.maxOrder,maxOrder);
}
assert.equal(run.count,3897);assert.equal(run.sold,800);assert.equal(run.total,run.totalValue);assert.equal(run.categories.length,10);assert.ok(clicks<1500);assert.equal(JSON.stringify(products),original);assert.equal(api.buyBatch(run,rng),null);
assert.equal(new Set(run.history.map(p=>p.operation)).size,clicks);
const small=api.create([{id:'A',stock:1,cents:100,rarity:'C',category:'test'},{id:'B',stock:4,cents:200,rarity:'C',category:'test'}],0);small.totalUnits=100;small.count=95;
const preview=api.previewBatch(small,()=>0);assert.equal(preview.length,2);const batch=api.buyBatch(small,()=>0,1);assert.equal(batch.quantity,2);assert.equal(batch.finalOrder,false);const last=api.buyBatch(small,()=>0,2);assert.equal(last.quantity,3);assert.equal(last.finalOrder,true);assert.equal(small.phase,'finished');
console.log(`PASS: all nine thresholds and boundaries, ${clicks} batch clicks clear 3897 units, fixed previews, rarest theme, distinct SKUs, accurate totals/max order, one operation per click and final-stock handling.`);
