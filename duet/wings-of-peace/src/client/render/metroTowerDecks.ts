import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {towerDecks,towerLift} from '../metroTowerState';

function box(w:number,h:number,d:number,x:number,y:number,z:number){return new T.BoxGeometry(w,h,d).translate(x,y,z);}
function scenery(parts:readonly [T.BufferGeometry,number][],mat:T.MeshLambertMaterial){
 const geometries=parts.map(([geo,c])=>{
  const clean=geo.index?geo.toNonIndexed():geo;if(clean!==geo)geo.dispose();
  const color=new T.Color(c),size=clean.getAttribute('position').count,array=new Float32Array(3*size);
  for(let i=0;i<array.length;i+=3){array[i]=color.r;array[i+1]=color.g;array[i+2]=color.b;}
  return clean.setAttribute('color',new T.BufferAttribute(array,3));
 });
 const g=mergeGeometries(geometries)!;for(const geo of geometries)geo.dispose();
 return new T.Mesh(g,mat);
}
const panel=0x43616a, mullion=0x9dacaa, deck=0x384951, warm=0xe9d3a8;
function label(s:string){
 const c=document.createElement('canvas');c.width=512;c.height=128;const g=c.getContext('2d')!;
 g.fillStyle='#253b46';g.fillRect(0,0,512,128);g.strokeStyle='#8cb5b8';g.lineWidth=4;g.strokeRect(4,4,504,120);
 g.font='bold 52px system-ui';g.fillStyle='#dfefdf';g.textAlign='center';g.textBaseline='middle';g.fillText(s,256,65,490);
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;
 return new T.Mesh(new T.PlaneGeometry(2.70,.675),new T.MeshBasicMaterial({map:t,side:T.DoubleSide}));
}
export function makeTowerDeck(index:number,y:number,number:number){
 const p:[T.BufferGeometry,number][]=[],g=new T.Group(),design=towerDecks[index],tint=design.tint;
 const add=(w:number,h:number,d:number,x:number,y:number,z:number,c:number)=>p.push([box(w,h,d,x,y,z),c]);
 const tile=index===0?0x7b8885:index===1?0xa1a176:0x556775, support=index===0?0x4b5960:index===1?0x475d58:0x3b535e;
 g.position.y=y;
 add(22.5,.6,18.0,0,-.31,.2,deck);add(21.8,.035,17.5,0,-.012,.2,tile);
 if(index===0){add(11,.38,4.3,0,-.215,10.35,panel);for(const x of [-2.58,2.58])add(.12,.02,3.6,x,.012,10.2,warm);}
 for(let i=-4;i<=4;i++)add(21.5,.008,.025,0,.009,i*1.83,0x5a7376);
 for(let i=-5;i<=5;i++)add(.025,.008,17.4,i*1.82,.009,.2,0x5a7376);
 // Low edges with see-through railing cutouts are deliberate: exterior skyline stays readable.
 for(const x of [-10.98,10.98]){
  add(.24,.35,17.6,x,.16,.2,support);add(.10,.10,17.6,x,1.36,.2,mullion);
  for(let i=-4;i<=4;i++)add(.15,1.44,.16,x,.70,i*1.98,panel);
  for(const z of [-7.9,0,7.9])add(.45,3.36,.51,x,1.68,z,mullion);
 }
 for(const z of [-8.55,8.85]){
  if(index!==0||z<0){
   add(22,.39,.24,0,.2,z,support);add(22,.10,.11,0,1.43,z,mullion);
   for(let i=-5;i<=5;i++)add(.12,1.42,.12,i*2,.72,z,panel);
  }else{
   for(const x of [-6.7,6.7]){add(8.61,2.87,.27,x,1.46,z,support);add(8.55,.16,.40,x,2.88,z,mullion);}
   add(4.52,.41,.40,0,2.98,z,mullion);
   const marquee=label('TIDEGLASS');marquee.position.set(0,3.41,z+.21);g.add(marquee);
  }
 }
 if(index<2){
  add(22.2,.21,.44,0,3.15,-8.48,support);
  for(const x of [-10.65,10.65])add(.41,.21,17.3,x,3.15,.2,support);
 }
 // Lift has a flush pad, folded doors, header and an unobstructed marked walk-up.
 for(const x of [-1.21,1.21])add(.16,2.52,.31,towerLift.x+x,1.27,towerLift.z+.84,mullion);
 add(2.3,2.19,.16,towerLift.x,1.12,towerLift.z+.9,support);
 for(const x of [-.53,.53])add(1.0,2.02,.084,towerLift.x+x,1.07,towerLift.z+.79,0x6f8589);
 add(2.58,.32,.36,towerLift.x,2.40,towerLift.z+.88,panel);
 add(.32,.10,.09,towerLift.x+1.04,1.37,towerLift.z+.70,tint);
 add(2.68,.025,1.15,towerLift.x,.014,towerLift.z-.08,tint);
 const sign=label('LIFT  /  '+String(number).padStart(2,'0'));sign.position.set(towerLift.x,2.81,towerLift.z+.68);sign.rotation.y=Math.PI;g.add(sign);
 const plant=(x:number,z:number,size:number,kind:number)=>{
  const soil=new T.CylinderGeometry(.48*size,.38*size,.5*size,7).translate(x,.25*size,z);p.push([soil,0x455453]);
  for(let i=0;i<5;i++){
   const t=i*1.256+kind*.91;
   p.push([new T.IcosahedronGeometry(.46*size).scale(1,.73+.22*(i%3),.64).rotateY(t).translate(x+Math.sin(t)*.21*size,(.57+(i%3)*.22)*size,z+Math.cos(t)*.21*size),
   [0x406c53,0x5a9860,0x7caf66,0x325a4c,0x4b8454][i]]);
  }
 };
 for(const [i,b] of design.fixtures.entries()){
  if(index===1&&i!==1){
   add(b.w,.30,b.d,b.x,.14,b.z,0x798c78);
   for(const dz of i===0?[-2.01,0,2.01]:[-.48,.48])plant(b.x,b.z+dz,i===0?1.6:1.15,i);
   if(i===0)for(const x of [-1.66,1.66])add(.13,.47,b.d-.08,x,.31,b.z,0x877760);
   continue;
  }
  const col=index===0?0x526a75:index===1?0x685f48:0x395367;
  add(b.w-.12,.87,b.d-.12,b.x,.45,b.z,col);
  add(b.w,.14,b.d,b.x,.94,b.z,index===2?0x8098a3:warm);
  add(b.w*.38,.23,b.d*.36,b.x,1.12,b.z,0x223c46);
  add(b.w*.35,.025,b.d*.31,b.x,1.246,b.z,tint);
 }
 // Distinct decor that does not sit in player lanes or add spoof collisions.
 for(const [i,x] of [-10.4,10.4].entries())for(const z of [-7.9,7.9])plant(x,z,index===1?1.08:.73,i);
 const markerMat=new T.MeshBasicMaterial({color:tint,transparent:true,opacity:.91,side:T.DoubleSide,depthWrite:false});
 function marker(x:number,z:number,material: T.MeshBasicMaterial){
  const m=new T.Mesh(new T.RingGeometry(.56,.78,32),material);
  m.rotation.x=-Math.PI/2;m.position.set(x,.027,z);g.add(m);return m;
 }
 const goal=marker(design.goal.x,design.goal.z,markerMat),target=label(['01 / CHECK IN','02 / SKY GARDEN','03 / LOOKOUT'][index]);
 target.position.set(design.goal.x,1.76,design.goal.z-.62);g.add(target);
 const plate=marker(towerLift.x,towerLift.z-.12,new T.MeshBasicMaterial({color:0x88f1ee,transparent:true,opacity:.65,side:T.DoubleSide,depthWrite:false}));plate.visible=false;
 for(const dx of [-1,1])add(.06,.011,2.1,towerLift.x+dx*1.35,.014,towerLift.z-1.6,tint);
 const mat=new T.MeshLambertMaterial({vertexColors:true});g.add(scenery(p,mat));g.name='Tideglass three-floor tour / '+design.id;
 return {group:g,goal,plate};
}
export function makeTowerSkyline(height:number){
 const parts:[T.BufferGeometry,number][]=[],g=new T.Group();
 const surface=box(740,.15,540,0,-.36,-121);parts.push([surface,0x426074]);
 parts.push([box(118,.3,36,0,-.14,9),0x718082]);
 for(let j=0;j<31;j++){
  const x=(j%11-5)*27+Math.sin(j)*5,z=-62-Math.floor(j/11)*42,
   h=Math.max(13,(.08+.12*((j*7)%11)/11)*height+(Math.cos(j*2)*8)),w=9+(j*13)%11,d=9+(j*17)%15;
  parts.push([box(w,h,d,x,h*.5,z),[0x657d83,0x829189,0x889c9e][j%3]]);
  parts.push([box(w*.63,.85,d*.65,x,h+.15,z),0x9eacac]);
  if(j%8===0)parts.push([box(.64,9,.64,x,h+4.5,z),0xc0deda]);
  for(let i=1;i<Math.min(6,h/3.5);i++)parts.push([box(w*.86,.20,.10,x,h*(i/6),z+d/2+.02),0xabbcae]);
 }
 for(let j=0;j<8;j++){
  const x=35+j*19,z=-7-j*6;
  parts.push([box(3.2,.14,13,x,.06,z),0x69828b]);
  parts.push([box(2.7,.69,6,x,.35,z+.1),0xafc4b5]);
  parts.push([box(1.64,.61,2,x,.95,z+.82),0xb7c6b7]);
 }
 g.add(scenery(parts,new T.MeshLambertMaterial({vertexColors:true})));return g;
}
