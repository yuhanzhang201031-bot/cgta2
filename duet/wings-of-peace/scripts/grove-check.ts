/** Real game art entry point. Node needs @napi-rs/canvas, as in district-check. */
import {strict as assert} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {Environment3D} from '../src/client/render/env';
import {saplings} from '../src/client/render/grove';
import {PRESETS, type Preset} from '../src/client/settings';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {crown} from '../src/client/street/grid';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const triangles=(g:T.BufferGeometry)=>g.index!.count/3;
for(const band of ['far','mid','close'] as const){
  const geos=saplings(band,0x315923);
  console.log(band,geos.map(triangles));
  for(const [type,g] of geos.entries()){
    const p=g.attributes.position;
    assert(triangles(g)<={far:32,mid:435,close:2700}[band]);
    assert(g.index!.array.every(j=>j<p.count));
    for(const a of Object.values(g.attributes))assert(a.count===p.count&&a.array.every(Number.isFinite));
    let min=Infinity;
    for(let i=0;i<p.count;i++){
      const y=p.getY(i);
      min=Math.min(min,y);
      const r=Math.hypot(p.getX(i),p.getZ(i));
      // Worst-case static lean and wind excursion; street clearances use original scale.
      const tilt=(type===5?.009:.021)*Math.SQRT2*1.10;
      const projected=r+Math.abs(y)*tilt+Math.max(y-1.5,0)*.018*Math.SQRT2;
      assert(projected*1.6<crown(1.6,type),g.name+' margin '+(crown(1.6,type)-projected*1.6));
    }
    assert(min<.12,g.name+' above ground');
  }
}
const touched=new Set<string>();
let peak=0, visits=0, checked=0;
for(const def of MAPS)for(const preset of Object.keys(PRESETS) as Preset[]){
  const w=buildWorld(def,true), host=buildWorld(def,false);
  const env=new Environment3D(w,{preset,...PRESETS[preset]},false,host);
  const expected=env.treeBuckets.reduce((n,b)=>n+b.n,0);
  const read=(a:ArrayLike<number>,o:number)=>[a[o+12],a[o+13],a[o+14]].join('/');
  const where=new Set<string>();
  for(const b of env.treeBuckets)for(let i=0;i<b.n;i++)where.add(read(b.mats,16*i));
  assert.equal(expected,where.size);
  // Step between species, the mid/far bands, and outside the map. Exercise
  // repeated sorting where camera and tree share the same tile and height.
  const samples=new Map<string,T.Vector3>();
  for(const b of env.treeBuckets)if(!samples.has(b.close.name))samples.set(b.close.name,new T.Vector3().fromArray(b.pos));
  let maxClose=0;
  for(const pt of samples.values()){
    for(const [j,offset] of [0,70,230,710,2000,50000,0].entries()){
      const camera=pt.clone().add(new T.Vector3(offset,3,5));
      const shade={focus:camera,dir:new T.Vector3(.37,.8,.31).normalize(),half:150};
      env.update(++visits,camera,j===2?2:1,j%2?undefined:shade);
      const seen=new Set<string>();
      const visit=(ob:T.InstancedMesh)=>{
        assert(ob.count<=ob.instanceMatrix.count);
        assert.equal(ob.visible,ob.count>0);
        for(let i=0;i<ob.count;i++){
          const key=read(ob.instanceMatrix.array,i*16);
          assert(where.has(key)&&!seen.has(key),ob.geometry.name+' duplicated or displaced '+key);
          seen.add(key);checked++;
        }
      };
      for(const b of env.treeBuckets){
        visit(b.hi);
        if(b.cast)visit(b.cast);
      }
      for(const f of env.treeFar)visit(f.mesh);
      let count=0;
      const selected=new Map<T.InstancedMesh,number[]>();
      for(const obj of env.treeClose){
        visit(obj);
        if(!obj.count)continue;
        const ranks:number[]=[];
        const coords=obj.instanceMatrix.array;
        for(let i=0;i<obj.count;i++)ranks.push(new T.Vector3().fromArray(coords,i*16+12).distanceToSquared(camera));
        selected.set(obj,ranks.sort((a,b)=>a-b));
        touched.add(obj.name);
        assert(obj.boundingSphere?.radius&&Number.isFinite(obj.boundingSphere.radius));
        count+=obj.count;
      }
      for(const [batch,ranks] of selected){
        const obj=env.treeClose.find(b=>b===batch)!;
        const ordered=obj.distances.slice().sort((a,b)=>a-b).slice(0,obj.instanceMatrix.count);
        assert.deepEqual(ranks,ordered,'foreground budget must prefer the nearest trees');
      }
      const expectedVisible=env.treeBuckets.reduce((acc,b)=>acc+(b.mode===0?0:b.n),0);
      assert.equal(seen.size,expectedVisible,'missing instances');
      if(!offset)assert(count>0);
      if(offset===50000)assert.equal(seen.size,0);
      maxClose=Math.max(maxClose,count);
    }
  }
  peak=Math.max(peak,maxClose);
  console.log(def.id,preset,'trees',expected,'max foreground',maxClose);
  env.dispose();
}
assert.equal(touched.size,6);
console.log({peak,visits,checked,seen:[...touched]});
