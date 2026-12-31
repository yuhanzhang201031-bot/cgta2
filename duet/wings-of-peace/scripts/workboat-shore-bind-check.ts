import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as THREE from 'three';
import {WORKBOATS,offlineHull} from '../src/shared/fleet';
import {VEHICLES} from '../src/shared/vehicles';
import {LocalTransport} from '../src/client/net';
import {sanitizeOpts} from '../src/shared/room';
import {HALF} from '../src/shared/world';
import {Wakes} from '../src/client/render/water';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{createElement:()=>createCanvas(1,1)}});
const tex=new THREE.DataTexture();
let disposed=0;
tex.addEventListener('dispose',()=>disposed++);
let cases=0;
for(const [n,boat] of WORKBOATS.entries()){
  assert(offlineHull(boat.id)&&VEHICLES[boat.id].weapons.length===0);
  const room=new LocalTransport(sanitizeOpts({map:'pacific',mode:'naval',bots:false,teamSize:1}),'QA');
  await new Promise(r=>setTimeout(r,12));
  room.close();
  const p=room.room.match.players.get(room.pid)!;
  room.send({t:'spawn',vid:boat.id,loadout:0,at:'naval'});
  assert.equal(p.ent?.def.id,boat.id);
  for(const quality of ['low','medium','high'] as const) {
    const candidate=new Wakes(tex), base=new Wakes();
    candidate.setQuality(quality);base.setQuality(quality);
    for(let j=0;j<210;j++)for(const w of [base,candidate]){
      w.track(1,10, 9*j/60,.16,9,boat.form.B,boat.form.L,true);
      w.track(2,-50, 9*j/60,.16,9,boat.form.B,boat.form.L,false);
      w.update(1/60);
    }
    const craft=candidate.trails.get(1)!, usual=candidate.trails.get(2)!;
    assert.equal(candidate.group.children.length,base.group.children.length);
    const material=craft.mesh.material as THREE.MeshBasicMaterial;
    assert.notEqual(material,candidate.mat);
    assert.equal(usual.mesh.material,candidate.mat);
    assert.equal(material.map,candidate.mat.map);
    assert.equal(material.map!.offset.y,base.mat.map!.offset.y);
    const shader={uniforms:{},vertexShader:THREE.ShaderLib.basic.vertexShader,fragmentShader:THREE.ShaderLib.basic.fragmentShader} as Parameters<typeof material.onBeforeCompile>[0];
    material.onBeforeCompile(shader,null!);
    assert.equal(shader.uniforms.heightTex.value,tex);
    assert.equal(shader.uniforms.worldHalf.value,HALF);
    assert(shader.fragmentShader.includes('coastFloor(wakeWorldXZ)')&&shader.fragmentShader.includes('smoothstep(.18,2.35'));
    for(const [id,t] of candidate.trails){
      const old=base.trails.get(id)!;
      assert.deepEqual(t.geo.drawRange,old.geo.drawRange);
      assert.deepEqual(t.geo.index!.array,old.geo.index!.array);
      for(const key of ['position','uv','color']) assert.deepEqual(t.geo.attributes[key].array,old.geo.attributes[key].array);
    }
    candidate.dispose();base.dispose();
    ++cases;
  }
  console.log('solo selectable',n,boat.id);
}
assert.equal(disposed,0,'the Water renderer still owns the shared height texture');
console.log({wakeGeometryIdentical:cases,realLocalSpawnIds:WORKBOATS.length,extraMeshCount:0,sharedTextureNotDisposed:disposed===0});
