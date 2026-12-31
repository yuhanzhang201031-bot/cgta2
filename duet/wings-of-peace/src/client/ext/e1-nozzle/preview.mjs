// Isolated art viewer. Run with Node in a v0 tree. No Vite config, shared code or app entry.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import ts from 'typescript';

const here = new URL('.', import.meta.url);
const read = (p) => readFileSync(new URL(p,here), 'utf8');
const files = new Map();
const allow = JSON.parse(read('v0.json'));
const input = {};
for (const [name,digest] of Object.entries(allow)) {
  const data=read('../../'+name).replace(/\r\n/g,'\n');
  if (createHash('sha256').update(data).digest('hex')!==digest)
    throw Error('E1 requires the unmodified v0 art source · '+name);
  input[name]=data.split('\n');
}
// All excerpts are tied to the hash-checked v0 files, inclusive lines.
const part = (name) => (...ranges) => ranges.map(r => {
  const [a,b=a]=Array.isArray(r)?r:[r];
  return input[name].slice(a-1,b).join('\n');
}).join('\n');
const render = (id)=>part('render/'+id+'.ts');
const compile=(route,source)=>{
  const result=ts.transpileModule(source,{
    reportDiagnostics:true,compilerOptions:{target:ts.ScriptTarget.ES2022,
      module:ts.ModuleKind.ESNext,removeComments:true,verbatimModuleSyntax:false}
  });
  if(result.diagnostics?.length)throw Error(route+' '+result.diagnostics.map(d=>
    (d.file.getLineAndCharacterOfPosition(d.start).line+1)+' '+d.messageText+' '+source.slice(d.start-25,d.start+30)).join('\n'));
  files.set(route,result.outputText);
};
const kit = render('kit');
compile('/kit',[kit(2,4,[7,12],14,16,28),'};',kit([41,63],[67,71],[77,91],[106,116],119,122)
  .replace('inShipBuild()', 'false').replace('this.marine?joinMarine(list):','')].join('\n'));
compile('/airkit',render('airkit')([5,90],[142,258],[279,308]));
compile('/studioBrush',render('studioBrush')([3,82]));
compile('/rotorPaint',render('rotorPaint')([6,118]));
compile('/airFinish',render('airFinish')(4,6,7,9,[11,19],[42,95],[136,170]));
compile('/airGearDetail',["import * as THREE from 'three';import {rod} from './airkit';",render('airGearDetail')([98,102])].join('\n'));
const a=render('models_air');
compile('/portrait',[
  a(18,21,23,24,26,28,5,47,[174,181],[183,189],192,[262,266],[268,274],278),
  'const shapeStudies={',a([443,450]),'};',
  'const originalTrainers={},heavyWest={};',
  a(606,615,623,624,755,765,[767,774],[780,1062],[1072,1091],[1100,1230]),
  a([1328,1336],[1365,1382],1384,[1398,1402]),
  'export {F14,shapeStudies,fuselage,wings,fins,nozzles};',
  'export function migCard(root,near,s,k){',
  'const def={id:s.id}, c={k,zN:s.L/2}, cards=[];',
  a([2620,2622],2625,2639,[2642,2644]),'}}',a([2655,2665]),'}'
].join('\n'));
for(const f of ['buildJet','contours','gear11','finish','panel10','bay12'])
  files.set('/'+f+'.js',input['ext/newjets/'+f+'.js'].join('\n'));
const spec = part('ext/newjets/specs.js');
files.set('/specs.js',[spec(9,13,15,[39,56],[95,116],[139,152]),'];'].join('\n')
  .replace(/real:\s*\{[^}]+\},?/g,''));
const corners=part('ext/newjets/contours.js');
files.set('/slot.js',["import {Vector3 as V} from 'three';",
  'export function corners(side,Ei){',corners(824,862,863),'return [...top,...bot]}'].join('\n'));
const three = new URL('./', pathToFileURL(createRequire(import.meta.url).resolve('three')));
for (const f of ['three.module.js','three.core.js','../examples/jsm/utils/BufferGeometryUtils.js']) {
  files.set('/'+f.split('/').pop(), readFileSync(new URL(f,three)));
}
const local=['index.html','display.js','gallery.css','ornament.js','enamel.js','basis.js'];
const port=Number(process.argv[2]||4631);
const site=createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:'+port){res.writeHead(403).end();return;}
  const key=req.url.split('?')[0];
  const page=key==='/'?'index.html':key.slice(1);
  const value=local.includes(page)?read(page):files.get(key);
  if(value===undefined){res.writeHead(404).end();return;}
  res.writeHead(200,{'Content-Type':(page.endsWith('.html')?'text/html':page.endsWith('.css')?'text/css':'text/javascript')+'; charset=utf-8',
    'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Content-Security-Policy':"default-src 'none'; style-src 'self'; script-src 'self' 'nonce-E1map'; img-src data:; connect-src 'none'; frame-ancestors 'none'"});
  res.end(value);
});
site.listen(port,'127.0.0.1',()=>console.log('E1 · http://127.0.0.1:'+port+'/'));
