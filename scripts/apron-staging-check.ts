import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {GroundRange} from '../src/client/groundRange';
import {GroundState,footBody} from '../src/client/groundState';
import {courseZones} from '../src/client/groundCourse';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{createElement:(tag:string)=>{assert.equal(tag,'canvas');return createCanvas(1,1)}}});
const range=new GroundRange(),state=new GroundState();
const bounds=(m:T.Object3D)=>new T.Box3().setFromObject(m);
const staging=['service staging 01','trainer staging 02'].map(k=>range.scene.getObjectByName(k) as T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>);
assert(staging.every(Boolean));
for(const [i,ride] of (['tank','jet'] as const).entries()){
 const o=staging[i],b=bounds(o),v=state.rides[ride],reach=ride==='tank'?footBody.tank.along:footBody.jet.length;
 assert(b.max.z<v.z-reach,'lettering goes underneath parked vehicle');
 assert(b.max.z<0&&b.min.z>-19&&b.min.x>-28&&b.max.x<28);
 assert.equal(range.floor(o.position.x,o.position.z),0);
 assert(Math.abs(o.position.x-courseZones[ride].x)<.2,'wrong service lane');
}
range.showCourse('tank');
const a=range.scene.getObjectByName('inspection apron A')!,b=range.scene.getObjectByName('inspection apron B')!;
assert(a.visible&&!b.visible&&staging.every(s=>s.visible));
range.showCourse('jet');assert(!a.visible&&b.visible);
range.showCourse();assert(!a.visible&&!b.visible&&staging.every(s=>s.visible));
if(process.env.APRON_PROOF){
 // Reproject the exact canvas markings onto a flat top-down diagram. This
 // is a software proof of the pavement assets, not a hardware screenshot.
 const out=createCanvas(1060,670),c=out.getContext('2d'),x=(n:number)=>530+n*21,y=(n:number)=>336+n*18;
 c.fillStyle='#95a38b';c.fillRect(0,0,1060,670);
 c.fillStyle='#bfbbb0';c.fillRect(0,80,1060,554);
 c.fillStyle='#263834';c.fillRect(0,0,1060,80);
 c.font='bold 25px sans-serif';c.fillStyle='#f0f3ee';c.fillText('STEEL HORIZON  /  PRACTICE APRON',28,43);
 c.font='14px sans-serif';c.fillText('Top-down proof of the pavement geometry and stencil textures',29,66);
 const parent=staging[0].parent!;
 const paint=parent.children.filter((o):o is T.InstancedMesh=>o instanceof T.InstancedMesh).sort((a,b)=>b.count-a.count)[0];
 assert(paint);
 const matrix=new T.Matrix4(),q=new T.Quaternion(),origin=new T.Vector3(),scale=new T.Vector3(),color=new T.Color(),angles=new T.Euler();
 for(let i=0;i<paint.count;i++){
   paint.getMatrixAt(i,matrix);matrix.decompose(origin,q,scale);
   if(origin.z<-13||origin.z>15.3||(scale.x<1&&scale.z>30)||scale.z>40)continue;
   paint.getColorAt(i,color);angles.setFromQuaternion(q,'YXZ');
   c.save();c.translate(x(origin.x),y(origin.z));c.rotate(-angles.y);c.fillStyle='#'+color.getHexString();
   c.fillRect(-scale.x*10.5,-scale.z*9,scale.x*21,scale.z*18);c.restore();
 }
 for(const m of staging){
   const {width, height}=m.geometry.parameters, tex=m.material.map!.image;
   c.drawImage(tex,x(m.position.x-width/2),y(m.position.z-height/2),width*21,height*18);
 }
 writeFileSync(process.env.APRON_PROOF,out.toBuffer('image/jpeg',88));
}
range.dispose();console.log('staging keeps correct lane, does not overlap either initial hull, and is independent of inspection A/B visibility');
