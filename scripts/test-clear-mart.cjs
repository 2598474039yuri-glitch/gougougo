const fs=require('node:fs');
const vm=require('node:vm');
const assert=require('node:assert/strict');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const source=fs.readFileSync(path.join(root,'js/endless.js'),'utf8');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(root,'data/products.js'),'utf8')+'\n'+source.split('(function(){')[0]+';this.api=ClearMart;this.catalog=PRODUCTS;',context);
const {api,catalog}=context,original=JSON.stringify(catalog);
let seed=47;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
let run=api.create(catalog,1000),now=1000,bulk=false;
assert.equal(run.stock.length,800);assert.equal(run.totalUnits,3897);
while(run.phase==='running'){
 const available=api.available(run),last=run.lastId,event=api.buy(run,rng,now+=137);
 assert.ok(event);assert.ok(event.product.remaining>=0);
 if(available.length>1){assert.notEqual(event.product.id,last);assert.equal(event.quantity,1)}else{assert.ok(event.finalOrder);bulk=true}
 assert.equal(run.count,run.stock.reduce((sum,p)=>sum+p.initial-p.remaining,0));
 if(run.operations===500)run=JSON.parse(JSON.stringify(run));
}
assert.ok(bulk);assert.equal(run.reason,'clear');assert.equal(run.sold,800);assert.equal(run.count,3897);assert.equal(run.total,run.totalValue);assert.equal(run.categories.length,10);assert.ok(run.stock.every(p=>p.remaining===0));assert.equal(api.buy(run,rng,now),null);assert.equal(JSON.stringify(catalog),original);
assert.equal(run.history.length,run.operations);assert.equal(run.history.reduce((s,p)=>s+p.quantity,0),3897);assert.equal(new Set(run.achievements.map(a=>a.id)).size,run.achievements.length);
assert.equal(run.achievements.length,36);
assert.equal(run.achievements.filter(a=>a.id.startsWith('money-v3-')).length,10);
for(const [count,stage] of [[0,0],[10,1],[25,2],[50,3],[70,4],[85,5],[99,5],[100,6]])assert.equal(api.stage({count,totalUnits:100}),stage);
const previewRun=api.create(catalog,0),preview=api.preview(previewRun,()=>0);
const restored=JSON.parse(JSON.stringify(previewRun));
assert.equal(api.preview(restored,()=>.9).id,preview.id);
assert.equal(api.buy(restored,()=>.8,100).product.id,preview.id);
assert.notEqual(api.preview(restored,()=>0).id,preview.id);
const tiny=api.create([{id:'A',stock:1,cents:100,name:'A',category:'test'},{id:'B',stock:5,cents:300,name:'B',category:'test'}],0);
api.buy(tiny,()=>0,100);const lastOrder=api.buy(tiny,()=>0,200);
assert.equal(lastOrder.quantity,5);assert.equal(tiny.operations,2);assert.equal(tiny.maxOrder,1500);assert.equal(tiny.total,1600);
const partial=api.create(catalog,0);api.buy(partial,rng,100);api.finish(partial,200);assert.equal(partial.reason,'manual');assert.equal(api.best([partial],'clear'),null);assert.equal(api.best([run],'spend'),null);assert.equal(api.best([partial,run],'clear').id,run.id);
const empty=api.create(catalog,0);api.finish(empty,1000);assert.equal(empty.elapsed,0);
assert.ok(api.compare('clear',{elapsed:1,operations:20,finishedAt:5},{elapsed:2,operations:1,finishedAt:1})<0);
assert.ok(api.compare('progress',{sold:10,count:10,total:10,elapsed:100},{sold:9,count:100,total:100,elapsed:1})<0);
assert.ok(api.compare('spend',{total:200,elapsed:100},{total:100,elapsed:1})<0);
console.log(`PASS: 800 SKUs / ${run.count} units, ${run.operations} orders, ${run.achievements.length} achievements, full total ${run.total} cents; resume, final bulk, early stop, ranking and source isolation.`);
