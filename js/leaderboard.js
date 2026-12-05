/* Calendar windows use Beijing time; local attempts are never represented as global players. */
const Leaderboard={
 day:time=>new Date(time+8*3600000).toISOString().slice(0,10),
 hour:time=>new Date(time+8*3600000).getUTCHours(),
 time:r=>Number.isFinite(r.submittedAt)?r.submittedAt:Number(r.id)>1e12?Number(r.id):null,
 period(kind,date,hour,now=Date.now()){
  if(!['hourly','daily','clear'].includes(kind)||!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Invalid period');
  const midnight=Date.parse(date+'T00:00:00+08:00');if(!Number.isFinite(midnight)||this.day(midnight)!==date||!Number.isInteger(hour)||hour<0||hour>23)throw Error('Invalid date');
  const start=midnight+(kind==='hourly'?hour*3600000:0),end=start+(kind==='hourly'?3600000:86400000);return {start,end,date,hour,current:start<=now&&now<end};
 },
 formatRate:n=>n===100?'100%':Math.min(99.9,n).toFixed(1)+'%',
 deviation:r=>r.target>0&&Number.isFinite(r.total)?Math.abs(r.total-r.target)/r.target*100:null,
 compare(kind,a,b){if(kind==='clear')return b.clearRate-a.clearRate||b.sold-a.sold||b.total-a.total||a.submittedAt-b.submittedAt;return b.score-a.score||Math.abs(a.total-a.target)-Math.abs(b.total-b.target)||(Number.isFinite(a.elapsed)?a.elapsed:Infinity)-(Number.isFinite(b.elapsed)?b.elapsed:Infinity)||a.submittedAt-b.submittedAt},
 local(kind,period,receipts,clears,active,now=Date.now()){
  let rows=[];
  if(kind==='clear'){
   const map=new Map();for(const r of [...clears,active].filter(Boolean)){const last=r.history?.[r.history.length-1]?.at,at=r.finishedAt||last||r.startedAt;if(!r.id||!Number.isFinite(at)||at<period.start||at>=period.end||at>now||!Number.isFinite(r.total)||!Number.isInteger(r.count)||!(r.totalUnits>0)||r.count<=0||r.count>r.totalUnits)continue;const row={...r,submittedAt:at,clearRate:r.count/r.totalUnits*100,sold:Number.isInteger(r.sold)?r.sold:0};if(!map.has(r.id)||row.count>=map.get(r.id).count)map.set(r.id,row)}rows=[...map.values()];
  }else{

   const map=new Map();
   for(const r of receipts){
    const at=this.time(r),scene=Number.isInteger(r.period)?r.period:Math.floor(at/3600000),sceneTime=scene*3600000;
    if(!r.id||!Number.isFinite(at)||sceneTime<period.start||sceneTime>=period.end||at>now||!Number.isFinite(r.score)||r.score<0||r.score>1000||!(r.target>0)||!Number.isFinite(r.total)||r.total<0||r.mode==='test'||r.achievementEligible===false)continue;
    const row={...r,period:scene,submittedAt:at,deviation:this.deviation(r)};
    if(!map.has(scene)||this.compare(kind,row,map.get(scene))<0)map.set(scene,row);
   }
   rows=[...map.values()];
  }
  rows.sort((a,b)=>this.compare(kind,a,b));rows=rows.map((r,i)=>({...r,rank:i+1,playerId:'local',displayName:'我 · '+String(this.hour(Number.isInteger(r.period)?r.period*3600000:r.submittedAt)).padStart(2,'0')+':00场',isMe:i===0,ownRecord:true}));
  return {source:'local',entries:rows.slice(0,100),myRank:rows[0]||null,totalEntries:rows.length,participantCount:rows.length?1:0,completedCount:kind==='clear'?rows.some(r=>r.clearRate===100)?1:0:null,topScore:rows[0]?.score??null,highestClearRate:rows[0]?.clearRate??null};
 },
 validateRows(entries,kind){
  if(!Array.isArray(entries))throw Error('Invalid leaderboard');const ranks=new Set();return entries.map(r=>{
   if(!Number.isInteger(r.rank)||r.rank<1||ranks.has(r.rank))throw Error('Invalid ranks');ranks.add(r.rank);
   if(kind==='clear'&&(!Number.isFinite(r.clearRate)||r.clearRate<0||r.clearRate>100||!Number.isInteger(r.sold)||r.sold<0))throw Error('Invalid clearance result');
   if(kind!=='clear'&&(!Number.isFinite(r.score)||r.score<0||r.score>1000))throw Error('Invalid score');
   const deviation=Number.isFinite(r.deviation)&&r.deviation>=0?r.deviation:this.deviation(r);
   return {...r,displayName:String(r.displayName||'购物玩家'),deviation,avatarUrl:typeof r.avatarUrl==='string'&&/^https:\/\//.test(r.avatarUrl)?r.avatarUrl:null,isMe:r.isMe===true};
  }).sort((a,b)=>a.rank-b.rank);
 },
 remote(data,kind){
  if(!data||!Number.isInteger(data.participantCount)||data.participantCount<0)throw Error('Invalid participants');
  const entries=this.validateRows(data.entries,kind).filter(r=>r.rank<=100).slice(0,100),myRank=data.myRank?{...this.validateRows([data.myRank],kind)[0],isMe:true}:entries.find(r=>r.isMe)||null;
  if(myRank)for(const r of entries)if(r.rank===myRank.rank)r.isMe=true;
  return {...data,source:'global',entries,myRank,totalEntries:Number.isInteger(data.totalEntries)&&data.totalEntries>=entries.length?data.totalEntries:data.participantCount};
 }
};
