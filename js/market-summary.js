const MarketSummary={
 stats(checkout){const amount=checkout.items.reduce((s,p)=>s+p.subtotal,0),quantity=checkout.items.reduce((s,p)=>s+p.quantity,0);return {amount,quantity,difference:amount-checkout.target,score:scoreFor(amount,checkout.target)}},
 shareText(checkout,url=''){const r=this.stats(checkout);const link=/^https?:\/\//i.test(url)?url:'（后续网页链接）';return `这家超市大促太会玩了：消费满${(checkout.target/100).toFixed(2)}元就能带走所有商品！我一顿精挑细选最后买了${r.quantity}件、花了${(r.amount/100).toFixed(2)}元，老板给我打分${r.score}/1000还夸我厉害。你敢来挑战我的分数吗？点击试试👉${link}`},
 remaining(period,now=Date.now()){return Math.max(0,Math.ceil((HourlyChallenge.end(period)-now)/1000))},
 duration(seconds){return String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0')}
};
(function(){
 const statusBar=document.querySelector('.pagination');statusBar.classList.add('market-status');statusBar.setAttribute('aria-label','货架页码与购物状态');document.body.append(statusBar);
 const stage=document.querySelector('.shelf-stage'),heading=document.createElement('div');heading.className='shelf-goal';heading.innerHTML='<span>目标</span>';heading.setAttribute('aria-label','本局消费目标金额');heading.append(document.querySelector('.challenge .target'));const search=document.querySelector('.search');search.prepend(heading);stage.append($('stock'));
 stage.append($('restart'));$('restart').classList.add('shelf-sound');
 $('cartDetails').append($('timer'));$('timer').classList.add('orb-timer');
 const desktopTimer=document.createElement('span');desktopTimer.id='cartTimeDesktop';desktopTimer.className='cart-time-desktop';document.querySelector('.carthead').append(desktopTimer);
 const drawerTimer=document.createElement('span');drawerTimer.className='drawer-time';document.querySelector('.drawer-heading').append(drawerTimer);
 const panel=document.createElement('section');panel.id='shelfResult';panel.hidden=true;panel.setAttribute('aria-label','本局成绩与重置倒计时');panel.innerHTML='<small>本局消费成绩</small><div class="shelf-score"><strong id="shelfScore"></strong><span> / 1000</span></div><p id="shelfRating"></p><p id="shelfPurchase"></p><p id="shelfDifference"></p><div class="shelf-reset"><span>距离下一局重置</span><strong id="shelfResetClock"></strong></div><button id="copyShelfScore" class="primary">分享成绩</button><button id="shelfClearChallenge" class="primary">清空超市大挑战</button><p id="shelfShareStatus" role="status"></p><textarea id="shelfShareManual" aria-label="分享文案，可长按复制" readonly hidden></textarea>';stage.append(panel);
 $('shelfClearChallenge').onclick=()=>$('enterEndless').click();
 let displayedId=null;
 function update(){
  const active=state.phase==='running';$('timer').hidden=!active;desktopTimer.hidden=true;drawerTimer.hidden=!active;const seconds=active?Math.max(0,Math.ceil((state.deadline-Date.now())/1000)):0;
  $('action').dataset.countdown=active?MarketSummary.duration(seconds):'';desktopTimer.textContent='剩余 '+MarketSummary.duration(seconds);drawerTimer.textContent=MarketSummary.duration(seconds);
  const c=state.checkout,done=state.phase==='done'&&c?.stage==='finished';panel.hidden=!done;
  if(done){const r=MarketSummary.stats(c);$('shelfScore').textContent=r.score;$('shelfRating').textContent=ratingFor(r.score)[0];$('shelfPurchase').textContent='买入 '+r.quantity+' 件 · 消费 ¥'+money(r.amount);$('shelfDifference').textContent='目标 ¥'+money(c.target)+' · '+(r.difference===0?'差额 ¥0.00，分毫不差！':r.difference>0?'超出目标 ¥'+money(r.difference):'距离目标还差 ¥'+money(-r.difference));$('shelfDifference').dataset.exact=String(r.difference===0);$('shelfResetClock').textContent=MarketSummary.duration(MarketSummary.remaining(state.period));if(displayedId!==c.id){displayedId=c.id;$('shelfShareStatus').textContent='';$('shelfShareManual').hidden=true}}
 }
 function fallbackCopy(text){const field=document.createElement('textarea');field.value=text;field.setAttribute('readonly','');field.style.cssText='position:fixed;left:-10000px;top:0;';document.body.append(field);field.select();field.setSelectionRange(0,text.length);let ok=false;try{ok=document.execCommand('copy')}catch{}field.remove();return ok}
 $('copyShelfScore').onclick=async()=>{
  const c=state.checkout;if(!c||c.stage!=='finished')return;const text=MarketSummary.shareText(c,window.GO_GO_PLAY_URL||'');let copied=false;
  try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);copied=true}}catch{}
  if(!copied)copied=fallbackCopy(text);
  if(copied){$('shelfShareStatus').textContent='分享文案已复制，去粘贴给朋友吧！';$('shelfShareManual').hidden=true}
  else{$('shelfShareStatus').textContent='浏览器未允许自动复制，请长按下方文案复制。';$('shelfShareManual').value=text;$('shelfShareManual').hidden=false;$('shelfShareManual').focus();$('shelfShareManual').select()}
 };
 const previousRender=render;render=function(){previousRender();update()};setInterval(update,250);document.addEventListener('visibilitychange',update);update();
})();
