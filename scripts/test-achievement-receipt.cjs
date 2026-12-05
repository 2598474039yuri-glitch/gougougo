const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..'),read=name=>fs.readFileSync(path.join(root,name),'utf8');
const nodes=new Map(),canvases=[],revoked=[];let serial=0,failBlob=false;
class Element{
 constructor(){this.attrs={};this.hidden=false;this.classList={add(){}}}
 set innerHTML(html){this.html=html;for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],new Element())}
 setAttribute(k,v){this.attrs[k]=v}removeAttribute(k){delete this.attrs[k]}hasAttribute(k){return k in this.attrs}
 append(el){if(el.id)nodes.set(el.id,el)}
}
const document={body:new Element(),getElementById:id=>nodes.get(id),createElement:type=>{
 if(type!=='canvas')return new Element();const canvas={width:300,height:150,texts:[],toBlob(fn){fn(failBlob?null:new Blob(['png'],{type:'image/png'}))}};
 canvas.getContext=()=>new Proxy({measureText:s=>({width:[...s].length*20}),fillText:(s,x,y)=>canvas.texts.push({s:String(s),x,y})},{get:(target,key)=>key in target?target[key]:()=>{}});canvases.push(canvas);return canvas;
}};
const ctx=vm.createContext({document,Blob,console,navigator:{},URL:{createObjectURL:()=>`blob:test-${++serial}`,revokeObjectURL:url=>revoked.push(url)}});
vm.runInContext(read('data/achievements.js')+'\n'+read('js/achievements.js')+'\n'+read('js/achievement-receipt.js')+'\nthis.receipt=AchievementReceipt;this.definitions=ACHIEVEMENTS;',ctx);
(async()=>{
 const {receipt,definitions}=ctx;let data={unlocked:{}};await receipt.show(data,definitions);
 assert.equal(receipt.model(data,definitions).rows.length,0);assert.ok(nodes.get('stampSharePreview').hasAttribute('open'));assert.equal(nodes.get('stampDownload').href,'blob:test-1');assert.ok(nodes.get('stampDownload').download.endsWith('.png'));assert.equal(nodes.get('stampNativeShare').hidden,true);
 const empty=canvases.at(-1);assert.ok(empty.texts.every(t=>t.y<empty.height),'empty receipt footer must fit');assert.ok(!empty.texts.some(t=>t.s.includes('购物预言家')),'locked hidden awards must not leak');
 data={unlocked:Object.fromEntries(definitions.map((a,i)=>[a.id,{at:1735689600000+i,claimedAt:i%2?1735689600000:undefined}]))};
 const model=receipt.model(data,definitions);assert.equal(model.count,91);assert.equal(model.rows.length,91);assert.ok(model.claimed>0&&model.claimed<model.points);await receipt.show(data,definitions);
 const full=canvases.at(-1);assert.equal(revoked[0],'blob:test-1');assert.equal(nodes.get('stampShareImage').src,'blob:test-2');assert.ok(full.texts.every(t=>t.y<full.height),'all 91 rows and footer must fit');assert.ok(full.height<16384,'mobile-friendly image dimensions');assert.equal(full.texts.filter(t=>definitions.some(a=>a.name===t.s)).length,91);nodes.get('stampShareClose').onclick();assert.equal(nodes.get('stampSharePreview').hasAttribute('open'),false);
 failBlob=true;await assert.rejects(receipt.draw(data,definitions),/PNG generation failed/);
 console.log('PASS: empty/all-91 receipt export, complete footer bounds, hidden-award privacy, claim totals, preview/download fallback, URL cleanup and PNG failure. Full receipt: '+full.width+' × '+full.height+'.');
})().catch(error=>{console.error(error);process.exitCode=1});
