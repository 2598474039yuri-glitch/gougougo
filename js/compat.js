// Fallbacks for mobile browsers without dynamic viewport units or native dialog.
(function(){
 function resize(){document.documentElement.style.setProperty('--app-height',window.innerHeight+'px')}
 resize();window.addEventListener('resize',resize);
 document.querySelectorAll('dialog').forEach(function(dialog){
  if(typeof dialog.showModal!=='function'){
   dialog.classList.add('fallback-dialog');
   dialog.showModal=function(){dialog.setAttribute('open','');dialog.setAttribute('aria-modal','true');dialog.setAttribute('role','dialog')};
   dialog.close=function(){dialog.removeAttribute('open')};
  }
 });
})();
