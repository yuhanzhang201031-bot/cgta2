// Offline viewer. Resolve the host's pinned Three.js without reading its application.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname,join } from 'node:path';
import { fileURLToPath } from 'node:url';
const dir=dirname(fileURLToPath(import.meta.url));
let three;
try { three=dirname(createRequire(import.meta.url).resolve('three')); }
catch { throw new Error('请使用托管 175 已安装的 three 依赖，在项目根目录执行 README 中的命令。'); }
const files=new Set(['index.html','preview.js','preview.css','index.js','terrain.js','botanics.js','materials.js','grains.png','ash-sky.webp','steppe-sky.webp','chalk-sky.webp']);
const vendor=new Set(['three.module.js','three.core.js']);
const types={js:'text/javascript',css:'text/css',html:'text/html',webp:'image/webp',png:'image/png'};
const server=createServer(async(req,res)=>{
  const file=req.url.split('?')[0].slice(1)||'index.html';
  if(!['GET','HEAD'].includes(req.method)||(!files.has(file)&&!vendor.has(file))){
    res.writeHead(404).end();
    return;
  }
  try{
    let data=await readFile(join(vendor.has(file)?three:dir,file));
    if(file==='index.html')data=data.toString().replace('<!-- local-three -->',
      '<script type="importmap">{"imports":{"three":"./three.module.js"}}</script>');
    res.writeHead(200,{'Content-Type':types[file.split('.').pop()],'Cache-Control':'no-store',
      'Content-Security-Policy':"default-src 'self'; img-src 'self' data:; script-src 'self' 'unsafe-inline'; connect-src 'self'"});
    res.end(data);
  }catch{res.writeHead(404).end();}
});
server.listen(Number(process.argv[2]||4178),'127.0.0.1',()=>{
  console.log('D1  http://127.0.0.1:'+server.address().port+'/');
});
