// Render a complete, scroll-independent PNG from the frozen checkout receipt.
async function shareCheckoutResult(){
 const checkout=state.checkout;
 if(!checkout||checkout.stage!=='finished'){toast('请等待收银结算完成');return}
 const button=$('checkoutAgain');if(button.disabled)return;
 button.disabled=true;button.textContent='正在生成成绩图片…';
 try{
 const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d');
 if(!ctx)throw Error('Canvas unavailable');
 const width=900,margin=52;
 const font=(size,bold=false)=>{ctx.font=(bold?'700 ':'400 ')+size+'px "Microsoft YaHei", "PingFang SC", sans-serif'};
 const wrap=(value,maxWidth,size)=>{font(size);const lines=[];let line='';for(const char of String(value||'')){if(line&&ctx.measureText(line+char).width>maxWidth){lines.push(line);line=''}line+=char}lines.push(line);return lines};
 const rows=checkout.items.map(item=>({item,names:wrap(item.name,350,24),specs:wrap(item.spec,350,18)}));
 const rowHeight=r=>Math.max(76,r.names.length*32+r.specs.length*25+20);
 canvas.width=width;canvas.height=700+rows.reduce((s,r)=>s+rowHeight(r),0)+180;
 ctx.fillStyle='#f6f4eb';ctx.fillRect(0,0,width,canvas.height);
 ctx.fillStyle='#fffdf5';ctx.fillRect(24,24,width-48,canvas.height-48);
 function text(value,x,y,size=24,color='#29332d',align='left',bold=false){font(size,bold);ctx.fillStyle=color;ctx.textAlign=align;ctx.fillText(String(value),x,y)}
 function line(y){ctx.strokeStyle='#a3a99e';ctx.lineWidth=2;ctx.setLineDash([8,7]);ctx.beginPath();ctx.moveTo(margin,y);ctx.lineTo(width-margin,y);ctx.stroke();ctx.setLineDash([])}
 const sum=checkout.items.reduce((s,p)=>s+p.subtotal,0),diff=sum-checkout.target,score=scoreFor(sum,checkout.target),rating=ratingFor(score),elapsed=checkout.elapsed||0;
 text('购购GO',width/2,90,42,'#387d59','center',true);text('GO GO MART · 消费小票',width/2,130,20,'#68776c','center');
 text(state.date||'',width/2,164,18,'#68776c','center');
 text(score,width/2,268,88,'#387d59','center',true);text('/ 1000 · '+rating[0],width/2,310,28,'#387d59','center',true);text(rating[1],width/2,350,22,'#68776c','center');line(380);
 const summary=[['今日消费目标','¥'+money(checkout.target)],['实际消费','¥'+money(sum)],['消费差额',(diff>=0?'+':'−')+'¥'+money(Math.abs(diff))],['金额偏差率',(Math.abs(diff)/checkout.target*100).toFixed(2)+'%'],['购物用时',String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0')],['购物统计',checkout.items.length+' 种 / '+checkout.items.reduce((s,p)=>s+p.quantity,0)+' 件']];
 summary.forEach(([label,value],i)=>{const x=i%2?480:margin,y=422+Math.floor(i/2)*68;text(label,x,y,18,'#68776c');text(value,x,y+30,26,'#29332d','left',true)});
 line(620);text('商品 / 规格',margin,662,20);text('单价',565,662,20,'#29332d','right');text('数量',665,662,20,'#29332d','right');text('小计',848,662,20,'#29332d','right');
 let y=700;
 if(!rows.length)text('本次未购买商品',margin,y,22);
 for(const row of rows){row.names.forEach((v,i)=>text(v,margin,y+i*32,24));row.specs.forEach((v,i)=>text(v,margin,y+row.names.length*32+i*25,18,'#68776c'));text('¥'+money(row.item.unit),565,y,22,'#29332d','right');text('×'+row.item.quantity,665,y,22,'#29332d','right');text('¥'+money(row.item.subtotal),848,y,22,'#29332d','right',true);y+=rowHeight(row);line(y-22)}
 y+=28;text('合计',margin,y,28,'#29332d','left',true);text('¥'+money(sum),848,y,32,'#387d59','right',true);text('感谢光临购购GO，下次见！',width/2,y+60,22,'#68776c','center');
 const blob=await new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('PNG generation failed')),'image/png'));
 const url=URL.createObjectURL(blob),filename='购购GO-成绩小票-'+(state.date||'')+'-'+score+'分.png';
 const link=document.createElement('a');link.href=url;link.download=filename;document.body.append(link);link.click();link.remove();
 let preview=$('sharePreview');if(!preview){preview=document.createElement('details');preview.id='sharePreview';$('checkoutEnd').append(preview)}
 if(preview.dataset.url)URL.revokeObjectURL(preview.dataset.url);preview.dataset.url=url;
 preview.innerHTML='<summary>成绩图片已生成 · 若未下载，展开后长按图片保存</summary>';
 const img=document.createElement('img');img.src=url;img.alt='完整成绩与购物小票，可长按保存';preview.append(img);
 }catch(error){toast('成绩图片生成失败，请重试');console.error('Receipt export failed',error)}
 finally{button.disabled=false;button.textContent='分享成绩'}
}
