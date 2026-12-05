const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),source=fs.readFileSync(path.join(root,'js/market-summary.js'),'utf8');
const context={scoreFor:(sum,target)=>Math.floor(1000*Math.max(0,target-Math.abs(sum-target))/target),HourlyChallenge:{end:period=>(period+1)*3600000}};
vm.createContext(context);vm.runInContext(source.split('(function(){')[0]+';this.api=MarketSummary;',context);
const api=context.api,checkout={target:10000,items:[{quantity:3,unit:1950,subtotal:5850},{quantity:1,unit:4150,subtotal:4150,blindBox:{productName:'测试盲盒'}}]};
assert.equal(api.stats(checkout).quantity,4);assert.equal(api.stats(checkout).amount,10000);assert.equal(api.stats(checkout).score,1000);
const expected='这家超市大促太会玩了：消费满100.00元就能带走所有商品！我一顿精挑细选最后买了4件、花了100.00元，老板给我打分1000/1000还夸我厉害。你敢来挑战我的分数吗？点击试试👉';assert.equal(api.shareText(checkout),expected+'（后续网页链接）');assert.equal(api.shareText(checkout,'https://example.com/play'),expected+'https://example.com/play');assert.equal(api.shareText(checkout,'file:///test'),expected+'（后续网页链接）');
assert.ok(api.shareText({...checkout,target:12000}).includes('消费满120.00元'));assert.ok(api.shareText({...checkout,target:12000}).includes('花了100.00元'));

assert.equal(api.remaining(1,7199000),1);assert.equal(api.remaining(1,7200000),0);assert.equal(api.remaining(1,7300000),0);assert.equal(api.duration(3599),'59:59');assert.equal(api.duration(0),'00:00');
assert.equal(api.stats({target:10000,items:[]}).score,0);
console.log('PASS: exact share template, quantity/discounted amounts/score, optional future URL and hourly reset boundaries.');

assert.equal(api.stats(checkout).difference,0);assert.equal(api.stats({...checkout,target:12000}).difference,-2000);assert.equal(api.stats({...checkout,target:8000}).difference,2000);
