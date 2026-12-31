// Run only this file. It serves the F28 exhibition and the two stock Three.js modules.
import {createServer} from 'node:http';
import {readFile,access} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const home=dirname(fileURLToPath(import.meta.url));
const three=process.env.F28_THREE_BUILD ? resolve(process.env.F28_THREE_BUILD) :
  dirname(createRequire(import.meta.url).resolve('three'));
const own=['preview.html','preview.css','studio.js','index.js','tracked.js','wheeled.js','surface.js','forms.js','checks.js'];
const allowed=new Map(own.map(name=>['/'+name,join(home,name)]));
for(const name of ['three.module.js','three.core.js']) {
  await access(join(three,name));
  allowed.set('/'+name,join(three,name));
}
allowed.set('/',allowed.get('/preview.html'));
const types={html:'text/html',css:'text/css',js:'text/javascript'};
export const serve=(port=0)=>new Promise((ok,fail)=>{
  const server=createServer(async(req,res)=>{
    const path=allowed.get(req.url.split('?')[0]);
    if(!path || req.method!=='GET'){res.writeHead(404);res.end();return}
    try{
      const data=await readFile(path);
      res.writeHead(200,{'content-type':types[path.split('.').at(-1)]+'; charset=utf-8','cache-control':'no-store'});
      res.end(data);
    }catch{res.writeHead(500);res.end()}
  });
  server.once('error',fail);
  server.listen(port,'127.0.0.1',()=>ok({server,url:'http://127.0.0.1:'+server.address().port+'/preview.html'}));
});
if(process.argv[1] && resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const {url}=await serve(Number(process.argv[2]||4828));
  console.log('F28   '+url);
}
