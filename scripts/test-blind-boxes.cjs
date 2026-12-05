const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({localStorage:{length:0}});
for(const f of ['data/products.js','js/hourly.js','js/blind-boxes.js','js/discounts.js','js/cart-space.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const {catalog,boxes,hourly,space}=vm.runInContext('({catalog:PRODUCTS,boxes:BlindBoxes,hourly:HourlyChallenge,space:CartSpace})',ctx);
assert.equal(catalog.length,800);const seen=new Set();
for(let i=0;i<240;i++){
 const now=1700000000000+i*3600000,round=hourly.create(now),box=boxes.boxes.find(p=>p.id===round.blindBox.boxId),prize=catalog.find(p=>p.id===round.blindBox.productId);
 assert.equal(round.productIds.filter(id=>id.startsWith('BOX')).length,1);assert.equal(box.category,prize.category);assert(fs.existsSync(path.join(root,box.image)));seen.add(box.id);
 assert.equal(JSON.stringify(hourly.create(now).blindBox),JSON.stringify(round.blindBox));const restored=JSON.parse(JSON.stringify(round));boxes.ensure(restored);assert.equal(JSON.stringify(restored.blindBox),JSON.stringify(round.blindBox));
 assert.equal(space.used({[box.id]:1}),4);assert.equal(space.check(box,{}),'');assert.notEqual(space.check(box,{[box.id]:1}),'');assert.equal(space.check(box,{[catalog.find(p=>p.space===12).id]:8}), '');assert.notEqual(space.check(box,{[catalog.find(p=>p.space===12).id]:8,[catalog.find(p=>p.space===1).id]:1}), '');
 const receipt=boxes.receipt(round,box.id,1);assert.equal(receipt.unit,prize.cents);assert.equal(receipt.subtotal,boxes.price(round,box.id));assert.equal(receipt.image,prize.image);assert.equal(receipt.blindBox.productName,prize.name);
}
assert.equal(seen.size,10);
vm.runInContext('const byId=Object.fromEntries([...PRODUCTS,...BlindBoxes.boxes].map(p=>[p.id,p]));const state=HourlyChallenge.create(1700000000000);state.cart[state.blindBox.boxId]=1;',ctx);
const source=fs.readFileSync(path.join(root,'js/checkout.js'),'utf8'),snapshot=source.slice(source.indexOf('function snapshot(){'),source.indexOf('\n finish=function'));
const result=vm.runInContext(snapshot+';snapshot()',ctx);assert.ok(result.items[0].blindBox);assert.ok(result.items[0].unit>0);assert.equal(result.items[0].quantity,1);
vm.runInContext(fs.readFileSync(path.join(root,'js/endless.js'),'utf8'),ctx);assert.equal(vm.runInContext('ClearMart.create().totalUnits',ctx),3897);
console.log('PASS: 240 rounds, all 10 box types, single box per round, persisted prize, category/price accuracy, stock/capacity, checkout snapshot and unchanged endless inventory.');
