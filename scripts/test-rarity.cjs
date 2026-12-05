const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({});
for(const f of ['data/products.js','js/endless.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const {api,products}=vm.runInContext('({api:ClearMart,products:PRODUCTS})',ctx);
assert.equal(products.length,800);assert.ok(products.every(p=>api.rarityWeights[p.rarity]));assert.equal(products.filter(p=>p.rarity==='SP').length,0);
const tiers=Object.keys(api.rarityWeights),pool=tiers.flatMap((rarity,i)=>Array.from({length:i+1},(_,j)=>({id:rarity+j,rarity,remaining:2,initial:2,unit:100,name:rarity,category:'test'})));
// Number of SKUs in a tier must not multiply that tier's probability.
let seed=71;const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
const observed=Object.fromEntries(tiers.map(k=>[k,0]));for(let i=0;i<100000;i++)observed[api.draw(pool,rng).rarity]++;
for(const k of tiers){const expected=100000*api.rarityWeights[k]/1000;assert.ok(Math.abs(observed[k]-expected)<6*Math.sqrt(expected)+10,`${k}: ${observed[k]} vs ${expected}`)}
const available=pool.filter(p=>['UR','LR'].includes(p.rarity));for(let i=0;i<100;i++)assert.ok(['UR','LR'].includes(api.draw(available,rng).rarity));
const run=api.create(products,1);const p=api.preview(run,rng),restored=JSON.parse(JSON.stringify(run));assert.equal(api.preview(restored,rng).id,p.id);assert.equal(api.preview(restored,rng).rarity,p.rarity);
// Older saves with no rarity fields inherit the new catalog without changing stock.
run.stock.forEach(p=>delete p.rarity);assert.equal(api.rarityOf(run.stock[0]),products[0].rarity);assert.equal(run.totalUnits,3897);
api.buy(run,rng,2);assert.notEqual(api.preview(run,rng).id,run.lastId);
const last=api.create([{id:'ONLY',name:'Only',category:'test',stock:7,cents:100,rarity:'LR'}],1);assert.equal(api.buy(last,rng,2).quantity,7);assert.equal(last.reason,'clear');
console.log('PASS: 100,000 weighted draws (including synthetic SP), SKU-count independence, depleted-tier exclusion, preview persistence, old saves, no-repeat and final bulk.');
console.log(observed);
