// Rebuild when image files are added or changed. Each image keeps its own cache revision.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..'),files=[];
function visit(dir){
 for(const entry of fs.readdirSync(path.join(root,dir),{withFileTypes:true})){
  const name=dir+'/'+entry.name;
  if(entry.isDirectory())visit(name);
  else if(/\.(png|webp|jpe?g|gif|avif|svg)$/i.test(name)){
   const bytes=fs.readFileSync(path.join(root,name));
   files.push({url:name,revision:crypto.createHash('sha256').update(bytes).digest('hex').slice(0,20),bytes:bytes.length});
  }
 }
}
visit('assets');files.sort((a,b)=>a.url.localeCompare(b.url,'en'));
fs.writeFileSync(path.join(root,'data/asset-manifest.js'),'const GAME_ASSET_MANIFEST='+JSON.stringify(files)+';\n');
console.log('Indexed '+files.length+' image files ('+(files.reduce((sum,f)=>sum+f.bytes,0)/1048576).toFixed(1)+' MiB).');
