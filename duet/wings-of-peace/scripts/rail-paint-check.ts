/** CPU validation of the real rail paint geometry on the two solo-city lanes. */
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {MAP_BY_ID} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {District} from '../src/client/street/district';
import {PRESETS} from '../src/client/settings';
import {railBed} from '../src/client/street/railArt';

const ink=new T.Color(0xe8d8a7), backing=new T.Color(0x3f4949);
const tg=new T.Vector3(), close=(a:number,b:number)=>Math.abs(a-b)<1e-6;
const same=(v:T.Vector3,c:T.Color)=>close(v.x,c.r)&&close(v.y,c.g)&&close(v.z,c.b);
for(const low of [false,true]){
 const world=buildWorld(MAP_BY_ID.metro,true),host=buildWorld(MAP_BY_ID.metro,false);
 const district=new District(world,low?PRESETS.low:PRESETS.high,host);
 const rail=district.traffic.rail;
 assert(rail);
 const g=railBed(low), p=g.attributes.position,c=g.attributes.color,n=g.attributes.normal;
 const bins=[[],[]] as [T.Vector3[],T.Vector3[]], planes=[[],[]] as [T.Vector3[],T.Vector3[]];
 let gap=Infinity;
 const tracks=[...rail.lanes.values()].map(l=>l.track).filter(t=>!t.walk);
 for(let i=0;i<p.count;i++){
  tg.fromBufferAttribute(c,i);
  const isInk=same(tg,ink),isBack=same(tg,backing);
  if(!isInk&&!isBack)continue;
  const v=new T.Vector3().fromBufferAttribute(p,i),side=Math.sign(v.z),k=side>0?1:0;
  (isInk?bins:planes)[k].push(v);
  const t=tracks.find(t=>t.dz===-side)!;
  assert(Math.abs(v.x+300-t.x)<1.69);
  const x=300+v.x,z=124+v.z;
  assert(district.reserve.paved(x,z,-.12));
  assert(Math.abs(v.z)>8&&Math.abs(v.z)<14);
  const surfaceGap=rail.body.y+v.y-(world.heightAt(x,z)+.10);
  assert(surfaceGap>.012&&surfaceGap<.17);gap=Math.min(gap,surfaceGap);
  assert(n.getY(i)>.99999);
 }
 assert.equal(bins[0].length,78);assert.equal(bins[1].length,78);
 assert.equal(planes[0].length,6);assert.equal(planes[1].length,6);
 for(const a of bins[0])assert(bins[1].some(b=>Math.hypot(a.x+b.x,a.z+b.z)<1e-5),'matching mark faces the opposite approach');
 g.dispose();district.dispose();
 console.log({low,paintTriangles:56,markedRoadApproaches:2,gap});
}
