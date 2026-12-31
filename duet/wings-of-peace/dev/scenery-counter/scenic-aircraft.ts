// Original decorative airframes for the unarmed Two Islands scenery only.
// Shapes, speeds of animated parts, and controls are not aircraft engineering.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export type ScenicAircraftId='tern'|'arclight';
export const isScenicAircraft=(s:string|undefined):s is ScenicAircraftId=>s==='tern'||s==='arclight';
type Body=[x:number,y:number,h:number,w:number];
type Section=[z:number,leading:number,trailing:number,y:number,h:number];
type Finish='shell'|'shade'|'accent'|'mark'|'frame'|'glass'|'trim'|'port'|'starboard';
type Part={mesh:T.Object3D;sign:number};

const shellPicture={
 tern:{shell:0xf8f1d8,shade:0x527570,accent:0x0b7670,mark:0xf5bb63,frame:0xb5c7b5,glass:0x194d60,trim:0x263a3d},
 arclight:{shell:0xe7eee9,shade:0x586a80,accent:0x213b5c,mark:0xf6a94f,frame:0x93a9b8,glass:0x20404e,trim:0x26323e},
} as const;

function skin(rows:Body[],segments=24,a0=0,a1=Math.PI*2) {
 const positions:number[]=[],faces:number[]=[];
 for(const [x,y,h,w] of rows)for(let i=0;i<=segments;i++){
  const a=a0+(a1-a0)*i/segments;
  positions.push(x,y+h*Math.cos(a),w*Math.sin(a));
 }
 return meshGrid(positions,faces,rows.length,segments+1);
}
function foil(rows:Section[],sign=1,fin=false){
 const positions:number[]=[],faces:number[]=[];
 // The faceted edge and curved top share the same small bevel profile.
 const section=[[0,0],[.12,.72],[.34,1],[.63,.67],[1,0],[.63,-.46],[.34,-.58],[.12,-.49],[0,0]];
 for(const [z,x0,x1,y,h] of rows)for(const [u,v] of section){
  const x=T.MathUtils.lerp(x0,x1,u),y0=y+h*v;
  positions.push(x,fin?z:y0,sign*(fin?y0:z));
 }
 return meshGrid(positions,faces,rows.length,section.length);
}
function meshGrid(p:number[],f:number[],rows:number,cols:number){
 for(let r=0;r<rows-1;r++)for(let i=0;i<cols-1;i++){
  const u=r*cols+i,v=u+cols;f.push(u,u+1,v,u+1,v+1,v);
 }
 // The left/right mirrored panels are rendered with double-sided paint.
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(f);g.computeVertexNormals();
 return g;
}
function placed(g:T.BufferGeometry,x:number,y:number,z:number){
 return g.translate(x,y,z);
}
function rod(a:T.Vector3,b:T.Vector3,w:number,segments=8){
 const diff=b.clone().sub(a),middle=a.clone().add(b).multiplyScalar(.5);
 return new T.CylinderGeometry(w,w,diff.length(),segments,1).applyMatrix4(
   new T.Matrix4().compose(middle,new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize()),new T.Vector3(1,1,1)));
}
function glint(x:number,y:number,z:number,r=.12){
 return placed(new T.SphereGeometry(r,10,6),x,y,z);
}

export function newScenicAircraft(id:ScenicAircraftId){
 const livery=shellPicture[id],dern=id==='tern';
 const finishes=new Map<Finish,T.Material>();
 for(const [name,color] of Object.entries(livery)){
  // Broad directional highlight on the painted shells, tighter glaze on the panorama.
  const glass=name==='glass',metal=name==='frame'||name==='trim';
  finishes.set(name as Finish,new T.MeshPhongMaterial({color,side:T.DoubleSide,
   shininess:glass?95:metal?42:22,specular:glass?0x849aa3:metal?0x546269:0x334755}));
 }
 finishes.set('port',new T.MeshBasicMaterial({color:0xff6441}));finishes.set('starboard',new T.MeshBasicMaterial({color:0x62e6c9}));
 const root=new T.Group(),pose=new T.Group(),batches=new Map<Finish,T.BufferGeometry[]>();
 root.name='two-islands:'+id;pose.name='scenery-pose';root.add(pose);
 const add=(n:Finish,g:T.BufferGeometry)=>{
  const a=batches.get(n)??[];a.push(g);batches.set(n,a);
 };
 const attach=(n:Finish,name:string,g:T.BufferGeometry,parent=pose)=>{
  const m=new T.Mesh(g,finishes.get(n));m.name=name;parent.add(m);return m;
 };
 const flank=(sgn:number,pts:Section[],n:Finish)=>add(n,foil(pts,sgn));
 function paintFoil(points:Section[],sign:number,isFin=false){
  // Assign colour to faces of a single continuous shell. Separate patches of
  // near-coplanar paint would flicker in the chase view as it banks.
  const g=foil(points,sign,isFin),indices=g.index!;
  const slots=new Map<Finish,number[]>();
  for(let row=0;row<points.length-1;row++)for(let segment=0;segment<8;segment++){
   const finish:Finish=isFin?(row===points.length-2?'mark':'accent'):
    row===points.length-2?'mark':(segment===0||segment===7)?'accent':segment>=4?'shade':'shell';
   const bucket=slots.get(finish)??[];
   const offset=(row*8+segment)*6;
   for(let i=0;i<6;i++)bucket.push(indices.getX(offset+i));
   slots.set(finish,bucket);
  }
  for(const [paint,index] of slots){const clone=g.clone();clone.setIndex(index);add(paint,clone);}
  g.dispose();
 }
 const body:Body[]=dern?[[-7,0,.08,.05],[-6.57,-.03,.22,.19],[-4.6,.01,.66,.52],[-2,.01,1.03,.98],[.13,.03,1.16,1.11],
   [2.75,.12,1.13,1.12],[4.55,.02,1.02,.96],[5.58,-.01,.78,.74],[6.51,-.05,.35,.40],[6.71,-.05,.025,.03]]
  :[[-7.9,.04,.04,.05],[-7.3,.04,.26,.32],[-5.7,.12,.63,.78],[-3.4,.14,1.22,1.28],[-.26,.19,1.46,1.49],
   [2.92,.13,1.48,1.54],[4.87,.11,1.30,1.32],[6.13,.10,.93,.94],[7.16,.08,.55,.51],[7.48,.08,.04,.06]];
 add('shell',skin(body,26,-1.49,1.49));
 add(dern?'shade':'accent',skin(body,26,1.68,2*Math.PI-1.68));
 for(const a of [-1.68,1.49])add(dern?'accent':'mark',skin(body,4,a,a+.19));
 const glazing:Body[]=dern?[[-.05,.31,.87,.88],[.71,.46,1.10,1.02],[2.46,.44,1.16,1.04],[3.51,.44,1.13,.99],[4.66,.23,.87,.89],[5.71,.05,.71,.68]]
  :[[-1.53,.38,1.32,1.30],[-.18,.53,1.49,1.41],[3.49,.51,1.42,1.43],[4.91,.39,1.34,1.31],[6.19,.21,.97,1.00],[6.73,.14,.74,.68]];
 add('glass',skin(glazing,26,-1.16,1.16));
 for(const i of [1,3,4]){
   const [x,y,h,w]=glazing[i];const edge:Body[]=[[x-.045,y,h+.016,w+.012],[x+.045,y,h+.016,w+.012]];
   add('frame',skin(edge,24,-1.18,1.18));
 }
 for(const center of [-.60,.60])add('frame',skin(glazing.map(([x,y,h,w])=>[x,y,h+.013,w+.013]),3,center,center+.044));
 const wing:Section[]=dern?[[.58,1.02,-2.15,-.37,.30],[3.2,.94,-2.31,-.34,.27],[5.8,.5,-1.75,-.11,.19],[8.4,-.22,-1.36,.16,.10],[9.15,-.68,-1.05,.37,.025]]
 :[[.64,1.65,-2.24,1.0,.33],[3.42,1.21,-2.75,1.14,.31],[6.28,.08,-2.65,1.55,.23],[9.38,-1.12,-2.70,1.92,.10],[10.49,-2.02,-2.66,2.24,.027]];
 const stabilizers:Part[]=[],tips:Part[]=[],propellers:T.Group[]=[];
 for(const s of [-1,1]){
  paintFoil(wing.map(([z,a,b,y,h],i)=>[z,a,b+(i>=2?.44:.04),y,h]),s);
  const ail=wing.slice(2).map(([z,a,b,y,h]):Section=>[z,b+.42,b-.13,y+.018,h*.30]);
  const anchor=new T.Vector3(ail[0][1],ail[0][3],s*ail[0][0]);
  const moving=attach('accent',s<0?'aileron-red':'aileron-green',foil(ail,s).translate(-anchor.x,-anchor.y,-anchor.z));
  moving.position.copy(anchor);tips.push({mesh:moving,sign:s});
  const [z,a,b,y]=wing.at(-1)!;add(s<0?'port':'starboard',glint((a+b)/2,y+.041,s*z,.13));
  const tail:Section[]=dern?[[.13,-5.45,-7.06,.23,.14],[1.56,-5.79,-7.17,.28,.11],[3.05,-6.55,-7.32,.50,.038]]
     :[[.16,-5.60,-7.88,.63,.17],[2.06,-6.02,-8.34,.77,.11],[3.62,-7.13,-8.49,1.09,.03]];
  flank(s,tail.map(([z,a,b,y,h])=>[z,a,b+.49,y,h]),'shell');
  const t=tail.map(([z,_,b,y,h]):Section=>[z,b+.47,b-.09,y+.04,.37*h]);
  const pivot=new T.Vector3(t[0][1],t[0][3],s*t[0][0]);
  const elev=attach('accent','elevator-'+s,foil(t,s).translate(-pivot.x,-pivot.y,-pivot.z));
  elev.position.copy(pivot);stabilizers.push({mesh:elev,sign:s});
  const center=(dern?3.05:4.25)*s,cy=dern?-.18:1.05;
  const pod:Body[]=dern?[[-1.88,cy,.08,.10],[-1.53,cy,.43,.45],[-.67,cy,.66,.58],[.67,cy,.67,.64],[1.59,cy,.56,.53],[1.99,cy,.22,.25]]
   :[[-2.14,cy-.03,.16,.24],[-1.82,cy,.58,.69],[-1.06,cy,.85,.91],[.46,cy,.93,1.04],[1.72,cy,.87,.94],[1.99,cy,.73,.82]];
  add(dern?'accent':'shell',placed(skin(pod,24),0,0,center));
  const stripe=pod.slice(2,5).map(([x,y,h,w]):Body=>[x,y,h+.018,w+.018]);
  add(dern?'mark':'accent',placed(skin(stripe,14,.61,2.25),0,0,center));
  if(!dern){
   add('shade',placed(skin([[-2.11,cy,.20,.29],[-2.32,cy,.14,.16],[-2.43,cy,.025,.04]],22),0,0,center));
   add('trim',placed(skin([[1.76,cy,.15,.16],[1.98,cy,.72,.81],[1.80,cy,.72,.80],[1.44,cy,.65,.75]],24),0,0,center));
   add('frame',placed(skin([[1.97,cy,.74,.83],[2.04,cy,.71,.8],[2.04,cy,.68,.77],[1.96,cy,.66,.77]],24),0,0,center));
  }
  const rotor=new T.Group();rotor.position.set(dern?2.025:1.936,cy,center);rotor.name='decorative-rotor-'+s;pose.add(rotor);
  add('trim',placed(skin([[dern?2.41:1.98,cy,.021,.023],[dern?2.22:1.91,cy,.16,.15],[1.99,cy,.22,.19],[1.85,cy,.16,.16]],16),0,0,center));
  const blades: T.BufferGeometry[]=[];
  for(let j=0;j<(dern?3:7);j++){
   const size=dern?1.43:.65,n=dern?3:7;
   const span:Section[]=[[.19,.09,-.06,0,.021],[.43,.10,-.13,.025,.023],[size,.05,-.08,-.16,.012]];
   blades.push(foil(span).rotateX(Math.PI*2*j/n));
  }
  const rotorGeom=mergeGeometries(blades)!;blades.forEach(b=>b.dispose());attach('trim','prop-or-fan',rotorGeom,rotor);propellers.push(rotor);
  // Glazing camera ports, doors and cabin windows are surface art, not modeled equipment.
  for(let i=0;i<(dern?2:4);i++){
   const x=(dern?-.66:-2.36)+i*.94,z=(dern?.93:1.47)*s,y=dern?.35:.49;
   add('glass',placed(new T.SphereGeometry(1,10,8).scale(dern?.36:.29,dern?.21:.19,.041),x,y,z));
  }
  const markX=dern?-4.15:-4.45;
  for(let i=0;i<3;i++){
   const x=markX+i*.19,z=(dern?.67:.93)*s;
   add('mark',placed(new T.BoxGeometry(.07,.023,.13),x,.65,z));
  }
 }
 const fin:Section[]=dern?[[.18,-4.88,-7.14,0,.17],[1.22,-5.40,-7.20,0,.14],[2.68,-6.40,-7.39,0,.09],[3.02,-6.95,-7.25,0,.027]]
   :[[.62,-5.43,-7.97,0,.21],[1.66,-6.02,-8.25,0,.18],[3.20,-6.99,-8.76,0,.12],[3.77,-7.81,-8.74,0,.028]];
 paintFoil(fin.map(([z,a,b,y,h])=>[z,a,b+.32,y,h]),1,true);
 const rudderPivot=new T.Vector3(fin[0][2]+.36,fin[0][0],0);
 const rudder=attach('frame','rudder',foil(fin.map(([z,_,b,y,h])=>[z,b+.36,b-.045,y,h*.55]),1,true)
  .translate(-rudderPivot.x,-rudderPivot.y,0));
 rudder.position.copy(rudderPivot);
 add('frame',rod(new T.Vector3(dern?-3.4:-4.35,dern?.90:1.18,0),new T.Vector3(dern?-3.7:-4.63,dern?1.46:1.73,0),.037));
 add('mark',glint(dern?-6.97:-8.72,dern?2.97:3.72,0,.087));

 for(const [mat,geos] of batches){
  // All static paint/details of one finish use a single submission.
  const normalized=geos.map(g=>{const c=g.index?g.toNonIndexed():g;
   // Untextured finishes do not need UVs from the stock primitives.
   c.deleteAttribute('uv');return c;});
  const merged=mergeGeometries(normalized)!;
  attach(mat,'finish:'+mat,merged);normalized.forEach(g=>g.dispose());geos.forEach(g=>g.dispose());
 }
 const targetTurn=new T.Vector2(), aim=new T.Vector3();
 let bank=0,climb=0,sweep=0;
 function motion(dt:number,turn:number,rise:number,running:boolean,tempo:number){
  if(!running)return;
  const mix=1-Math.exp(-Math.min(.075,dt)*5.3);
  targetTurn.set(T.MathUtils.clamp(turn,-1,1),T.MathUtils.clamp(rise,-1,1));sweep+=dt*tempo*(dern?11.3:22.7);
  bank=T.MathUtils.lerp(bank,-targetTurn.x*.36,mix);climb=T.MathUtils.lerp(climb,targetTurn.y*.10,mix);
  pose.rotation.set(bank,0,climb,'ZXY');
  for(const o of tips)o.mesh.rotation.z=.17*bank*o.sign;
  for(const o of stabilizers)o.mesh.rotation.z=-1.5*climb;
  rudder.rotation.y=bank*.44;
  propellers.forEach((o,i)=>{o.rotation.x=sweep*(i?-1:1);});
 }
 function resetPose(){
  targetTurn.set(0,0);sweep=0;bank=0;climb=0;pose.rotation.set(0,0,0);
  [...tips,...stabilizers].forEach(p=>p.mesh.rotation.z=0);
  rudder.rotation.y=0;propellers.forEach(p=>p.rotation.x=0);
 }
 function camera(c:T.PerspectiveCamera,x:number,y:number,z:number,heading:number){
  root.position.set(x,y,z);root.rotation.y=-heading;
  const dx=Math.cos(heading),dz=Math.sin(heading),sx=-dz,sz=dx;
  const back=Math.min(73,Math.max(28,26.5/Math.max(.35,c.aspect))),off=Math.min(4.6,back*.12);
  c.position.set(x-dx*back+sx*off,y+10+back*.036,z-dz*back+sz*off);
  aim.set(x+dx*6,y+1.6,z+dz*6);c.lookAt(aim);
  c.rotateZ(bank*.12);
  return Math.atan2(aim.z-c.position.z,aim.x-c.position.x);
 }
 return {root,pose,motion,resetPose,camera};
}
