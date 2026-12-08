// Build a portable HTML with no sibling-file or network dependencies.
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const products=vm.runInNewContext(read('data/products.js')+';PRODUCTS');
for(const p of products){const mime=path.extname(p.image).toLowerCase()==='.png'?'image/png':'image/webp';p.image='data:'+mime+';base64,'+fs.readFileSync(path.join(root,p.image)).toString('base64')}
const characters=vm.runInNewContext(read('data/characters.js')+';CHARACTER_SHEETS');
for(const c of characters)c.src='data:image/webp;base64,'+fs.readFileSync(path.join(root,c.src)).toString('base64');
const characterSource=read('data/characters.js').replace(/const CHARACTER_SHEETS=\[[\s\S]*?\n\];/,()=> 'const CHARACTER_SHEETS='+JSON.stringify(characters)+';');
const boxSource=read('js/blind-boxes.js')+'\nBlindBoxes.boxes.forEach((box,i)=>box.image='+JSON.stringify(Array.from({length:10},(_,i)=>'data:image/webp;base64,'+fs.readFileSync(path.join(root,'assets/blind-boxes/box-'+String(i+1).padStart(2,'0')+'.webp')).toString('base64')))+'[i]);';
let html=read('index.html').replace('<link rel="stylesheet" href="css/style.css">',()=>'<style>'+read('css/style.css')+'</style>');
html=html.replace(/<script src="([^"]+)"><\/script>/g,(_,src)=>'<script>'+(src==='data/products.js'?'const PRODUCTS='+JSON.stringify(products)+';':src==='data/characters.js'?characterSource:src==='js/blind-boxes.js'?boxSource:read(src)).replace(/<\/script/gi,'<\\/script')+'</script>');
if(/(?:src|href)="(?:js|css|data|assets)\//.test(html))throw Error('External dependency remains');
fs.mkdirSync(path.join(root,'手机试玩'),{recursive:true});
fs.writeFileSync(path.join(root,'手机试玩','购购GO-手机单文件版.html'),html);
console.log('Built standalone HTML: '+products.length+' embedded products; '+(Buffer.byteLength(html)/1048576).toFixed(1)+' MiB');
