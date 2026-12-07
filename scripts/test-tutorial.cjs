const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(p,'utf8');
function context(savedEntries=[]){
 const store=new Map(savedEntries),events={},nodes=new Map(),intervals=[];
 class Element{
  constructor(){this.attrs={};this.handlers={};this.hidden=false;this.value='';this.classList={add(){},remove(){}};this.dataset={}}
  set innerHTML(html){this.html=html;for(const m of html.matchAll(/id="([^"]+)"/g))nodes.set(m[1],new Element())}
  get innerHTML(){return this.html||''}
  setAttribute(k,v){this.attrs[k]=v}hasAttribute(k){return k in this.attrs}removeAttribute(k){delete this.attrs[k]}
  addEventListener(name,fn){this.handlers[name]=fn}
  append(el){nodes.set(el.id,el);el.parentElement=this}
  click(){this.onclick?.()}
  contains(el){return el===this}
 }
 const get=id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)};
 const ctx=vm.createContext({
  console,localStorage:{getItem:k=>store.get(k)||null,setItem:(k,v)=>store.set(k,v)},
  addEventListener:(name,fn)=>events[name]=fn,removeEventListener:(name)=>delete events[name],dispatchEvent:event=>events[event.type]?.(event),
  CustomEvent:class{constructor(type,options={}){this.type=type;this.detail=options.detail}},
  document:{body:new Element(),createElement:()=>new Element(),querySelector:selector=>selector==='dialog[open]'?[...nodes.values()].find(el=>el.hasAttribute('open'))||null:get(selector),addEventListener:(name,fn)=>events['document:'+name]=fn,removeEventListener:(name)=>delete events['document:'+name]},
  setInterval:fn=>{intervals.push(fn);return intervals.length},clearInterval(){},
  matchMedia:()=>({matches:false}),$:get,money:n=>(n/100).toFixed(2),
  scoreFor:(sum,target)=>Math.floor(1000*Math.max(0,target-Math.abs(sum-target))/target),
  state:{phase:'ready',cart:{},productIds:[]},HourlyChallenge:{period:()=>undefined},
  GameAssets:{status:{done:818,total:818,failed:0,finished:true,persistent:true},start(){return Promise.resolve(this.status)}},
  CharacterPortrait:{markup:(role,mood)=>'<svg data-role="'+role+'" data-mood="'+mood+'"></svg>'},
  CHARACTER_SHEETS:Array.from({length:4},(_,i)=>({src:'character-'+i+'.png'}))
 });
 ctx.window=ctx;
 vm.runInContext(read('data/products.js')+';this.PRODUCTS=PRODUCTS;this.byId=Object.fromEntries(PRODUCTS.map(p=>[p.id,p]));',ctx);
 vm.runInContext(read('js/tutorial.js')+';this.rules=TutorialRules',ctx);
 return {ctx,store,get,events,intervals};
}
const fresh=context(),R=fresh.ctx.rules;
assert.equal(fresh.ctx.GameTutorial.active,true);
assert.equal(JSON.parse(fresh.store.get(R.key)).stage,'intro');
assert.equal(context([['gougo-hourly-v1','{}']]).ctx.GameTutorial.active,false,'existing players are migrated');
assert.equal(context([[R.key,JSON.stringify({version:1,stage:'done'})]]).ctx.GameTutorial.active,false);
for(const value of ['abc','1e3','-1','1.234','','Infinity','1元'])assert.equal(R.parsePrice(value),null,value);
assert.equal(R.parsePrice('0'),0);assert.equal(R.parsePrice('12.34'),1234);
const quiz=R.create(null,fresh.ctx.PRODUCTS,()=>.5);
assert.equal(new Set(quiz.data.productIds).size,5);
quiz.data.stage='quiz';
for(let i=0;i<5;i++){
 const p=quiz.product();
 assert.ok(quiz.answer((p.cents/100).toFixed(2),fresh.ctx.scoreFor));
 assert.equal(quiz.answer('1',fresh.ctx.scoreFor),false,'duplicate answer blocked');
 quiz.nextQuestion();
}
assert.equal(quiz.total(),5000);assert.equal(quiz.data.stage,'results');
const restored=R.create(JSON.parse(JSON.stringify(quiz.data)),fresh.ctx.PRODUCTS);
assert.equal(restored.total(),5000);assert.equal(restored.data.productIds.join(),quiz.data.productIds.join());
assert.equal(R.intro.length,13);assert.equal(R.outro.length,3);assert.equal(R.tour.length,5);
// Exercise every scene, quiz form, score screen and real-action tour gate.
fresh.ctx.GameAssets.status.finished=false;fresh.ctx.GameAssets.status.done=0;
vm.runInContext(read('js/tutorial-ui.js'),fresh.ctx);
assert.ok(fresh.get('tutorialContent').innerHTML.includes('抢购者，欢迎来到购购超市！！'));
for(let i=0;i<13;i++)fresh.get('tutorialNext').onclick();
assert.equal(fresh.get('tutorialSkip').hidden,true);
for(let i=0;i<5;i++){
 const saved=JSON.parse(fresh.store.get(R.key)),product=fresh.ctx.byId[saved.productIds[i]];
 fresh.get('tutorialGuess').value='oops';
 fresh.get('tutorialGuessForm').onsubmit({preventDefault(){}});
 assert.ok(fresh.get('tutorialGuessError').textContent.includes('数字'));
 fresh.get('tutorialGuess').value=(product.cents/100).toFixed(2);
 fresh.get('tutorialGuessForm').onsubmit({preventDefault(){}});
 assert.ok(fresh.get('tutorialContent').innerHTML.includes('1000'));
 fresh.get('tutorialNextQuestion').onclick();
}
assert.ok(fresh.get('tutorialContent').innerHTML.includes('5000'));
assert.equal(fresh.ctx.state.phase,'ready');assert.equal(Object.keys(fresh.ctx.state.cart).length,0);
fresh.get('tutorialResultsNext').onclick();
for(let i=0;i<3;i++)fresh.get('tutorialNext').onclick();
assert.equal(JSON.parse(fresh.store.get(R.key)).stage,'tour');
assert.equal(fresh.get('tutorialCoach').hidden,false);
fresh.get('tutorialTourNext').onclick();
assert.ok(fresh.get('tutorialCoach').innerHTML.includes('点击「开始购物」继续'));
fresh.intervals[0]();assert.equal(JSON.parse(fresh.store.get(R.key)).tour,1);
fresh.ctx.state.phase='running';fresh.intervals[0]();
assert.equal(JSON.parse(fresh.store.get(R.key)).tour,2);
fresh.ctx.state.cart.P001=1;fresh.intervals[0]();
assert.equal(JSON.parse(fresh.store.get(R.key)).tour,3);
fresh.get('tutorialTourNext').onclick();fresh.get('tutorialTourNext').onclick();
assert.equal(JSON.parse(fresh.store.get(R.key)).stage,'done');assert.equal(fresh.ctx.GameTutorial.active,false);
assert.equal(fresh.ctx.state.phase,'running');assert.equal(fresh.ctx.state.cart.P001,1);
const skip=context();vm.runInContext(read('js/tutorial-ui.js'),skip.ctx);skip.get('tutorialSkip').onclick();
assert.equal(JSON.parse(skip.store.get(R.key)).stage,'quiz');

const timeout=context([[R.key,JSON.stringify({version:1,stage:'tour',tour:2})]]);
timeout.ctx.state.phase='running';
vm.runInContext(read('js/tutorial-ui.js'),timeout.ctx);
timeout.ctx.state.phase='done';timeout.get('checkoutScreen').setAttribute('open','');
timeout.intervals[0]();
assert.equal(timeout.get('tutorialCoach').parentElement,timeout.get('checkoutScreen'),'timeout ending stays inside the visible checkout dialog');
timeout.get('tutorialTourNext').onclick();assert.equal(timeout.ctx.GameTutorial.active,false);
console.log('PASS: new/returning users, exact scene counts, skip-to-quiz, five unique products, numeric prices, scoring, duplicate submit, save/resume, total screen and action-gated tour without practice affecting shopping.');

// Older loading saves bypass the removed cache gate, even with failed or unavailable prefetch.
for(const failure of ['pending','failed','throws']){
 const old=context([[R.key,JSON.stringify({version:1,stage:'loading'})]]);
 old.ctx.GameAssets.status={done:0,total:818,failed:failure==='failed'?818:0,finished:failure==='failed'};
 if(failure==='throws')old.ctx.GameAssets.start=()=>{throw Error('cache unavailable')};
 vm.runInContext(read('js/tutorial-ui.js'),old.ctx);
 assert.equal(JSON.parse(old.store.get(R.key)).stage,'tour');
 assert.equal(old.get('tutorialCoach').hidden,false);
 assert.equal(old.get('tutorialDialog').hasAttribute('open'),false);
}
console.log('PASS: incomplete cache never blocks tutorial completion; old loading saves and cache failures enter shopping guidance immediately.');
