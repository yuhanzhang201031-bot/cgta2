import assert from 'node:assert/strict';
import * as T from 'three';
import {createHash} from 'node:crypto';
import {buildWorld,type World} from '../src/shared/world';
import {MAPS} from '../src/shared/maps';
import {roadJoins,roadRibbon} from '../src/shared/roadmesh';
import {metroRampRail} from '../src/client/render/metroRampRail';

function snapshot(w:World){
  const mapHash=[w.heights,w.surf].map(a=>createHash('sha256').update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength)).digest('hex'));
  const r=w.roads.filter(r=>r.deck||r.pts.some(([x,z])=>x===2650&&z===-1500));
  const j=roadJoins(w);
  return [mapHash,JSON.stringify(w.roads),JSON.stringify(w.bridges),JSON.stringify(r.map(e=>roadRibbon(w,e,j.get(e))))];
}

for(const def of MAPS)for(const decoration of [false,true]){
  const w=buildWorld(def,decoration);
  if(def.id!=='metro'){
    for(const b of w.bridges)assert.equal(metroRampRail(w,b),undefined);
    continue;
  }
  const b=w.bridges[0],L=Math.hypot(b.x2-b.x1,b.z2-b.z1),
    fx=(b.x2-b.x1)/L,fz=(b.z2-b.z1)/L;
  const sample=(x:number,a:number,contact=true)=>{
    const X=b.x1+a*fx+x*fz,Z=b.z1+a*fz-x*fx;
    return contact?w.vehicleGroundAt(X,Z):new T.Vector3(X,0,Z);
  };
  const ride=()=>[-8,-6,-4,0,4,6,8].flatMap(x=>Array.from({length:801},(_,i)=>sample(x,-100+i*.25)));
  const old=snapshot(w),contact=ride(),g=metroRampRail(w,b);assert(g);
  const p=g.attributes.position, n=g.attributes.normal;
  let min=Infinity,max=0,origin=0,minBottom=Infinity;
  for(let i=0;i<p.count;i++){
    const dx=p.getX(i)-b.x1,dz=p.getZ(i)-b.z1,a=dx*fx+dz*fz,x=dx*fz-dz*fx;
    min=Math.min(min,Math.abs(x));max=Math.max(max,Math.abs(a));
    assert(a<=.001);assert(Math.abs(Math.hypot(n.getX(i),n.getY(i),n.getZ(i))-1)<1e-5);
    minBottom=Math.min(minBottom,p.getY(i)-w.heightAt(p.getX(i),p.getZ(i)));
    if(Math.abs(a)<.001){origin++;assert(Math.abs(Math.abs(x)-(b.width/2+.6))<.28);}
  }
  // A plain four-colour extrusion used to cover the entire concrete toe.
  // Inspect each actual road-facing side separately. Exclude steel and reflectors.
  const colors=g.attributes.color;
  for(const side of [-1,1]){
    const tones=new Set<string>();
    for(let i=0;i<p.count;i++){
      const X=p.getX(i),Z=p.getZ(i),h=p.getY(i)-w.heightAt(X,Z);
      const dx=X-b.x1,dz=Z-b.z1,dist=-(dx*fx+dz*fz),x=(dx*fz-dz*fx)*side;
      if(dist>5&&dist<21&&x>b.width/2+.25&&x<b.width/2+.6&&h>.015&&h<.35)
        tones.add([colors.getX(i),colors.getY(i),colors.getZ(i)].map(c=>Math.round(c*255)).join());
    }
    assert(tones.size>=16,'road-facing concrete should have local joint and runoff variation');
  }
  assert(p.count/3<=2250,'retain a small one-batch ramp art budget');
  assert(min>b.width/2+.32&&max<=55.001&&origin>20);
  assert(minBottom>=-.15&&minBottom<.001);
  assert.deepEqual(snapshot(w),old);assert.deepEqual(ride(),contact);
  // Centre-lane checks point through actual renderer mesh heights, not just stored widths.
  const r=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}));
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));r.updateMatrixWorld();
  for(const offset of [-8.95,-8,0,8,8.95])for(let d=-55;d<=0;d+=.25){
    ray.ray.origin.copy(sample(offset,d,false) as T.Vector3);ray.ray.origin.y=200;
    assert.equal(ray.intersectObject(r).length,0);
  }
  for(const s of [-1,1]){
    for(const d of [-2,-12,-25,-39]){
      const v=sample(s*(b.width/2+.60+.85*T.MathUtils.smoothstep(-d,27,55)),d,false) as T.Vector3;
      ray.ray.origin.copy(v);ray.ray.origin.y=200;
      assert(ray.intersectObject(r).length>0);
    }
  }
  r.material.dispose();g.dispose();
  console.log({map:w.def.id,decoration,span:+L.toFixed(1),length:+max.toFixed(1),batches:1,triangles:p.count/3,
    minimumLaneClearance:+(min-b.width/2).toFixed(3),unchangedContact:contact.length,unobstructedLaneRays:5*221});
}
