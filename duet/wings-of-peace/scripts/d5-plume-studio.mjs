// Standalone, local-only version of dev/exhaustStudio.html. Run from the
// merged source root after applying D5. The output path must be fresh.
// node scripts/d5-plume-studio.mjs D5-preview.html
import {build} from 'esbuild';
import {readFileSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const out=process.argv[2]||'D5-preview.html';
if(!out.endsWith('.html')) throw Error('Expected a new HTML file');
const read=file=>readFileSync(file,'utf8');
const render='src/client/render/';
const art=read(render+'models_air.ts');
function section(start,end){
  const i=art.indexOf(start),j=art.indexOf(end,i+start.length);
  if(i<0||j<0||art.indexOf(start,i+1)!==-1)throw Error('Check merged art source near '+start);
  return art.slice(i,j);
}
// Only the original painted strips and the placement block. No full model
// factory, flight roster or shared modules are included in this bundle.
const material=section('export function flameMaterial()', '// ---------------------------------------------------------------------------------------------- builder');
const mounts=section('  const flames: THREE.Object3D[] = [], cards: THREE.Mesh[] = [];','  root.userData.air = { ...root.userData.air, L: s.L');
const factory=`
import * as THREE from 'three';
import {buildJet} from '../ext/newjets/buildJet.js';
import {SPECS as current} from '../ext/newjets/specs.js';
import {SPECS as cold} from '../ext/coldwar/specs.js';
import {studies} from '../restoredJets';
import {plumeLooks} from './plumeLooks';
import {plumeInstance,preparePetals} from './plume';
import {rotorCard} from './rotorPaint';
import {M} from './kit';
const catalog=[...current,...cold,...studies];
const ids=['av8b','yak38',...Object.keys(plumeLooks).filter(id=>id!=='av8b'&&id!=='yak38')];
const byId=id=>catalog.find(a=>a.id===id);
export const practiceAircraft=ids.map(id=>{
  const s=byId(id);
  if(!s) throw Error('Missing exterior '+id);
  return {id,name:s.name,size:s.L,maxSpeed:1};
});
const zOf=(c,zf)=>c.zN-c.k*zf;
// The studio has no frame-copy pass. Supply only the static sleeve geometry.
const hazeMaterial=()=>new THREE.ShaderMaterial({uniforms:{uRipple:{value:new THREE.Vector4()},uStrength:{value:0}}});
${material}
export function createModel(id){
  const s=byId(id),def={id};
  const ext=buildJet(s.recess?{...s,parkedWell:true,liveDoors:true}:s);
  const {root,near,far}=ext;
  if(ext.gear)ext.gear.visible=false;
  far.visible=false;
  const k=root.userData.air.k,c={zN:s.L/2,k};
  ${mounts}
  root.userData.air.appearance=id;
  preparePetals(root);
  flames.forEach((f,i)=>f.userData.role='flame:'+i);
  const instance=root.clone(true);
  const m={root:instance,flames:[],hazes:[],flameMats:[],glowMats:[],fans:[],
    gearParts:[],ramps:[],swing:[],cs:[],noz:[],
    anim:{gearT:0,canT:0,abT:0,thrT:0,flapT:0,hazePh:0,vec2d:0,brkT:0}};
  instance.traverse(o=>{
    const role=o.userData.role||'';
    if(role.startsWith('flame:'))m.flames[Number(role.split(':')[1])]=o;
    if(role==='haze')m.hazes.push(o);
    if(role==='fan')m.fans.push(o);
    if(o.material?.userData.flame){
      m.flameMats[0]??=plumeInstance(o.material,id,1);
      o.material=m.flameMats[0];
    }
    if(o.material?.userData.glow){
      m.glowMats[0]??=o.material.clone();
      o.material=m.glowMats[0];
    }
  });
  return m;
}
export function disposeModel(m){
  const assets=new Set();
  m.root.traverse(o=>{if(o.geometry)assets.add(o.geometry);if(o.material)assets.add(o.material)});
  for(const a of assets)a.dispose();
}
`;
const studio=read('dev/exhaustStudio.ts')
  .replace('../src/client/flightRoster','../src/client/render/d5Factory')
  .replace('../src/client/render/models','../src/client/render/d5Factory')
  .replace("load('su35');requestAnimationFrame(frame);",`
    const query=new URLSearchParams(location.search);
    load(planes.find(p=>p.id===query.get('id'))?.id??'av8b');
    if(!query.has('still')) requestAnimationFrame(frame);
    draw();
  `);
const inspect=`
// Frozen views make visual comparisons repeatable without a running game.
Object.assign(window,{d5View(id,n,seconds,yaw=1.06,elevation=.23,magnification=1,view='normal'){
  if(def.id!==id) load(id);
  const p=exhaustFor(id);
  az=yaw;el=elevation;zoom=magnification;
  // The old side cases had no flames to centre on. Use the unchanged
  // sleeve locations for identical before / after framing.
  if(m.hazes.length){
    centre.set(0,0,0);
    for(const h of m.hazes)centre.add(h.position);
    centre.divideScalar(m.hazes.length);
    centre.z-=1.35;
    if(!m.flames.length)zoom*=Math.max(20,def.size*.79)/(def.size*1.85);
  }
  const u=m.flameMats[0]?.uniforms;
  if(u){u.uPlumeFlow.value=0;u.uRingFront.value=0}
  for(const f of m.fans)f.rotation.z=0;
  m.anim.abT=0;m.anim.thrT=0;
  life=0;t=0;
  setMode(n);
  if(seconds===0)step(0,false);
  for(let i=0;i<Math.round(seconds*60);i++)step(1/60);
  const masks=[];
  if(view==='smokeless'&&u?.uSmoke)u.uSmoke.value=0;
  if(view==='off'||view==='maskOff')for(const f of m.flames) f.visible=false;
  if(view==='mask'||view==='maskOff'){
    const block=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([-6,-5,0,6,-5,0,0,6,0],3)),new T.MeshBasicMaterial({color:0x25364a}));
    draw();block.position.copy(camera.position).lerp(centre,.05);
    block.quaternion.copy(camera.quaternion);scene.add(block);masks.push(block);
  }
  draw();
  const report={id,style:p.ink,boost:p.boost,exits:m.flames.length,sleeves:m.hazes.length,
    visible:m.flames.filter(f=>f.visible).length,glError:renderer.getContext().getError(),
    attached:m.flames.every((f,i)=>f.position.distanceTo(m.hazes[i].position)<1e-6&&
      f.quaternion.angleTo(m.hazes[i].quaternion)<1e-6),
    finite:m.flames.every(f=>f.matrixWorld.elements.every(Number.isFinite)),
    oneMaterial:m.flames.every(f=>f.children[0].material===m.flameMats[0]),
    accent:u?.uAB.value??0,light:u?.uThr.value??0,phase:u?.uPlumeFlow.value??0,
    calls:renderer.info.render.calls};
  for(const b of masks){scene.remove(b);b.material.dispose();b.geometry.dispose()}
  if(u?.uSmoke)u.uSmoke.value=p.smoke;
  return report;
}});
`;
const result=await build({
  stdin:{contents:studio+inspect,resolveDir:resolve('dev'),loader:'ts',sourcefile:'exhaustStudio.ts'},
  bundle:true,write:false,platform:'browser',format:'iife',target:'es2022',
  metafile:true,minify:true,legalComments:'inline',
  plugins:[{name:'d5-art-only',setup(b){
    b.onResolve({filter:/\/d5Factory$/},()=>({path:resolve(render+'d5Factory.ts')}));
    b.onResolve({filter:/^\.\/kit$/},()=>({path:resolve(render+'d5Kit.ts')}));
    b.onLoad({filter:/\/d5Factory\.ts$/},()=>({contents:factory,resolveDir:resolve(render),loader:'ts'}));
    b.onLoad({filter:/\/d5Kit\.ts$/},()=>({contents:'export const M=(key,make)=>make()',loader:'ts'}));
  }}]
});
const inputs=Object.keys(result.metafile.inputs);
for(const f of inputs){
  if(!/^(?:.*node_modules\/three\/|src\/client\/(?:ext\/(?:newjets|coldwar)\/|restoredJets\.ts$|render\/(?:d5Factory|d5Kit|rotorPaint|airanim|exhaustProfiles|plume|plumeLooks|plumeTrail)\.ts$)|dev\/exhaustStudio\.ts$)/.test(f))
    throw Error('Unexpected studio dependency '+f);
}
const html=read('dev/exhaustStudio.html')
  .replace('喷口观察室</strong>','D5 尾焰 · 独立预览</strong>')
  .replace('<script type="module" src="./exhaustStudio.ts"></script>',
    ()=>'<script>'+result.outputFiles[0].text.replace(/<\/script/gi,'<\\/script')+'</script>');
writeFileSync(out,html,{flag:'wx'});
console.log(out,inputs.length,'isolated visual inputs');
