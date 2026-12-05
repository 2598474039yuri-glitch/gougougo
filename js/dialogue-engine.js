/* Spreadsheet conditions are parsed as comparisons, never executed as code. */
const DialogueRules={
 test(condition,context){return condition.split(/\s+AND\s+/).every(part=>{const m=part.match(/^(\w+)\s*(>=|<=|>|<|=)\s*(.+)$/);if(!m)return false;const a=context[m[1]],raw=m[3],b=raw==='true'?true:raw==='false'?false:/^-?\d+(\.\d+)?$/.test(raw)?Number(raw):raw;if(a===undefined)return false;return m[2]==='='?a===b:m[2]==='>='?a>=b:m[2]==='<='?a<=b:m[2]==='>'?a>b:a<b})},
 crossing:new Set(['stock_stage','spend_milestone','sold_out_milestone','cart_capacity_warning','cart_capacity_full','cart_capacity_milestone','time_warning']),
 role:{cashier:0,owner:1,warehouse:2,manager:3},expression:{normal:0,surprised:1,helpless:2,broken:3,excited:4},
 create(mode,getLedger,show,persist=()=>{},options={}){
  const rng=options.random||Math.random,now=options.now||Date.now,schedule=options.schedule||setTimeout,unschedule=options.unschedule||clearTimeout;
  let active=null,timer=null;
  const ledger=()=>{const l=getLedger();l.seen??={};l.played??={};l.chains??=0;l.nextGap??=mode==='normal'?15:10;return l};
  function cancel(){if(timer!==null)unschedule(timer);timer=null;active=null}
  function play(row,ctx){const l=ledger(),ms=Number(row.priority.slice(1))===0?1100:Number(row.priority.slice(1))<=3?3600:2800;l.played[row.id]=now();l.lastAt=now();l.lastCount=ctx.totalPurchaseCount||0;l.nextGap=(mode==='normal'?15:10)+Math.floor(rng()*(mode==='normal'?6:11));active=row;persist();show(row,ms);
   timer=schedule(()=>{timer=null;const next=DIALOGUE_CONFIG.find(r=>r.mode===mode&&r.trigger==='dialogue_chain'&&DialogueRules.test(r.condition,{previousDialogueId:row.id})&&!l.seen[r.id]);if(next){l.seen[next.id]=true;play(next,ctx)}else active=null},ms);
  }
  return {cancel,dispatch(triggers,context,previous={}){
   const l=ledger(),ctx={always:true,...context,purchasesSinceDialogue:(context.totalPurchaseCount||0)-(l.lastCount||0)};
   const candidates=DIALOGUE_CONFIG.filter(r=>{
    if(r.mode!==mode||!triggers.includes(r.trigger)||!DialogueRules.test(r.condition,ctx))return false;
    if(r.cooldown==='本局1次'&&l.seen[r.id])return false;
    if(DialogueRules.crossing.has(r.trigger)&&DialogueRules.test(r.condition,previous))return false;
    if(r.trigger==='dialogue_chain')return false;
    const seconds=parseFloat(r.cooldown);if(Number.isFinite(seconds)&&l.played[r.id]!==undefined&&now()-l.played[r.id]<seconds*1000)return false;
    const routine=['random_purchase','random_interaction','idle'].includes(r.trigger);
    if(routine&&(ctx.purchasesSinceDialogue<l.nextGap||(l.lastAt!==undefined&&now()-l.lastAt<8000)))return false;
    if(r.id.startsWith('D_')&&r.priority!=='P0'&&l.chains>=(mode==='normal'?1:4))return false;
    return true;
   });
   // Consume once-only events even when superseded, avoiding stale event backlogs.
   candidates.forEach(r=>{if(r.cooldown==='本局1次')l.seen[r.id]=true});
   candidates.sort((a,b)=>Number(a.priority.slice(1))-Number(b.priority.slice(1))||Number(b.id.startsWith('D_'))-Number(a.id.startsWith('D_')));
   if(!candidates.length){persist();return null}
   const first=candidates[0],pool=candidates.filter(r=>r.priority===first.priority&&r.id.startsWith('D_')===first.id.startsWith('D_')),row=pool[Math.floor(rng()*pool.length)];
   if(active&&Number(row.priority.slice(1))>=Number(active.priority.slice(1))){persist();return null}
   cancel();if(row.id.startsWith('D_'))l.chains++;play(row,ctx);return row;
  }};
 }
};
