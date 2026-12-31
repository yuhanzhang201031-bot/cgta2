// Run with: node src/client/ext/f4/serve.mjs
// Deliberately no Vite, game entry, catch-all route, static directory or external requests.
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export async function startGallery(port=0) {
  const three=import.meta.resolve('three');
  const routes=new Map([['/',new URL('preview.html',import.meta.url)]]);
  for(const name of ['preview.html','stage.mjs','index.mjs','finish.mjs','plates.mjs'])
    routes.set('/'+name,new URL(name,import.meta.url));
  for(const name of ['three.module.js','three.core.js'])
    routes.set('/'+name,new URL(name,three));
  const http=createServer(async(req,res)=>{
    const path=new URL(req.url,'http://localhost').pathname;
    if(path==='/favicon.ico'){res.writeHead(204);res.end();return}
    const file=routes.get(path);
    if(!file||!['GET','HEAD'].includes(req.method)){res.writeHead(404);res.end();return}
    try{
      const body=await readFile(file);
      res.writeHead(200,{'content-type':file.pathname.endsWith('.html')?'text/html; charset=utf-8':'text/javascript; charset=utf-8','cache-control':'no-store','X-Content-Type-Options':'nosniff'});
      res.end(body);
    }catch{res.writeHead(404);res.end()}
  });
  await new Promise((ok,fail)=>{http.once('error',fail);http.listen(port,'127.0.0.1',ok)});
  return {url:'http://127.0.0.1:'+http.address().port+'/',close:()=>http.close()};
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url) {
  const {url}=await startGallery(Number(process.argv[2]||0));
  console.log('F4 · '+url);
}
