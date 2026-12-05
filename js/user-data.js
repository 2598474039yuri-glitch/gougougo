/* A generation marker prevents older tabs from restoring cleared game saves. */
const GameUserData=(function(){
 const marker='gougo-reset-epoch-v1';
 const nativeSet=Storage.prototype.setItem,nativeRemove=Storage.prototype.removeItem;
 const readMarker=()=>{try{return JSON.parse(localStorage.getItem(marker))}catch{return null}};
 let generation=readMarker()?.id||null,finished=false;
 const gameKey=key=>String(key).startsWith('gougo-')&&key!==marker;
 function clearGameKeys(){
  const keys=[];
  for(let i=0;i<localStorage.length;i++){const key=localStorage.key(i);if(gameKey(key))keys.push(key)}
  for(const key of keys)nativeRemove.call(localStorage,key);
 }
 function completeReset(record){
  clearGameKeys();
  nativeSet.call(localStorage,marker,JSON.stringify({id:record.id,pending:false}));
 }
 const interrupted=readMarker();
 if(interrupted?.pending){try{completeReset(interrupted)}catch{}}
 function guard(storage,key){
  if(storage!==localStorage||!gameKey(key))return;
  if(finished)throw Error('数据已重置，正在刷新');
  const current=readMarker();
  if((current?.id||null)!==generation){
   location.reload();
   throw Error('用户数据已在其他页面重置，请等待刷新');
  }
  if(current?.pending)throw Error('数据重置尚未完成，请重试');
 }
 Storage.prototype.setItem=function(key,value){guard(this,key);return nativeSet.call(this,key,value)};
 Storage.prototype.removeItem=function(key){guard(this,key);return nativeRemove.call(this,key)};
 window.addEventListener('storage',event=>{
  if(event.key===marker&&(readMarker()?.id||null)!==generation){
   event.stopImmediatePropagation();location.reload();
  }
 });
 return {
  reset(){
   const record={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2),pending:true};
   nativeSet.call(localStorage,marker,JSON.stringify(record));
   generation=record.id;
   completeReset(record);
   finished=true;location.reload();
  }
 };
})();
