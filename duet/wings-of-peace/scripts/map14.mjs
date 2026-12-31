// node --import tsx scripts/map14.mjs [--baseline]
import assert from 'node:assert/strict';
import {Vector3,Raycaster,Mesh,MeshBasicMaterial} from 'three';
import {Environment3D} from '../src/client/render/env.ts';
import {pacificFreightSites, freightWarehouseFront} from '../src/client/render/pacificFreight.ts';
import {buildWorld} from '../src/shared/world.ts';
import {MAPS} from '../src/shared/maps.ts';
import {RNG} from '../src/shared/noise.ts';
const before=process.argv.includes('--baseline');
const material=new MeshBasicMaterial();
for(const def of MAPS) {
  const w=buildWorld(def,true);
  const source=JSON.stringify(w.buildings);
  const sites=pacificFreightSites(w);
  assert.equal(sites.length,def.id==='pacific'?4:0);
  const checks={id:def.id,roofs:0,visibleFromAbove:0,freight:[],tiers:[]};
  const fake={w};
  for(const b of w.buildings){
    if(!['house','shed','chalet','warehouse','church'].includes(b.type))continue;
    Environment3D.prototype.building.call(fake,b,(_,k,g)=>{
      if(k==='roof' && g.attributes.position.count===18){
        checks.roofs++;
        const m=new Mesh(g,material);
        const ray=new Raycaster(new Vector3(.1,b.h+100,.1),new Vector3(0,-1,0));
        if(ray.intersectObject(m,false).length) checks.visibleFromAbove++;
        const n=g.attributes.normal, p=g.attributes.position;
        for(let i=0;i<n.count;i++){
          const normal=new Vector3().fromBufferAttribute(n,i);
          const point=new Vector3().fromBufferAttribute(p,i);
          assert.ok((i<12?normal.y:normal.dot(point))*(before?-1:1)>0);
        }
      }
      g.dispose();
    },new RNG(17));
  }
  assert.equal(checks.visibleFromAbove,before?0:checks.roofs);
  for(const [serial,b] of sites.entries()){
    const g=freightWarehouseFront(w,b,serial);
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite));
    assert.ok(g.index.array.every(i=>i<g.attributes.position.count));
    g.computeBoundingBox();
    const {min,max}=g.boundingBox;
    assert.ok(min.x>=b.x-35.41 && max.x<=b.x+35.41);
    assert.ok(min.z>=b.z-21.8 && max.z<=b.z+20.52);
    assert.ok(min.y>b.y && max.y<=b.y+b.h+4.92);
    if(!before)assert.ok(max.y>b.y+b.h+4.8);
    assert.ok(g.index.count/3<2600);
    checks.freight.push({x:b.x,triangles:g.index.count/3});
    g.dispose();
  }
  for(const effects of ['low','high']){
    const tiles=[];
    Environment3D.prototype.buildFreightFronts.call({w,gfx:{effects},tiles,mat:m=>m,group:{add(){}}});
    assert.equal(tiles.length,effects==='low'?0:sites.length);
    checks.tiers.push([effects,tiles.length]);
    for(const {obj} of tiles){obj.geometry.dispose();obj.material.dispose()}
  }
  assert.equal(JSON.stringify(w.buildings),source);
  console.log(JSON.stringify(checks));
}
material.dispose();
