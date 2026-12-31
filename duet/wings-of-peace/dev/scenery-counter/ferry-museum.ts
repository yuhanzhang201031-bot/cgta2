// Only visuals. Both aircraft follow the same invented scenery control path.
// Decompression and creation of meshes happen when the user selects the aircraft.
import * as T from 'three';
import {gunzipSync} from 'three/addons/libs/fflate.module.js';
import museum from './ferry-museum-meshes.generated';
export type MuseumId='j5'|'f4c';
export const isMuseumAircraft=(s:string|undefined):s is MuseumId=>s==='j5'||s==='f4c';
function decode(s:string){ // works in offline sandboxed frames without fetch
 const alpha='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/',out=new Uint8Array(s.length*3/4-(s.endsWith('==')?2:s.endsWith('=')?1:0));
 let j=0,bit=0,acc=0;
 for(const c of s){if(c==='=')break;const v=alpha.indexOf(c);if(v<0)throw Error('Invalid exhibition geometry');acc=acc*64+v;bit+=6;if(bit>=8){bit-=8;out[j++]=acc>>bit;acc&=(1<<bit)-1;}}
 return out;
}
export function loadMuseumExterior(id:MuseumId){
 const bytes=gunzipSync(decode(museum[id].data));
 const d=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let o=0;
 const u8=()=>d.getUint8(o++),u16=()=>{const v=d.getUint16(o,true);o+=2;return v;},u32=()=>{const v=d.getUint32(o,true);o+=4;return v;};
 if([u8(),u8(),u8(),u8()].join(',')!=='70,69,88,49')throw Error('Invalid exterior data');
 const group=new T.Group(),count=u16();group.name='museum-ferry/'+id;
 for(let i=0;i<count;i++){
  const color=u32(),shine=u8(),n=u16(),ilen=u32(),pos=new Float32Array(n*3),norm=new Float32Array(n*3);
  for(let j=0;j<n;j++){
   for(let k=0;k<3;k++){pos[j*3+k]=d.getInt16(o,true)/2000;o+=2;}
   for(let k=0;k<3;k++)norm[j*3+k]=d.getInt8(o++)/127;
  }
  const indices=new Uint16Array(ilen);for(let k=0;k<ilen;k++)indices[k]=u16();
  const geom=new T.BufferGeometry();geom.setAttribute('position',new T.BufferAttribute(pos,3));
  geom.setAttribute('normal',new T.BufferAttribute(norm,3));geom.setIndex(new T.BufferAttribute(indices,1));
  geom.computeBoundingSphere();
  const mesh=new T.Mesh(geom,new T.MeshPhongMaterial({color,specular:0x47535b,shininess:shine,side:T.DoubleSide}));mesh.name=id+':finish-'+i;group.add(mesh);
 }
 if(o!==d.byteLength)throw Error('Unexpected exterior data size');
 const b=new T.Box3().setFromObject(group),delta=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());
 const scale=(id==='j5'?15.9:18.4)/delta.x;group.scale.setScalar(scale);
 group.position.set(-center.x*scale,0,-center.z*scale);
 return group;
}
export function newMuseumAircraft(id:MuseumId){
 const root=new T.Group(),pose=new T.Group(),aim=new T.Vector3();root.name='two-islands:'+id;pose.name='scenery-pose';root.add(pose);
 let art:T.Group|undefined,bank=0,pitch=0;
 function resetPose(){
  if(!art){art=loadMuseumExterior(id);pose.add(art);}
  bank=0;pitch=0;pose.rotation.set(0,0,0);
 }
 function motion(dt:number,turn:number,rise:number,active:boolean,_tempo:number){
  if(!active)return;const mix=1-Math.exp(-Math.min(.075,dt)*5.3);
  bank=T.MathUtils.lerp(bank,-T.MathUtils.clamp(turn,-1,1)*.36,mix);
  pitch=T.MathUtils.lerp(pitch,T.MathUtils.clamp(rise,-1,1)*.10,mix);pose.rotation.set(bank,0,pitch,'ZXY');
 }
 function camera(c:T.PerspectiveCamera,x:number,y:number,z:number,h:number){
  root.position.set(x,y,z);root.rotation.y=-h;
  const dx=Math.cos(h),dz=Math.sin(h),back=Math.min(73,Math.max(28,26.5/Math.max(.35,c.aspect))),off=Math.min(4.6,back*.12);
  c.position.set(x-dx*back-dz*off,y+10+back*.036,z-dz*back+dx*off);
  aim.set(x+dx*6,y+1.6,z+dz*6);c.lookAt(aim);c.rotateZ(bank*.12);
  return Math.atan2(aim.z-c.position.z,aim.x-c.position.x);
 }
 return {root,pose,motion,resetPose,camera};
}
