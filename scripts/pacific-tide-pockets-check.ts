import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld,Surf,type World} from '../src/shared/world';
import {PRESETS} from '../src/client/settings';
import {Environment3D} from '../src/client/render/env';
import {Reserve,nearLot} from '../src/client/street/grid';
import {dressTidePockets,TIDE_LIMIT,TIDE_POCKETS} from '../src/client/render/pacificTidePockets';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const hash=(a:ArrayBufferView)=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const state=(w:World)=>[hash(w.heights),hash(w.surf),JSON.stringify([w.roads,w.bridges,w.buildings,w.piers,w.airfields,w.tunnels,w.spawns,w.service])];
for(const local of [true,false]){
 const w=buildWorld(MAPS[0],local),snap=state(w),reserve=new Reserve(w);
 const probe=()=>Array.from({length:441},(_,i)=>w.vehicleGroundAt(-1300+(i%21)*2,-2877+Math.floor(i/21)*1.6));
 const heights=probe();
 for(const low of [false,true]){
  const env=new Environment3D(w,low?PRESETS.low:PRESETS.medium,false,local?w:undefined);
  const m=env.group.getObjectByName(TIDE_POCKETS) as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
  assert(m?.isMesh);
  const g=m.geometry,p=g.attributes.position,n=g.attributes.normal,c=g.attributes.color,I=g.index!;
  assert.equal(I.count/3,low?450:870);assert(m.userData.diskRows.length===3&&m.frustumCulled&&!m.castShadow);
  const repeat=dressTidePockets(w,low)!;assert.equal(hash(repeat.geometry.attributes.position.array),hash(p.array));
  let buried=0,above=0,valid=0;
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),z=p.getZ(j),y=p.getY(j),h=w.heightAt(x,z);
   assert(Number.isFinite(x+y+z)&&w.surfAt(x,z)===Surf.Sand&&!reserve.paved(x,z,8)&&!w.pierAt(x,z,8)&&!w.buildings.some(b=>nearLot(b,x,z,7)));
   if(y<h-.06)buried++;if(y>h+.04)above++;
  }
  for(let j=0;j<I.count;j+=3){
   const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(p,I.getX(j+k)));
   assert(v[1].sub(v[0]).cross(v[2].sub(v[0])).lengthSq()>1e-11);valid++;
  }
  for(const h of m.userData.diskRows){for(let j=h.start;j<h.end;j++){assert(Math.abs(p.getY(j)-h.y)<2e-6);assert(n.getY(j)>.99);}}
  assert(buried>=25&&above>=100);
  const tile=env.tiles.filter(t=>t.obj===m);assert.equal(tile.length,1);assert.equal(tile[0].maxDistance,TIDE_LIMIT);
  const center=g.boundingSphere!.center;
  env.update(0,center.clone().add(new T.Vector3(0,5,0)));assert(m.visible);
  env.update(1,center.clone().add(new T.Vector3(0,240,-100)));assert.equal(m.visible,false);
  assert.deepEqual(probe(),heights);assert.deepEqual(state(w),snap);
  if(local&&!low&&process.env.POCKET_WITNESS){
   const B:any[]=[],S:any[]=[],cam=[[[-1288,7,-2882],[-1279,1.5,-2864]],[[-1272,4.9,-2876],[-1280,1.4,-2863]]];
   for(let x=-1340;x<-1210;x+=2)for(let z=-2920;z<-2810;z+=2){
    const q=[[x,z],[x+2,z],[x+2,z+2],[x,z+2]].map(([x,z])=>[x,w.heightAt(x,z),z]);
    const noise=.96+.04*Math.sin(x*.21+z*.43);
    for(const ids of [[0,1,2],[2,3,0]])B.push([...ids.map(k=>q[k]),...([207,191,157].map(c=>c*noise))]);
    if(Math.min(...q.map(v=>v[1]))<.02){
      const Q=q.map(v=>[v[0],0,v[2]]);
      for(const ids of [[0,1,2],[2,3,0]])B.push([...ids.map(k=>Q[k]),52,125,133]);
    }
   }
   for(let j=0;j<I.count;j+=3){
    const ids=[0,1,2].map(k=>I.getX(j+k));const v=ids.map(i=>[p.getX(i),p.getY(i),p.getZ(i)]);
    const tint=new T.Color(0,0,0);
    for(let k of ids)tint.add(new T.Color(c.getX(k),c.getY(k),c.getZ(k)));
    tint.multiplyScalar((.79+.21*Math.max(0,n.getY(ids[0])))/3).convertLinearToSRGB();
    S.push([...v,...[tint.r,tint.g,tint.b].map(p=>p*255)]);
   }
   writeFileSync(process.env.POCKET_WITNESS,JSON.stringify({cam,B,S}));
  }
  console.log(JSON.stringify({local,low,pools:3,triangles:valid,batches:1,far:0,contacts:heights.length,buried,above}));
  repeat.geometry.dispose();repeat.material.dispose();env.dispose();
 }
}
for(const d of MAPS.slice(1))assert.equal(dressTidePockets(buildWorld(d,true)),null);
