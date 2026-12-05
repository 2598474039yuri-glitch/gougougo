const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),ctx=vm.createContext({setTimeout,clearTimeout});
for(const f of ['data/dialogues.js','js/dialogue-engine.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx);
const {rules,rows}=vm.runInContext('({rules:DialogueRules,rows:DIALOGUE_CONFIG})',ctx);
assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);
for(const r of rows){assert.match(r.priority,/^P[0-6]$/);assert.ok(r.character in rules.role);assert.ok(r.expression in rules.expression);for(const clause of r.condition.split(/\s+AND\s+/))assert.match(clause,/^\w+(>=|<=|>|<|=).+$/)}
let now=0,ledger={},shown=[],timer,clear=()=>{timer=null};
const engine=rules.create('endless',()=>ledger,r=>shown.push(r.id),()=>{},{random:()=>0,now:()=>now,schedule:fn=>{timer=fn;return 1},unschedule:clear});
let result=engine.dispatch(['stock_stage','spend_milestone'],{remainingStockRatio:.74,spendRatio:.2,totalPurchaseCount:20},{remainingStockRatio:.76,spendRatio:.19});
assert.equal(result.priority,'P2');engine.cancel();assert.equal(engine.dispatch(['stock_stage'],{remainingStockRatio:.73},{remainingStockRatio:.74}),null);
ledger=JSON.parse(JSON.stringify(ledger));assert.equal(engine.dispatch(['stock_stage'],{remainingStockRatio:.74},{remainingStockRatio:.76}),null);
ledger={};result=engine.dispatch(['spend_milestone'],{spendRatio:.2,totalPurchaseCount:30},{spendRatio:.19});assert.equal(result.id,'D_MO_001');timer();assert.equal(shown.at(-1),'D_MO_002');engine.cancel();
ledger={};now=1000;result=engine.dispatch(['sku_last_item'],{skuRemaining:1,totalPurchaseCount:1});assert.equal(result.id,'E_C_012');engine.cancel();now=15999;assert.equal(engine.dispatch(['sku_last_item'],{skuRemaining:1}),null);now=16000;assert.ok(engine.dispatch(['sku_last_item'],{skuRemaining:1}));engine.cancel();
ledger={};now=20000;assert.equal(engine.dispatch(['random_purchase'],{totalPurchaseCount:9,remainingStockRatio:1}),null);assert.ok(engine.dispatch(['random_purchase'],{totalPurchaseCount:10,remainingStockRatio:1}));engine.cancel();now=39999;assert.equal(engine.dispatch(['random_purchase'],{totalPurchaseCount:25,remainingStockRatio:1}),null);now=40000;assert.ok(engine.dispatch(['random_purchase'],{totalPurchaseCount:25,remainingStockRatio:1}));
result=engine.dispatch(['store_cleared'],{remainingStockRatio:0,totalPurchaseCount:4000});assert.equal(result.priority,'P0');assert.ok(result.id.startsWith('D_'));engine.cancel();
assert.equal(rules.test('cartFillRatio>=0.8',{cartFillRatio:.79}),false);assert.equal(rules.test('priceVsEstimate>1.5',{}),false);assert.equal(rules.test('skuRemaining<=5 AND skuRemaining>2',{skuRemaining:3}),true);
console.log(`PASS: ${rows.length} imported rows; priority, threshold crossing, saved deduplication, dialogue chains, seconds cooldown, purchase gaps, finale interruption and missing-input guards.`);
