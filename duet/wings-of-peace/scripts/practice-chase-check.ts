import {strict as A} from 'node:assert';
import {Vector3} from 'three';
import {ChaseClearance,trimAirCamera} from '../src/client/airViewArt';
const focus=new Vector3(1,22,0), ideal=new Vector3(1,28,-70);
const clear={groundAt:()=>0};
const blocks={groundAt:()=>0,pointInBuilding:(_:number,y:number,z:number)=>y<37&&z<-20&&z>-31};
const cache=new ChaseClearance();
const pose=(w=clear,dt=1/60)=>trimAirCamera(ideal.clone(),focus,w,cache,dt);
A.equal(pose().z,ideal.z);
const blocked=pose(blocks);
A(blocked.z>-20&&blocked.z<0);
let last=blocked.z;
for(let i=0;i<150;i++){
 const p=pose();
 A(p.z<last&&p.z>=ideal.z);last=p.z;
}
A(Math.abs(last-ideal.z)<.01);
A.equal(pose(blocks).z,blocked.z,'second obstruction clamps in one frame');
cache.reset();
A.equal(pose().z,ideal.z,'switch plane / checkpoint releases state');
console.log('Chase camera: immediate collision clearance, eased return, clean reassignment.');
