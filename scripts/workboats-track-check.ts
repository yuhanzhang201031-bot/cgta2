import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {WORKBOATS,offlineHull} from '../src/shared/fleet';
import {SHIPS,TANKS,VEHICLES} from '../src/shared/vehicles';
import {VID_INDEX} from '../src/shared/match';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {stepShip} from '../src/shared/physics';
import {createModel,disposeModel} from '../src/client/render/models';
import {trackPathOf,placeLinks} from '../src/client/render/models_tank';
import {OrthoStudy} from '../src/client/render/ortho';
import {updateShipLod} from '../src/client/render/shipLod';
import {setLang,td} from '../src/client/i18n';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
assert.equal(SHIPS.length,28);
assert.deepEqual(SHIPS.slice(-3).map(x=>x.id),WORKBOATS.map(x=>x.id));
assert.deepEqual(WORKBOATS.map(x=>VID_INDEX[x.id]),[VID_INDEX.sh_headland+1,VID_INDEX.sh_headland+2,VID_INDEX.sh_headland+3]);
const draw=(model:ReturnType<typeof createModel>,length:number,w:number,h:number,az:number,elev:number,zoom=.91)=>{
 const c=createCanvas(w,h);new OrthoStudy(model.root,length,true).draw(c,{az,elev,fast:false,zoom});
 const px=c.getContext('2d').getImageData(0,0,w,h).data;
 let n=0;for(let i=3;i<px.length;i+=4)if(px[i])n++;
 assert(n>w*h*.012);return c;
};
const census=(m:ReturnType<typeof createModel>)=>{
 let meshes=0,triangles=0;m.root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh))return;
  meshes++;triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
 });
 return {meshes,triangles};
};
const sheet=createCanvas(1500,1110),ctx=sheet.getContext('2d');
ctx.fillStyle='#102233';ctx.fillRect(0,0,1500,1110);
ctx.fillStyle='#7bd6cb';ctx.font='bold 20px sans-serif';ctx.fillText('STEEL HORIZON  /  29',32,35);
ctx.fillStyle='#f1f5f7';ctx.font='bold 44px sans-serif';ctx.fillText('Three new hulls. Two track finishes.',32,91);
ctx.fillStyle='#b3c6d1';ctx.font='20px sans-serif';ctx.fillText('Actual game meshes · software-rendered proof · no live GPU test',35,128);
const panel=(c:any,x:number,y:number,w:number,h:number,title:string,sub:string)=>{
 const g=ctx.createLinearGradient(x,y,x,y+h);g.addColorStop(0,'#34536c');g.addColorStop(.55,'#93b3c3');g.addColorStop(1,'#49677d');
 ctx.fillStyle=g;ctx.fillRect(x,y,w,h);ctx.drawImage(c,x,y,w,h);
 ctx.fillStyle='#142c40';ctx.fillRect(x,y+h,w,60);ctx.fillStyle='#eef3f8';ctx.font='bold 22px sans-serif';ctx.fillText(title,x+13,y+h+25);
 ctx.fillStyle='#a8c9d4';ctx.font='16px sans-serif';ctx.fillText(sub,x+13,y+h+47);
};
const fingerprints=new Set<string>();
for(const [i,d] of WORKBOATS.entries()){
 assert(offlineHull(d.id));assert.equal(VEHICLES[d.id].weapons.length,0);
 for(const l of ['zh-CN','ja']as const){setLang(l,false);assert.notEqual(td(d.name),d.name);assert.notEqual(td(d.desc),d.desc);}
 const m=createModel(d.id);assert.equal(m.kind,'ship');assert(m.bridge);assert.equal(m.mounts.length,0);
 const near=census(m);
 const upper=draw(m,d.form.L,465,271,.75,.37);
 panel(upper,30+i*486,156,465,271,d.name,d.role);
 const side=draw(m,d.form.L,465,207,0,.055);
 panel(side,30+i*486,516,465,207,'Profile 0'+(i+1),'Unarmed · solo sailing');
 const box=new T.Box3().setFromObject(m.root),dim=box.getSize(new T.Vector3());assert(dim.toArray().every(x=>Number.isFinite(x)&&x>10));fingerprints.add(dim.toArray().map(n=>Math.round(n)).join(':'));
 updateShipLod(m,'high',7000);assert(census(m).triangles<near.triangles);
 assert(census(m).meshes<=3);disposeModel(m);
 for (const map of ['pacific','alpine','desert','metro']) {
   const opts=sanitizeOpts({mode:'naval',bots:false,map,teamSize:1});
   const g=new LocalTransport(opts,'QA');await new Promise(r=>setTimeout(r,6));g.close();
   const m=g.room.match,p=m.players.get(g.pid)!;assert(p);
   g.send({t:'spawn',vid:d.id,loadout:0,at:'water'});assert.equal(p.ent?.def.id,d.id);
   const e=p.ent!;assert(!g.deck?.own);const xy=[e.s.x,e.s.z];e.inp.throttle=.75;
   for(let k=0;k<150;k++){stepShip(e.s,e.inp,e.def,1/60,m.w,k/60);}
   assert(Math.hypot(e.s.x-xy[0],e.s.z-xy[1])>.35,'Unable to sail: '+map);
 }
 console.log(d.id,near);
}
assert.equal(fingerprints.size,3);
let cycles=0;
for(const d of TANKS){
 const m=createModel(d.id);assert.equal(m.links.length,2);assert.equal(m.belts.length,2);
 for(const ln of m.links){
  const geo=ln.mesh.geometry,attr=geo.attributes;assert(attr.uv&&attr.normal&&attr.color);
  assert(attr.position.count/3<255);assert(ln.mesh.count>50);
  const mat=ln.mesh.material as T.MeshStandardMaterial;
  assert(mat.roughnessMap&&mat.metalnessMap);assert.equal(mat.roughnessMap,mat.metalnessMap);
  const unique=new Set(Array.from({length:attr.uv.count},(_,i)=>attr.uv.getX(i)));
  assert(unique.size>=3);
  const path=trackPathOf(d.id)!;assert(path.len>0);
  const a=new T.Matrix4(),b=new T.Matrix4();ln.mesh.getMatrixAt(0,a);
  for(const off of [-path.len*.22,.087,path.len*.7,2*path.len]){placeLinks(ln.mesh,path,off);ln.mesh.getMatrixAt(0,b);assert(b.elements.every(Number.isFinite));if(off!==2*path.len)assert(!a.equals(b));cycles++;}
  placeLinks(ln.mesh,path,0);
 }
 if(['m1a2','type99a'].includes(d.id)){
  const im=draw(m,7.5,715,214,.39,.14,1.12),i=Number(d.id==='type99a');
  panel(im,30+i*735,808,715,214,i?'Type 99A':'M1A2',i?'Clipped steel shoes and polished raised ribs':'Separate matte rubber and polished connectors');
 }
 disposeModel(m);
}
writeFileSync(process.env.PROOF??'/tmp/steel-v29-proof.jpg',sheet.toBuffer('image/jpeg',94));
console.log({unarmedLocalVessels:WORKBOATS.length,soloSailingCases:12,distinctShipVolumes:fingerprints.size,tanks:TANKS.length,cycles});
