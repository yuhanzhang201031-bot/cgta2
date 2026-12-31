// Dedicated, loopback-only viewer. Exposes just this artwork and the Three.js runtime.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const library = import.meta.resolve('three');
const files = new Map([
  ['/',new URL('./index.html',import.meta.url)],
  ...['index.js','paint.js','studio.js','studio.css'].map(n=>['/'+n,new URL(n,import.meta.url)]),
  ['/three.module.js',new URL(library)],['/three.core.js',new URL('three.core.js',library)],
  ['/BufferGeometryUtils.js',new URL(import.meta.resolve('three/examples/jsm/utils/BufferGeometryUtils.js'))],
  ['/RoomEnvironment.js',new URL(import.meta.resolve('three/examples/jsm/environments/RoomEnvironment.js'))]
]);
const server=createServer(async(req,res)=>{
  const route=req.url.split('?')[0];
  if (!files.has(route)||req.method!=='GET'){res.writeHead(404).end();return}
  try{
    const bytes=await readFile(files.get(route));
    const type=route==='/'?'text/html':route.endsWith('.css')?'text/css':'text/javascript';
    res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(bytes)
  }catch{res.writeHead(500).end('Cannot load this preview asset')}
});
server.listen(Number(process.argv[2]??0),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/')
});
