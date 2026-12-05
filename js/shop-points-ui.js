(function(){
 const lock=work=>navigator.locks?.request?navigator.locks.request('gougo-shop-points',work):Promise.resolve().then(work);
 const wallet=ShopPoints.create({storage:localStorage,lock,achievementPoints:()=>{
  let saved={};try{saved=JSON.parse(localStorage.getItem(AchievementRules.key)||'{}').unlocked||{}}catch{}
  return ACHIEVEMENTS.reduce((sum,a)=>sum+(saved[a.id]||GameAchievements.data.unlocked[a.id]?a.points:0),0);
 }});
 window.ShopWallet=wallet;
 const edition=document.querySelector('.edition');
 edition.classList.add('shop-account');
 edition.innerHTML='<span id="shopBalance" aria-live="polite"></span><button type="button" id="shopSignIn" aria-haspopup="dialog">签到</button>';
 const dialog=document.createElement('dialog');dialog.id='shopSignInDialog';dialog.setAttribute('aria-labelledby','signInTitle');
 dialog.innerHTML='<button type="button" class="sign-in-close plain" id="signInClose" aria-label="关闭签到">×</button><h2 id="signInTitle">每日签到</h2><p id="signInSummary"></p><div class="sign-in-days"><span>第 1 天<b>+5</b></span><span>第 2 天<b>+10</b></span><span>第 3 天<b>+15</b></span><span>第 4 天起<b>+20</b></span></div><p>按北京时间每日签到，连续签到第 4 天起每天获得 20 积分，中断后从第 1 天重新开始。</p><button class="primary" type="button" id="signInClaim"></button><p id="signInStatus" role="status"></p>';
 document.body.append(dialog);
 if(!dialog.showModal){dialog.classList.add('fallback-dialog');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open')}
 const retryButtons=[];
 for(const [target,id] of [[$('checkoutAgain'),'checkoutRetry'],[$('copyShelfScore'),'shelfRetry']]){
  const button=document.createElement('button');button.id=id;button.type='button';button.className='primary shop-retry';button.textContent='再购一次 · 消耗 5 积分';
  if(id==='checkoutRetry')target.parentElement.before(button);else target.before(button);
  button.onclick=retry;retryButtons.push(button);
 }
 let working=false,promptedDay=null,ready=false;
 function update(){
  try{
   const info=wallet.status();
   $('shopBalance').textContent='现有超市积分：'+info.balance;
   $('shopSignIn').textContent=info.signed?'已签到':'签到';
   $('signInSummary').textContent=info.signed?'今日已签到 · 连续 '+info.streak+' 天 · 已获得 '+info.reward+' 积分':'连续签到第 '+info.streak+' 天 · 今日可领取 '+info.reward+' 积分';
   $('signInClaim').textContent=info.signed?'今日已领取':'签到领取 '+info.reward+' 积分';$('signInClaim').disabled=info.signed||working;
   const ended=state.phase==='done'&&state.checkout?.stage==='finished',current=state.period===HourlyChallenge.period(Date.now());
   for(const button of retryButtons){
    button.hidden=!ended;
    button.disabled=working||!ready||!current||info.balance<ShopPoints.retryCost;
    button.textContent=!current?'本小时已结束':info.balance<ShopPoints.retryCost?'再购一次 · 需 5 积分（余额不足）':'再购一次 · 消耗 5 积分';
   }
  }catch(error){$('shopBalance').textContent='积分暂不可用';$('signInStatus').textContent=error.message;retryButtons.forEach(b=>b.disabled=true)}
 }
 function showSignIn(){update();promptedDay=ShopPoints.day(Date.now());if(!dialog.hasAttribute('open'))dialog.showModal()}
 $('shopSignIn').onclick=showSignIn;
 $('signInClose').onclick=()=>dialog.close();
 $('signInClaim').onclick=async()=>{
  if(working)return;working=true;update();
  try{const info=await wallet.signIn();$('signInStatus').textContent='签到成功，今日获得 '+info.reward+' 积分。'}
  catch(error){$('signInStatus').textContent='签到未保存：'+error.message}
  finally{working=false;update()}
 };
 async function retry(){
  if(working)return;working=true;update();
  try{
   const next=await wallet.retry(state.checkout?.id);
   state=next;page=0;query='';$('search').value='';
   $('checkoutScreen').close();$('cartDrawer')?.close();$('product').close();$('result').close();
   render();toast('已消耗 5 积分，再次挑战同一目标！');
  }catch(error){toast(error.message)}
  finally{working=false;update()}
 }
 function creditAchievements(){
  if(Object.values(GameAchievements.data.unlocked).some(entry=>!entry.claimedAt))GameAchievements.claim();
  update();
 }
 window.addEventListener('gougo-achievements-changed',creditAchievements);
 window.addEventListener('storage',e=>{if([ShopPoints.key,AchievementRules.key,KEY].includes(e.key))update()});
 function checkDay(){
  update();
  if(window.GameTutorial?.active||!ready||document.hidden||state.phase==='running'||document.querySelector('dialog[open]'))return;
  try{const info=wallet.status();if(!info.signed&&promptedDay!==info.day)showSignIn()}catch{}
 }
 document.addEventListener('visibilitychange',checkDay);
 window.addEventListener('gougo-tutorial-complete',checkDay);
 creditAchievements();
 wallet.recover().then(next=>{if(next){state=next;render()}ready=true;checkDay()}).catch(error=>{toast(error.message);update()});
 setInterval(checkDay,1000);
})();
