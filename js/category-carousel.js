(function(){
 const rail=$('tabs'),choose=rail.onclick;let timer,drag=null,ignore=0;
 function center(button,smooth=true){rail.scrollTo({left:button.offsetLeft+button.offsetWidth/2-rail.clientWidth/2,behavior:smooth&&!reduced()?'smooth':'auto'})}
 function select(button){if(!button)return;if(button.textContent!==category)choose({target:button});center(button)}
 rail.onclick=e=>{if(Date.now()<ignore){e.preventDefault();return}const button=e.target.closest('.tab');if(button)select(button)};
 rail.addEventListener('scroll',()=>{clearTimeout(timer);timer=setTimeout(()=>{if(drag)return;const middle=rail.scrollLeft+rail.clientWidth/2;const buttons=Array.from(rail.querySelectorAll('.tab'));const nearest=buttons.reduce((a,b)=>Math.abs(b.offsetLeft+b.offsetWidth/2-middle)<Math.abs(a.offsetLeft+a.offsetWidth/2-middle)?b:a);if(nearest.textContent!==category)choose({target:nearest})},160)});
 rail.addEventListener('pointerdown',e=>{if(e.pointerType!=='mouse'||e.button!==0)return;drag={id:e.pointerId,x:e.clientX,scroll:rail.scrollLeft,moved:false}});
 rail.addEventListener('pointermove',e=>{if(!drag||drag.id!==e.pointerId)return;const dx=e.clientX-drag.x;if(Math.abs(dx)>6){drag.moved=true;rail.setPointerCapture(e.pointerId);rail.classList.add('category-dragging')}if(drag.moved)rail.scrollLeft=drag.scroll-dx});
 function end(e){if(!drag||drag.id!==e.pointerId)return;const moved=drag.moved;drag=null;rail.classList.remove('category-dragging');if(rail.hasPointerCapture(e.pointerId))rail.releasePointerCapture(e.pointerId);if(moved){ignore=Date.now()+400;const r=rail.getBoundingClientRect(),middle=r.left+r.width/2;const buttons=Array.from(rail.querySelectorAll('.tab'));select(buttons.reduce((a,b)=>{const ar=a.getBoundingClientRect(),br=b.getBoundingClientRect();return Math.abs(br.left+br.width/2-middle)<Math.abs(ar.left+ar.width/2-middle)?b:a}))}}
 rail.addEventListener('pointerup',end);rail.addEventListener('pointercancel',end);
 rail.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight'].includes(e.key))return;e.preventDefault();const buttons=Array.from(rail.querySelectorAll('.tab')),index=buttons.findIndex(b=>b.classList.contains('active')),next=buttons[Math.max(0,Math.min(buttons.length-1,index+(e.key==='ArrowRight'?1:-1)))];select(next);next.focus({preventScroll:true})});
 new ResizeObserver(()=>center(rail.querySelector('.active'),false)).observe(rail);center(rail.querySelector('.active'),false);
})();
