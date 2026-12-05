// Daily challenge presentation; all amounts are integer cents.
function scoreFor(sum,target){return Math.floor(1000*Math.max(0,target-Math.abs(sum-target))/target)}
function ratingFor(score){return [[1000,'完美消费者','一分不差，收银员都惊呆了！'],[990,'超市价格大师','你就是行走的价格标签。'],[950,'购物达人','你对物价了如指掌！'],[900,'资深顾客','一看就没少逛超市。'],[800,'精明消费者','精打细算，略有偏差。'],[600,'普通顾客','今天的物价有些出乎意料。'],[0,'超市新手','看来还需要多逛逛超市。']].find(r=>score>=r[0]).slice(1)}
let selected=null,enabled=false,audioCtx,lastSecond=-1;
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
function bump(el,name='bump'){el.classList.remove(name);void el.offsetWidth;el.classList.add(name)}
function sound(type){if(!enabled)return;try{if(!audioCtx)audioCtx=new (window.AudioContext||window.webkitAudioContext)();audioCtx.resume();({click:[400],add:[900,1200],remove:[450,300],tick:[700],checkout:[500,750,1000],print:[180,160,140],success:[523,659,784,1047]}[type]||[400]).forEach((f,i)=>{const o=audioCtx.createOscillator(),g=audioCtx.createGain(),t=audioCtx.currentTime+i*.07;o.type='square';o.frequency.value=f;g.gain.setValueAtTime(.025,t);g.gain.exponentialRampToValueAtTime(.001,t+.06);o.connect(g);g.connect(audioCtx.destination);o.start(t);o.stop(t+.07)})}catch{}}
const originalResult=showResult;
showResult=function(){originalResult();const sum=total(),points=scoreFor(sum,state.target),rating=ratingFor(points),elapsed=state.elapsed||0;$('comparison').textContent+=` · 消费差额 ${sum-state.target>=0?'+':'−'}¥${money(Math.abs(sum-state.target))} · 金额偏差 ${(Math.abs(sum-state.target)/state.target*100).toFixed(2)}% · 购物用时 ${String(Math.floor(elapsed/60)).padStart(2,'0')}:${String(elapsed%60).padStart(2,'0')}`;$('score').innerHTML=`<span id="scoreValue">${points}</span> / 1000<br>${rating[0]}<p>${rating[1]}</p><small>THANK YOU FOR SHOPPING<br>每小时免费一次，整点更新</small>`;bump($('result'),'printing');sound('print');if(!reduced()){const el=$('scoreValue'),start=performance.now();function frame(now){el.textContent=Math.floor(points*Math.min(1,(now-start)/500));if(now-start<500)requestAnimationFrame(frame)}requestAnimationFrame(frame)}if(points>=950)setTimeout(()=>sound('success'),600)};
$('shelf').onclick=e=>{const b=e.target.closest('button[data-id]');if(!b)return;const before=state.cart[b.dataset.id]||0;change(b.dataset.id,1);if((state.cart[b.dataset.id]||0)>before){sound('add');bump($('count'))}};
$('restart').onclick=()=>{enabled=!enabled;$('restart').textContent='音效：'+(enabled?'开':'关');$('restart').setAttribute('aria-pressed',String(enabled));sound('click')};
$('again').onclick=reset;$('acceptReset').onclick=()=>$('confirm').close();
$('cartToggle').onclick=()=>document.body.classList.add('cart-open');$('cartClose').onclick=()=>document.body.classList.remove('cart-open');
document.addEventListener('click',e=>{if(e.target.closest('button'))sound('click');if(e.target.closest('[data-delta]')){sound(Number(e.target.closest('[data-delta]').dataset.delta)>0?'add':'remove');bump($('count'))}});
setInterval(()=>{if(state.phase==='running'){const n=Math.max(0,Math.ceil((state.deadline-Date.now())/1000));if(n<=10&&n>0&&n!==lastSecond){lastSecond=n;bump($('timer'));sound('tick')}}$('cartToggle').textContent='购物车 · '+$('count').textContent;},250);
window.addEventListener('storage',e=>{if(e.key===KEY&&e.newValue){try{const next=JSON.parse(e.newValue);if(next.period>=state.period){state=next;render()}}catch{}}});
if(state.phase==='done')$('hint').textContent='今日挑战已完成，每小时免费一次，整点更新';
const baseFinish=finish;
finish=function(timeout){if(state.phase!=='running')return;sound('checkout');baseFinish(timeout);try{const key='gougo-receipts-v1',history=JSON.parse(localStorage.getItem(key)||'[]'),record={date:state.date,target:state.target,total:total(),score:scoreFor(total(),state.target),elapsed:state.elapsed,cart:{...state.cart}};localStorage.setItem(key,JSON.stringify([...history.filter(r=>r.date!==record.date),record]))}catch{toast('本次小票已生成，消费记录未能保存')}};

const retry=document.createElement('button');retry.id='retryGame';retry.className='plain retry-game';retry.textContent='再测一局';retry.onclick=reset;$('action').after(retry);
const previousRender=render;
function syncStart(){const ready=state.phase==='ready';$('startPanel').hidden=!ready;$('startTarget').textContent=money(state.target);$('action').hidden=ready;document.body.dataset.phase=state.phase;$('retryGame').hidden=true;}
render=function(){previousRender();syncStart()};
$('startGame').onclick=()=>$('action').onclick();
syncStart();
