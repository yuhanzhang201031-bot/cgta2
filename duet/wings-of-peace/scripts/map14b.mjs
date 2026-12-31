// node --import tsx scripts/map14b.mjs [original Game]
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import * as T from 'three';
import {MAPS} from '../src/shared/maps.ts';
import {buildWorld} from '../src/shared/world.ts';
import {RNG} from '../src/shared/noise.ts';
import {Blocks} from '../src/client/street/blocks.ts';
const baseline=!!process.argv[2];
const {Environment3D}=await import(pathToFileURL(resolve(process.argv[2]||'.','src/client/render/env.ts')));
const mat=new T.MeshBasicMaterial();
for(const def of MAPS){
  const w=buildWorld(def,true),sites=w.buildings.filter(b=>b.type==='factory');
  assert.equal(sites.length,['metro','desert'].includes(def.id)?5:0);
  if(!sites.length)continue;
  const saved=JSON.stringify(w.buildings);
  for(const effects of ['low','medium']){
    const stats={map:def.id,effects,sites:sites.length,pitches:0,top:0,side:0,light:0,triangles:0,restore:0};
    const blocks=new Blocks(w,undefined,new T.Group(),{},true);
    for(const b of sites){
      const parts=[],n=Math.floor(b.d/10),pitch=b.d/n;
      let jitterCount=0;
      Environment3D.prototype.building.call({w,gfx:{effects}},b,(_,k,g,color,j=.06)=>{
        if(j)jitterCount++;
        for(const attr of Object.values(g.attributes))assert(attr.array.every(Number.isFinite));
        if(k==='roof'&&!baseline)assert(g.attributes.uv.array.some(x=>x>1));
        const count=g.index?.count??g.attributes.position.count;
        stats.triangles+=count/3;
        if(k==='roof'||(k==='metal'&&!g.index))parts.push(new T.Mesh(g,mat));
        blocks.tag(g,b);
        const merged=g.index?g.toNonIndexed():g.clone();
        const attr=merged.attributes.position;
        merged.setAttribute('color',new T.BufferAttribute(new Float32Array(count*3),3));
        blocks.tile(merged,[g]);
        const original=attr.array.slice();
        blocks.hideOriginal(b);
        for(let i=0;i<attr.count;i++)assert(Math.abs(attr.getX(i)-b.x)<.001&&Math.abs(attr.getY(i)-b.y)<.001&&Math.abs(attr.getZ(i)-b.z)<.001);
        blocks.reset();
        assert.deepEqual(attr.array,original);
        stats.restore++;
      },new RNG(17));
      assert.equal(jitterCount,n+3);
      for(let i=0;i<n;i++){
        const z=b.d*((i+1)/n-.5),y=b.h;
        stats.pitches++;
        const probe=(p,d,expected)=>new T.Raycaster(new T.Vector3(...p),new T.Vector3(...d)).intersectObjects(parts,false).some(hit=>Math.abs(hit.distance-expected)<.0005);
        if(probe([.21,y+10,z-.4*pitch],[0,-1,0],7.6))stats.top++;
        for(const sign of [-1,1])if(probe([sign*(b.w/2+1),y+1,z-.4*pitch],[-sign,0,0],1))stats.side++;
        if(probe([.6,y+2,z+1],[0,0,-1],1))stats.light++;
      }
      for(const m of parts)m.geometry.dispose();
    }
    assert.equal(stats.top,baseline?0:stats.pitches);
    assert.equal(stats.side,baseline?0:2*stats.pitches);
    assert.equal(stats.light,baseline?0:stats.pitches);
    assert(stats.triangles/sites.length<1150);
    assert.equal(saved,JSON.stringify(w.buildings));
    console.log(JSON.stringify(stats));
  }
}
