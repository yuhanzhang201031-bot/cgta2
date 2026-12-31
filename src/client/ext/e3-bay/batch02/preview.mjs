import {createServer} from 'node:http';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {catalog,visualHelpers} from './catalog.mjs';
const root=fileURLToPath(new URL('.',import.meta.url));
const html=readFileSync(new URL('./index.html',import.meta.url));
const set=catalog();
const bundle=await build({
  absWorkingDir:root,entryPoints:['studio.js'],bundle:true,write:false,format:'esm',
  preserveSymlinks:true,metafile:true,target:'es2022',define:{E3_SKINS:JSON.stringify(set)},
  plugins:[{name:'art-excerpt',setup(b){
    b.onResolve({filter:/^v0-art$/},()=>({namespace:'art',path:'loft'}));
    b.onLoad({filter:/.*/,namespace:'art'},()=>({contents:visualHelpers(),resolveDir:root}));
  }}]
});
const allowed=new Set(['<define:E3_SKINS>','art:loft','../../../render/airkit.ts',
  'studio.js','showcase.js','cover.js','surface.js','inspect.js']);
for(const p of Object.keys(bundle.metafile.inputs))
  if(!allowed.has(p)&&!p.startsWith('../../../../../node_modules/three/'))
    throw Error('Outside isolated scope '+p);
console.log('Verified visual inputs',Object.keys(bundle.metafile.inputs));
const port=Number(process.argv[2]||43184);
createServer((req,res)=>{
  const route=req.url.split('?')[0];
  res.setHeader('Cache-Control','no-store');
  res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src data:");
  if(req.method==='GET'&&['/','/index.html','/studio.js'].includes(route)){
    const js=route==='/studio.js';
    res.setHeader('Content-Type',js?'text/javascript; charset=utf-8':'text/html; charset=utf-8');
    res.end(js?bundle.outputFiles[0].contents:html);
  }else{res.writeHead(404);res.end();}
}).listen(port,'127.0.0.1',()=>console.log('E3 / 02   http://127.0.0.1:'+port+'/'));
