const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({});
for(const f of ['data/products.js','js/hourly.js','js/blind-boxes.js','js/discounts.js','js/endless.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const {hourly,discounts,products,boxes}=vm.runInContext('({hourly:HourlyChallenge,discounts:Discounts,products:PRODUCTS,boxes:BlindBoxes})',ctx);
const original=JSON.stringify(products),counts=new Set(),rates=new Set();
for(let i=0;i<500;i++){
 const now=1700000000000+i*3600000,round=hourly.create(now),ids=Object.keys(round.discounts);assert.ok(ids.length>=10&&ids.length<=30);counts.add(ids.length);
 assert.equal(round.discounts[round.blindBox.boxId],undefined);
 for(const id of ids){assert.ok(round.productIds.includes(id));const p=products.find(x=>x.id===id),rate=round.discounts[id];rates.add(rate);assert.ok(discounts.rates.includes(rate));const unit=Math.floor((p.cents*rate+50)/100),item=discounts.receipt(round,p,3);assert.equal(item.unit,unit);assert.equal(item.subtotal,unit*3);assert.equal(item.originalUnit,p.cents);assert.ok(item.spec.includes(discounts.label(rate)));assert.ok(discounts.sticker(round,id).includes(discounts.label(rate)))}
 const full=round.productIds.find(id=>!id.startsWith('BOX')&&!round.discounts[id]);assert.equal(discounts.price(round,full),products.find(p=>p.id===full).cents);
 assert.equal(discounts.price(round,round.blindBox.boxId),boxes.price(round,round.blindBox.boxId));
 const restored=JSON.parse(JSON.stringify(round));discounts.ensure(restored);assert.equal(JSON.stringify(restored.discounts),JSON.stringify(round.discounts));assert.equal(JSON.stringify(hourly.create(now).discounts),JSON.stringify(round.discounts));
}
assert.equal(rates.size,7);assert.equal(counts.size,21);assert.equal(JSON.stringify(products),original);
const done={phase:'done',period:1,productIds:[]};discounts.ensure(done);assert.equal(done.discounts,undefined);
vm.runInContext('const state=HourlyChallenge.create(1700000000000);const byId=Object.fromEntries([...PRODUCTS,...BlindBoxes.boxes].map(p=>[p.id,p]));const discounted=Object.keys(state.discounts)[0];state.cart[discounted]=3;state.cart[state.blindBox.boxId]=1;',ctx);
const source=fs.readFileSync(path.join(root,'js/checkout.js'),'utf8'),snapshot=source.slice(source.indexOf('function snapshot(){'),source.indexOf('\n finish=function'));
const receipt=vm.runInContext(snapshot+';snapshot()',ctx),expected=vm.runInContext('Object.entries(state.cart).reduce((s,[id,q])=>s+Discounts.price(state,id)*q,0)',ctx);assert.equal(receipt.items.reduce((s,p)=>s+p.subtotal,0),expected);assert.ok(receipt.items[0].discountRate<100);assert.ok(receipt.items[1].blindBox);
assert.equal(vm.runInContext('ClearMart.create().totalUnits',ctx),3897);
console.log('PASS: 500 rounds, 10–30 distinct sale SKUs, all 7 rates, cent rounding, quantity totals, fixed reload pricing, receipt agreement, full-price and blind-box isolation, historical results and endless inventory preserved.');
