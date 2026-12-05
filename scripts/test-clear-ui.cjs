// UI lifecycle simulation without a browser: timing, preview, duplicate input and receipt routing.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),elements=new Map(),storage=new Map(),listeners={},jobs=new Map();let now=0,job=0;
class Element{
 constructor(){this.dataset={};this.style={};this.hidden=false;this.disabled=false;this.attrs={};this.classList={add(){},remove(){}}}
 set id(v){this._id=v;elements.set(v,this)}get id(){return this._id}
 set innerHTML(v){this.html=v;for(const m of v.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)){const el=get(m[1]);el.hidden=/\bhidden\b/.test(m[0])}}get innerHTML(){return this.html||''}
 focus(){}append(){}replaceChildren(){}remove(){}setAttribute(k,v){this.attrs[k]=v}hasAttribute(k){return k in this.attrs}removeAttribute(k){delete this.attrs[k]}showModal(){this.setAttribute('open','')}close(){this.removeAttribute('open')}addEventListener(k,fn){this[k]=fn}getAnimations(){return []}animate(){return {cancel(){}}}
}
function get(id){if(!elements.has(id)){const e=new Element();e.id=id}return elements.get(id)}
const context={console,$:get,document:{body:new Element(),createElement:()=>new Element(),querySelector:selector=>get(selector)},localStorage:{getItem:k=>storage.get(k)||null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},window:{addEventListener:(k,fn)=>listeners[k]=fn},history:{pushState(){},back(){}},state:{phase:'done',checkout:{stage:'finished'}},toast(){},sound(){},performance:{now:()=>now},matchMedia:()=>({matches:false}),setTimeout:(fn,delay)=>{jobs.set(++job,{fn,at:now+delay});return job},clearTimeout:id=>jobs.delete(id),setInterval(){},requestAnimationFrame:fn=>{jobs.set(++job,{fn:()=>fn(now),at:now+16});return job},cancelAnimationFrame:id=>jobs.delete(id)};
function advance(ms){const end=now+ms;let steps=0;while(true){const next=[...jobs.entries()].filter(([,v])=>v.at<=end).sort((a,b)=>a[1].at-b[1].at)[0];if(!next)break;if(++steps>10000)throw Error('Timer loop');jobs.delete(next[0]);now=next[1].at;next[1].fn()}now=end}
vm.createContext(context);
vm.runInContext(`const PRODUCTS=[{id:'A',name:'A',category:'生鲜',stock:1,cents:100,image:'a'},{id:'B',name:'B',category:'饮品',stock:3,cents:900,image:'b'}];const byId=Object.fromEntries(PRODUCTS.map(p=>[p.id,p]));Math.random=()=>0;`,context);
vm.runInContext(fs.readFileSync(path.join(root,'js/endless.js'),'utf8'),context);
vm.runInContext(fs.readFileSync(path.join(root,'data/characters.js'),'utf8'),context);
for(const f of ['data/dialogues.js','js/dialogue-engine.js','js/clear-ui.js'])vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),context);
get('enterEndless').onclick();assert.equal(get('cmName').textContent,'A');assert.equal(get('cmPercent').textContent,'100.0%');assert.equal(get('cmMoney').textContent,'¥0.00');
get('cmBuy').onclick();get('cmBuy').onclick();assert.equal(JSON.parse(storage.get('gougo-clear-active-v2')).count,1);assert.equal(get('cmBuy').disabled,true);
advance(1000);assert.equal(get('cmName').textContent,'B');assert.equal(get('cmStock').textContent,'剩余库存：3件');assert.equal(get('cmPercent').textContent,'75.0%');assert.equal(get('cmBuy').disabled,false);
get('cmBuy').onclick();advance(800);assert.equal(get('cmPercent').textContent,'0.0%');assert.equal(get('cmResult').hidden,true);
advance(4300);assert.equal(get('cmPlay').hidden,true);assert.equal(get('cmResult').hidden,false);assert.equal(get('cmResultTitle').textContent,'全店售罄！');
const record=JSON.parse(storage.get('gougo-clear-history-v2'))[0];assert.equal(record.count,4);assert.equal(record.operations,2);assert.equal(record.total,2800);
get('cmAgain').onclick();get('cmBuy').onclick();get('cmExit').onclick();
assert.equal(get('cmExitDialog').hasAttribute('open'),true);
get('cmBuy').onclick();advance(6000);assert.equal(JSON.parse(storage.get('gougo-clear-active-v2')).count,1);
get('cmStay').onclick();assert.equal(get('clearMinimal').hasAttribute('open'),true);assert.equal(get('cmExitDialog').hasAttribute('open'),false);
get('cmExit').onclick();get('cmKeep').onclick();assert.equal(get('clearMinimal').hasAttribute('open'),false);
const saved=JSON.parse(storage.get('gougo-clear-active-v2'));assert.equal(saved.phase,'running');assert.equal(saved.count,1);
assert.equal(JSON.parse(storage.get('gougo-clear-history-v2')).length,1);
get('enterEndless').onclick();assert.equal(get('cmName').textContent,'B');assert.equal(get('cmPercent').textContent,'75.0%');
listeners.popstate();assert.equal(get('cmExitDialog').hasAttribute('open'),true);
const remove=context.localStorage.removeItem;context.localStorage.removeItem=()=>{throw Error('Storage denied')};get('cmDiscard').onclick();assert.equal(get('cmExitError').hidden,false);assert.equal(get('cmExitDialog').hasAttribute('open'),true);context.localStorage.removeItem=remove;
get('cmDiscard').onclick();advance(6000);assert.equal(storage.has('gougo-clear-active-v2'),false);assert.equal(get('clearMinimal').hasAttribute('open'),false);assert.equal(JSON.parse(storage.get('gougo-clear-history-v2')).length,1);
get('enterEndless').onclick();assert.equal(get('cmPercent').textContent,'100.0%');assert.equal(get('cmMoney').textContent,'¥0.00');
console.log('PASS: purchase/finale, exit cancellation, animation interruption, keep/resume, discard/reset, storage failure, back navigation and historical score preservation.');
