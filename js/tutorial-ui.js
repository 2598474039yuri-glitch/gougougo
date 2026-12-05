(function(){
 const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const active=GameTutorial.active;
 const tutorial=active?TutorialRules.create(GameTutorial.saved,PRODUCTS):null;
 const priority=[...CHARACTER_SHEETS.map(c=>c.src),...(tutorial?.data.productIds||[]).map(id=>byId[id].image),...(state.productIds||[]).slice(0,12).map(id=>byId[id]?.image).filter(Boolean)];
 GameAssets.start(priority);
 if(!active)return;
 const data=tutorial.data;
 const dialog=document.createElement('dialog');dialog.id='tutorialDialog';dialog.setAttribute('aria-label','购购超市新手教程');
 dialog.innerHTML='<div class="tutorial-heading"><b>欢迎来到购购超市</b><button type="button" class="plain" id="tutorialSkip">跳过</button></div><div id="tutorialContent"></div><div class="tutorial-cache"><progress id="tutorialCacheProgress" max="1" value="0" aria-label="图片准备进度"></progress><small id="tutorialCacheStatus"></small><small id="tutorialSaveStatus" role="status"></small></div>';
 document.body.append(dialog);
 if(!dialog.showModal){dialog.classList.add('fallback-dialog');dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>dialog.removeAttribute('open')}
 dialog.addEventListener('cancel',e=>e.preventDefault());
 const coach=document.createElement('aside');coach.id='tutorialCoach';coach.hidden=true;coach.setAttribute('aria-label','购物操作引导');document.body.append(coach);
 let target=null,oldView=document.body.dataset.view,monitor=null;
 function persist(){
  try{localStorage.setItem(TutorialRules.key,JSON.stringify(data));$('tutorialSaveStatus').textContent=''}
  catch{$('tutorialSaveStatus').textContent='教程进度暂未保存，刷新后可能需要重新完成。'}
 }
 function portrait(row){return '<div class="tutorial-character">'+CharacterPortrait.markup(row[0],row[1])+'</div><div class="tutorial-speech"><b>'+TutorialRules.names[row[0]]+'</b><p>'+esc(row[2])+'</p></div>'}
 function cacheStatus(){
  const s=GameAssets.status;
  $('tutorialCacheProgress').max=s.total||1;$('tutorialCacheProgress').value=s.done;
  $('tutorialCacheStatus').textContent='图片准备 '+s.done+' / '+s.total+(s.failed?' · '+s.failed+' 张待重试':'')+(s.finished&&s.persistent&&!s.failed?' · 已缓存':'')+(s.message?' · '+s.message:'');
  if(data.stage==='loading'&&s.finished){
   if(!s.failed)beginTour();
   else{
    $('tutorialContent').innerHTML='<h2>部分图片还未准备好</h2><p>已完成 '+s.done+' 张，剩余 '+s.failed+' 张未成功加载。</p><div class="dialogactions"><button type="button" class="plain" id="tutorialRetryAssets">重试下载</button><button type="button" class="primary" id="tutorialContinue">继续进入超市</button></div>';
    $('tutorialRetryAssets').onclick=()=>{$('tutorialContent').innerHTML='<h2>正在重试下载图片…</h2>';GameAssets.start(priority)};
    $('tutorialContinue').onclick=beginTour;
   }
  }
 }
 window.addEventListener('gougo-assets-progress',cacheStatus);
 function renderLesson(){
  if(data.stage==='tour'){beginTour();return}
  if(data.stage==='done'){finish();return}
  $('tutorialSkip').hidden=data.stage!=='intro';
  const content=$('tutorialContent');
  if(data.stage==='intro'||data.stage==='outro'){
   const rows=data.stage==='intro'?TutorialRules.intro:TutorialRules.outro;
   data.line=Math.min(data.line,rows.length-1);
   content.innerHTML='<div class="tutorial-scene">'+portrait(rows[data.line])+'</div><button type="button" class="primary" id="tutorialNext">继续</button>';
   $('tutorialNext').onclick=()=>{
    if(data.line+1<rows.length)data.line++;
    else{data.stage=data.stage==='intro'?'quiz':'loading';data.line=0}
    persist();renderLesson();
   };
  }else if(data.stage==='quiz'){
   const product=tutorial.product(),answer=data.answers[data.question];
   content.innerHTML='<div class="tutorial-question"><small>猜价练习 '+(data.question+1)+' / 5 · 每题 1000 分</small><img src="'+esc(product.image)+'" alt="'+esc(product.name)+'"><h2>'+esc(product.name)+'</h2><p>'+esc(product.spec)+'</p></div>'+
    (answer?'<div class="tutorial-answer"><p>你的猜价 ¥'+money(answer.guess)+' · 实际价格 ¥'+money(answer.price)+'</p><strong>'+answer.score+' <small>/ 1000 分</small></strong></div><button type="button" class="primary" id="tutorialNextQuestion">'+(data.question===4?'查看总分':'下一题')+'</button>':
    '<form id="tutorialGuessForm"><label for="tutorialGuess">你猜这件商品多少钱？</label><div class="tutorial-price-input"><span>¥</span><input id="tutorialGuess" type="number" inputmode="decimal" min="0" max="99999999.99" step="0.01" required autocomplete="off" placeholder="输入价格"></div><p id="tutorialGuessError" role="alert"></p><button type="submit" class="primary">确认猜价</button></form>');
   if(answer)$('tutorialNextQuestion').onclick=()=>{tutorial.nextQuestion();persist();renderLesson()};
   else{
    $('tutorialGuessForm').onsubmit=e=>{
     e.preventDefault();
     if(!tutorial.answer($('tutorialGuess').value,scoreFor)){$('tutorialGuessError').textContent='请输入不小于 0 的数字，最多保留两位小数。';return}
     persist();renderLesson();
    };
   }
  }else if(data.stage==='results'){
   content.innerHTML='<div class="tutorial-results"><p>5 道猜价题已完成</p><h2>你的物价感知得分</h2><strong>'+tutorial.total()+'<small> / 5000</small></strong>'+data.answers.map((a,i)=>'<div><span>'+esc(byId[a.id].name)+'</span><b>'+a.score+' 分</b></div>').join('')+'</div><button type="button" class="primary" id="tutorialResultsNext">进入超市</button>';
   $('tutorialResultsNext').onclick=()=>{data.stage='outro';data.line=0;persist();renderLesson()};
  }else if(data.stage==='loading'){
   content.innerHTML='<h2>正在准备超市图片</h2><p>素材准备好后，我们就进入超市。</p>';
  }
  if(!dialog.hasAttribute('open'))dialog.showModal();
  cacheStatus();
 }
 $('tutorialSkip').onclick=()=>{data.stage='quiz';data.line=0;persist();renderLesson()};
 function clearTarget(){target?.classList.remove('tutorial-highlight');target=null}
 function showTour(){
  clearTarget();
  const host=document.querySelector('dialog[open]')||document.body;
  if(coach.parentElement!==host)host.append(coach);
  const selectors=[state.phase==='ready'?'#startPanel .target':'.shelf-goal .target','#startGame','#shelf',matchMedia('(max-width:760px)').matches?'#cartDetails':'.cart',null];
  target=selectors[data.tour]?document.querySelector(selectors[data.tour]):null;
  target?.classList.add('tutorial-highlight');
  coach.dataset.step=String(data.tour);
  const action=data.tour===1?'点击「开始购物」继续':data.tour===2?'点击任意商品继续':'';
  coach.innerHTML='<div class="tutorial-coach-scene">'+portrait(TutorialRules.tour[data.tour])+'</div>'+(action?'<p class="tutorial-action-hint">'+action+'</p>':'<button type="button" class="primary" id="tutorialTourNext">'+(data.tour===4?'开始自由购物':'下一步')+'</button>');
  if(!action)$('tutorialTourNext').onclick=()=>{if(data.tour===4)finish();else{data.tour++;persist();showTour()}};
 }
 function beginTour(){
  if(data.stage==='tour'&&monitor)return;
  data.stage='tour';
  if(state.phase==='done')data.tour=4;
  else if(state.phase==='running'&&data.tour<2)data.tour=2;
  else if(state.phase==='ready'&&data.tour>1)data.tour=0;
  document.removeEventListener('click',allowTourClick,true);
  document.querySelector('.bottom-nav [data-page="marketPage"]').click();
  document.addEventListener('click',allowTourClick,true);
  dialog.close();
  if(state.phase==='ready'&&state.period!==HourlyChallenge.period(Date.now())){state=fresh();render()}
  coach.hidden=false;persist();showTour();
  monitor=setInterval(()=>{
   if(!GameTutorial.active)return;
   if(document.body.dataset.view!==oldView){oldView=document.body.dataset.view;showTour()}
   if(state.phase==='done'&&data.tour<4){data.tour=4;persist();showTour();return}
   if(data.tour===1&&state.phase==='running'){data.tour=2;persist();showTour()}
   else if(data.tour===2&&Object.values(state.cart).some(q=>q>0)){data.tour=3;persist();showTour()}
   else if(data.tour>=2&&data.tour<4&&state.phase==='ready'){data.tour=0;persist();showTour()}
  },150);
 }
 function allowTourClick(event){
  if(!GameTutorial.active||data.stage!=='tour'||coach.contains(event.target))return;
  if((data.tour===1||data.tour===2)&&target?.contains(event.target))return;
  event.preventDefault();event.stopImmediatePropagation();
 }
 document.addEventListener('click',allowTourClick,true);
 function finish(){
  data.stage='done';GameTutorial.active=false;persist();
  clearInterval(monitor);clearTarget();coach.hidden=true;dialog.close();
  document.removeEventListener('click',allowTourClick,true);
  window.removeEventListener('gougo-assets-progress',cacheStatus);
  window.dispatchEvent(new CustomEvent('gougo-tutorial-complete'));
 }
 window.addEventListener('resize',()=>{if(data.stage==='tour')showTour()});
 window.addEventListener('storage',e=>{
  if(e.key!==TutorialRules.key)return;
  try{if(JSON.parse(e.newValue)?.stage==='done'&&GameTutorial.active)finish()}catch{}
 });
 persist();renderLesson();
})();
