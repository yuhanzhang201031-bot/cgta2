import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {Quaternion} from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {animateAir} from '../src/client/render/airanim';
import {poseTrainerNozzleArt} from '../src/client/render/trainerNozzleArt';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const route=readFileSync(new URL('../src/client/flightPractice.ts',import.meta.url),'utf8');
assert(route.indexOf('animateAir(plane,')>=0 && route.indexOf('poseTrainerNozzleArt(now.plane.id,plane,s.cp,s.cy,!s.crashed&&!this.setupOpen)')>route.indexOf('animateAir(plane,'));
const baseline=process.argv.includes('--baseline');
const m=createModel('kestrel','factory',true,false),f=m.flames[0],h=m.hazes[0],ring=m.noz.find(n=>n.kind==='cd')!.o;
const p0=f.position.clone(),offset=p0.clone().sub(ring.position),root=m.root.quaternion.clone();
let peakGap=0,peakAngle=0,effects=0,frames=0;
for(const fps of [30,60,120]){
  for(let i=0;i<fps*4;i++){
    const t=i/fps, pitch=Math.sin(t*3.1),yaw=Math.sin(t*2.2), active=i%43!==0;
    animateAir(m,{cp:pitch,cr:0,cy:yaw,thr:.9,ab:true,gear:false,ground:false,speed:0,stall:1,t,haze:true},1/fps);
    const visible=f.visible,scale=f.scale.clone();
    poseTrainerNozzleArt('kestrel',m,pitch,yaw,active); m.root.updateMatrixWorld(true);
    assert.equal(f.visible,visible);assert(f.scale.equals(scale));assert(m.root.quaternion.equals(root));
    const expect=offset.clone().applyQuaternion(ring.quaternion).add(ring.position);
    const gap=f.position.distanceTo(expect),angle=f.quaternion.angleTo(ring.quaternion);
    peakGap=Math.max(peakGap,gap);peakAngle=Math.max(peakAngle,angle);effects+=Number(f.visible);frames++;
    if(!baseline){assert(gap<1e-8);assert(angle<1e-7);assert(h.position.distanceTo(f.position)<1e-8);assert(h.quaternion.angleTo(f.quaternion)<1e-7);}
    if(!active){assert(f.position.distanceTo(p0)<1e-8);assert(f.quaternion.angleTo(new Quaternion())<1e-7);}
  }
}
assert(effects>0);
if(baseline)assert(peakGap>.2&&peakAngle>.3,'baseline should show the detached trail');
poseTrainerNozzleArt('kestrel',m,NaN,Infinity,true);assert(f.position.distanceTo(p0)<1e-8);
const other=createModel('horizon','factory',true,false),poses=other.flames.map(i=>[i.position.clone(),i.quaternion.clone()] as const);
assert.equal(poseTrainerNozzleArt('horizon',other,1,1,true),false);
other.flames.forEach((i,j)=>{assert(i.position.equals(poses[j][0]));assert(i.quaternion.equals(poses[j][1]));});
disposeModel(m);disposeModel(other);
console.log(JSON.stringify({baseline,fixtures:frames,visibleFrames:effects,peakTailGap:+peakGap.toFixed(5),peakAngleDifference:+peakAngle.toFixed(5),reset:'OK',other:'unchanged'}));
