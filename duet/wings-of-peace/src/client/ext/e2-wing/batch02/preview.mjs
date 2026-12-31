// E2 is served in isolation. No Vite project config, app index or shared code is loaded.
// Releases other than the reviewed v0 must explicitly refresh the read-only fixture.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { dirname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const here = dirname(fileURLToPath(import.meta.url));
const base = resolve(here, '../../../../..');
const manifest = JSON.parse(readFileSync(resolve(here,'v0-files.json'),'utf8'));
const original = new Map();
for (const [name, hash] of Object.entries(manifest)) {
  if (!/^src\/client\/ext\/newjets\/\w+\.js$/.test(name)) throw Error(name);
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

// Only v0's two stand-alone exterior catalogues. Do not import the game,
// the full roster or the other gallery batches. No file is changed at runtime.
function artOnly(name,s) {
  const clean=data=>data.replace(/real:\s*\{[^}]*\},?/g,'');
  switch(name){
    case 'specs.js':
      return clean(extract(s,9,13,15,[17,31],[33,36],[59,71],[73,78],[81,90],92,
        [119,132],[134,136],[155,167],[169,172],[175,187],[189,192],[195,205],[207,210]));
    case 'studies.js':
      return clean(extract(s,[3,16],[18,29],[31,33],[37,64],
        '}; return airframe; } studies.push(sabreF(false));',[97,122],[124,125],
        'return frame; } studies.push(fifteen(false));',[145,163],[165,166],[170,191],[193,194],
        'return airframe; } studies.push(w4041(false));',[214,235],[237,238],[242,262],'});'));
    case 'contours.js':
      // Keep the v0 leading-edge strokes with their parent colour sheet.
      return s.replace('const track=[lo,', 'const ink=B.e2Split?(B.e2ink??=new B.constructor(B.ctx)):B; const track=[lo,')
        .replace('of track)line(B,','of track)line(ink,')
        .replace('line(B,[p,slatPt(', 'line(ink,[p,slatPt(');
    case 'buildJet.js':
      return s.replace("const Bw = new Bucket(ctx);","const Bw = new Bucket(ctx); Bw.e2Split=opts.e2Split;")
        .replace("host.add(tgt);",
        "host.add(tgt); if(kind==='wing')tgt.chart={side:sd,point:(u,v)=>surfPt(def,u,v,0)};")
        .replace('sw.userData.min = s.swing.min; sw.userData.max = s.swing.max;', '')
        .replace("if (v < 1) fixedPanel(v,1,1);",
          `if (v < 1) fixedPanel(v,1,1);
           if (kind==='wing'&&opts.e2Split) {
             const panelGroup=new THREE.Group();panelGroup.name='sheet';
             tgt.add(panelGroup);fin(null,Bw);Bw.build(panelGroup);
           }`)
        .replace("fin(null, Bw); Bw.build(tgt);",
          `const paint=opts.e2Split&&kind==='wing'?new THREE.Group():tgt;
           if(paint!==tgt){paint.name='factory';tgt.add(paint);}
           if(Bw.e2ink){
             const trim=new THREE.Group();trim.name='slat-ink';tgt.add(trim);
             Bw.e2ink.build(trim);
           }
           fin(null, Bw); Bw.build(paint);`);
    default:return s;
  }
}
const bridge = `import {SPECS} from './src/client/ext/newjets/specs.js';
import {studies} from './src/client/ext/newjets/studies.js';
import {buildJet} from './src/client/ext/newjets/buildJet.js';
const roster=new Map([...SPECS,...studies].map(row=>[row.id,row]));
if(roster.size!==15)throw Error('Unexpected v0 gallery');
export function fixture(id,e2Split=true){
  if(!roster.has(id))throw Error('Not in E2 batch 02');
  const {root,near,far}=buildJet(roster.get(id),{gearUp:true,e2Split});
  root.name='E2-batch02/' + id;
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
const port=Number(process.env.E2B_PORT??4282);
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
}).listen(port,'127.0.0.1',()=>console.log('E2B2  http://127.0.0.1:'+port+'/'));

