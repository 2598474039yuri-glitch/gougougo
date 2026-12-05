/* Prices are integer cents: round the discounted unit price, then multiply by quantity. */
const Discounts={
 rates:[50,60,65,75,88,92,95],
 label(rate){return (rate/10)+'折'},
 ensure(round){
  if(round.phase==='done'||round.discounts)return round;
  let seed=(round.period^0xd15c0a17)>>>0;
  const random=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),1|seed);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296};
  const ids=new Set(PRODUCTS.map(p=>p.id)),pool=[...new Set(round.productIds)].filter(id=>ids.has(id));
  for(let i=pool.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[pool[i],pool[j]]=[pool[j],pool[i]]}
  const count=Math.min(pool.length,10+Math.floor(random()*21));round.discounts={};
  for(const id of pool.slice(0,count))round.discounts[id]=this.rates[Math.floor(random()*this.rates.length)];
  return round;
 },
 rate(round,id){const rate=round.discounts?.[id];return this.rates.includes(rate)?rate:100},
 price(round,id){return Math.round(BlindBoxes.price(round,id)*this.rate(round,id)/100)},
 sticker(round,id){const rate=this.rate(round,id);return rate===100?'':'<span class="discount-sticker">'+this.label(rate)+'</span>'},
 receipt(round,p,q){const rate=this.rate(round,p.id),unit=this.price(round,p.id);return {id:p.id,name:p.name,spec:p.spec+(rate<100?' · 原价 ¥'+(p.cents/100).toFixed(2)+' · '+this.label(rate):''),image:p.image,quantity:q,originalUnit:p.cents,discountRate:rate,unit,subtotal:unit*q}}
};
const createWithoutDiscounts=HourlyChallenge.create.bind(HourlyChallenge);
HourlyChallenge.create=now=>Discounts.ensure(createWithoutDiscounts(now));
