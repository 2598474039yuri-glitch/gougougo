(function(){
 const root=$('trophyPage'),api=window.GameAchievements;
 const groups=[['全部成就',91],['成绩殿堂',36],['清空超市',19],['商品图鉴',14],['特殊发现',16],['隐藏成就',6]];
 const trophy='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 3h8v6a4 4 0 0 1-8 0V3ZM8 5H4v3a4 4 0 0 0 4 4M16 5h4v3a4 4 0 0 1-4 4M12 13v5M8 21h8M9 18h6v3"/></svg>';
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const date=t=>new Date(t).toLocaleString('zh-CN',{timeZone:'Asia/Shanghai',hour12:false});
 let selected='全部成就',page=0,noticeTimer,noticeDelay,pending=[],detailId=null,suppressClick=0;
 const pageSize=12;
 const seenKey='gougo-achievements-seen-v1';
 function readSeen(){
  try{const value=JSON.parse(localStorage.getItem(seenKey));return value&&typeof value==='object'&&!Array.isArray(value)?value:null}catch{return null}
 }
 let seen=readSeen();
 if(!seen){
  seen=Object.fromEntries(Object.entries(api.data.unlocked).map(([id,u])=>[id,u.at]));
  try{localStorage.setItem(seenKey,JSON.stringify(seen))}catch{}
 }
 const isNew=a=>!!api.data.unlocked[a.id]&&seen[a.id]!==api.data.unlocked[a.id].at;
 function markSeen(ids){
  seen={...readSeen(),...seen};
  for(const id of ids)if(api.data.unlocked[id])seen[id]=api.data.unlocked[id].at;
  try{localStorage.setItem(seenKey,JSON.stringify(seen))}catch{}
  render();
 }
 function badge(count){return count?'<span class="achievement-badge" aria-label="'+count+' 个新成就">'+count+'</span>':''}

 root.classList.add('stamp-page');

 root.innerHTML="<div class=\"trophy-layout\"><section class=\"trophy-display\" aria-label=\"成就货架\"><div class=\"shelf-stage\"><nav id=\"achGroups\" class=\"toolbar\" aria-label=\"成就分类\"></nav><div id=\"achList\" class=\"shelf\" tabindex=\"0\" aria-label=\"成就货架，可使用左右方向键翻页\"></div><div class=\"trophy-pagination\"><button id=\"achPrevious\" type=\"button\" class=\"plain\" aria-label=\"上一页成就\">←</button><span id=\"achPage\" aria-live=\"polite\"></span><button id=\"achNext\" type=\"button\" class=\"plain\" aria-label=\"下一页成就\">→</button></div></div><div class=\"shelfbase\"></div></section><aside class=\"trophy-receipt\" id=\"achReceipt\"><details class=\"stamp-ticket\" id=\"achTicket\"><summary class=\"stamp-ticket-title\"><h1>购购超市成就小票</h1><span class=\"stamp-ticket-toggle\"><span class=\"stamp-ticket-expand\">展开小票</span><span class=\"stamp-ticket-collapse\">收起小票</span><span class=\"stamp-ticket-chevron\" aria-hidden=\"true\">⌄</span></span></summary><div class=\"stamp-overview\"><span><b id=\"achCount\">0</b><i> / 91 枚章</i></span><strong id=\"achPercent\">0%</strong></div><div id=\"achDots\" class=\"stamp-dots\" role=\"img\"></div><div class=\"stamp-total-line\"><span>成就积分合计</span><b id=\"achPoints\">0</b></div><div class=\"stamp-total-line\"><span>已领取积分</span><b id=\"achClaimed\">0</b></div><div id=\"achReceiptItems\" class=\"trophy-receipt-items\"></div><div class=\"stamp-barcode\" aria-hidden=\"true\"></div><div class=\"stamp-ticket-foot\"><button type=\"button\" id=\"achShareOverview\">分享成就小票 ↗</button></div><div class=\"trophy-reward\"><span>可领取 <b id=\"achAvailable\">0 积分</b></span><button type=\"button\" id=\"achClaim\" class=\"primary\">领取奖励</button><p id=\"achRewardStatus\" role=\"status\"></p><p id=\"achStorage\"></p></div></details><button type=\"button\" id=\"achReceiptClose\" class=\"plain\">收起小票</button></aside></div><button type=\"button\" id=\"achReceiptFloat\" aria-label=\"查看成就小票，可拖动\" aria-expanded=\"false\" aria-controls=\"achReceipt\"><span>成就小票</span><b id=\"achFloatCount\">0 / 91</b></button>";

 const navButton=document.querySelector('.bottom-nav [data-page="trophyPage"]');
 const navBadge=document.createElement('span');
 navBadge.className='achievement-badge';navBadge.id='achNavBadge';navBadge.hidden=true;
 navButton.append(navBadge);
 for(const [parent,id] of [[root.querySelector('.stamp-ticket-title'),'achTicketBadge'],[$('achReceiptFloat'),'achFloatBadge']]){
  const el=document.createElement('span');el.id=id;el.className='achievement-badge';el.hidden=true;parent.append(el);
 }
 function renderBadges(){
  const count=ACHIEVEMENTS.filter(isNew).length;
  for(const el of [navBadge,$('achTicketBadge'),$('achFloatBadge')]){
   el.textContent=count;el.hidden=count===0;el.setAttribute('aria-label',count+' 个新成就');
  }
  navButton.classList.toggle('has-new-achievements',count>0);
  navButton.setAttribute('aria-label',count?'奖杯，'+count+' 个新成就':'奖杯');
 }
 const detail=document.createElement('dialog');detail.id='stampDetail';detail.className='stamp-dialog';detail.setAttribute('aria-labelledby','stampDetailTitle');detail.innerHTML='<button type="button" id="stampClose" class="stamp-dialog-close" aria-label="关闭盖章详情">×</button><small class="stamp-dialog-kicker">STAMP DETAILS / 盖章详情</small><div id="stampLarge" class="stamp-large"></div><h2 id="stampDetailTitle"></h2><p id="stampCondition"></p><p id="stampObtained"></p><section class="stamp-coupon"><div><small>GO GO MART · 成就积分券</small><strong id="stampCouponValue"></strong><span>收藏奖励 · 不抵扣购物金额</span></div><b id="stampCouponState"></b></section><details id="stampRecords"><summary>查看获得时间与消费记录</summary><div id="stampRecordContent"></div></details><button type="button" id="stampShare" class="stamp-primary">分享小票</button><p id="stampDetailStatus" role="status"></p>';
 document.body.append(detail);
 if(!detail.showModal){detail.classList.add('fallback-dialog');detail.showModal=()=>detail.setAttribute('open','');detail.close=()=>detail.removeAttribute('open')}
 const showDetail=(id,records=false)=>{const a=ACHIEVEMENTS.find(x=>x.id===id);if(!a||((a.hidden||a.group==='隐藏成就')&&!api.data.unlocked[id]))return;if(isNew(a))markSeen([id]);detailId=id;const u=api.data.unlocked[id],p=progress(a);$('stampDetailTitle').textContent=a.name;$('stampCondition').textContent=a.hidden&&!u?a.hint:a.description;$('stampLarge').innerHTML=trophy+'<span>'+(u?'已集章':'待集章')+'</span>';$('stampLarge').classList.toggle('is-locked',!u);$('stampObtained').textContent=u?'获得于 '+date(u.at)+' · 北京时间':(a.hidden?'隐藏线索，等待揭晓':progressText(a,p));$('stampCouponValue').textContent='+'+a.points+' 积分';$('stampCouponState').textContent=!u?'集章后领取':u.claimedAt?'已领取':'待领取';$('stampRecords').open=records;$('stampRecordContent').innerHTML=recordMarkup(u);$('stampDetailStatus').textContent='';if(!detail.hasAttribute('open'))detail.showModal();};
 function recordMarkup(u){if(!u)return '<p>获得这枚印章后，将在这里留下记录。</p>';const r=api.data.evidence?.[u.source];if(!r)return '<p>获得时间：'+esc(date(u.at))+'</p><p>这枚旧印章未保存关联消费记录。</p>';let out='<p>获得时间：'+esc(date(u.at))+'</p>';if(r.type==='rank')return out+'<p>'+(r.kind==='hourly'?'小时榜':'全天榜')+'最终第 '+r.rank+' 名 · '+r.participants+' 位有效玩家</p>';out+='<p>'+(r.type==='formal'?'正式挑战':r.type==='clear'?'清空超市':r.type==='blindbox'?'盲盒揭晓':'神秘商品揭秘')+' · '+r.quantity+' 件'+(Number.isFinite(r.amount)?' · ¥'+(r.amount/100).toFixed(2):'')+'</p>';if(r.target)out+='<p>消费目标 ¥'+(r.target/100).toFixed(2)+'</p>';if(r.type==='clear')out+='<p>当时全店剩余 '+r.remaining+' 件；以下为触发这枚印章的本次购买。</p>';return out+(r.items||[]).map(p=>'<div class="stamp-record-row"><span>'+esc(p.name)+' × '+p.quantity+'</span><b>'+(Number.isFinite(p.subtotal)?'¥'+(p.subtotal/100).toFixed(2):'')+'</b></div>').join('');}
 function progress(a){const p=api.data.progress[a.id];return api.data.unlocked[a.id]?{value:p?.target||a.target_value||1,target:p?.target||a.target_value||1}:p||{value:0,target:a.target_value||1}}
 function progressText(a,p){if(['L001','L002','L003','L006','L007'].includes(a.id))return '最长连续 '+p.value+' / '+p.target+' 天';if(['C017','C018','C019','S003','S004','S005'].includes(a.id))return '¥'+(p.value/100).toFixed(2)+' / ¥'+(p.target/100).toFixed(2);if(['C007','C008','C009','C010','C011'].includes(a.id))return '本局已清空 '+p.value.toFixed(1)+'% / '+p.target+'%';if(p.target===1)return p.value?'条件已达成':'等待达成条件';return p.value+' / '+p.target}


 function card(a){
  const unlocked=api.data.unlocked[a.id];
  if(!unlocked&&(a.hidden||a.group==='隐藏成就'))return '<div class="bay trophy-bay is-locked" role="img" aria-label="未解锁隐藏成就"><span class="trophy-stamp-empty" aria-hidden="true"></span></div>';
  const stamp=unlocked?'<span class="trophy-stamp" aria-hidden="true">'+trophy+'</span>':'<span class="trophy-stamp-empty" aria-hidden="true"></span>';
  return '<button type="button" class="bay trophy-bay '+(unlocked?'':'is-locked')+'" data-ach-detail="'+a.id+'" aria-label="'+esc(a.name+'，'+a.description+(unlocked?'，已解锁':'，未解锁'))+'">'+stamp+(isNew(a)?badge(1):'')+'<span class="plate"><strong>'+esc(a.name)+'</strong><small>'+esc(a.description)+'</small></span></button>';
 }
 function renderCards(){
  const items=ACHIEVEMENTS.filter(a=>selected==='全部成就'?!!api.data.unlocked[a.id]:a.group===selected);
  const pages=Math.max(1,Math.ceil(items.length/pageSize));
  page=Math.min(page,pages-1);
  const shown=items.slice(page*pageSize,(page+1)*pageSize);
  $('achList').innerHTML=shown.map(card).join('')+Array.from({length:pageSize-shown.length},()=>'<div class="bay trophy-bay trophy-vacant" aria-hidden="true"></div>').join('');
  $('achPage').textContent=items.length?(page+1)+' / '+pages+' · '+items.length+' 枚':'暂无已解锁成就';
  $('achPrevious').disabled=page===0;
  $('achNext').disabled=page===pages-1;
 }
 function render(){
  renderBadges();
  const earned=ACHIEVEMENTS.filter(a=>api.data.unlocked[a.id]),count=earned.length;
  const claimed=earned.filter(a=>api.data.unlocked[a.id].claimedAt).reduce((sum,a)=>sum+a.points,0);
  $('achCount').textContent=count;
  $('achFloatCount').textContent=count+' / '+ACHIEVEMENTS.length;
  $('achPoints').textContent=api.points();
  $('achClaimed').textContent=claimed;
  $('achPercent').textContent=Math.round(count/ACHIEVEMENTS.length*100)+'%';
  $('achDots').setAttribute('aria-label','已集章 '+count+' / '+ACHIEVEMENTS.length+' 枚');
  $('achDots').innerHTML=Array.from({length:10},(_,i)=>'<i style="--dot-fill:'+Math.max(0,Math.min(1,count/ACHIEVEMENTS.length*10-i))*100+'%" aria-hidden="true"></i>').join('');
  $('achGroups').innerHTML=groups.map(([name])=>'<button type="button" class="tab '+(name===selected?'active':'')+'" data-ach-group="'+name+'" aria-pressed="'+(name===selected)+'">'+name+badge(ACHIEVEMENTS.filter(a=>isNew(a)&&(name==='全部成就'||a.group===name)).length)+'</button>').join('');
  $('achReceiptItems').innerHTML=earned.map(a=>'<div><span>'+esc(a.name)+'</span><b>+'+a.points+'</b></div>').join('')||'<p>暂无已解锁成就</p>';
  const available=api.points()-claimed;
  $('achAvailable').textContent=available+' 积分';
  $('achClaim').disabled=!available&&!api.unsaved;
  $('achClaim').textContent=api.unsaved?'重试保存':available?'领取奖励':'暂无待领奖励';
  $('achStorage').textContent=api.unsaved?'记录暂未保存，请重试保存。':'';
  renderCards();
 }
 root.addEventListener('click',e=>{
  if(Date.now()<suppressClick)return;
  const group=e.target.closest('[data-ach-group]'),card=e.target.closest('[data-ach-detail]');
  if(group){
   selected=group.dataset.achGroup;page=0;render();
   $('achGroups').querySelector('[aria-pressed="true"]')?.scrollIntoView?.({block:'nearest',inline:'center',behavior:'smooth'});
  }else if(card)showDetail(card.dataset.achDetail);
 });
 function turnPage(delta){page=Math.max(0,page+delta);renderCards()}
 $('achPrevious').onclick=()=>turnPage(-1);
 $('achNext').onclick=()=>turnPage(1);
 $('achList').addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turnPage(e.key==='ArrowLeft'?-1:1)}
 });
 let swipe=null;
 $('achList').addEventListener('pointerdown',e=>{swipe={x:e.clientX,y:e.clientY}});
 $('achList').addEventListener('pointerup',e=>{
  if(!swipe)return;
  const dx=e.clientX-swipe.x,dy=e.clientY-swipe.y;swipe=null;
  if(Math.abs(dx)>45&&Math.abs(dx)>Math.abs(dy)){suppressClick=Date.now()+400;turnPage(dx<0?1:-1)}
 });
 $('achList').addEventListener('pointercancel',()=>{swipe=null});
 const float=$('achReceiptFloat'),receipt=$('achReceipt');
 function closeReceipt(){receipt.classList.remove('is-open');float.setAttribute('aria-expanded','false');float.focus()}
 float.onclick=()=>{
  if(Date.now()<suppressClick)return;
  receipt.classList.add('is-open');$('achTicket').open=true;markSeen(Object.keys(api.data.unlocked));float.setAttribute('aria-expanded','true');$('achReceiptClose').focus();
 };

 $('achTicket').addEventListener('toggle',()=>{
  if($('achTicket').open&&!root.hidden)markSeen(Object.keys(api.data.unlocked));
 });
 window.addEventListener('storage',e=>{
  if(e.key===seenKey||e.key===null){seen={...seen,...readSeen()};render()}
 });
 $('achReceiptClose').onclick=closeReceipt;
 receipt.addEventListener('keydown',e=>{if(e.key==='Escape')closeReceipt()});
 let drag=null;
 float.addEventListener('pointerdown',e=>{
  if(e.button!==0||e.isPrimary===false)return;
  const rect=float.getBoundingClientRect();
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:rect.left,top:rect.top,moved:false};
  float.setPointerCapture(e.pointerId);
 });
 function positionFloat(left,top){
  float.style.left=Math.max(8,Math.min(innerWidth-float.offsetWidth-8,left))+'px';
  float.style.top=Math.max(8,Math.min(innerHeight-float.offsetHeight-104,top))+'px';
  float.style.right='auto';float.style.bottom='auto';
 }
 float.addEventListener('pointermove',e=>{
  if(!drag||drag.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
  if(Math.hypot(dx,dy)>6)drag.moved=true;
  if(drag.moved)positionFloat(drag.left+dx,drag.top+dy);
 });
 function endDrag(e){
  if(!drag||drag.id!==e.pointerId)return;
  if(drag.moved)suppressClick=Date.now()+400;
  drag=null;
  if(float.hasPointerCapture(e.pointerId))float.releasePointerCapture(e.pointerId);
 }
 float.addEventListener('pointerup',endDrag);
 float.addEventListener('pointercancel',endDrag);
 window.addEventListener('resize',()=>{if(float.style.left){const r=float.getBoundingClientRect();positionFloat(r.left,r.top)}});
 document.querySelector('.bottom-nav').addEventListener('click',async e=>{
  if(e.target.closest('[data-page="trophyPage"]')){render();await api.syncRanks();render()}
 });
 $('stampClose').onclick=()=>{detail.close();detailId=null};detail.addEventListener('close',()=>{detailId=null});
 const share=async button=>{button.disabled=true;const original=button.textContent;button.textContent='正在打印小票…';try{await AchievementReceipt.show(api.data,ACHIEVEMENTS)}catch(error){$('achRewardStatus').textContent='小票生成失败，请重试。';$('stampDetailStatus').textContent='小票生成失败，请重试。';console.error(error)}finally{button.disabled=false;button.textContent=original}};$('stampShare').onclick=e=>share(e.currentTarget);$('achShareOverview').onclick=e=>share(e.currentTarget);
 $('achClaim').onclick=()=>{const before=ACHIEVEMENTS.filter(a=>api.data.unlocked[a.id]&&!api.data.unlocked[a.id].claimedAt),points=before.reduce((s,a)=>s+a.points,0);api.claim();render();$('achRewardStatus').textContent=api.unsaved?'领取记录尚未保存，请重试。':points?'已领取 '+before.length+' 张积分券，共 '+points+' 积分。':'领取记录已保存。';if(detailId)showDetail(detailId);};
 function notify(ids){pending.push(...ids);clearTimeout(noticeDelay);noticeDelay=setTimeout(()=>{const batch=[...new Set(pending)];pending=[];if(!batch.length)return;document.querySelector('.achievement-notice')?.remove();const el=document.createElement('div');el.className='achievement-notice stamp-unlock-notice';el.setAttribute('role','status');const names=batch.map(id=>ACHIEVEMENTS.find(a=>a.id===id)).filter(Boolean);el.innerHTML='<span class="stamp-impact">'+trophy+'</span><div><b>叮，集章成功！</b><span>'+names.slice(0,2).map(a=>esc(a.name)).join('、')+(names.length>2?' 等 '+names.length+' 枚':'')+'</span><small>+'+names.reduce((s,a)=>s+a.points,0)+' 积分券待领取</small></div>';(document.querySelector('dialog[open]')||document.body).append(el);clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.remove(),4000);if(!root.hidden)root.querySelectorAll('[data-ach-detail]').forEach(row=>{if(batch.includes(row.dataset.achDetail))row.classList.add('stamp-just-earned')})},120)}
 window.addEventListener('gougo-achievements-changed',e=>{render();if(e.detail.ids.length)notify(e.detail.ids)});render();
})();
