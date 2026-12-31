import * as T from 'three';
import {districtBuildings,districtWalls,type DistrictYard} from './districtYard';
import {buildPracticeExterior} from './render/practiceExterior';
import {createDistrictInterior} from './districtInterior';

function sign(text:string,w:number,h:number){
  const c=document.createElement('canvas');c.width=640;c.height=144;
  const ctx=c.getContext('2d')!;
  ctx.fillStyle='#203432';ctx.fillRect(0,0,c.width,c.height);
  ctx.fillStyle='#ffdf98';ctx.fillRect(13,14,6,116);
  ctx.fillStyle='#f2ede1';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 59px sans-serif';ctx.fillText(text,327,76,586);
  const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;
  return new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex}));
}
/** Shared solids with independent shell art; the open top is an intentional cutaway. */
export function buildDistrict(){
  const root=new T.Group(),cube=new T.BoxGeometry();
  const material=(color:number)=>new T.MeshStandardMaterial({color,roughness:.82});
  const parts=new Map<number,T.Matrix4[]>(),matrix=new T.Matrix4(),v=new T.Vector3();
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,col:number)=>{
    const a=parts.get(col)??[];if(!parts.has(col))parts.set(col,a);
    a.push(matrix.makeScale(w,h,d).setPosition(v.set(x,y,z)).clone());
  };
  // The striped apron and inset slots read from the seat as well as from a walking view.
  box(68,-.052,5,81,.035,24,0x596666);
  const gates:T.Group[]=[],marks:T.MeshBasicMaterial[]=[];
  for(const [i,b] of districtBuildings.entries()){
    const x=b.x,z=b.z,c=b.tint;
    for(const r of districtWalls)box(x+r[0],3.45,z+r[1],r[2],7,r[3],0x82928e);
    box(x,-.048,z,20,.04,22,0x53625e);
    for(const side of [-1,1]){
      for(let k=-3;k<=3;k++){
        box(x+side*9.65,3.42,z+k*3,.23,6.88,.28,0x354d4f);
        box(x+side*10.25,3.43,z+k*3,.13,6.92,.16,0x596a69);
      }
      box(x+side*6.17,3.22,z-11,.32,6.45,.64,c);
      box(x+side*9.12,3.47,z-11.24,1.06,1.65,.10,0x355253);
      for(const y of [2.87,3.15,3.43,3.71,3.99])box(x+side*9.12,y,z-11.32,.90,.065,.10,0xb3b9aa);
      for(let k=0;k<5;k++)box(x+side*5.75,-.017,z-15-k*1.4,.13,.015,.88,c);
      box(x+side*10,7.04,z,.62,.22,22.55,0x466660);
    }
    box(x,6.82,z-11,20.5,.65,.70,0x365051);
    const label=sign(['01 / WORKSHOP','02 / SUPPLY','03 / INSPECTION'][i],7.4,1.18);label.position.set(x,6.9,z-11.45);label.rotation.y=Math.PI;root.add(label);
    box(x,7.04,z+11,20.48,.22,.56,0x466660);
    const shutter=new T.Group();shutter.position.set(x,6.2,z-11);
    const skin=new T.InstancedMesh(cube,material(c),11);
    for(let k=0;k<11;k++)skin.setMatrixAt(k,matrix.makeScale(11.85,.525,.26).setPosition(v.set(0,-(k+.5)*6.2/11,0)));
    shutter.add(skin);root.add(shutter);gates.push(shutter);
    const exterior=buildPracticeExterior(b.id);exterior.position.set(x,0,z);root.add(exterior);
    const crate=createDistrictInterior(b.id);crate.position.set(x,0,z);root.add(crate);
    const ringMat=new T.MeshBasicMaterial({color:c,side:T.DoubleSide});
    const ring=new T.Mesh(new T.RingGeometry(2.18,2.38,48).rotateX(-Math.PI/2),ringMat);
    ring.position.set(x+b.gx,.008,z+b.gz);root.add(ring);marks.push(ringMat);
  }
  for(const [color,instances] of parts){
    const draw=new T.InstancedMesh(cube,material(color),instances.length);
    instances.forEach((m,i)=>draw.setMatrixAt(i,m));draw.computeBoundingSphere();root.add(draw);
  }
  root.name='training district / three open-top halls';
  return {root,sync(yard:DistrictYard){yard.gates.forEach((g,i)=>{
    gates[i].scale.y=Math.max(.014,1-g.amount);
    if(g.logged)marks[i].color.setHex(0x90f1a8);else marks[i].color.setHex(districtBuildings[i].tint);
  });}};
}
