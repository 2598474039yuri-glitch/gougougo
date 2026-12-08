const BlindBoxes={
 categories:['生鲜','食品','冷藏','饮品','洗护','家居','鞋服','母婴宠物','文具玩具','数码'],
 boxes:[],
 ensure(round){
  if(round.phase==='done')return round;
  if(!round.blindBox){let seed=(round.period^0xb01db0c5)>>>0;const random=()=>{seed=(seed+0x6d2b79f5)>>>0;let t=Math.imul(seed^(seed>>>15),1|seed);t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296};const box=this.boxes[Math.floor(random()*this.boxes.length)],pool=PRODUCTS.filter(p=>p.category===box.category);const prize=pool[Math.floor(random()*pool.length)];round.blindBox={boxId:box.id,productId:prize.id}}
  if(!round.productIds.includes(round.blindBox.boxId))round.productIds.unshift(round.blindBox.boxId);return round;
 },
 price(round,id){return id===round.blindBox?.boxId?PRODUCTS.find(p=>p.id===round.blindBox.productId).cents:(PRODUCTS.find(p=>p.id===id)?.cents||0)},
 receipt(round,id,q){const box=this.boxes.find(p=>p.id===id);if(!box)return null;const p=PRODUCTS.find(p=>p.id===round.blindBox?.productId);if(!p)throw Error('盲盒内容存档缺失');return {id,name:box.name+' · '+p.name,spec:p.spec,image:p.image,quantity:q,unit:p.cents,subtotal:p.cents*q,blindBox:{boxImage:box.image,boxName:box.name,productId:p.id,productName:p.name}}}
};
BlindBoxes.boxes=BlindBoxes.categories.map((category,i)=>({id:'BOX'+String(i+1).padStart(2,'0'),category,name:category+'盲盒',spec:'结账揭晓 · 内含1件随机商品',cents:0,stock:1,space:4,image:'assets/blind-boxes/box-'+String(i+1).padStart(2,'0')+'.webp'}));
const createWithoutBox=HourlyChallenge.create.bind(HourlyChallenge);
HourlyChallenge.create=now=>BlindBoxes.ensure(createWithoutBox(now));
