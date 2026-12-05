// Fixed epoch-hour periods (also Beijing clock hours); same catalog + hour => same challenge.
const HourlyChallenge={
 period:now=>Math.floor(now/3600000),
 end:period=>(period+1)*3600000,
 create(now=Date.now()){
  const period=this.period(now);let seed=(period^0x6a09e667)>>>0;
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
  const pool=PRODUCTS.slice().sort((a,b)=>a.id.localeCompare(b.id));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  const categories=new Set(),chosen=[],rest=[];for(const p of pool){if(!categories.has(p.category)){categories.add(p.category);chosen.push(p)}else rest.push(p)}
  const count=Math.min(pool.length,90+Math.floor(random()*31));chosen.push(...rest.slice(0,Math.max(0,count-chosen.length)));
  return {version:2,catalogVersion:PRODUCTS.length,targetRangeVersion:2,period,date:new Date(now).toLocaleDateString('sv-SE',{timeZone:'Asia/Shanghai'}),phase:'ready',target:(100+Math.floor(random()*2901))*100,productIds:chosen.map(p=>p.id),cart:{},deadline:null};
 }
};
