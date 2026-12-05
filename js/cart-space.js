const CartSpace={
 prefix:'gougo-capacity-reward-v1:',
 capacity(){let count=0;try{for(let i=0;i<localStorage.length;i++)if(localStorage.key(i).startsWith(this.prefix))count++}catch{}return 100+count*2},
 used(cart){return Object.entries(cart).reduce((s,[id,q])=>s+([...PRODUCTS,...BlindBoxes.boxes].find(p=>p.id===id)?.space||0)*q,0)},
 remaining(product,cart){return Math.max(0,product.stock-(cart[product.id]||0))},
 check(product,cart,quantity=1){if(!product||!Number.isInteger(quantity)||quantity<1)return '无效商品数量';if(this.remaining(product,cart)<quantity)return '该商品库存不足，暂时无法添加';if(this.used(cart)+product.space*quantity>this.capacity())return '购物车剩余空间不足，请先移除一些商品';return ''},
 reward(checkout,score){if(score<900||!checkout.capacityRewardEligible)return false;const key=this.prefix+checkout.period;try{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({id:checkout.id,score,slots:2}));return true}catch{return false}}
};
