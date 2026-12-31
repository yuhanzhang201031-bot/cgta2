/* E1/02 · read-only, local portrait viewer. Nothing here starts the game. */
import {createServer} from 'node:http';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import ts from 'typescript';

const read=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const selected = new Map(), files = new Map();
for(const [rel,sha] of Object.entries(JSON.parse(read('v0.json')))){
  if(!/^(render|ext\/newjets)\/[a-zA-Z0-9_]+\.(js|ts)$/.test(rel)) throw Error('Unlisted art path');
  const text=read('../../../'+rel).replace(/\r\n/g,'\n');
  if(createHash('sha256').update(text).digest('hex')!==sha)throw Error('Expected the original v0 art file '+rel);
  selected.set(rel.split('/').at(-1),text);
}
const section=name=>(...ranges)=>{
  const all=selected.get(name).split('\n');
  return ranges.map(r=>Array.isArray(r)?all.slice(r[0]-1,r[1]).join('\n'):all[r-1]).join('\n');
};
const compile=s=>{
  const out=ts.transpileModule(s,{reportDiagnostics:true,compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,removeComments:true}});
  if(out.diagnostics.length)throw Error(JSON.stringify(out.diagnostics.map(d=>d.messageText)));
  return out.outputText;
};
const artOnly=s=>s.replace(/\breal:\s*\{[^}]+\},?/g,'');
for(const f of ['buildJet','contours','finish','gear11','bay12','panel10','world'])
  files.set(f+'.js',artOnly(selected.get(f+'.js')));
const models=section('specs.js'), study=section('studies.js');
files.set('shapes.js',artOnly([
  models(9,13,15,[17,36],[59,78],[119,136],[155,172],[175,192],[195,209]),
  study([5,21]),'];', "import {world} from './world.js';",
  "for(const s of Object.values(world)) SPECS.push({...s,series20:true});"
].join('\n')));
// Only the v0 static painted cutout. No update function, live signals or simulation modules.
const ink=section('rotorPaint.ts'), air=section('models_air.ts');
files.set('paper.js',compile([
  ink(6),'const M=(_,paint)=>paint();',ink([9,118]),
  'import * as THREE from "three";',air(765),
  'export function staticPrint(root,near,s,k){',
  'const def={id:s.id},c={zN:s.L/2,k},cards=[];',
  air([2620,2622],2625,2639,[2642,2644]),'}}',air([2655,2665]),'return cards;}'
].join('\n')));
const build=pathToFileURL(createRequire(import.meta.url).resolve('three'));
for(const f of ['three.core.js','three.module.js','../examples/jsm/utils/BufferGeometryUtils.js'])
  files.set(f.split('/').at(-1),readFileSync(new URL(f,build)));
for(const f of ['index.html','study.css','main.js','appearance.js','tessera.js','portraits.js'])
  files.set(f,read(f));
const port=Number(process.argv[2]||4632);
const host='127.0.0.1';
createServer((req,res)=>{
  if(req.headers.host!==host+':'+port){res.writeHead(403).end();return;}
  const name=req.url.split('?')[0].slice(1)||'index.html';
  if(!files.has(name)){res.writeHead(404).end();return;}
  const type=name.endsWith('.html')?'text/html':name.endsWith('.css')?'text/css':'text/javascript';
  res.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store',
    'Content-Security-Policy':"default-src 'none'; script-src 'self' 'nonce-E1map'; style-src 'self'; img-src data:; frame-ancestors 'none'; connect-src 'none'",
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer'});
  res.end(files.get(name));
}).listen(port,host,()=>console.log('E1 / 02 · http://'+host+':'+port+'/'));
