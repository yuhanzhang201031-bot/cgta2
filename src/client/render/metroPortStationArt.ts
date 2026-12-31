import * as T from 'three';
import {ferryRoomParts,ferryBoardFaces} from './metroFerryRoom';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {stationSize,stationWalls,stationFixtures,stationStops} from '../metroPortStationState';

const pale=0xb8c6c0,lead=0x4b636d,wood=0x9c6849,amber=0xedb571,teal=0x557a7d;
export function buildPortStation(){
 const group=new T.Group();group.name='Offline Metro · Breakwater Visitor Centre';
 const solid=new T.Group(),upper=new T.Group();group.add(solid,upper);
 const building:T.BufferGeometry[]=[],roof:T.BufferGeometry[]=[];
 const hue=new T.Color();
 let list=building;
 const add=(src:T.BufferGeometry,hex:number)=>{
  const g=src.index?src.toNonIndexed():src;if(g!==src)src.dispose();
  const n=g.getAttribute('position').count,c=new Float32Array(n*3);hue.setHex(hex);
  for(let i=0;i<n;i++)hue.toArray(c,3*i);
  g.setAttribute('color',new T.BufferAttribute(c,3));list.push(g);
 };
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
 const cylinder=(x:number,y:number,z:number,r:number,h:number,c:number)=>add(new T.CylinderGeometry(r,r,h,12).translate(x,y,z),c);
 box(0,-.13,2.2,23.4,.25,22,0x758984);
 box(0,-.048,0,stationSize.w,.10,stationSize.d,0xa4a39b);
 for(let x=-9;x<=9;x+=1.5)box(x,.007,0,.019,.011,14.9,0x7b8b83);
 for(let z=-6.4;z<=7;z+=1.6)box(0,.007,z,19.8,.011,.019,0xa0a68e);
 for(const w of stationWalls)box(w.x,.28,w.z,w.w,.56,w.d,lead);
 // The upper housing is cut away only while walking; lower edges keep the
 // fixed floor outline visible. The east-side viewing window stays readable.
 list=roof;ferryRoomParts(add,true);
 for(const w of stationWalls.filter(b=>b.x!==10)){
  if(w.z===7.5){
   box(w.x,1.78,w.z,w.w,2.5,w.d,pale);
   box(w.x,3.22,w.z,w.w,.25,w.d+.17,teal);
  }else{
   box(w.x,1.77,w.z,w.w,2.5,w.d,pale);
   box(w.x,2.65,w.z,w.w+.04,.10,w.d+.04,teal);
  }
 }
 for(const z of [-7.25,-3.9,0,3.9,7.25])box(10,1.77,z,.27,2.5,.18,lead);
 box(10,2.85,0,.36,.28,14.95,teal);
 box(0,3.38,7.7,4.7,.51,.90,teal);
 for(const x of [-10.24,10.24])box(x,3.41,0,.24,.31,15.7,lead);
 box(0,3.60,0,20.85,.25,15.85,0x647f80);
 for(const x of [-8,-4,0,4,8])box(x,3.78,0,.12,.11,15.6,pale);
 const canopyMaterial=new T.MeshLambertMaterial({color:0x95c3ba,transparent:true,opacity:.34,depthWrite:false});
 const glass=new T.Mesh(new T.BoxGeometry(.025,1.90,14.65),canopyMaterial);
 glass.position.set(10.04,1.61,0);upper.add(glass);
 list=building;ferryRoomParts(add,false);
 // A simple glazed overlook, low enough to leave the actual neighboring port visible.
 for(const z of [-6.6,-2.2,2.2,6.6])box(10,.87,z,.12,1.09,.13,lead);
 box(10,1.31,0,.13,.12,14.8,teal);
 const [atlas,bench,desk,cabinet,plant]=stationFixtures;
 for(const xx of [-1.56,1.56])for(const zz of [-1.15,1.15])box(atlas.x+xx,.39,atlas.z+zz,.14,.75,.14,lead);
 box(atlas.x,.80,atlas.z,atlas.w,.18,atlas.d,wood);
 box(atlas.x,.904,atlas.z,atlas.w-.34,.043,atlas.d-.28,0x2f7884);
 // Hand-carved relief on the existing visitor table. This is a fictional
 // island silhouette, not a real chart. Everything bakes into the room draw.
 type Outline=readonly (readonly [number,number])[];
 function tier(cx:number,cz:number,contour:Outline,scale:number,y0:number,y1:number,fill:number){
  const pos:number[]=[],at=(i:number,y:number)=>[atlas.x+cx+contour[i][0]*scale,y,atlas.z+cz+contour[i][1]*scale];
  // Star-shaped contours in increasing x/z polar angle, with top and sides
  // but no buried base. Immutable table collision stays in stationFixtures.
  for(let i=0;i<contour.length;i++){const j=(i+1)%contour.length;
   pos.push(atlas.x+cx,y1,atlas.z+cz,...at(j,y1),...at(i,y1),
    ...at(i,y0),...at(i,y1),...at(j,y0),...at(j,y0),...at(i,y1),...at(j,y1));
  }
  const geo=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2));
  geo.computeVertexNormals();add(geo,fill);
 }
 const cape:Outline=[[.76,0],[.57,.18],[.48,.62],[.16,.77],[-.09,.71],[-.47,.89],[-.59,.43],[-.50,-.02],[-.62,-.47],[-.41,-.73],[-.14,-.86],[.12,-.72],[.29,-.34],[.65,-.22]];
 const isle:Outline=[[.48,0],[.32,.27],[.05,.35],[-.14,.25],[-.45,.26],[-.47,.02],[-.34,-.24],[-.03,-.41],[.25,-.28]];
 for(const [cx,cz,shape] of [[-.87,-.08,cape],[.78,-.53,isle]] as const){
  tier(cx,cz,shape,1.09,.926,.945,0x58aaa5); // shallow-water inlay
  tier(cx,cz,shape,.96,.944,.973,0xe4c691); // scalloped sand rim
  tier(cx,cz,shape,.79,.972,1.035,0x8da77b);
  tier(cx-.022,cz,shape,.49,1.034,1.103,0x436e61);
  tier(cx-.025,cz,shape,.235,1.102,1.135,0xb1af87);
 }
 // Raised route dashes lead to a cream-and-ochre toy ferry; players see
 // land, the crossing and the boat as three distinct shapes from above.
 const passage:Outline=[[-.71,.93],[-.26,.89],[.05,.66],[.19,.32],[.30,.02],[.49,-.14],[.83,-.10],[1.19,.07],[1.46,.27]];
 for(let i=1;i<passage.length;i++){
  const [x0,z0]=passage[i-1],[x1,z1]=passage[i],dx=x1-x0,dz=z1-z0;
  const dash=new T.BoxGeometry(Math.hypot(dx,dz)*.62,.014,.033)
   .rotateY(-Math.atan2(dz,dx)).translate(atlas.x+(x0+x1)/2,.94,atlas.z+(z0+z1)/2);
  add(dash,0xf4dfaf);
 }
 const hull:Outline=[[.35,0],[.18,.115],[-.26,.11],[-.30,.063],[-.30,-.07],[-.22,-.11],[.16,-.11]];
 tier(.71,.49,hull,1,.932,.991,0xf2ece0);
 box(atlas.x+.65,1.021,atlas.z+.49,.32,.069,.166,0x3c6d7a);
 box(atlas.x+.65,1.065,atlas.z+.49,.35,.027,.182,0xcf8554);
 for(const x of [-.075,.03])box(atlas.x+.65+x,1.092,atlas.z+.49,.048,.039,.075,0xede2c8);
 // Material swatches on the near rim echo the shallow / sand / land tiers.
 for(let i=0;i<3;i++)box(atlas.x+1.07+i*.16,.945,atlas.z+.93,.106,.026,.066,[0x58aaa5,0xe4c691,0x8da77b][i]);
 box(bench.x,.51,bench.z,bench.w,.14,.82,wood);box(bench.x,.84,bench.z+.38,bench.w,.51,.10,lead);
 for(const x of [-1.33,1.33])box(bench.x+x,.22,bench.z,.14,.44,.77,lead);
 box(desk.x,.48,desk.z,desk.w,.96,desk.d,lead);box(desk.x,1.016,desk.z,desk.w,.13,desk.d,wood);
 for(const x of [-.93,.83]){box(desk.x+x,1.18,desk.z-.15,.31,.23,.12,pale);box(desk.x+x,1.09,desk.z,.35,.04,.20,amber);}
 box(cabinet.x,.68,cabinet.z,cabinet.w,1.35,cabinet.d,0x557c80);
 for(const x of [-.39,.38]){box(cabinet.x+x,.68,cabinet.z+.60,.74,1.25,.062,teal);box(cabinet.x+x,.80,cabinet.z+.65,.14,.045,.05,amber);}
 cylinder(plant.x,.23,plant.z,.48,.45,wood);
 for(let i=0;i<7;i++){
  const a=i*2.399;
  add(new T.IcosahedronGeometry(.33,0).scale(.68,1.5,.66).rotateZ(Math.cos(a)*.75).translate(plant.x+Math.cos(a)*.24,.78+(i%3)*.14,plant.z+Math.sin(a)*.25),[0x52765a,0x789570,0x3e6e62][i%3]);
 }
 for(const x of [-2.05,2.05]){box(x,.034,9.7,.085,.03,3.9,amber);box(x,1.36,7.5,.19,2.7,.27,lead);}
 for(const z of [9.3,10.40,11.5])box(0,.033,z,.67,.019,.082,0xc5d6ab);
 const mat=new T.MeshLambertMaterial({vertexColors:true});
 function merge(target:T.Group,parts:T.BufferGeometry[],name:string){
  const merged=mergeGeometries(parts);for(const g of parts)g.dispose();
  if(!merged)throw new Error('Visitor centre art buffers are incompatible');
  const m=new T.Mesh(merged,mat);m.name=name;target.add(m);return m;
 }
 merge(solid,building,'Furnished station and accessible floor');merge(upper,roof,'Roof and exterior facade');
 // All alternate type faces fit in the same single material draw.
 const faces:T.Mesh[]=[];ferryBoardFaces(draw=>{
  list=[];draw();faces.push(merge(solid,list,'Ferry numeral '+faces.length));
 },add);
 let previous=-1;const boardPage=(page:number)=>{if(page!==previous){faces.forEach((m,i)=>m.visible=i===page);previous=page;}};boardPage(0);
 const markers=stationStops.map(a=>{
  const m=new T.Mesh(new T.RingGeometry(.68,.81,32),new T.MeshBasicMaterial({color:a.color,side:T.DoubleSide}));
  m.rotation.x=-Math.PI/2;m.position.set(a.x,.028,a.z);solid.add(m);return m;
 });
 const badge=new T.Group(),wear=new T.MeshLambertMaterial({color:0xd3c779}),suit=new T.MeshLambertMaterial({color:0x497582});
 const body=new T.Mesh(new T.CapsuleGeometry(.24,.62,4,8),suit);body.position.y=.80;
 const head=new T.Mesh(new T.SphereGeometry(.19,10,8),wear);head.position.set(0,1.43,.05);
 const pack=new T.Mesh(new T.BoxGeometry(.31,.48,.19),wear);pack.position.set(0,.88,-.18);
 badge.add(body,head,pack);group.add(badge);
 const dispose=()=>{
  const materials=new Set<T.Material>();group.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();materials.add(o.material);}});
  materials.forEach(m=>m.dispose());group.removeFromParent();
 };
 return {group,upper,boardPage,markers,badge,body,dispose};
}
