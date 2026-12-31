// E2 is served in isolation. No Vite project config, app index or shared code is loaded.
// Releases other than the reviewed v0 must explicitly refresh the read-only fixture.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const base = resolve(here, '../../../..');
const manifest = JSON.parse(readFileSync(resolve(here,'v0-files.json'),'utf8'));
const original = new Map();
for (const [name, hash] of Object.entries(manifest)) {
  if (!/^src\/client\/(render|ext\/newjets)\/\w+\.(js|ts)$/.test(name)) throw Error(name);
  const source = readFileSync(resolve(base,name),'utf8').replaceAll('\r\n','\n');
  if (createHash('sha256').update(source).digest('hex') !== hash)
    throw Error('Expected Wings of Peace v0 art source: ' + name);
  original.set(resolve(base,name), source);
}

function extract(source, ...ranges) {
  const lines = source.split('\n');
  return ranges.map(r => typeof r === 'string' ? r : Array.isArray(r)
    ? lines.slice(r[0]-1, r[1]).join('\n') : lines[r-1]).join('\n');
}

// Only the two original exterior models. Do not import the mixed application module.
// Select reviewed exterior literals and mesh builders in memory before compilation.
// The chart is local artwork coordinates, shared across the paint and relief passes.
function classic(s) {
  return extract(s,18,21,[23,26],36,47,[174,189],'};', [262,274],'};',
    'const studio={', [444,449], '};',
    606,609,615,623,624,
    'const originalTrainers={}, heavyWest={}, heron={}, MIG31={}, newJets={};',
    'const airSpec=()=>null, heritageJet=()=>false, wick=()=>{};',
    755,765,[767,774],[780,794],[798,1230],
    [1328,1329],[1332,1336],[1365,1373],
    'fair.add(AMAT.hot(),new THREE.CircleGeometry(n.r*.915,24).rotateY(Math.PI).translate(x,n.y,z));',
    1384,[1398,1402],
    [1447,1762],[1765,1789],'}',
    `export function classicModel(id){
       const root=new THREE.Group(), near=new THREE.Group(),far=new THREE.Group();
       root.add(near,far); near.name='near';far.name='far';far.visible=false;
       const s=id==='su35'?studio:F14,k=lengthScale(s),art=id==='su35'?'su35':undefined;
       const paint=new THREE.MeshStandardMaterial({color:art?0x94adc1:0xb0b6b9,vertexColors:true,
          metalness:.18,roughness:.58,side:THREE.DoubleSide});
       const c={root,near,far,s,k,L:s.L,Lb:s.L*k,zN:s.L/2,art,paint};
       fuselage(c,art||'f14'); wings(c); fins(c); nozzles(c,art||'f14');
       canopyAndCockpit(c,id);
       if(art)airFinish(c,pf(c,s.wings[0]));
       return {root,near,far};
     }`)
    .replace("pv.userData.min = sw.min; pv.userData.max = sw.max;", "")
    .replace("part.build(pv);","part.build(pv); pv.chart={side,point:(u,v)=>pfPoint(pl,u,v,0)};")
    .replace("ff.children[0].userData.role = 'swing:' + side;",
             "ff.children[0].chart={side,point:(u,v)=>pfPoint(pl,u,v,0)};")
    .replace("surface(c, pf(c, w), clean, mainFrame, [10, 14]);",
      `const sheet=pf(c,w); surface(c,sheet,clean,mainFrame,[10,14]);
       for(const layer of [c.near,c.far])layer.children.slice(-2).forEach((g,i)=>{
         g.chart={side:i?-1:1,point:(u,v)=>pfPoint(sheet,u,v,0)};
       });`);
}

function artOnly(name, s) {
  switch (name) {
    case 'models_air.ts': return classic(s);
    case 'kit.ts': return extract(s,[2,4],[7,14],16,17,25,28,30,[38,123]);
    case 'specs.js': return extract(s,9,13,15,[39,52],[54,56],[95,110],[112,116],[139,149],[151,152],'];')
      .replace(/, real: \{[^}]*\}/g,'');
    case 'buildJet.js': return s.replace("host.add(tgt);",
       "host.add(tgt); if(kind==='wing')tgt.chart={side:sd,point:(u,v)=>surfPt(def,u,v,0)};")
      // Keep the original badges and paint strokes outside E2's UV layer.
      .replace("if (v < 1) fixedPanel(v,1,1);",
        `if (v < 1) fixedPanel(v,1,1);
         if (kind==='wing') {
           const panelGroup=new THREE.Group();panelGroup.name='sheet';
           tgt.add(panelGroup);Bw.build(panelGroup);
         }`)
      .replace("fin(null, Bw); Bw.build(tgt);",
        `const paint=new THREE.Group();paint.name='factory';tgt.add(paint);
         fin(null, Bw); Bw.build(paint);`);
    default: return s;
  }
}

const bridge = `import {classicModel} from './src/client/render/models_air.ts';
import {SPECS} from './src/client/ext/newjets/specs.js';
import {buildJet} from './src/client/ext/newjets/buildJet.js';
export function fixture(id){
  const data=SPECS.find(x=>x.id===id);
  if(!data && id!=='su35' && id!=='f14d')throw Error('Out of sample');
  const {root,near,far}=data?buildJet(data,{gearUp:true}):classicModel(id);
  root.name='E2/' + id;
  const sheets=[];
  for(const [layer,low] of [[near,false],[far,true]])layer.traverse(g=>{
    if(g.chart)sheets.push({group:g,low,...g.chart});
  });
  if(sheets.length!==4)throw Error(id+' unexpected wing groups '+sheets.length);
  return {id,root,near,far,sheets};
}`;
const result = await build({
  absWorkingDir: base, entryPoints:[resolve(here,'viewer.ts')], write:false,
  platform:'browser', bundle:true, target:'es2022', format:'esm', metafile:true,
  plugins:[{name:'e2-art-only',setup(b){
    b.onResolve({filter:/^e2:fixture$/},()=>({path:'exterior',namespace:'e2'}));
    b.onLoad({filter:/.*/,namespace:'e2'},()=>({contents:bridge,resolveDir:base}));
    b.onLoad({filter:/[\\/]src[\\/]client[\\/]/},args=>{
      if (args.path.startsWith(here+sep)) return;
      if (!original.has(args.path)) throw Error('Outside E2 art list: '+args.path);
      const name = args.path.split(sep).pop();
      return {contents:artOnly(name,original.get(args.path)),loader:'ts',resolveDir:dirname(args.path)};
    });
  }}]
});
for(const key of Object.keys(result.metafile.inputs)){
  const path=resolve(base,key);
  if(key!=='e2:exterior' && !path.startsWith(here+sep) && !original.has(path) &&
     !key.replaceAll('\\','/').includes('node_modules/three/')) throw Error('Unexpected import '+key);
}
console.log('E2 isolated imports', Object.keys(result.metafile.inputs).filter(k=>!k.includes('node_modules')));
const port=Number(process.env.E2_PORT??4182);
const files=new Map([['/', ['text/html',readFileSync(resolve(here,'index.html'))]],
  ['/style.css',['text/css',readFileSync(resolve(here,'style.css'))]],
  ['/scene.js',['text/javascript',result.outputFiles[0].contents]]]);
createServer((req,res)=>{
  const entry=files.get(req.url.split('?')[0]);
  if(req.method!=='GET' || !entry || req.headers.host!=='127.0.0.1:'+port){
    res.writeHead(404);res.end();return;
  }
  res.writeHead(200,{'Content-Type':entry[0]+'; charset=utf-8','Cache-Control':'no-store',
   'Content-Security-Policy':"default-src 'self'; connect-src 'none'; frame-ancestors 'none'; img-src 'self' data:"});
  res.end(entry[1]);
}).listen(port,'127.0.0.1',()=>console.log('E2  http://127.0.0.1:'+port+'/'));
