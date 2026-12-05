const GlassCart={
 band(r){return r>=1?'full':r>.95?'red':r>.85?'orange':r>.7?'yellow':r>.6?'blue':'green'},
 mount(button){
 this.button=button;this.ratio=-1;this.currentBand=null;this.pending=0;this.modal=null;
 button.classList.add('glass-cart');button.setAttribute('aria-expanded','false');
 button.innerHTML='<span class="orb-shell"><span class="orb-cavity"><span class="orb-liquid"><svg class="orb-waves" viewBox="0 0 160 80" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="orbGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="liquid-top"/><stop offset="1" class="liquid-bottom"/></linearGradient></defs><path class="wave-back" d="M0 5 Q10 0 20 5 T40 5 T60 5 T80 5 T100 5 T120 5 T140 5 T160 5 V80 H0Z"/><path class="wave-front" d="M0 4 Q10 8 20 4 T40 4 T60 4 T80 4 T100 4 T120 4 T140 4 T160 4 V80 H0Z"/></svg><i class="orb-bubble b1"></i><i class="orb-bubble b2"></i><i class="orb-bubble b3"></i></span></span><svg class="orb-icon" viewBox="0 0 32 32" aria-hidden="true"><path d="M3 5h4l4 16h14l4-11H9M12 25h13"/><circle cx="13" cy="28" r="1.5"/><circle cx="24" cy="28" r="1.5"/></svg><span class="orb-shine"></span></span><span class="orb-tip" role="status" aria-live="polite"></span>';
 this.liquid=button.querySelector('.orb-liquid');this.shell=button.querySelector('.orb-shell');this.icon=button.querySelector('.orb-icon');this.tip=button.querySelector('.orb-tip');this.update(true);this.drag();
 },
 update(initial=false){if(!this.button||this.pending&&!initial)return;const ratio=Math.max(0,Math.min(1,CartSpace.used(state.cart)/CartSpace.capacity())),band=this.band(ratio),previous=this.currentBand;
 if(ratio===this.ratio&&band===previous)return;
 this.button.dataset.level=band;this.button.setAttribute('aria-label','购物车，已用 '+CartSpace.used(state.cart)+' 格，共 '+CartSpace.capacity()+' 格。长按可拖动。');
 this.liquid.style.transform=`translateY(${(1-ratio)*100}%)`;this.liquid.style.opacity=ratio===0?'0':'1';
 if(!initial){this.button.classList.add('liquid-moving');clearTimeout(this.waveTimer);this.waveTimer=setTimeout(()=>this.button.classList.remove('liquid-moving'),850)}
 const levels=['green','blue','yellow','orange','red','full'];if(!initial&&levels.indexOf(band)>levels.indexOf(previous)){const message={orange:'购物车空间越来越少啦',red:'快满了！要不要结账？',full:'购物车已满！'}[band];if(message)this.notify(message);if(band==='full'&&!reduced()){this.shell.animate([{transform:'scale(1)'},{transform:'scale(.92)'},{transform:'scale(1.06)'},{transform:'scale(1)'}],{duration:420,easing:'ease-out'})}}
 this.ratio=ratio;this.currentBand=band;
 },
 notify(message){this.tip.textContent=message;this.tip.classList.add('visible');clearTimeout(this.tipTimer);this.tipTimer=setTimeout(()=>this.tip.classList.remove('visible'),3000)},
 hold(){this.pending++},
 land(){this.pending=Math.max(0,this.pending-1);if(reduced()){this.update();return}if(this.weight)this.weight.cancel();this.weight=this.shell.animate([{transform:'translateY(0) scale(1)'},{transform:'translateY(5px) scale(1.02,.96)',offset:.4},{transform:'translateY(-1px) scale(.99,1.02)',offset:.8},{transform:'translateY(0) scale(1)'}],{duration:300,easing:'ease-out'});this.icon.animate([{transform:'translateY(0)'},{transform:'translateY(2px)'},{transform:'translateY(0)'}],{duration:300});clearTimeout(this.riseTimer);this.riseTimer=setTimeout(()=>this.update(),120)},
 async toggle(drawer,sync){
 if(drawer.hasAttribute('open')){this.close(drawer);return}
 sync();this.modal=drawer;
 if(!drawer._glassClose){const original=drawer.close.bind(drawer);drawer.close=()=>{original();this.restoreButton()};drawer._glassClose=true}
 const rect=this.button.getBoundingClientRect();this.openRect=rect;
 drawer.showModal();this.button.setAttribute('aria-expanded','true');
 const card=drawer.getBoundingClientRect();this.cardRect=card;
 this.button.classList.add('orb-expanded');
 if(!reduced()){
  const dx=rect.left+rect.width/2-card.left-card.width/2,dy=rect.top+rect.height/2-card.top-card.height/2;
  this.morph=drawer.animate([
   {transform:'translate('+dx+'px,'+dy+'px) scale('+rect.width/card.width+','+rect.height/card.height+')',borderRadius:'50%',opacity:0},
   {opacity:1,offset:.35},
   {transform:'translate(0,0) scale(1)',borderRadius:'24px',opacity:1}
  ],{duration:500,easing:'cubic-bezier(0.34,1.56,0.64,1)'});
 }
 },
 close(drawer){
 if(this.closing)return;this.closing=true;
 const done=()=>{drawer.close();this.closing=false;this.button.focus()};
 if(this.morph){this.morph.cancel();this.morph=null}
 if(reduced()||!drawer.hasAttribute('open')){done();return}
 const r=this.openRect||this.button.getBoundingClientRect(),c=drawer.getBoundingClientRect();
 this.button.classList.remove('orb-expanded');
 this.morph=drawer.animate([{transform:'scale(1)',opacity:1,borderRadius:'24px'},{transform:'translate('+(r.left+r.width/2-c.left-c.width/2)+'px,'+(r.top+r.height/2-c.top-c.height/2)+'px) scale('+r.width/c.width+','+r.height/c.height+')',opacity:0,borderRadius:'50%'}],{duration:350,easing:'ease-in'});
 this.morph.onfinish=done;
 },
 restoreButton(){if(this.morph){this.morph.cancel();this.morph=null}document.body.append(this.button);this.button.classList.remove('orb-expanded');this.button.setAttribute('aria-expanded','false');this.modal=null;this.closing=false},
 drag(){const b=this.button;let down=null,armed=false,timer,position=null;this.suppressUntil=0;
 try{position=JSON.parse(localStorage.getItem('gougo-glass-position'))}catch{}
 const bounds=()=>({x:Math.max(8,innerWidth-88),y:Math.max(8,document.querySelector('.bottom-nav').getBoundingClientRect().top-92)});
 const place=(x,y)=>{const max=bounds();b.style.left=Math.max(8,Math.min(max.x,x))+'px';b.style.top=Math.max(8,Math.min(max.y,y))+'px';b.style.right='auto';b.style.bottom='auto'};
 const snap=()=>{const max=bounds(),r=b.getBoundingClientRect(),dist=[{edge:'left',d:r.left-8,x:8,y:r.top},{edge:'right',d:max.x-r.left,x:max.x,y:r.top},{edge:'top',d:r.top-8,x:r.left,y:8},{edge:'bottom',d:max.y-r.top,x:r.left,y:max.y}].sort((a,c)=>a.d-c.d)[0];b.classList.add('orb-snapping');place(dist.x,dist.y);position={edge:dist.edge,x:dist.x/max.x,y:dist.y/max.y};try{localStorage.setItem('gougo-glass-position',JSON.stringify(position))}catch{}setTimeout(()=>b.classList.remove('orb-snapping'),280);b.dataset.edge=dist.edge;this.tip.style.left=dist.x<innerWidth/2?'0':'auto';this.tip.style.right=dist.x<innerWidth/2?'auto':'0';this.tip.classList.toggle('below',dist.y<70)};
 const restore=()=>{if(!matchMedia('(max-width:760px)').matches)return;const max=bounds();place(position&&Number.isFinite(position.x)?position.x*max.x:max.x,position&&Number.isFinite(position.y)?position.y*max.y:max.y);snap()};
 b.addEventListener('pointerdown',e=>{if(!e.isPrimary||(e.pointerType==='mouse'&&e.button!==0)||this.modal)return;const r=b.getBoundingClientRect();down={id:e.pointerId,x:e.clientX,y:e.clientY,left:r.left,top:r.top};armed=false;timer=setTimeout(()=>{if(!down)return;armed=true;b.classList.add('is-dragging');b.setPointerCapture(e.pointerId)},120)});
 b.addEventListener('pointermove',e=>{if(!down||down.id!==e.pointerId||!armed)return;place(down.left+e.clientX-down.x,down.top+e.clientY-down.y)});
 const end=e=>{if(!down||down.id!==e.pointerId)return;clearTimeout(timer);if(armed){this.suppressUntil=Date.now()+450;b.classList.remove('is-dragging');snap()}if(b.hasPointerCapture(e.pointerId))b.releasePointerCapture(e.pointerId);down=null;armed=false};b.addEventListener('pointerup',end);b.addEventListener('pointercancel',end);window.addEventListener('resize',restore);restore();
 }
};
