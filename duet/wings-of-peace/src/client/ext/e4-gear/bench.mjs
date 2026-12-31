// Local art bench for the pinned v0 only. No application entry, route or Vite plugins.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {dirname,resolve,sep,relative} from 'node:path';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';

const here=dirname(fileURLToPath(import.meta.url));
const client=resolve(here,'../..');
const hashes=JSON.parse(readFileSync(resolve(here,'v0.json'),'utf8'));
const art=new Map();
for(const [path,digest] of Object.entries(hashes)){
  const file=resolve(client,path);
  const s=readFileSync(file,'utf8').replace(/\r\n/g,'\n');
  if(createHash('sha256').update(s).digest('hex')!==digest)
    throw Error('Only the v0 art fixture is supported. Check '+path);
  art.set(file,s.split('\n'));
}
function select(path,...ranges){
  const source=art.get(resolve(client,path));
  return ranges.map(([a,b=a])=>source.slice(a-1,b).join('\n')).join('\n');
}
const old=(...r)=>select('render/models_air.ts',...r);
const cuts={
  'render/kit.ts':select('render/kit.ts',[2],[4],[7,122])+'\nconst inShipBuild=()=>false;',
  'render/serviceBays.ts':select('render/serviceBays.ts',[1,69],[84,90])+
    '\nconst plans={};\n'+select('render/serviceBays.ts',[98,142])+'\n}}',
  'ext/newjets/specs.js':select('ext/newjets/specs.js',[9,15],[39,56],[95,116],[139,152],[210]),
  // Only the skin surfaces used for the backdrop and original gear for the A/B view.
  'render/models_air.ts':`
    import * as THREE from 'three';
    import {MAT,M,Part,box,cylX} from './kit';
    import {st,rod,flat,loftBody,pfPoint,sampleStation,ringPoint,wingPatch,hingeFrame,cutTris,tyre,hub} from './airkit';
    import {legLayout,legDetail,doorDetail,wick} from './airGearDetail';
    import {Brushwork,dot} from './studioBrush';
    import {paintCheek} from './airMouthArt';
    import {serviceBays} from './serviceBays';
    import {buildJet} from '../ext/newjets/buildJet.js';
    import {SPECS} from '../ext/newjets/specs.js';
    const originalTrainers={},heavyWest={},heritageJet=()=>false,finArtwork=()=>{};
    ${old([47],[174,190])}
    };
    ${old([262,275])}
    };
    const studies={${old([443,450])}};
    ${old([606,612],[623,624],[755],[765,774],[780,1230],[1896,1965])}
    export function fixture(id){
      const spec=SPECS.find(it=>it.id===id);
      if(spec)return buildJet(spec);
      if(!['f14d','su35'].includes(id))throw RangeError(id);
      const kind=id==='su35'?'su35':'f14',s=studies[kind]??F14;
      const root=new THREE.Group(),near=new THREE.Group(),far=new THREE.Group();
      near.name='near';far.name='far';far.visible=false;root.add(near,far);
      const k=lengthScale(s);
      const paint=new THREE.MeshStandardMaterial({color:id==='su35'?0x91aabc:0xb4bec4,vertexColors:true});
      const def={id,shape:{kind}};
      // v0 models_air.ts display default. No import of a vehicle or simulation.
      const c={art:kind==='su35'?kind:undefined,s,L:s.L,Lb:s.L*k,k,zN:s.L/2,paint,near,far,root,hi:true,gh:1.9};
      ${old([2434,2440])}
      wings(c);fins(c);
      const gear=landingGear(c);
      return {gear,near,far,root};
    }
  `
};
const result=await build({
  absWorkingDir:here,bundle:true,write:false,format:'esm',platform:'browser',
  entryPoints:['studio.js'],target:'es2022',metafile:true,logLevel:'silent',
  plugins:[{name:'v0-art',setup(b){
    b.onLoad({filter:/\.[tj]s$/},({path})=>{
      if(path.startsWith(here+sep)||path.split(sep).join('/').includes('/node_modules/three/'))return;
      if(!art.has(path))throw Error('Outside v0 art allowlist: '+path);
      return {contents:cuts[relative(client,path).split(sep).join('/')]??art.get(path).join('\n'),
              loader:path.endsWith('.ts')?'ts':'js'};
    });
  }}]
});
const html=readFileSync(resolve(here,'index.html'));
const js=result.outputFiles[0].contents;
const app=createServer((req,res)=>{
  const url=req.url.split('?')[0], page=url==='/'||url==='/index.html';
  if(req.method!=='GET'||(!page&&url!=='/studio.js'))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':page?'text/html; charset=utf-8':'text/javascript',
    'Cache-Control':'no-store','Content-Security-Policy':"default-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:"});
  res.end(page?html:js);
});
app.listen(Number(process.env.E4_PORT??4184),'127.0.0.1',()=>{
  console.log('http://127.0.0.1:'+app.address().port+'/');
});
