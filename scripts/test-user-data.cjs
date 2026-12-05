const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const source=fs.readFileSync('js/user-data.js','utf8');
const marker='gougo-reset-epoch-v1';
function tab(data){
 let reloads=0,fail=null;const events={};
 class Storage{
  get length(){return data.size}
  key(index){return [...data.keys()][index]??null}
  getItem(key){return data.get(key)??null}
  setItem(key,value){if(fail==='set')throw Error('blocked');data.set(String(key),String(value))}
  removeItem(key){if(fail==='remove')throw Error('blocked');data.delete(key)}
 }
 const storage=new Storage(),context=vm.createContext({Storage,localStorage:storage,location:{reload(){reloads++}},window:{addEventListener:(name,fn)=>events[name]=fn}});
 vm.runInContext(source+';this.reset=GameUserData.reset',context);
 return {storage,reset:context.reset,events,get reloads(){return reloads},set fail(value){fail=value}};
}
const keys=['gougo-hourly-v1','gougo-receipts-v1','gougo-clear-active-v2','gougo-clear-history-v2','gougo-achievements-v1','gougo-achievements-seen-v1','gougo-shop-points-v1','gougo-capacity-reward-v1:123','gougo-glass-position','gougo-tutorial-v1'];
const data=new Map(keys.map(key=>[key,'saved']));
data.set('unrelated-app','keep');
const first=tab(data),old=tab(data);
assert.equal(data.size,keys.length+1,'loading reset module must not delete existing data');
first.reset();
for(const key of keys)assert.equal(data.has(key),false,key);
assert.equal(data.get('unrelated-app'),'keep');
assert.equal(JSON.parse(data.get(marker)).pending,false);
assert.equal(first.reloads,1);
assert.throws(()=>first.storage.setItem('gougo-hourly-v1','stale'));
assert.throws(()=>old.storage.setItem('gougo-achievements-v1','stale'));
assert.throws(()=>old.storage.removeItem('gougo-hourly-v1'));
assert.equal(data.has('gougo-achievements-v1'),false);
let stopped=false;old.events.storage({key:marker,stopImmediatePropagation(){stopped=true}});
assert.ok(stopped);assert.ok(old.reloads>0);
const fresh=tab(data);fresh.storage.setItem('gougo-hourly-v1','fresh');assert.equal(data.get('gougo-hourly-v1'),'fresh');
const failedData=new Map([['gougo-receipts-v1','records'],['unrelated','safe']]);
const failed=tab(failedData);failed.fail='remove';assert.throws(()=>failed.reset());
assert.equal(JSON.parse(failedData.get(marker)).pending,true);
assert.equal(failed.reloads,0);
assert.throws(()=>failed.storage.setItem('gougo-hourly-v1','partial'));
const resumed=tab(failedData);
assert.equal(failedData.has('gougo-receipts-v1'),false);
assert.equal(JSON.parse(failedData.get(marker)).pending,false);
assert.equal(failedData.get('unrelated'),'safe');
resumed.storage.setItem('gougo-hourly-v1','new');
console.log('PASS: all game save namespaces cleared, unrelated storage preserved, confirmation-only execution, stale-tab/current-tab writes blocked, fresh saves allowed and interrupted reset recovered.');
