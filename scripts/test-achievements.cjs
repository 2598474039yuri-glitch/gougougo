const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const ctx=vm.createContext({console});vm.runInContext(read('data/products.js')+'\n'+read('data/achievements.js')+'\n'+read('js/endless.js')+'\n'+read('js/achievements.js')+'\nthis.rules=AchievementRules;this.definitions=ACHIEVEMENTS;this.products=PRODUCTS;this.clearMart=ClearMart;',ctx);
const {rules,definitions,products,clearMart}=ctx,now=Date.parse('2026-12-04T12:00:00Z'),make=()=>rules.create(null,products,()=>now),has=(e,id)=>!!e.data.unlocked[id];
const item=(p,unit=100,quantity=1,extra={})=>({id:p.id,unit,quantity,subtotal:unit*quantity,...extra});
let serial=0;const formal=(items,target=items.reduce((s,p)=>s+p.subtotal,0),extra={})=>({id:'f'+ ++serial,mode:'formal',stage:'finished',submittedAt:now,items,target,...extra});
assert.equal(definitions.length,91);assert.equal(new Set(definitions.map(a=>a.id)).size,91);assert.equal(definitions.filter(a=>a.hidden).length,6);
for(const a of definitions)assert.equal(a.points,{C:5,UC:10,R:20,SR:35,SSR:60,UR:100,LR:200,SP:500}[a.rarity]);
// Completed formal rounds only; reopened receipts never add progress or points.
let e=make(),c=formal([item(products[0],10000)]);assert.equal(e.formal({...c,stage:'scanning'}),false);assert.equal(e.formal({...c,mode:'test'}),false);assert.equal(e.formal({...c,mode:'endless'}),false);assert.equal(e.formal({...c,achievementEligible:false}),false);assert.equal(e.formal(c),true);
for(let n=1;n<=10;n++)assert.ok(has(e,'F'+String(n).padStart(3,'0')));assert.ok(has(e,'H001'));assert.ok(has(e,'H002'));const points=e.points();e.formal(c);assert.equal(e.points(),points);assert.equal(Object.keys(e.data.formal).length,1);assert.equal(Object.keys(e.data.collection).length,1);
// Integer-cent boundaries, exact equality, and distinct SKU/category requirements.
e=make();e.formal(formal([item(products[0],9989)],10000));assert.ok(!has(e,'H001'));e.formal(formal([item(products[0],9990)],10000));assert.ok(has(e,'H001'));assert.ok(!has(e,'F008'));
const ten=rules.categories.map(cat=>products.find(p=>p.category===cat));e=make();e.formal(formal(ten.map(p=>item(p))));for(const id of ['F012','F013','F014','H006','G011'])assert.ok(has(e,id),id);assert.ok(!has(e,'G012'));
e.formal(formal(products.slice(0,20).map(p=>item(p))));assert.ok(has(e,'F011'));assert.ok(has(e,'G001'));
e=make();e.formal(formal([item(products[0],100,30)]));assert.equal(Object.keys(e.data.collection).length,1);assert.ok(!has(e,'F011'));
// A revealed blindbox collects its real SKU; settlement and reload cannot count it twice.
e=make();c=formal([item({id:'BOX01'},250,1,{blindBox:{productId:products[0].id}})]);
const reveal={id:c.id+':0:blindbox',runId:c.id,kind:'blindbox',productId:products[0].id,quantity:1,revealed:true};assert.equal(e.reveal({...reveal,revealed:false}),false);assert.equal(e.reveal({...reveal,achievementEligible:false}),false);e.reveal(reveal);assert.ok(has(e,'S011'));e.formal(c);assert.equal(e.data.blindCount,1);assert.equal(Object.keys(e.data.collection).join(','),products[0].id);e=rules.create(JSON.parse(JSON.stringify(e.data)),products,()=>now);e.reveal(reveal);e.formal(c);assert.equal(e.data.blindCount,1);
// Discounts use actual unit savings times quantity, not original spending.
e=make();e.formal(formal([item(products[0],5000,10,{originalUnit:10000,discountRate:50})]));assert.equal(e.data.discountSaved,50000);assert.equal(e.data.discountCount,10);for(const id of ['S001','S002','S003','S004','S006','S016'])assert.ok(has(e,id),id);assert.ok(!has(e,'S005'));assert.ok(!has(e,'S007'));
e.formal(formal([item(products[0],5000,10,{originalUnit:10000,discountRate:50})]));assert.ok(has(e,'S005'));
// Future mystery hooks are distinct from blind boxes, including per-run hidden conditions.
e=make();c=formal([item(products[0],100,1,{originalUnit:200,discountRate:50}),item({id:'BOX01'},100,1,{blindBox:{productId:products[1].id}}),item({id:'MYSTERY'},100,5,{mystery:{productId:products[2].id}})]);e.formal(c);for(const id of ['S007','S010','S015','S016','H003','H004'])assert.ok(has(e,id),id);assert.equal(e.data.mysteryCount,5);assert.equal(Object.keys(e.data.mysterySkus).length,1);
// Beijing midnight, same-day dedupe, broken streaks and distinct clock hours.
e=make();for(const t of ['2026-01-01T15:59:59Z','2026-01-01T16:00:00Z','2026-01-02T16:00:00Z'])e.formal(formal([item(products[0])],100,{submittedAt:Date.parse(t)}));assert.ok(has(e,'L001'));assert.ok(has(e,'L006'));assert.equal(Object.keys(e.data.days).length,3);e.formal(formal([item(products[0])],100,{submittedAt:Date.parse('2026-01-02T16:30:00Z')}));assert.equal(Object.keys(e.data.days).length,3);assert.equal(rules.streak(['2026-01-01','2026-01-03','2026-01-04']),2);
e=make();for(let i=0;i<365;i++)e.formal(formal([item(products[0])],100,{submittedAt:Date.parse('2024-12-31T16:00:00Z')+i*86400000+(i%24)*3600000}));for(let n=1;n<=9;n++)assert.ok(has(e,'L00'+n),'L00'+n);
// A single purchase crossing multiple clear thresholds unlocks all crossed milestones.
e=make();let run=clearMart.create(products,now);run.stock[0].initial=100;run.stock=run.stock.slice(0,1);run.totalUnits=100;run.stock[0].remaining=74;run.count=26;run.total=2600;e.clear(run);assert.ok(has(e,'C007'));assert.ok(has(e,'C008'));assert.ok(!has(e,'C009'));assert.ok(!has(e,'C013'));const spend=e.data.clearSpend;e.clear(run);assert.equal(e.data.clearSpend,spend);run.stock[0].remaining=0;run.count=100;run.total=10000;e.clear(run,{finalOrder:true});for(const id of ['C012','C013','G014','H005'])assert.ok(has(e,id),id);assert.equal(e.data.clearUnits,100);assert.equal(e.data.clearCompletions,1);e.clear(run,{finalOrder:true});assert.equal(e.data.clearCompletions,1);assert.ok(!has(e,'C011'),'zero inventory is not the positive 15% stage');
const next=clearMart.create(products,now+1);e.clear(next);assert.equal(e.data.progress.C002.value,0);assert.ok(has(e,'C003'));assert.equal(e.data.clearSpend,10000);
// Full real 3897-unit inventory, batch buying, per-SKU dedupe and all category collections.
e=make();run=clearMart.create(products,now);let rng=123,finalEvent;const random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
while(run.phase==='running'){finalEvent=clearMart.buyBatch(run,random,now);e.clear(run,finalEvent)}
assert.equal(run.count,3897);assert.equal(e.data.clearUnits,3897);assert.equal(Object.keys(e.data.soldSkus).length,800);assert.equal(Object.keys(e.data.collection).length,800);for(let n=1;n<=19;n++)assert.ok(has(e,'C'+String(n).padStart(3,'0')),'C'+n);for(let n=1;n<=14;n++)assert.ok(has(e,'G'+String(n).padStart(3,'0')),'G'+n);assert.ok(!has(e,'F001'));assert.equal(Object.keys(e.data.days).length,0);assert.equal(Object.keys(e.data.ranks).length,0);
const second=clearMart.create(products,now+1);second.stock[0].remaining=0;second.count=second.stock[0].initial;second.total=second.count*second.stock[0].unit;e.clear(second);assert.equal(Object.keys(e.data.soldSkus).length,800);assert.equal(e.data.clearUnits,3897+second.count);
// Finalized global ranks only, participant gates, board dedupe and consecutive champions.
e=make();const rank={boardId:'h0',kind:'hourly',day:'2026-01-01',endedAt:Date.parse('2026-01-01T01:00:00Z'),rank:1,participants:10,finalized:true};assert.equal(e.rank({...rank,finalized:false}),false);assert.equal(e.rank({...rank,participants:9}),false);assert.equal(e.rank({...rank,endedAt:now+1000}),false);assert.equal(e.rank(rank),true);assert.equal(e.rank({...rank,boardId:'duplicate-id'}),false);assert.ok(has(e,'R003'));
for(let i=1;i<10;i++)e.rank({...rank,boardId:'h'+i,endedAt:rank.endedAt+i*3600000});assert.ok(has(e,'R005'));assert.ok(has(e,'R006'));
for(let i=0;i<10;i++){const day='2026-01-'+String(i+1).padStart(2,'0');e.rank({...rank,kind:'daily',boardId:'d'+i,day,endedAt:Date.parse(day+'T16:00:00Z'),participants:20})}for(let n=1;n<=13;n++)assert.ok(has(e,'R'+String(n).padStart(3,'0')),'R'+n);
// Persistence adapter: known history backfill, current richer snapshot, failures and reload.
const storage=new Map(),events=[];const current=formal([item({id:'BOX01'},100,1,{blindBox:{productId:products[0].id}})]);
storage.set('gougo-receipts-v1',JSON.stringify([{...current,items:[item({id:'BOX01'})]}]));
Object.assign(ctx,{state:{phase:'done',checkout:current},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)},CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail}},addEventListener(){},dispatchEvent:e=>events.push(e)});ctx.window=ctx;
vm.runInContext(read('js/achievement-store.js'),ctx);assert.equal(ctx.GameAchievements.data.blindCount,1);ctx.GameAchievements.hydrate();assert.equal(ctx.GameAchievements.data.blindCount,1);assert.equal(Object.keys(ctx.GameAchievements.data.formal).length,1);
assert.ok(storage.get(rules.key));ctx.localStorage.setItem=()=>{throw Error('quota')};ctx.GameAchievements.formal(formal([item(products[1])]));assert.equal(ctx.GameAchievements.unsaved,true);ctx.localStorage.setItem=(k,v)=>storage.set(k,v);ctx.GameAchievements.formal(formal([item(products[2])]));assert.equal(ctx.GameAchievements.unsaved,false);assert.equal(Object.keys(JSON.parse(storage.get(rules.key)).formal).length,3);
// Render smoke checks: group-first view, hidden hints, rank availability and shared inventory.
const nodes=new Map();class Element{
 constructor(){this.hidden=false;this.dataset={};this.handlers={};this.attrs={};this.classes=new Set();this.classList={add:(...names)=>names.forEach(n=>this.classes.add(n)),remove:(name)=>this.classes.delete(name),toggle:(name,on)=>on?this.classes.add(name):this.classes.delete(name)};this.style={setProperty(){}}}
 set innerHTML(html){this.html=html;for(const m of html.matchAll(/id="([^"]+)"/g))if(!nodes.has(m[1]))nodes.set(m[1],new Element())}
 get innerHTML(){return this.html||''}
 addEventListener(type,fn){this.handlers[type]=fn}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this.attrs[k]}
 hasAttribute(k){return k in this.attrs}
 append(...children){for(const c of children)if(c.id)nodes.set(c.id,c)}
 focus(){}
 getBoundingClientRect(){return {left:16,top:200}}
 setPointerCapture(){}
 hasPointerCapture(){return false}
 querySelector(selector){return get(selector)}
 querySelectorAll(){return []}
}
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
const uiEvents={};
Object.assign(ctx,{addEventListener:(name,fn)=>{uiEvents[name]=fn},$:get,document:{querySelector:s=>get(s),createElement:()=>new Element(),body:new Element()},setTimeout(){},clearTimeout(){}});get('trophyPage').hidden=true;

vm.runInContext(read('js/achievement-ui.js'),ctx);
assert.ok(get('achGroups').innerHTML.includes('全部成就'));
assert.ok(get('achGroups').innerHTML.includes('商品图鉴'));
const chooseGroup=name=>get('trophyPage').handlers.click({target:{closest:s=>s==='[data-ach-group]'?{dataset:{achGroup:name}}:null}});
const earned=definitions.filter(a=>ctx.GameAchievements.data.unlocked[a.id]);
assert.equal((get('achList').innerHTML.match(/data-ach-detail=/g)||[]).length,Math.min(12,earned.length));
chooseGroup('隐藏成就');
for(const a of definitions.filter(a=>a.group==='隐藏成就'&&!ctx.GameAchievements.data.unlocked[a.id])){
 assert.ok(!get('achList').innerHTML.includes(a.name));
 assert.ok(!get('achList').innerHTML.includes(a.description));
 assert.ok(!get('achList').innerHTML.includes(a.hint));
}
assert.ok(get('achList').innerHTML.includes('trophy-stamp-empty'));
chooseGroup('商品图鉴');
assert.equal((get('achList').innerHTML.match(/class="bay /g)||[]).length,12);
assert.equal(get('achNext').disabled,false);
get('achNext').onclick();
assert.equal(get('achNext').disabled,true);
assert.equal(get('achPrevious').disabled,false);
get('achPrevious').onclick();
assert.equal(get('achPrevious').disabled,true);

const html=read('index.html');for(const m of html.matchAll(/<script src="([^"]+)"/g))assert.ok(fs.existsSync(path.join(root,m[1])),m[1]);assert.ok(html.indexOf('js/achievement-store.js')<html.indexOf('js/checkout.js'));
// Stamps reference the triggering purchase and claims never create extra achievement points.
const receiptEngine=make(),receiptRound=formal([item(products[0],2500,2)]);receiptEngine.formal(receiptRound);const entry=receiptEngine.data.unlocked.F001,source=receiptEngine.data.evidence[entry.source];assert.equal(source.runId,receiptRound.id);assert.equal(source.amount,5000);assert.equal(source.quantity,2);const earnedPoints=receiptEngine.points();assert.equal(receiptEngine.claim(),true);assert.equal(receiptEngine.claim(),false);assert.equal(receiptEngine.points(),earnedPoints);assert.ok(receiptEngine.data.unlocked.F001.claimedAt);assert.equal(rules.create(JSON.parse(JSON.stringify(receiptEngine.data)),products,()=>now).claim(),false);
const claimedBefore=ctx.GameAchievements.points();ctx.localStorage.setItem=()=>{throw Error('quota')};ctx.GameAchievements.claim();assert.equal(ctx.GameAchievements.unsaved,true);ctx.localStorage.setItem=(k,v)=>storage.set(k,v);ctx.GameAchievements.claim();assert.equal(ctx.GameAchievements.unsaved,false);assert.equal(ctx.GameAchievements.points(),claimedBefore);assert.ok(JSON.parse(storage.get(rules.key)).unlocked.F001.claimedAt);
chooseGroup('成绩殿堂');assert.equal((get('achList').innerHTML.match(/class="bay /g)||[]).length,12);
get('trophyPage').handlers.click({target:{closest:s=>s==='[data-ach-detail]'?{dataset:{achDetail:'F001'}}:null}});assert.ok(get('stampDetail').hasAttribute('open'));assert.equal(get('stampDetailTitle').textContent,'初次开张');assert.ok(get('stampRecordContent').innerHTML.includes('正式挑战'));assert.ok(get('stampCouponValue').textContent.includes('积分'));get('stampClose').onclick();assert.equal(get('stampDetail').hasAttribute('open'),false);

chooseGroup('成绩殿堂');
const lockedNormal=definitions.find(a=>a.group==='成绩殿堂'&&!ctx.GameAchievements.data.unlocked[a.id]);
assert.ok(lockedNormal);
get('trophyPage').handlers.click({target:{closest:s=>s==='[data-ach-detail]'?{dataset:{achDetail:lockedNormal.id}}:null}});
assert.equal(get('stampDetailTitle').textContent,lockedNormal.name);
assert.equal(get('stampCondition').textContent,lockedNormal.description);
get('stampClose').onclick();
assert.equal(get('achNavBadge').hidden,true,'old achievements start read');
const newAward=definitions.find(a=>a.group==='特殊发现'&&!ctx.GameAchievements.data.unlocked[a.id]);
ctx.GameAchievements.data.unlocked[newAward.id]={at:now,source:'test'};
uiEvents['gougo-achievements-changed']({detail:{ids:[newAward.id]}});
assert.equal(get('achNavBadge').textContent,1);
assert.equal(get('achTicketBadge').textContent,1);
assert.equal(get('achFloatBadge').textContent,1);
chooseGroup('特殊发现');
assert.ok(get('achGroups').innerHTML.includes('特殊发现<span class="achievement-badge"'));
assert.equal(get('achNavBadge').hidden,false,'category browsing preserves unread counts');
get('trophyPage').handlers.click({target:{closest:s=>s==='[data-ach-detail]'?{dataset:{achDetail:newAward.id}}:null}});
assert.equal(get('achNavBadge').hidden,true);
assert.equal(JSON.parse(storage.get('gougo-achievements-seen-v1'))[newAward.id],now);
get('stampClose').onclick();
const nextAward=definitions.find(a=>!ctx.GameAchievements.data.unlocked[a.id]);
ctx.GameAchievements.data.unlocked[nextAward.id]={at:now,source:'test'};
uiEvents['gougo-achievements-changed']({detail:{ids:[nextAward.id,nextAward.id]}});
assert.equal(get('achNavBadge').textContent,1,'duplicate events count unique achievements');
const float=get('achReceiptFloat'),receipt=get('achReceipt');
float.onclick();
assert.ok(receipt.classes.has('is-open'));
assert.equal(get('achTicket').open,true);
assert.equal(get('achNavBadge').hidden,true,'opening receipt marks achievements read');
assert.equal(float.attrs['aria-expanded'],'true');
get('achReceiptClose').onclick();
assert.ok(!receipt.classes.has('is-open'));
assert.equal(float.attrs['aria-expanded'],'false');
Object.assign(ctx,{innerWidth:390,innerHeight:844});
float.offsetWidth=86;float.offsetHeight=78;
float.handlers.pointerdown({button:0,pointerId:1,clientX:20,clientY:210});
float.handlers.pointermove({pointerId:1,clientX:80,clientY:250});
assert.equal(float.style.left,'76px');
assert.equal(float.style.top,'240px');
float.handlers.pointerup({pointerId:1});
float.onclick();
assert.ok(!receipt.classes.has('is-open'),'drag must not open the receipt');


const reloadAward=definitions.find(a=>!ctx.GameAchievements.data.unlocked[a.id]);
ctx.GameAchievements.data.unlocked[reloadAward.id]={at:now+1,source:'test'};
uiEvents['gougo-achievements-changed']({detail:{ids:[reloadAward.id]}});
assert.equal(get('achNavBadge').textContent,1);
vm.runInContext(read('js/achievement-ui.js'),ctx);
assert.equal(get('achNavBadge').textContent,1,'unread survives UI reload');
const seen=JSON.parse(storage.get('gougo-achievements-seen-v1'));
seen[reloadAward.id]=now+1;
storage.set('gougo-achievements-seen-v1',JSON.stringify(seen));
uiEvents.storage({key:'gougo-achievements-seen-v1'});
assert.equal(get('achNavBadge').hidden,true,'read state syncs across tabs');

console.log('PASS: 91 rules, persistence, real purchase evidence, idempotent claims/retry, receipt groups, shelf pagination, hidden-achievement privacy, ordinary locked details, unread badge persistence, deduplication and read clearing.');


