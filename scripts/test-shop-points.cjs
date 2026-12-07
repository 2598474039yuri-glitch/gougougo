const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('js/shop-points.js','utf8')+';this.ShopPoints=ShopPoints',context);
const P=context.ShopPoints,roundKey='gougo-hourly-v1';
function fixture(points=0){
 const data=new Map();let now=Date.parse('2026-12-05T04:30:00Z'),fail=null;
 const storage={getItem:key=>data.get(key)||null,setItem(key,value){if(fail===key)throw Error('quota');data.set(key,value)}};
 const wallet=P.create({storage,achievementPoints:()=>points,clock:()=>now});
 return {data,storage,wallet,get now(){return now},set now(value){now=value},set fail(key){fail=key},set points(value){points=value}};
}
function completed(f,id='first'){
 const period=Math.floor(f.now/3600000);
 const round={version:2,period,target:15800,phase:'done',productIds:['P001'],cart:{P001:2},blindBox:{productId:'P002'},discounts:{P001:50},checkout:{id,stage:'finished'}};
 f.storage.setItem(roundKey,JSON.stringify(round));return round;
}
const f=fixture();
assert.equal(f.wallet.balance(),0);
for(let day=1;day<=6;day++){
 const before=f.wallet.balance(),expected=Math.min(day,4)*5;
 assert.equal(f.wallet.status().reward,expected);
 assert.equal(f.wallet.signIn().streak,day);
 assert.equal(f.wallet.balance(),before+expected);
 f.wallet.signIn();assert.equal(f.wallet.balance(),before+expected);
 if(day<6)f.now+=86400000;
}
f.now+=2*86400000;
assert.equal(f.wallet.signIn().streak,1);assert.equal(f.wallet.status().reward,5);
const midnight=fixture();midnight.now=Date.parse('2026-12-05T15:59:59Z');
assert.equal(midnight.wallet.signIn().reward,5);
midnight.now+=1000;assert.equal(midnight.wallet.signIn().reward,10);
const awards=fixture(100);assert.equal(awards.wallet.balance(),100);awards.points=120;assert.equal(awards.wallet.balance(),120);
const prior=completed(awards),next=awards.wallet.retry('first');
assert.equal(awards.wallet.balance(),115);assert.equal(next.target,prior.target);assert.equal(next.period,prior.period);
assert.equal(next.phase,'running');assert.equal(Object.keys(next.cart).length,0);assert.equal(next.checkout,undefined);
assert.equal(JSON.stringify(next.productIds),JSON.stringify(prior.productIds));assert.equal(JSON.stringify(next.discounts),JSON.stringify(prior.discounts));
assert.equal(next.deadline,awards.now+300000);
assert.throws(()=>awards.wallet.retry('first'));assert.equal(awards.wallet.balance(),115);
completed(awards,'second');awards.wallet.retry('second');assert.equal(awards.wallet.balance(),110);
const broke=fixture();completed(broke);assert.throws(()=>broke.wallet.retry('first'),/积分不足/);
assert.equal(JSON.parse(broke.data.get(roundKey)).phase,'done');
const boundary=fixture(5);completed(boundary);boundary.now+=3600000;assert.throws(()=>boundary.wallet.retry('first'),/本小时已结束/);assert.equal(boundary.wallet.balance(),5);
const nearEnd=fixture(5);nearEnd.now=Date.parse('2026-12-05T04:59:58Z');completed(nearEnd);assert.equal(nearEnd.wallet.retry('first').deadline,nearEnd.now+2000);
const quota=fixture(10);completed(quota);quota.fail=P.key;
assert.throws(()=>quota.wallet.retry('first'),/quota/);assert.equal(quota.wallet.balance(),10);
assert.throws(()=>quota.wallet.signIn(),/quota/);assert.equal(quota.wallet.status().signed,false);
const interrupted=fixture(10);completed(interrupted);interrupted.fail=roundKey;
assert.throws(()=>interrupted.wallet.retry('first'),/刷新页面恢复本局/);assert.equal(interrupted.wallet.balance(),5);
interrupted.fail=null;
assert.equal(interrupted.wallet.recover().phase,'running');assert.equal(interrupted.wallet.balance(),5);
assert.equal(interrupted.wallet.recover(),null);
const expired=fixture(10);completed(expired);expired.fail=roundKey;
assert.throws(()=>expired.wallet.retry('first'));expired.fail=null;expired.now+=3600000;
assert.equal(expired.wallet.recover(),null);assert.equal(expired.wallet.balance(),10);
console.log('PASS: achievement balance, daily 5/10/15/20 cap, missed days, Beijing midnight, duplicate claims, retry cost/target/catalog/deadline, low funds, stale hours, failed writes and interrupted retry recovery.');

/* Exercise the UI entry points against persisted points and a finished round. */
(async()=>{
 const nodes=new Map(),events={},timers=[];
 class Element{
  constructor(){this.attrs={};this.hidden=false;this.classList={add(){}};this.parentElement={before:el=>{nodes.set(el.id,el)}}}
  set innerHTML(text){this.html=text;for(const m of text.matchAll(/id="([^"]+)"/g))if(!nodes.has(m[1]))nodes.set(m[1],new Element())}
  get innerHTML(){return this.html||''}
  setAttribute(k,v){this.attrs[k]=v}
  hasAttribute(k){return k in this.attrs}
  removeAttribute(k){delete this.attrs[k]}
  append(el){nodes.set(el.id,el)}
  before(el){nodes.set(el.id,el)}
  close(){delete this.attrs.open}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 let currentTime=Date.parse('2026-12-05T05:30:00Z'),queue=Promise.resolve();
 class Clock extends Date{static now(){return currentTime}}
 const storage=new Map(),store={getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v)};
 const state={version:2,period:Math.floor(currentTime/3600000),phase:'done',target:10000,cart:{P001:1},productIds:['P001'],checkout:{id:'ui-finished',stage:'finished'}};
 store.setItem(roundKey,JSON.stringify(state));
 const achievements={data:{unlocked:{F001:{at:currentTime}}},claim(){for(const entry of Object.values(this.data.unlocked))entry.claimedAt=currentTime}};
 const ui=vm.createContext({
  console,Date:Clock,localStorage:store,GameAchievements:achievements,ACHIEVEMENTS:[{id:'F001',points:10}],AchievementRules:{key:'achievements'},
  state,KEY:roundKey,page:2,query:'test',$:get,render(){},toast(){},
  HourlyChallenge:{period:time=>Math.floor(time/3600000)},
  navigator:{locks:{request:(name,fn)=>{const job=queue.then(fn);queue=job.catch(()=>{});return job}}},
  document:{hidden:false,body:new Element(),createElement:()=>new Element(),querySelector:selector=>selector==='dialog[open]'?[...nodes.values()].find(el=>el.hasAttribute('open'))||null:get(selector),addEventListener:(name,fn)=>events['document:'+name]=fn},
  addEventListener:(name,fn)=>events[name]=fn,setInterval:fn=>timers.push(fn)
 });
 ui.window=ui;
 vm.runInContext(fs.readFileSync('js/shop-points.js','utf8')+fs.readFileSync('js/shop-points-ui.js','utf8'),ui);
 await queue;await Promise.resolve();
 assert.equal(get('shopBalance').textContent,'现有超市积分：0');
 assert.ok(!achievements.data.unlocked.F001.claimedAt,'unlocking must not claim rewards');
 assert.equal(get('shelfRetry').disabled,true,'unclaimed points cannot buy retries');
 events['gougo-achievements-changed']();
 assert.equal(ui.ShopWallet.balance(),0,'unlock notification cannot credit points');
 achievements.claim();
 events['gougo-achievements-changed']();
 assert.equal(ui.ShopWallet.balance(),0,'unsaved claims cannot be spent');
 store.setItem('achievements',JSON.stringify(achievements.data));
 events['gougo-achievements-changed']();
 assert.equal(get('shopBalance').textContent,'现有超市积分：10');
 achievements.claim();store.setItem('achievements',JSON.stringify(achievements.data));
 events['gougo-achievements-changed']();
 assert.equal(ui.ShopWallet.balance(),10,'repeated claim remains idempotent');
 events.storage({key:'achievements'});
 assert.equal(ui.ShopWallet.balance(),10,'stored claims survive re-reading');
 assert.ok(get('shopSignInDialog').hasAttribute('open'),'first visit opens daily sign-in');
 await get('signInClaim').onclick();
 assert.equal(get('shopBalance').textContent,'现有超市积分：15');
 assert.equal(get('shopSignIn').textContent,'已签到');
 get('signInClose').onclick();
 await get('shelfRetry').onclick();
 assert.equal(ui.state.phase,'running');assert.equal(ui.state.target,10000);
 assert.equal(get('shopBalance').textContent,'现有超市积分：10');
 assert.equal(get('checkoutRetry').hidden,true);
 // Two windows claiming the same day share the lock and only credit once.
 currentTime+=86400000;
 await Promise.all([ui.ShopWallet.signIn(),ui.ShopWallet.signIn()]);
 assert.equal(ui.ShopWallet.balance(),20);
 events['document:visibilitychange']();
 assert.equal(get('shopBalance').textContent,'现有超市积分：20');
 console.log('PASS: header balance, manual persisted achievement credit, daily popup/claim, retry button, same-target start, balance refresh and concurrent duplicate sign-in.');
})().catch(error=>{console.error(error);process.exitCode=1});
