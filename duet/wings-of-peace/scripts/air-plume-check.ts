// Render-only regression checks, using both preview and match factories.
// Same optional Node canvas dependency as scripts/air-art-check.ts.
import { strict as assert } from 'node:assert';
import { createRequire } from 'node:module';
import * as THREE from 'three';
import { studyBase, studyJets, studySkin } from '../src/client/render/airStudyMesh';
import { createModel, disposeModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
let match=0, moving=0, quads=0, round=0, flat=0, closed=0;
const rest={cp:0,cr:0,cy:0,thr:0,ab:false,gear:true,ground:true,speed:0,stall:50,t:0,haze:true};
let sidePaint=0;
for (const id of studyJets) {
  const m=createModel(studyBase(id),studySkin(id),true,false);
  const idle=createModel(studyBase(id),studySkin(id),false,false);
  if(id==='av8b'||id==='yak38'){
    const count=id==='av8b'?4:2;
    assert.equal(m.flames.length,count,id);
    assert.equal(m.hazes.length,count,id);
    assert.equal(m.flameMats.length,1);
    assert.notEqual(m.flameMats[0],idle.flameMats[0]);
    for(const on of [false,true,false]){
      for(let j=0;j<45;j++)animateAir(m,{...rest,engineOn:on,thr:on?1:0,ab:true,t:j/60},1/60);
      assert.equal(m.flameMats[0].uniforms.uAB.value,0);
      for(const [i,f] of m.flames.entries()){
        const h=m.hazes[i],brush=f.children[0] as THREE.Mesh;
        assert.equal(f.visible,on,id);
        assert.equal(idle.flames[i].visible,false);
        assert(!f.userData.paintAnchor);
        assert(f.position.equals(h.position)&&f.quaternion.equals(h.quaternion));
        assert.equal(brush.material,m.flameMats[0]);
        assert.equal(brush.geometry,(idle.flames[i].children[0] as THREE.Mesh).geometry);
      }
    }
    disposeModel(m);disposeModel(idle);sidePaint++;continue;
  }
  if(['horizon','heron','b2','b21'].includes(id)){
    // Four closed silhouettes / prop studies have no managed plume paint.
    for(const variant of [m,idle]){
      assert.equal(variant.flames.length,0,id);
      assert.equal(variant.flameMats.length,0,id);
      assert.equal(variant.hazes.length,0,id);
      assert.equal(variant.fans.length,id==='horizon'||id==='heron'?4:0,id);
      disposeModel(variant);
    }
    closed++;
    continue;
  }
  assert(m.flames.length && m.flames.length===m.hazes.length,id);
  assert.equal(m.flameMats.length,1);
  assert.notEqual(m.flameMats[0],idle.flameMats[0]);
  const dry = new Map<THREE.Object3D,number>();
  for (const f of m.flames) assert(!f.visible,id+' unseen until first visual update');
  for (const [index,input] of [rest,
    {...rest,ground:false,thr:1,speed:150},
    {...rest,ground:false,thr:1,speed:210,cp:1,cy:-1,ab:true},
    {...rest,ground:false,thr:1,speed:210,cp:-1,cy:1,ab:true,haze:false},
    {...rest,cp:1,cy:1,ab:true}, // stale boost flag after stopping
  ].entries()) {
    for (let j=0;j<40;j++) animateAir(m,{...input,t:index+j/60},1/60);
    const boosted=!['h6k','h6n','meteorf8','manta'].includes(id)&&input.ab&&!input.ground;
    assert.equal(m.flameMats[0].uniforms.uAB.value,boosted?1:0);
    assert.equal(idle.flameMats[0].uniforms.uAB.value,0);
    assert.equal(idle.flameMats[0].uniforms.uRingFront.value,0);
    if (!boosted || index===3) assert.equal(m.flameMats[0].uniforms.uRingFront.value,boosted?1:0);
    m.root.updateMatrixWorld(true);
    for (const [i,{kind,o}] of m.noz.entries()) {
      if (kind==='flapU' || kind==='flapL') {
        const gap=(o.rotation.x-m.anim.vec2d)*(kind==='flapU'?1:-1);
        if(index===1) dry.set(o,gap);
        if(index===2 && boosted) {assert(gap-dry.get(o)!>.25); flat++;}
        continue;
      }
      if(index!==1 && index!==2) continue;
      const mesh=o.children[0] as THREE.Mesh, other=idle.noz[i].o.children[0] as THREE.Mesh;
      assert.equal(mesh.geometry,other.geometry);
      assert.equal(other.morphTargetInfluences![0],0);
      assert(o.scale.equals(new THREE.Vector3(1,1,1)));
      const pos=mesh.geometry.attributes.position, tip=mesh.geometry.boundingBox!.min.z;
      const point=new THREE.Vector3();
      let reach=0;
      for(let k=0;k<pos.count;k++){
        mesh.getVertexPosition(k,point);
        assert.equal(point.z,pos.getZ(k));
        if(point.z>=tip*.25) assert(point.equals(new THREE.Vector3().fromBufferAttribute(pos,k)),id+' seam');
        if(point.z===tip) reach=Math.max(reach,Math.hypot(point.x,point.y));
      }
      assert(reach>0);
      if(index===1) dry.set(o,reach);
      if(index===2 && boosted) {assert(Math.abs(reach/dry.get(o)!-1.20)<1e-5,id+' trim'); round++;}
    }
    for (const [i,f] of m.flames.entries()) {
      const h=m.hazes[i];
      assert.equal(f.visible,!input.ground);
      assert.equal(h.visible,!input.ground && input.haze);
      const mesh=f.children[0] as THREE.Mesh;
      const g=mesh.geometry;
      const ref=idle.flames[i].children[0] as THREE.Mesh;
      assert.equal(g,ref.geometry);
      assert.notEqual(mesh.material,ref.material);
      assert(f.matrixWorld.elements.every(Number.isFinite));
      const attrs=g.attributes.aP;
      if (!index) {
        let diamonds=0;
        for(let k=0;k<attrs.count;k+=4) if(attrs.getZ(k)===1) diamonds++;
        assert.equal(diamonds,6);
        assert(g.index && g.index.count/6<=62);
        quads+=g.index!.count/6;
      }
      if (!f.userData.paintAnchor) { assert(f.rotation.x===0);continue; }
      if (!index) moving++;
      const anchor=f.userData.paintAnchor;
      assert(h.quaternion.equals(f.quaternion));
      assert(h.position.equals(f.position));
      const start=new THREE.Vector3(0,0,-anchor.inset).applyQuaternion(f.quaternion);
      start.add(new THREE.Vector3(anchor.x,anchor.y,anchor.z));
      assert(start.distanceTo(f.position)<1e-7,id+' detached flame');
      if(input.ground) assert(f.rotation.x===0);
      if(!boosted)continue;
      assert(f.rotation.x*input.cp<-.12);
      if(f.userData.vec2d){
        const pair=m.noz.filter(n=>n.kind==='flapU'||n.kind==='flapL').slice(i*2,i*2+2);
        assert.equal(pair.length,2);
        const mean=(pair[0].o.rotation.x+pair[1].o.rotation.x)*.5;
        assert(Math.abs(mean-f.rotation.x)<1e-6);
      } else {
        const collar=m.noz.filter(n=>n.kind==='tvc')[i].o;
        assert(f.quaternion.angleTo(collar.quaternion)<1e-6);
        assert(f.rotation.y*input.cy>.09);
      }
    }
  }
  assert(m.glowMats.every(g=>g.emissiveIntensity===0));
  match++;
  disposeModel(m); disposeModel(idle);
}
assert(round && flat);
assert.equal(match+closed+sidePaint,studyJets.length);assert.equal(closed,4);assert.equal(sidePaint,2);
console.log(JSON.stringify({match,states:match*5,closed,sidePaint,moving,quads,round,flat}));
