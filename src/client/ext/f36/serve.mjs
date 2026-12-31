// Isolated preview server. No game modules or project-level build scripts.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
const root=dirname(fileURLToPath(import.meta.url));
const dep=dirname(createRequire(import.meta.url).resolve('three'));
const routes=new Map();
for(const file of ['index.html','preview.mjs','index.mjs','land.mjs','botany.mjs','pigment.mjs','trees.mjs'])
  routes.set('/'+file,join(root,file));
for(const file of ['three.module.js','three.core.js'])routes.set('/'+file,join(dep,file));
const server=createServer(async(req,res)=>{
  const path=req.url==='/'?'/index.html':req.url;
  if(path==='/favicon.ico'){res.writeHead(204).end();return}
  if(req.method!=='GET'||!routes.has(path)){res.writeHead(404).end();return}
  try{
    const html=path==='/index.html';
    let bytes=await readFile(routes.get(path),'utf8');
    if(html)bytes=bytes.replace('<head>','<head><script type="importmap">{"imports":{"three":"./three.module.js"}}</script>');
    res.writeHead(200,{'Content-Type':(html?'text/html':'text/javascript')+';charset=utf-8','Cache-Control':'no-store'});
    res.end(bytes);
  }catch{res.writeHead(500).end()}
});
server.listen(Number(process.argv[2]??0),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/');
});
