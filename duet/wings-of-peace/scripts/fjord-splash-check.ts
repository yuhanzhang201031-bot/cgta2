import {strict as A} from 'node:assert';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {buildWorld} from '../src/shared/world';
import {dressFjord} from '../src/client/render/fjordBanks';
for(const local of [false,true]){
 const w=buildWorld(MAPS.find(m=>m.id==='alpine')!,local);
 const h=w.heights.slice(),surf=w.surf.slice(),roads=JSON.stringify(w.roads);
 const old=dressFjord(w,true),next=dressFjord(w),near=dressFjord(w);
 A.equal(old.children.length,next.children.length);
 let changed=0,splash=0,lip=0,unchangedHigh=0;
 for(let i=0;i<old.children.length;i++){
  const a=(old.children[i] as T.Mesh).geometry as T.BufferGeometry,b=(next.children[i] as T.Mesh).geometry as T.BufferGeometry;
  const c=(near.children[i] as T.Mesh).geometry as T.BufferGeometry;
  for(const name of ['position','normal'])A.deepEqual(a.getAttribute(name).array,b.getAttribute(name).array);
  A.deepEqual(a.index!.array,b.index!.array);
  const src=a.getAttribute('color'),dst=b.getAttribute('color'),p=a.getAttribute('position');
  A.deepEqual(dst.array,c.getAttribute('color').array);
  for(let j=0;j<p.count;j++){
   const y=p.getY(j);
   const delta=Math.abs(src.getX(j)-dst.getX(j))+Math.abs(src.getY(j)-dst.getY(j))+Math.abs(src.getZ(j)-dst.getZ(j));
   if(y>=8.2){A.equal(delta,0);unchangedHigh++;}
   if(!delta)continue;
   changed++;
   if(y<1.4&&dst.getX(j)<src.getX(j))splash++;
   if(y>2.6&&y<6.6&&dst.getX(j)>src.getX(j)+.015)lip++;
  }
 }
 A(changed>700&&splash>150&&lip>25&&unchangedHigh>500,JSON.stringify({changed,splash,lip,unchangedHigh}));
 A.deepEqual(w.heights,h); A.deepEqual(w.surf,surf); A.equal(JSON.stringify(w.roads),roads);
 console.log(local?'local':'online',{changed,splash,lip,unchangedHigh,batches:old.children.length});
 for(const group of [old,next,near]){
  for(const m of group.children as T.Mesh[])m.geometry.dispose();
  ((group.children[0] as T.Mesh).material as T.Material).dispose();
 }
}
