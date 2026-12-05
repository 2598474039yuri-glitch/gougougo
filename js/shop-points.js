/* Integer points and a durable retry journal share one atomic storage record. */
const ShopPoints={
 key:'gougo-shop-points-v1',
 retryCost:5,
 day:time=>new Date(time+8*3600000).toISOString().slice(0,10),
 create({storage,achievementPoints,clock=Date.now,lock=work=>work(),roundKey='gougo-hourly-v1'}){
  function read(){
   const raw=storage.getItem(ShopPoints.key);
   if(!raw)return {version:1,signIns:{},spent:{},pendingRetry:null};
   const data=JSON.parse(raw);
   if(data.version!==1||!data.signIns||!data.spent)throw Error('积分存档无法读取，请保留存档后重试');
   return data;
  }
  const write=data=>storage.setItem(ShopPoints.key,JSON.stringify(data));
  function balance(data=read()){
   return achievementPoints()+Object.values(data.signIns).reduce((sum,r)=>sum+r.amount,0)-Object.values(data.spent).reduce((sum,n)=>sum+n,0);
  }
  function status(data=read()){
   const day=ShopPoints.day(clock()),previous=ShopPoints.day(clock()-86400000);
   const saved=data.signIns[day],streak=saved?.streak||(data.signIns[previous]?.streak||0)+1;
   return {day,signed:!!saved,streak,reward:saved?.amount||Math.min(streak,4)*5,balance:balance(data)};
  }
  function recover(){
   const data=read(),pending=data.pendingRetry;
   if(!pending)return null;
   const current=JSON.parse(storage.getItem(roundKey)||'null');
   let restored=null;
   if(current?.checkout?.id===pending.sourceId){
    if(pending.next.period===Math.floor(clock()/3600000)){
     storage.setItem(roundKey,JSON.stringify(pending.next));restored=pending.next;
    }else delete data.spent[pending.sourceId];
   }
   data.pendingRetry=null;write(data);
   return restored;
  }
  return {
   balance,status,
   recover:()=>lock(recover),
   signIn:()=>lock(()=>{
    const data=read(),today=status(data);
    if(today.signed)return today;
    data.signIns[today.day]={streak:today.streak,amount:today.reward};
    write(data);return status(data);
   }),
   retry:sourceId=>lock(()=>{
    recover();
    const data=read(),current=JSON.parse(storage.getItem(roundKey)||'null'),now=clock();
    if(data.spent[sourceId])throw Error('本次重试已开启，请刷新页面继续');
    if(current?.phase!=='done'||current.checkout?.stage!=='finished'||current.checkout.id!==sourceId)throw Error('本局状态已更新，请刷新页面后重试');
    if(current.period!==Math.floor(now/3600000))throw Error('本小时已结束，请开始新一小时的免费挑战');
    if(balance(data)<ShopPoints.retryCost)throw Error('积分不足，需要 '+ShopPoints.retryCost+' 积分');
    const next={...current,phase:'running',cart:{},startedAt:now,deadline:Math.min(now+300000,(current.period+1)*3600000),attemptId:sourceId+':retry',elapsed:0};
    delete next.checkout;delete next.timeout;
    data.spent[sourceId]=ShopPoints.retryCost;
    data.pendingRetry={sourceId,next};
    write(data);
    // If this second write fails, recover() resumes the paid attempt on reload.
    try{storage.setItem(roundKey,JSON.stringify(next))}catch{throw Error('重试已扣分并保存，请刷新页面恢复本局')};
    data.pendingRetry=null;
    try{write(data)}catch{}
    return next;
   })
  };
 }
};
