(function(){
 const drawer=document.createElement('dialog');drawer.id='cartDrawer';drawer.setAttribute('aria-labelledby','cartDrawerTitle');
 drawer.innerHTML='<div class="drawer-handle" aria-hidden="true"></div><header class="drawer-heading"><h2 id="cartDrawerTitle">购物车</h2><button id="dismissCart" class="plain" aria-label="关闭购物车详情">收起</button></header><p id="drawerCount"></p><div id="drawerItems" class="drawer-items"></div><div class="drawer-footer"><span id="drawerPrice">价格将在结账后揭晓</span><button id="drawerCheckout" class="primary">店员，结账！</button></div>';
 document.body.append(drawer);
 if(!drawer.showModal){drawer.classList.add('fallback-dialog');drawer.showModal=()=>drawer.setAttribute('open','');drawer.close=()=>drawer.removeAttribute('open')}
 const trigger=document.createElement('button');trigger.id='cartDetails';trigger.className='cart-details-button';trigger.innerHTML='<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5h4l4 16h14l4-11H9M12 25h13"/><circle cx="13" cy="28" r="1.5"/><circle cx="24" cy="28" r="1.5"/></svg><span id="floatingCartCount">0</span>';trigger.setAttribute('aria-label','购物车，点击查看商品，拖动可移动位置');trigger.title='点击查看购物车 · 拖动调整位置';trigger.setAttribute('aria-haspopup','dialog');trigger.setAttribute('aria-controls','cartDrawer');document.body.append(trigger);document.querySelector('.shelf-stage').prepend($('tabs'));document.querySelector('.challenge').append($('restart'));
 const retryButton=document.createElement('button');retryButton.className='plain';retryButton.id='drawerRetry';retryButton.textContent='再测一局';retryButton.onclick=()=>{drawer.close();reset()};document.querySelector('.drawer-footer').append(retryButton);
 function sync(){const list=$('drawerItems'),top=list.scrollTop,active=document.activeElement,focusId=list.contains(active)&&active.dataset.id,focusDelta=focusId&&active.dataset.delta;list.innerHTML=$('cart').innerHTML;list.scrollTop=top;if(focusId){const replacement=Array.from(list.querySelectorAll('button')).find(b=>b.dataset.id===focusId&&b.dataset.delta===focusDelta);if(replacement)replacement.focus();else $('dismissCart').focus()}$('drawerCount').textContent=$('count').textContent+' · 空间 '+CartSpace.used(state.cart)+' / '+CartSpace.capacity()+' 格';$('drawerRetry').hidden=true;$('drawerPrice').textContent=state.phase==='done'?'实际消费 ¥'+money(total()):'价格将在结账后揭晓';$('drawerCheckout').disabled=state.phase==='ready';$('drawerCheckout').textContent=state.phase==='done'?'查看消费小票':'店员，结账！'}
 function close(){GlassCart.close(drawer)}
 trigger.onclick=e=>{if(Date.now()<GlassCart.suppressUntil){e.preventDefault();return}GlassCart.toggle(drawer,sync)};$('dismissCart').onclick=close;
 drawer.addEventListener('click',e=>{if(e.target===drawer){const r=drawer.getBoundingClientRect();if(e.clientY<r.top||e.clientX<r.left||e.clientX>r.right)close()}});
 $('drawerItems').onclick=e=>{const b=e.target.closest('button[data-id]');if(!b)return;const id=b.dataset.id,delta=Number(b.dataset.delta);change(id,delta);sound(delta>0?'add':'remove');sync();const replacement=Array.from($('drawerItems').querySelectorAll('button')).find(x=>x.dataset.id===id&&x.dataset.delta===String(delta));if(replacement)replacement.focus();else $('dismissCart').focus()};
 drawer.addEventListener('cancel',e=>{e.preventDefault();close()});
 $('drawerCheckout').onclick=()=>{drawer.close();$('action').onclick()};
 new MutationObserver(()=>{GlassCart.update();if(drawer.hasAttribute('open'))sync()}).observe($('cart'),{childList:true});
 const previousFinish=finish;finish=function(timeout){if(drawer.hasAttribute('open'))drawer.close();previousFinish(timeout)};
 const mobile=matchMedia('(max-width:760px)');const resize=()=>{if(!mobile.matches&&drawer.hasAttribute('open'))drawer.close()};if(mobile.addEventListener)mobile.addEventListener('change',resize);else mobile.addListener(resize);

 GlassCart.mount(trigger);
 $('shelf').onclick=e=>{const button=e.target.closest('button[data-id]');if(!button)return;const id=button.dataset.id,img=button.querySelector('img'),rect=img&&img.getBoundingClientRect(),src=img&&img.src,before=state.cart[id]||0;
 const held=mobile.matches&&!reduced()&&!!rect;if(held)GlassCart.hold();change(id,1);if((state.cart[id]||0)<=before){if(held){GlassCart.pending=Math.max(0,GlassCart.pending-1);GlassCart.update()}return}sound('add');
 if(reduced()||!rect||!src){mobile.matches?GlassCart.update():bump($('count'));return}
 const destination=(mobile.matches?trigger:$('count')).getBoundingClientRect(),ghost=document.createElement('img');ghost.src=src;ghost.alt='';ghost.setAttribute('aria-hidden','true');ghost.className='cart-flight';ghost.style.cssText=`left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;document.body.append(ghost);
 if(!ghost.animate){ghost.remove();held?GlassCart.land():bump($('count'));return}
 const dx=destination.left+destination.width/2-rect.left-rect.width/2,dy=destination.top+destination.height/2-rect.top-rect.height/2;
 const trail=ghost.cloneNode();trail.classList.add('flight-trail');document.body.append(trail);const trailAnimation=trail.animate([{transform:'translate(0,0) scale(1)',opacity:.1},{transform:`translate(${dx*.45}px,${dy*.35-25}px) scale(.65)`,opacity:.1,offset:.45},{transform:`translate(${dx}px,${dy}px) scale(.2)`,opacity:0}],{duration:450,delay:35,easing:'ease-in-out'});trailAnimation.onfinish=()=>trail.remove();setTimeout(()=>trail.remove(),1000);
 const animation=ghost.animate([{transform:'translate(0,0) scale(1)',opacity:1},{transform:`translate(${dx*.45}px,${dy*.35-25}px) scale(.65)`,opacity:.9,offset:.45},{transform:`translate(${dx}px,${dy}px) scale(.2)`,opacity:0}],{duration:450,easing:'ease-in-out',fill:'forwards'});
 const cleanup=()=>ghost.remove();animation.onfinish=()=>{cleanup();mobile.matches?GlassCart.land():bump($('count'))};animation.oncancel=()=>{cleanup();if(held)GlassCart.land()};setTimeout(cleanup,1000);
 };
})();
