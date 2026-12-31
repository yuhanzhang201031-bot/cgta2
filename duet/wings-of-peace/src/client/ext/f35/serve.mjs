// An isolated localhost preview. Only art modules + Three's two browser files can be served.
import {createServer} from 'node:http';
import {createRequire} from 'node:module';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';

const base=dirname(fileURLToPath(import.meta.url));
const require=createRequire(import.meta.url);
let three;
try {
  three=dirname(require.resolve('three'));
} catch {
  console.error('请先安装项目依赖 three@0.186.1，再运行本文件。');
  process.exit(1);
}
const files=new Map();
for(const f of ['preview.html','preview.mjs','index.mjs','forms.mjs','nature.mjs','check.mjs',
                'coasts.mjs','terminals.mjs','headlands.mjs']) files.set('/'+f,join(base,f));
for(const f of ['three.module.js','three.core.js']) files.set('/'+f,join(three,f));
const server=createServer((req,res)=>{
  const url=req.url.split('?')[0];
  const path=files.get(url==='/'?'/preview.html':url);
  if(!path || !['GET','HEAD'].includes(req.method)) {
    res.writeHead(404).end();
    return;
  }
  try {
    const body=readFileSync(path);
    res.writeHead(200,{'Content-Type':(path.endsWith('.html')?'text/html':'text/javascript')+'; charset=utf-8',
      'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(body);
  } catch { res.writeHead(500).end(); }
});
server.listen(Number(process.argv[2]??0),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+server.address().port+'/preview.html');
});
