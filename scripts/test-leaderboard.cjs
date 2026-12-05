const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=p=>fs.readFileSync(path.join(root,p),'utf8'),now=Date.parse('2026-12-04T08:30:00Z');
class Clock extends Date{constructor(...a){super(...(a.length?a:[now]))}static now(){return now}}
const ctx=vm.createContext({console,Date:Clock,AbortController});vm.runInContext(read('js/leaderboard.js')+';this.rules=Leaderboard',ctx);const L=ctx.rules;
const h=L.period('hourly','2026-12-04',16,now),d=L.period('daily','2026-12-04',16,now);assert.equal(h.start,Date.parse('2026-12-04T08:00:00Z'));assert.equal(d.start,Date.parse('2026-12-03T16:00:00Z'));assert.equal(d.end,Date.parse('2026-12-04T16:00:00Z'));assert.throws(()=>L.period('daily','2026-02-31',0));
assert.equal(L.formatRate(3896/3897*100),'99.9%');assert.equal(L.formatRate(100),'100%');
const receipt=(id,at,score,total=9950,target=10000,elapsed=50)=>({id,submittedAt:at,score,total,target,elapsed,items:[{name:'测试商品',quantity:1,subtotal:total}]});
const records=[receipt('early',h.start-1,1000),receipt('first',h.start,995,9950,10000,60),receipt('second',h.start+1,995,9900,10000,1),receipt('third',h.start+2,995,9950,10000,40),receipt('fourth',h.start+3,900),receipt('edge',h.end,1000),receipt('future',now+1,1000)];
let model=L.local('hourly',h,records,[],null,now);assert.deepEqual(Array.from(model.entries,r=>r.id),['third']);assert.equal(model.participantCount,1);assert.equal(model.totalEntries,1);assert.equal(model.myRank.rank,1);assert.equal(model.entries[0].deviation,.5);assert.equal(model.entries[0].displayName,'我 · 16:00场');assert.equal(L.local('daily',d,records,[],null,now).totalEntries,2);

const rollover={...receipt('rollover',h.end,1000,10000),period:Math.floor(h.start/3600000)};
assert.equal(L.local('hourly',h,[...records,rollover],[],null,h.end+1).entries[0].id,'rollover');
assert.equal(L.local('hourly',h,[...records,rollover],[],null,h.end+1).entries[0].displayName,'我 · 16:00场');
const clear=(id,count,totalUnits,sold,time=h.start)=>({id,count,totalUnits,sold,total:count*100,finishedAt:time,phase:'finished'});model=L.local('clear',d,[],[clear('a',80,100,20),clear('b',900,1000,10),clear('c',90,100,30),clear('a',80,100,20)],clear('b',1000,1000,10),now);assert.deepEqual(Array.from(model.entries,r=>r.id),['b','c','a']);assert.equal(model.entries[0].clearRate,100);assert.equal(model.completedCount,1);assert.equal(model.participantCount,1);
const remote={participantCount:128,totalEntries:128,entries:[{rank:1,score:995,displayName:'玩家 A',target:10000,total:9950}],myRank:{rank:123,score:850,displayName:'我',deviation:15}};model=L.remote(remote,'hourly');assert.equal(model.myRank.rank,123);assert.equal(model.entries[0].deviation,.5);assert.throws(()=>L.remote({...remote,entries:[{rank:1,score:1001}]},'hourly'));assert.throws(()=>L.validateRows([{rank:1,score:1},{rank:1,score:2}],'daily'));assert.throws(()=>L.validateRows([{rank:1,clearRate:101,sold:1}],'clear'));
assert.equal(L.remote({...remote,myRank:{...remote.entries[0]}},'hourly').entries[0].isMe,true);assert.equal(L.validateRows([{rank:1,score:1,avatarUrl:'javascript:alert(1)'}],'hourly')[0].avatarUrl,null);
// DOM smoke checks exercise the actual page handlers and stale asynchronous requests.
const nodes=new Map();class Element{
 constructor(){this.hidden=false;this.dataset={};this.handlers={};this.attrs={};this.classList={add(){}};this.style={setProperty(){}};this.scrollTop=0;this.clientHeight=600;this.scrollHeight=1800;this.childrenIds=[]}
 set innerHTML(html){this.html=html;for(const id of this.childrenIds)nodes.delete(id);this.childrenIds=[];for(const m of html.matchAll(/id="([^"]+)"/g)){if(!nodes.has(m[1]))nodes.set(m[1],new Element());this.childrenIds.push(m[1])}}
 get innerHTML(){return this.html||''}
 setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}hasAttribute(k){return k in this.attrs}
 addEventListener(type,fn){this.handlers[type]=fn}append(el){if(el.id)nodes.set(el.id,el)}
 querySelector(selector){return get(selector)}querySelectorAll(){return []}focus(){this.focused=true}scrollIntoView(){this.scrolled=true}animate(){return {cancel(){}}}
}
const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)},storage=new Map([['gougo-receipts-v1',JSON.stringify(records)],['gougo-clear-history-v2','[]']]);
Object.assign(ctx,{$:get,document:{createElement:()=>new Element(),body:new Element()},localStorage:{getItem:k=>storage.get(k)||null},state:{period:Math.floor(h.start/3600000),target:16800},matchMedia:()=>({matches:false}),setInterval(){},addEventListener(){}});ctx.window=ctx;
vm.runInContext(read('js/leaderboard-ui.js'),ctx);
const clickKind=k=>get('rankingPage').handlers.click({target:{closest:s=>s==='[data-kind]'?{dataset:{kind:k}}:null}});
(async()=>{
 await ctx.LeaderboardUI.refresh();assert.equal(get('lbPeriod').textContent,'16:00 — 16:59');assert.ok(get('lbPodium').innerHTML.includes('995'));assert.ok(!get('lbRows').innerHTML.includes('data-player-rank="4"'));assert.equal(get('lbMetric').textContent,'¥ 168.00');assert.ok(!get('rankingPage').innerHTML.includes('lbSourceNote'));
 clickKind('daily');assert.equal(get('lbPeriod').textContent,'2026 / 12 / 04');assert.equal(get('lbMetric').textContent,'1000 分');
 clickKind('clear');assert.ok(get('lbPodium').innerHTML.includes('等待上榜'));assert.ok(!get('lbPodium').innerHTML.includes('玩家A'));get('lbHistory').onclick();assert.ok(!get('lbHistoryContent').innerHTML.includes('undefined'));assert.ok(get('lbHistoryContent').innerHTML.includes('购物小票'));
 get('lbDate').onclick();get('lbDateInput').value='2027-01-01';get('lbHourInput').value='16';get('lbDateApply').onclick();assert.ok(get('lbDateError').textContent.includes('有效'));get('lbDateNow').onclick();
 clickKind('hourly');const pending=[];ctx.GO_GO_LEADERBOARD={fetchBoard:options=>new Promise(resolve=>pending.push({resolve,options}))};get('lbSource').onclick();clickKind('daily');assert.equal(pending.length,2);pending[0].resolve({...remote,topScore:100});await Promise.resolve();assert.equal(get('lbTitle').textContent,'每日荣誉榜');pending[1].resolve({...remote,topScore:995});await Promise.resolve();await Promise.resolve();assert.equal(get('lbMetric').textContent,'995 分');assert.ok(get('lbMine').innerHTML.includes('第 123 名'));await get('lbMine').onclick();assert.ok(get('lbNearby').innerHTML.includes('123'));assert.ok(get('lbRankNear123').scrolled);
 get('rankingPage').handlers.pointerdown({button:0,isPrimary:true,pointerId:1,clientX:250,clientY:100,target:{closest:()=>null}});get('rankingPage').handlers.pointermove({pointerId:1,clientX:100,clientY:103});get('rankingPage').handlers.pointerup({pointerId:1,clientX:100,clientY:103});assert.equal(get('rankingPage').dataset.board,'clear');assert.equal(pending[2].options.kind,'clear');
 
 let resetCount=0;
 ctx.navigator={};ctx.GameUserData={reset(){resetCount++}};
 get('lbResetData').onclick();
 assert.ok(get('lbResetDialog').hasAttribute('open'));assert.equal(resetCount,0);
 assert.ok(get('lbResetCancel').focused);
 get('lbResetCancel').onclick();assert.equal(get('lbResetDialog').hasAttribute('open'),false);assert.equal(resetCount,0);
 get('lbResetData').onclick();await get('lbResetConfirm').onclick();assert.equal(resetCount,1);
 await get('lbResetConfirm').onclick();assert.equal(resetCount,1);
 console.log('PASS: Beijing hour/day boundaries, local scene identity, score/deviation tie breaks, clearance ratios/dedupe, server validation, three views, receipts, future date rejection, swipe, stale responses and rank-123 location.');
})().catch(error=>{console.error(error);process.exitCode=1});
