/* Tutorial state is separate from scored shopping attempts and achievement data. */
const TutorialRules={
 key:'gougo-tutorial-v1',
 intro:[
  [1,4,'抢购者，欢迎来到购购超市！！'],
  [1,0,'在这里，你可以随意地抢购商品。'],
  [0,1,'想买什么就买什么吗！？'],
  [1,0,'没错，不过我们每小时都会限定一个随机金额。'],
  [1,0,'只要你选购的商品满足了对应的金额，所有商品就都是你的了！'],
  [3,1,'店长又在这里胡说了，上次有人一分不差的满足了条件，也不见你真送人家商品啊……'],
  [1,2,'这种话就别和新来的抢购者说了，好不容易来了一个的说……'],
  [2,2,'反正到最后，辛苦的都是我们这些员工就是了'],
  [1,0,'咳咳！言归正传，本超市考验的就是你的物价感知能力！'],
  [0,4,'这个我最擅长了！不过抢购者的实力，一看就在我之上呀！'],
  [3,4,'那就来看看抢购者的实力吧！'],
  [3,0,'下面我们会随机挑选5道单个商品题，抢购者可以来猜猜他们对应的价格呀！'],
  [0,4,'开始咯！！']
 ],
 outro:[
  [1,4,'恭喜你！抢购者，通过了最基本的5题检验！'],
  [0,4,'现在就可以正式开始你的挑战啦！'],
  [3,0,'我们今天要挑战的金额是……']
 ],
 tour:[
  [0,0,'看到屏幕正中央的红色数字了没？那就是你要达成的目标金额。'],
  [2,0,'点击开始购物，我们就可以正式挑选商品啦！'],
  [0,4,'挑战开始！我们点击任意商品都可以加入购物车哦～！'],
  [0,0,'等你选择好商品，点击购物车，就可以来和我结账啦！'],
  [1,0,'好了，抢购者，后面你就靠自己慢慢摸索吧！我们等待你的好分数！']
 ],
 names:['服务员','店长','老仓','经理'],
 parsePrice(text){
  if(!/^\d+(?:\.\d{1,2})?$/.test(String(text).trim()))return null;
  const cents=Math.round(Number(text)*100);
  return Number.isSafeInteger(cents)&&cents>=0&&cents<=9999999999?cents:null;
 },
 create(saved,products,random=Math.random){
  const valid=products.filter(p=>Number.isInteger(p.cents)&&p.cents>0);
  if(valid.length<5)throw Error('至少需要 5 款有效商品');
  const data=saved?.version===1?JSON.parse(JSON.stringify(saved)):{version:1,stage:'intro'};
  if(!Array.isArray(data.productIds)||data.productIds.length!==5||new Set(data.productIds).size!==5||data.productIds.some(id=>!valid.some(p=>p.id===id))){
   const pool=valid.slice();
   for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
   data.productIds=pool.slice(0,5).map(p=>p.id);data.answers=[];data.question=0;
   if(data.stage==='quiz'||data.stage==='results')data.stage='quiz';
  }
  if(!['intro','quiz','results','outro','loading','tour','done'].includes(data.stage))data.stage='intro';
  data.line=Number.isInteger(data.line)&&data.line>=0?data.line:0;
  data.question=Number.isInteger(data.question)?Math.max(0,Math.min(4,data.question)):0;
  data.tour=Number.isInteger(data.tour)?Math.max(0,Math.min(4,data.tour)):0;
  data.answers=Array.isArray(data.answers)?data.answers.slice(0,5):[];
  return {
   data,
   product:()=>products.find(p=>p.id===data.productIds[data.question]),
   answer(text,score){
    if(data.stage!=='quiz'||data.answers[data.question])return false;
    const guess=TutorialRules.parsePrice(text);
    if(guess===null)return false;
    const p=products.find(p=>p.id===data.productIds[data.question]);
    data.answers[data.question]={id:p.id,guess,price:p.cents,score:score(guess,p.cents)};
    return true;
   },
   nextQuestion(){
    if(!data.answers[data.question])return;
    if(data.question===4)data.stage='results';else data.question++;
   },
   total:()=>data.answers.reduce((sum,a)=>sum+(a?.score||0),0)
  };
 }
};
window.GameTutorial={active:false};
(function(){
 let saved=null;
 try{
  saved=JSON.parse(localStorage.getItem(TutorialRules.key));
  if(!saved){
   const returning=!!localStorage.getItem('gougo-hourly-v1')||!!localStorage.getItem('gougo-achievements-v1');
   saved={version:1,stage:returning?'done':'intro'};
   localStorage.setItem(TutorialRules.key,JSON.stringify(saved));
  }
 }catch{saved={version:1,stage:'intro'}}
 GameTutorial.active=saved.stage!=='done';
 GameTutorial.saved=saved;
})();
