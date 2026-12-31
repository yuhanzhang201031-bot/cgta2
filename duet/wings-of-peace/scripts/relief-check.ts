/** NODE_PATH=<directory containing @napi-rs/canvas> node --import tsx scripts/relief-check.ts
 * Check the actual indexed game terrain and local-room map. No WebGL context needed. */
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as T from 'three';
import { MAPS } from '../src/shared/maps';
import { buildWorld, CELL, HALF, GRID } from '../src/shared/world';
import { RNG } from '../src/shared/noise';
import { sanitizeOpts } from '../src/shared/room';
import { LocalTransport } from '../src/client/net';
import { PRESETS } from '../src/client/settings';
import { installSoloRelief } from '../src/client/render/hollows';
import { CH, Terrain } from '../src/client/render/terrain';
import { District } from '../src/client/street/district';
import { VEHICLES } from '../src/shared/vehicles';
import { newInput, newState, settleGround, stepGround } from '../src/shared/physics';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0));
const view={intersectsBox:()=>true} as unknown as T.Frustum;
const rnd=new RNG(776);
for(const def of MAPS){
  const old=buildWorld(def,false);
  installSoloRelief(old); assert.equal(old.relief,undefined,'online must use original geometry');
  installSoloRelief(old,old); assert.equal(old.relief,undefined);
  const net=new LocalTransport(sanitizeOpts({map:def.id,mode:'ground',teamSize:2,bots:false}),'Drive');
  await new Promise(resolve=>setTimeout(resolve,5));net.close();
  const host=net.room.match.w, w=buildWorld(def,true);
  installSoloRelief(w,host);
  assert(w.relief && w.relief.size>=12 && w.relief.size<=20);
  assert.equal(w.relief,host.relief);
  const gfx={...PRESETS.low,preset:'low' as const,viewDistance:50000};
  const mesh=new Terrain(w,gfx), district=new District(w,gfx,host);
  const sites=[...w.relief.values()];
  const depth:number[]=[], drops:number[]=[];
  let maxGap=0,samples=0,roads=0,drives=0;
  for(const road of w.roads)for(const [x,z] of road.pts){
    assert.equal(w.heightAt(x,z),old.heightAt(x,z));roads++;
  }
  for(const p of w.spawns)for(const s of p.ground){
    assert.equal(w.groundAt(s.x,s.z),old.groundAt(s.x,s.z));
    assert(sites.some(t=>Math.hypot((t.ix+.5)*CELL-HALF-s.x,(t.iz+.5)*CELL-HALF-s.z)<140));
  }
  for(const b of w.airfields)for(let i=-.5;i<=.5;i+=.01){
    const x=b.x+i*b.length*Math.sin(b.heading),z=b.z+i*b.length*Math.cos(b.heading);
    assert.equal(w.heightAt(x,z),old.heightAt(x,z));
  }
  if (def.id==='metro') assert(district.traffic.rail,'crossing must survive');
  for(const site of sites){
    const {ix,iz}=site, x=(ix+.5)*CELL-HALF,z=(iz+.5)*CELL-HALF;
    const h=w.heightAt(x,z);
    assert(!district.reserve.paved(x,z,14),'road clear');
    assert(!district.reserve.obstacle(x,z,10),'props clear');
    depth.push(old.heightAt(x,z)-h);assert(depth.at(-1)!>1.15);
    const chunk=mesh.chunks[Math.floor(iz/CH)*(GRID/CH)+Math.floor(ix/CH)];
    // Stream, re-use, stream away and revisit the same patch via normal Terrain.update.
    for(const li of [0,1,2,3,4,0]){
      const range=[0,700,1500,3400,6100][li]+CH*CELL/2;
      mesh.update(new T.Vector3(chunk.center.x+range,chunk.center.y,chunk.center.z),view);
      assert.equal(chunk.level,li);
      for(let sample=0;sample<46;sample++){
        const px=x+(sample?rnd.range(-9.999,9.999):0), pz=z+(sample?rnd.range(-9.999,9.999):0);
        ray.ray.origin.set(px,5000,pz);
        const hits=ray.intersectObject(chunk.mesh,false);
        assert(hits.length>0,'no holes');
        const y=host.vehicleGroundAt(px,pz);
        assert.equal(y,w.groundAt(px,pz),'host contact');
        for(const hit of hits) maxGap=Math.max(maxGap,Math.abs(y-hit.point.y));
        maxGap=Math.max(maxGap,Math.abs(y-mesh.renderedHeightAt(px,pz)));
        assert(maxGap<.0001,'original plane, seam, or mismatched interpolation: '+[maxGap,x,z,px,pz,li]);
        samples++;
      }
    }
    // A short straight pass along two headings. Verify both copies of the
    // map, not just a low vertex at the centre hidden by a flat mesh.
    for(const map of [host,w])for(const yaw of [0,Math.PI/2]){
      const dx=Math.sin(yaw),dz=Math.cos(yaw),actor=VEHICLES.chally2;
      const s=newState(actor,x-dx*12,h+4,z-dz*12,yaw),input=newInput();
      settleGround(s,actor,map);input.throttle=.29;
      let dip=0;
      for(let i=0;i<480;i++){
        stepGround(s,input,actor,1/40,map);
        assert(Number.isFinite(s.y+s.roll+s.pitch));
        dip=Math.max(dip,old.heightAt(s.x,s.z)-s.y);
        if((s.x-x)*dx+(s.z-z)*dz>10)break;
      }
      assert((s.x-x)*dx+(s.z-z)*dz>10,'blocked');
      assert(dip>.06,'vehicle did not descend '+[x,z,yaw,dip]);
      drives++; drops.push(dip);
    }
  }
  const before=new Terrain(old,gfx);
  const at=new T.Vector3(0,50,0);mesh.update(at,view);before.update(at,view);
  assert.equal(mesh.group.children.length,before.group.children.length);
  const triangles=(m:Terrain)=>m.chunks.reduce((s,c)=>s+(c.mesh.geometry.index?.count??0)/3,0);
  const extra=triangles(mesh)-triangles(before);assert(extra>0&&extra<11000);
  const span=(a:number[])=>[+Math.min(...a).toFixed(3),+Math.max(...a).toFixed(3)];
  console.log(def.id,{tiles:sites.length,samples,maxGap,roads,drives,depth:span(depth),vehicleDrop:span(drops),extra});
  before.dispose();mesh.dispose();district.dispose();
}
