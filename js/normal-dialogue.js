(function(){
 const box=document.createElement('aside');box.className='normal-character';box.hidden=true;box.setAttribute('aria-live','polite');document.body.append(box);let hideTimer,previous={},lastPhase=state.phase,lastPeriod=state.period;
 const meta=()=>state.dialogueMeta??={count:0,removes:0,changes:0,lastAction:Date.now(),ledger:{}};
 const engine=DialogueRules.create('normal',()=>meta().ledger,(row,ms)=>{
  if(window.GameTutorial?.active)return;
  if(document.body.dataset.view&&document.body.dataset.view!=='marketPage')return;
  if($('clearMinimal')?.hasAttribute('open'))return;
  const modal=[...document.querySelectorAll('dialog[open]')].pop();(modal||document.body).append(box);box.hidden=false;box.dataset.animation=row.animation||'slide_in';box.innerHTML='<span>'+CharacterPortrait.markup(DialogueRules.role[row.character],DialogueRules.expression[row.expression])+'</span><div><b>'+CHARACTER_SHEETS[DialogueRules.role[row.character]].name+'</b><p></p></div>';box.querySelector('p').textContent=row.dialogue;clearTimeout(hideTimer);hideTimer=setTimeout(()=>{box.hidden=true},ms);
 },()=>save());
 function context(extra={}){const m=meta();return {always:true,firstVisit:!m.visited,totalPurchaseCount:m.count,removeCount:m.removes,changeCount:m.changes,uniqueSkuCount:Object.keys(state.cart).length,largeItemCount:Object.entries(state.cart).reduce((s,[id,q])=>s+(byId[id]?.space>=7?q:0),0),cartFillRatio:CartSpace.used(state.cart)/CartSpace.capacity(),remainingSeconds:Math.max(0,Math.ceil((state.deadline-Date.now())/1000)),secondsSinceLastAction:(Date.now()-m.lastAction)/1000,...extra}}
 function emit(triggers,extra={}){if(window.GameTutorial?.active)return;const ctx=context(extra);engine.dispatch(triggers,ctx,previous);previous=ctx}
 const priorChange=change;change=function(id,delta){const before=state.cart[id]||0;priorChange(id,delta);const after=state.cart[id]||0;if(before===after)return;const m=meta();m.changes++;m.lastAction=Date.now();if(after>before)m.count+=after-before;else m.removes+=before-after;emit(['cart_changed','cart_capacity_warning','cart_capacity_full','cart_capacity_milestone',...(after>before?['first_purchase','repeated_purchase','diversified_purchase',...(byId[id].space>=7?['large_item_added']:[])]:['cart_item_removed'])],{sameSkuPurchaseCount:after,itemSize:byId[id].space>=7?'large':'small'});save()};
 const priorRender=render;render=function(){priorRender();if(lastPeriod!==state.period){engine.cancel();box.hidden=true;previous={};lastPeriod=state.period;lastPhase='ready'}if(state.phase==='running'&&lastPhase!=='running')emit(['challenge_start']);lastPhase=state.phase};
 const priorFinish=finish;finish=function(...args){if(state.phase==='running')emit(['checkout_start'],{checkoutStarted:true});return priorFinish(...args)};
 window.GameDialogue={normal:emit};
 setInterval(()=>{if(state.phase==='running')emit(['time_warning','idle'])},1000);
 emit(['game_enter']);meta().visited=true;save();
})();
