(function(){
 const info=document.createElement('p');info.id='hourlyNotice';info.setAttribute('role','status');document.querySelector('.challenge').after(info);
 const resultInfo=document.createElement('p');resultInfo.id='hourlyResultNotice';$('checkoutEnd').prepend(resultInfo);
 const drawerInfo=document.createElement('p');drawerInfo.id='hourlyDrawerNotice';document.querySelector('.drawer-footer').prepend(drawerInfo);
 const duration=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
 function update(){const now=Date.now(),period=HourlyChallenge.period(now),remaining=Math.max(0,Math.ceil((HourlyChallenge.end(period)-now)/1000));
 const unfinished=state.checkout&&state.checkout.stage!=='finished';
 const modal=Array.from(document.querySelectorAll('dialog[open]')).length>0;
 if(state.period<period&&state.phase!=='running'&&!unfinished&&!modal){let latest;try{latest=JSON.parse(localStorage.getItem(KEY))}catch{}state=latest&&latest.version===2&&latest.period===period?latest:fresh();page=0;query='';$('search').value='';render()}
 const ended=state.phase==='done',old=state.period<period;
 const message=old?'新一小时挑战已更新，关闭小票后可开始购物。':(ended?'本小时挑战已完成 · 距下次更新 ':'距整点更新 ')+duration(remaining);
 info.textContent=message;resultInfo.textContent=message;drawerInfo.textContent=message;
 $('retryGame').hidden=true;$('drawerRetry').hidden=true;
 if(state.phase==='ready')$('startPanel').querySelector('small').textContent='每小时免费一次 · 本轮可购物 '+duration(Math.min(300,remaining));
 }
 setInterval(update,1000);document.addEventListener('visibilitychange',update);update();
})();
