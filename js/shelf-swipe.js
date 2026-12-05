// Pointer gestures distinguish a tap (add one) from a horizontal shelf swipe.
(function(){
 const shelf=$('shelf');let gesture=null,suppressUntil=0,transitioning=false;
 async function turn(direction){
 if(state.phase==='ready'||transitioning)return;
 const last=Math.max(0,Math.ceil(filtered().length/12)-1),next=Math.max(0,Math.min(last,page+direction));
 if(next===page){toast(direction>0?'已经是最后一架':'已经是第一架');return}
 transitioning=true;shelf.style.setProperty('--shelf-direction',direction);const oldCategory=category,oldQuery=query;
 const pause=ms=>new Promise(r=>setTimeout(r,ms));
 try{
 const images=filtered().slice(next*12,next*12+12).map(p=>{const img=new Image();img.src=p.image;return img.decode?img.decode().catch(()=>{}):Promise.resolve()});
 shelf.classList.add('products-leaving');
 await Promise.all([pause(reduced()?0:180),Promise.race([Promise.all(images),pause(1200)])]);
 if(category!==oldCategory||query!==oldQuery||state.phase==='ready')return;
 shelf.classList.add('products-entering');page=next;shelves();shelf.classList.remove('products-leaving');
 await pause(reduced()?0:70);shelf.classList.add('products-settled');
 await pause(reduced()?0:280);
 }finally{shelf.classList.remove('products-leaving','products-entering','products-settled');transitioning=false}
 }
 shelf.addEventListener('pointerdown',e=>{if(transitioning||!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0))return;gesture={id:e.pointerId,x:e.clientX,y:e.clientY,dragged:false};});
 shelf.addEventListener('pointermove',e=>{if(!gesture||gesture.id!==e.pointerId)return;const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y;if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)){gesture.dragged=true;suppressUntil=Date.now()+600;if(!shelf.hasPointerCapture(e.pointerId))shelf.setPointerCapture(e.pointerId);shelf.classList.add('dragging')}});
 function end(e,cancelled){if(!gesture||gesture.id!==e.pointerId)return;const g=gesture;gesture=null;shelf.classList.remove('dragging');if(shelf.hasPointerCapture(e.pointerId))shelf.releasePointerCapture(e.pointerId);const dx=e.clientX-g.x,dy=e.clientY-g.y;if(g.dragged)suppressUntil=Date.now()+600;if(!cancelled&&Math.abs(dx)>=40&&Math.abs(dx)>Math.abs(dy)*1.2)turn(dx<0?1:-1)}
 shelf.addEventListener('pointerup',e=>end(e,false));shelf.addEventListener('pointercancel',e=>end(e,true));
 shelf.addEventListener('click',e=>{if(transitioning||Date.now()<suppressUntil){e.preventDefault();e.stopImmediatePropagation()}},true);
 shelf.addEventListener('dragstart',e=>e.preventDefault());
 shelf.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();turn(e.key==='ArrowRight'?1:-1)}});
})();
