// No site config, network import or writes. Each virtual module is art-only.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {dirname,resolve,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const here=dirname(fileURLToPath(import.meta.url)),ext=resolve(here,'../..');
const hashes=JSON.parse(readFileSync(resolve(here,'v0.json'),'utf8'));
const art=new Map();
for(const [file,digest] of Object.entries(hashes)){
  if(!/^ext\/(newjets|coldwar)\/[a-zA-Z0-9]+\.js$/.test(file))throw Error('Unexpected fixture '+file);
  const path=resolve(ext,'..',file);
  const src=readFileSync(path,'utf8').replace(/\r\n/g,'\n');
  if(createHash('sha256').update(src).digest('hex')!==digest)throw Error('Expected v0 exterior '+file);
  art.set(path,src);
}
function pick(file,...ranges){
  const lines=art.get(resolve(ext,file)).split('\n');
  return ranges.map(([a,b=a])=>lines.slice(a-1,b).join('\n')).join('\n');
}
// Precisely seven newjets shapes and eight coldwar shapes. Only the local
// silhouette/skin helpers and the original cosmetic nose cover are required.
const subset={
  'newjets/specs.js':pick('newjets/specs.js',[9,15],[17,36],[59,78],[81,92],
      [119,136],[155,172],[175,192],[195,210]),
  'coldwar/kit.js':pick('coldwar/kit.js',[7,16],[71,75],[116,124])+
      '\nexport {noseGearDoor};',
  'coldwar/specs.js':pick('coldwar/specs.js',[12],[15],[18,38],[69,81],[116,129],
    [183,197],[199,212],[243,257],[273,285],[384,396],[439,450],[485,499])+
    '\nexport const SPECS=[mig19,mig25,su24,yak38,su47,f100,a4,yf23].map(withDepth).map(withShape).map(withFences);'
};
export async function bundle(entry='studio.js'){
  const r=await build({absWorkingDir:here,bundle:true,write:false,format:'esm',platform:'browser',
    entryPoints:[entry],target:'es2022',logLevel:'silent',
    plugins:[{name:'e4-visual-fixture',setup(b){
      b.onLoad({filter:/\.[jt]s$/},({path})=>{
        if(path.startsWith(here+sep)||path.split(sep).join('/').includes('/node_modules/three/'))return;
        if(!art.has(path))throw Error('Outside art allowlist: '+path);
        return {contents:subset[relative(ext,path).split(sep).join('/')]??art.get(path),loader:'js'};
      });
    }}]});
  return r.outputFiles[0].contents;
}
if(resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const js=await bundle(),html=readFileSync(resolve(here,'index.html'));
  const srv=createServer((req,res)=>{
    const url=req.url.split('?')[0],page=url==='/'||url==='/index.html';
    if(req.method!=='GET'||(!page&&url!=='/studio.js'))return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':page?'text/html; charset=utf-8':'text/javascript',
      'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:"});
    res.end(page?html:js);
  });
  srv.listen(Number(process.env.E4_PORT??4185),'127.0.0.1',()=>{
    console.log('http://127.0.0.1:'+srv.address().port+'/');
  });
}
