// Regression for the existing unarmed Slate training vehicle, never a live GPU benchmark.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import * as T from 'three';
import {GroundRange} from '../src/client/groundRange';
import {GroundState,noFootInput} from '../src/client/groundState';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const range=new GroundRange(), state=new GroundState();state.begin();
const roll=range.tank.root.getObjectByName('Slate | civilian cab rolled rain cover') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
assert(roll?.isMesh&&roll.material.vertexColors,'Slate must carry the finished material');
const position=roll.geometry.getAttribute('position'), count=roll.geometry.index!.count/3;
assert(position.count>500&&count<=1800);assert.equal(position.count,roll.geometry.getAttribute('color').count);
assert(Array.from(position.array).every(Number.isFinite));
const ids=(root:T.Object3D)=>{const v:string[]=[];root.traverseVisible(x=>{if((x as T.Mesh).isMesh)v.push(x.uuid)});return v;};
const parked=(distance:number)=>{state.foot.x=state.rides.tank.x;state.foot.z=state.rides.tank.z+distance;range.update(state,0);return ids(range.tank.root);};
assert(!parked(72.1).includes(roll.uuid));assert(parked(71.99).includes(roll.uuid));assert(!parked(115).includes(roll.uuid));
const profiles=[];
for(const hz of [30,60,120]){
 const s=new GroundState();s.begin();s.active='tank';const p0=s.rides.tank.z;
 for(let i=0;i<hz*2;i++){s.step({...noFootInput,forward:1},1/hz);range.update(s,1/hz);}
 assert(roll.visible&&Math.abs(s.rides.tank.z-p0)>1);profiles.push({hz,visibleDriving:true});
}
range.dispose();console.log(JSON.stringify({vertices:position.count,triangles:count,extraFarDraws:0,profiles,note:'software scene visibility, not device FPS'}));
