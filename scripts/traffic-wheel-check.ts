/** Local CPU checks: actual District and Traffic paths, no WebGL required. */
import {strict as check} from 'node:assert';
import * as T from 'three';
import type {World} from '../src/shared/world';
import {buildWorld} from '../src/shared/world';
import {MAP_BY_ID} from '../src/shared/maps';
import {ROAD_LIFT} from '../src/shared/roadmesh';
import {District} from '../src/client/street/district';
import {Traffic} from '../src/client/street/traffic';
import {carLengths,carWidths} from '../src/client/street/art';
import {wheelRadius} from '../src/client/street/rolling';
import {PRESETS} from '../src/client/settings';
import type {Track,Plans} from '../src/client/street/routes';

const m=new T.Matrix4(),p=new T.Vector3(),up=new T.Vector3(),side=new T.Vector3();
const close=(a:number,b:number,tol=2e-5)=>check(Math.abs(a-b)<tol,a+' vs '+b);
const fixture={heightAt:(x:number,z:number)=>5+.052*x-.079*z} as World;
const find=(t:Traffic)=>t.pools.find(g=>g.node.name==='street/wheels')!.node;
for(const preset of ['low','medium','high','ultra'] as const){
 const gfx={...PRESETS[preset],preset};
 let checks=0,rolling=0,stopped=0,resumed=0,observed=0;
 for(const type of [0,1,2])for(const dir of [0,.2,-2.3,Math.PI])for(const parked of [true,false]){
  const dx=Math.sin(dir),dz=Math.cos(dir);
  const r={x:0,z:0,cx:0,cz:0,dx,dz,speed:8,type,length:220,phase:.12,walk:false} as Track;
  const paths:Plans={lamps:[],bays:parked?[{x:0,y:5.025,z:0,type,heading:dir}]:[],trails:parked?[]:[r]};
  const tr=new Traffic(fixture,paths,gfx,new T.Group()),wheels=find(tr);
  const g=wheels.geometry;
  check(g.attributes.position.count/3<=(preset==='low'?72:192));
  check(g.attributes.position.array.every(Number.isFinite));
  const cam=new T.Vector3(3,8,0);
  let tick=0;
  for(let i=0;i<90;i++){
   const dt=i%8===0?0:1/60;
   tick+=dt;
   tr.update(dt,cam,[]);
   const body=tr.pools.find(b=>b.node.name==='street/cars-'+type)!.node;
   check.equal(body.count,1);check.equal(wheels.count,4);
   const base=new T.Matrix4();
   body.getMatrixAt(0,base);
   const spin=(parked?0:r.length*r.phase+r.speed*tick)/wheelRadius;
   const expected=new T.Vector3(0,Math.cos(spin),Math.sin(spin)).transformDirection(base);
   for(let k=0;k<4;k++){
    wheels.getMatrixAt(k,m);
    const sx=k<2?-1:1,sz=k%2?1:-1;
    const center=new T.Vector3((carWidths[type]-.06)*sx,wheelRadius-.025,(carLengths[type]-.64)*sz).applyMatrix4(base);
    p.setFromMatrixPosition(m);
    close(p.x,center.x);close(p.z,center.z);
    close(p.y-wheelRadius,fixture.heightAt(p.x,p.z)+(parked?0:ROAD_LIFT));
    up.set(0,1,0).transformDirection(m);
    check(up.distanceTo(expected)<1e-5,'rotation diverged from travel');
    side.set(1,0,0).transformDirection(m);
    check(sx*(side.x*dz-side.z*dx)>.98,'inside-out hub');
    close(g.attributes.districtAlpha.getX(k),body.geometry.attributes.districtAlpha.getX(0));
    checks++;
   }
  }
  tr.update(0,new T.Vector3(0,3200,0),[]);check(!wheels.visible);
  tr.reset();tr.update(0,cam,[]);
  wheels.getMatrixAt(0,m);
  const a=m.clone();
  tr.update(0,cam,[]);wheels.getMatrixAt(0,m);check(m.equals(a));
 }
 const w=buildWorld(MAP_BY_ID.metro,true),local=buildWorld(MAP_BY_ID.metro,false);
 const district=new District(w,gfx,local),tr=district.traffic,rail=tr.rail!;
 const cam=new T.PerspectiveCamera(70,16/9,.1,600);
 cam.position.set(300,13,150);
 cam.lookAt(300,0,124);cam.updateMatrixWorld();
 const f=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));
 const wheels=find(tr),last=new Map<Track,{at:number;angle:number;waiting:boolean}>();
 for(let i=0;i<60*120;i++){
  district.update(1/60,cam,f,[]);
  const cars=tr.present.filter(o=>o.kind!=='walker');
  check.equal(wheels.count,cars.length*4);
  check(wheels.count<=wheels.instanceMatrix.count);
  for(const lane of rail.lanes.values()){
   const r=lane.track;
   if(r.walk)continue;
   const ix=cars.findIndex(v=>v.kind==='car'&&Math.abs(v.x-r.x)<.01&&Math.abs(v.z-r.z-r.dz*lane.at)<.01);
   if(ix<0){last.delete(r);continue}
   wheels.getMatrixAt(ix*4,m);
   up.set(0,1,0).transformDirection(m);
   const angle=Math.atan2(up.z*r.dz,up.y),prev=last.get(r);
   const waiting=lane.stop===lane.at;
   observed++;
   if(prev&&prev.at<=lane.at){
    const diff=angle-prev.angle-(lane.at-prev.at)/wheelRadius;
    close(Math.sin(diff),0,.001);check(Math.cos(diff)>.999);
    if(waiting&&prev.waiting)stopped++;
    if(!waiting&&prev.waiting)resumed++;
    if(!waiting)rolling++;
   }
   last.set(r,{angle,at:lane.at,waiting});
  }
 }
 check(rolling>0&&observed>0);
 if(preset==='high')check(stopped>0&&resumed>0);
 console.log(JSON.stringify({preset,checks,rolling,stopped,resumed,observed}));
 district.dispose();
}
