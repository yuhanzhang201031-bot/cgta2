/** Original fictional harbour-walk displays, local to the first pier.
 * Only allocated when the visitor chooses to walk the boardwalk. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {settings} from '../settings';
import {quayTimberAtlas} from './metroQuayTimber';
import {buildMetroSaltGarden} from './metroSaltGarden';
export const stops=[{x:-1.28,z:5},{x:1.23,z:-10.2}] as const;
export function buildMetroQuayWalk(){
 const group=new T.Group();group.name='Port walk · tide chimes and shell relief';
 const parts:T.BufferGeometry[]=[],ink=new T.Color();
 const timber=quayTimberAtlas(settings.gfx.effects==='low');
 const piece=(src:T.BufferGeometry,color:number,grain?:{left:number;right:number;z:number;row:number;flip:boolean})=>{
  const g=src.index?src.toNonIndexed():src;if(g!==src)src.dispose();
  const n=g.getAttribute('position').count,colors=new Float32Array(n*3);ink.setHex(color);
  const pos=g.getAttribute('position'),normal=g.getAttribute('normal'),uv=new Float32Array(n*2);
  for(let i=0;i<n;i++){
   ink.toArray(colors,i*3);uv[i*2]=.5;uv[i*2+1]=.9375;
   if(grain&&normal.getY(i)>.99){
    const u=(pos.getX(i)-grain.left)/(grain.right-grain.left);
    const v=T.MathUtils.clamp((pos.getZ(i)-grain.z)/.387+.5,0,1);
    uv[i*2]=grain.flip?1-u:u;uv[i*2+1]=(grain.row+.07+.86*v)/8;
   }
  }
  g.setAttribute('color',new T.BufferAttribute(colors,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));parts.push(g);
 };
 const block=(x:number,y:number,z:number,w:number,h:number,d:number,color:number)=>piece(new T.BoxGeometry(w,h,d).translate(x,y,z),color);
 const peg=(x:number,y:number,z:number,rt:number,rb:number,h:number,color:number)=>piece(new T.CylinderGeometry(rt,rb,h,10).translate(x,y,z),color);
 const spar=(ax:number,ay:number,az:number,bx:number,by:number,bz:number,r:number,c:number)=>{
  const a=new T.Vector3(ax,ay,az),b=new T.Vector3(bx,by,bz),v=b.clone().sub(a),g=new T.CylinderGeometry(r,r,v.length(),8);
  piece(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())).translate((ax+bx)/2,(ay+by)/2,(az+bz)/2),c);
 };
 const steel=0x405b60,bronze=0xcb945a,edge=0x627e80,cream=0xd8cda1;
 block(0,-.098,0,5.7,.19,34.5,steel);
 const plank=[0xa07d5d,0x957156,0xaf9271,0xa88768,0xa58566,0x9a7d65];
 for(let i=0;i<85;i++){
  const z=-16.8+i*.4,split=.52*Math.sin(i*1.73);
  for(const [start,end] of [[-2.82,split-.015],[split+.015,2.82]]){
   const half=Number(start>-.8);
   piece(new T.BoxGeometry(end-start,.045,.387).translate((start+end)/2,.024,z),plank[(i+half*3)%6],
    {left:start,right:end,z,row:(i*3+half*5+Math.floor(i/7))%7,flip:(i+half)%2===0});
  }
 }
 for(const s of [-1,1]){
  for(let i=0;i<=12;i++){
   const z=-16.8+i*2.8;block(s*2.76,.575,z,.105,1.05,.12,edge);
   block(s*2.76,.12,z,.19,.11,.23,steel);if(i%2===0)block(s*2.68,.83,z,.028,.13,.21,cream);
  }
  block(s*2.76,1.08,0,.115,.12,33.8,0x708584);block(s*2.76,.55,0,.055,.045,33.75,steel);
 }
 for(const z of [-16.94,16.94])block(0,.10,z,5.65,.10,.18,edge);
 // A marine wind chime: a visibly staggered family of brass tubes suspended
 // from the inward face of the rail. Static exhibit, not ship machinery.
 block(-2.48,1.34,5,.16,2.57,.14,steel);
 block(-2.48,2.58,5,.19,.15,2.45,edge);
 for(let i=0;i<7;i++){
  const z=4.03+i*.32,len=.45+i*.085;
  spar(-2.48,2.48,z,-2.48,2.16,z,.015,cream);
  peg(-2.48,2.16-len/2,z,.072,.072,len,[bronze,0x947951,0xdec897][i%3]);
 }
 // Three distinct fluted shell silhouettes mounted on a blue-green panel.
 block(2.47,.82,-10.2,.18,1.56,3.1,0x306b71);
 for(const dz of [-1.26,1.26])block(2.47,.33,-10.2+dz,.24,.63,.20,steel);
 block(2.47,1.63,-10.2,.24,.09,3.21,bronze);
 for(let j=0;j<3;j++)for(let i=-4;i<=4;i++){
  const z=-11.15+j*.96,ang=i*.19,r=(.57+.07*(j%2))*(1-.014*Math.abs(i));
  spar(2.355,.74,z,2.34,.74+r*Math.cos(ang),z+r*Math.sin(ang),.036,[0xdcb66c,0xb68d58,0xe4ce90][(j+i+5)%3]);
 }
 parts.push(buildMetroSaltGarden(settings.gfx.effects==='low'));
 const mat=new T.MeshStandardMaterial({vertexColors:true,map:timber,roughness:.86,metalness:.08});
 const merged=mergeGeometries(parts)!;for(const g of parts)g.dispose();const shell=new T.Mesh(merged,mat);shell.name='85 boardwalk courses, brass chime, shell relief';group.add(shell);
 const rings=stops.map((v,i)=>{
  const m=new T.Mesh(new T.RingGeometry(.70,.82,36),new T.MeshBasicMaterial({color:i?0x93e5d8:0xffcb7d}));
  m.rotation.x=-Math.PI/2;m.position.set(v.x,.058,v.z);group.add(m);return m;
 });
 const person=new T.Group();const jacket=new T.MeshStandardMaterial({color:0x2a5b68}),trim=new T.MeshStandardMaterial({color:0xd6a867});
 const body=new T.Mesh(new T.CapsuleGeometry(.22,.38,3,8),jacket);body.position.y=.94;
 const head=new T.Mesh(new T.SphereGeometry(.16,10,8),trim);head.position.set(0,1.48,.035);
 const cap=new T.Mesh(new T.CylinderGeometry(.178,.188,.075,12),jacket);cap.position.set(0,1.59,.04);
 const pack=new T.Mesh(new T.BoxGeometry(.31,.34,.13),trim);pack.position.set(0,.99,-.23);
 const legs=[-1,1].map(side=>{const p=new T.Group();p.position.set(.113*side,.71,0);const m=new T.Mesh(new T.BoxGeometry(.128,.58,.15),jacket);m.position.y=-.29;
 const shoe=new T.Mesh(new T.BoxGeometry(.145,.11,.24),trim);shoe.position.set(0,-.60,.035);p.add(m,shoe);return p;});
 person.add(body,head,cap,pack,...legs);group.add(person);
 return {group,rings,person,legs,dispose:()=>{const ms=new Set<T.Material>();group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();ms.add(o.material);}});ms.forEach(m=>m.dispose());timber.dispose();group.removeFromParent();}};
}
