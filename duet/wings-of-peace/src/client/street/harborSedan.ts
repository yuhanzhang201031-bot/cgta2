/** An original four-door harbor commuter, drawn to the existing traffic wheelbase.
 * Body artwork only: same actor, four separately instanced road wheels, no new material. */
import * as T from 'three';
type V=[number,number,number];
export function harborSedan(){
 const pos:number[]=[],rgb:number[]=[],color=new T.Color();
 const paint=0x547f8e,shoulder=0x6992a0,roof=0x668e9b,lower=0x395a67,matte=0x29363b,black=0x17262f;
 const face=(p:V[],normal:V,colorHex:number)=>{
  const a=new T.Vector3(...p[0]), b=new T.Vector3(...p[1]), c=new T.Vector3(...p[2]);
  const flip=b.sub(a).cross(c.sub(a)).dot(new T.Vector3(...normal))<0;
  color.setHex(colorHex);
  for(let i=1;i+1<p.length;i++)for(const n of flip?[0,i+1,i]:[0,i,i+1]){
   pos.push(...p[n]);rgb.push(color.r,color.g,color.b);
  }
 };
 const interp=(keys:number[][],z:number,col:number)=>{
  for(let i=1;i<keys.length;i++)if(z<=keys[i][0]){
   const a=keys[i-1],b=keys[i],k=Math.max(0,(z-a[0])/(b[0]-a[0]));return (1-k)*a[col]+k*b[col];
  }
  return keys[keys.length-1][col];
 };
 // Width, shoulder height and deck crown. Independent bustle/bonnet lengths
 // make it read as a sedan from the side instead of a box with a box on top.
 const deck=[[-2.10,.74,.725,.79],[-1.91,.88,.812,.875],[-1.46,.93,.85,.918],[-.74,.94,.862,.943],[.58,.94,.835,.924],[1.46,.92,.788,.860],[1.91,.85,.747,.785],[2.1,.73,.685,.717]];
 const ax=1.46,R=.402,cy=.319;
 const arched=(z:number)=>{const dz=Math.abs(Math.abs(z)-ax);return dz>R+.00001?.224:cy+Math.sqrt(Math.max(0,R*R-dz*dz));};
 const stations=[-2.1,-1.91,...[-1,1].flatMap(s=>[-1,-.8,-.53,0,.53,.8,1].map(t=>s*ax+R*t)),-.84,-.12,.70,1.91,2.1].sort((a,b)=>a-b);
 for(let i=1;i<stations.length;i++){
  const zz=[stations[i-1],stations[i]];
  for(const s of [-1,1]){
   const rows=zz.map((z):V[]=>{
    const w=interp(deck,z,1),y=interp(deck,z,2),h=interp(deck,z,3),foot=arched(z);
    return [[s*(w-.19),foot+.012,z],[s*(w-.045),foot,z],[s*w,y-.052,z],[s*(w-.035),y,z],[s*(w-.21),h,z],[0,h+.01,z]];
   });
   for(let j=0;j<5;j++)face([rows[0][j],rows[1][j],rows[1][j+1],rows[0][j+1]],j===0?[0,-1,0]:j<3?[s,.16,0]:[0,1,0],[matte,paint,shoulder,shoulder,roof][j]);
  }
 }
 for(const end of [-1,1]){
  const z=end*2.1,w=interp(deck,z,1),y=interp(deck,z,2),top=interp(deck,z,3);
  face([[-w+.045,.224,z],[w-.045,.224,z],[w,y-.052,z],[w-.035,y,z],[w-.21,top,z],[0,top+.01,z],[-w+.21,top,z],[-w+.035,y,z],[-w,y-.052,z]],[0,0,end],paint);
  const lens=(x1:number,x2:number,y1:number,y2:number,h:number,t:number)=>{
   const zf=z+end*.002;
   face([[x1,y1,zf],[x2,y2,zf],[x2,y2+h,zf],[x1,y1+h,zf]],[0,0,end],t);
  };
  for(const s of [-1,1]){
   lens(s*.34,s*.705,end===1?.596:.604,end===1?.612:.644,end===1?.070:.089,end===1?0xe2ede5:0x9f3a3c);
   lens(s*.39,s*.68,end===1?.578:.584,end===1?.594:.617,.015,end===1?0xd2995c:0xca6056);
  }
  lens(-.28,.28,.42,.42,.076,matte);lens(-.19,.19,.465,.465,.092,0xb5babc);
  lens(-.62,.62,.303,.303,.047,lower);
 }
 // Longitudinal roof stations: outer glazing lies on the same ruled shell
 // as its narrow metallic pillars, so no floating box panes or z-fighting.
 const cabin=[[-1.31,.807,.904,.955],[-.775,.664,.915,1.411],[-.53,.617,.920,1.465],[.14,.618,.918,1.47],[.337,.658,.916,1.423],[.956,.804,.887,.946]];
 const at=(z:number,u:number,s:number,off=0):V=>{
  const shellW=interp(cabin,z,1),belt=interp(cabin,z,2),top=interp(cabin,z,3);
  return [s*((1-u)*.829+u*shellW+off),belt+(top-belt)*u,z];
 };
 for(let i=1;i<cabin.length;i++){
  const z0=cabin[i-1][0],z1=cabin[i][0];
  for(const s of [-1,1]){
   face([at(z0,0,s),at(z1,0,s),at(z1,1,s),at(z0,1,s)],[s,0,0],i===1||i===5?paint:black);
   const sill=(z:number):V=>[s*.895,interp(deck,z,2)+.003,z];
   face([sill(z0),sill(z1),at(z1,0,s),at(z0,0,s)],[s,.8,0],shoulder);
  }
  const wind=i===1||i===5, edge=.039;
  for(const s of [-1,1]){
   const e0=at(z0,1,s),e1=at(z1,1,s),f0:V=[e0[0]-s*edge,e0[1]+.004,z0],f1:V=[e1[0]-s*edge,e1[1]+.004,z1];
   face([e0,e1,f1,f0],[0,1,0],roof);
   face([f0,f1,[0,e1[1]+.009,z1],[0,e0[1]+.009,z0]],[0,1,0],wind?(i===1?0x415761:0x435f6a):roof);
  }
 }
 for(const s of [-1,1]){
  // Window rails, B pillar and forward quarter light: long side panes conform
  // to each change in roof angle rather than floating over the curved shell.
  const pane=(z0:number,z1:number,tint:number)=>{
   const cuts=[z0,...cabin.slice(1,-1).map(r=>r[0]).filter(z=>z>z0&&z<z1),z1];
   for(let i=1;i<cuts.length;i++){
    const a=cuts[i-1],b=cuts[i];
    face([at(a,.12,s,.002),at(b,.12,s,.002),at(b,.91,s,.002),at(a,.91,s,.002)],[s,0,0],tint);
    face([at(a,.77,s,.004),at(b,.77,s,.004),at(b,.84,s,.004),at(a,.84,s,.004)],[s,0,0],0x67818a);
   }
  };
  pane(-1.15,-.94,0x455863);pane(-.91,-.18,0x455f69);pane(-.127,.695,0x4d6974);pane(.723,.805,0x516c78);
  // Door shutlines and recessed handles hug the bend of the outer flank.
  for(const z of [-.86,-.14,.70]){
   const w=interp(deck,z,1),hi=interp(deck,z,2)-.073,lo=.323,base=arched(z);
   const x=(y:number)=>s*(w-.045+.045*Math.max(0,Math.min(1,(y-base)/(hi+.021-base)))+.002);
   face([[x(hi),hi,z],[x(hi),hi,z+.009],[x(lo),lo,z+.056],[x(lo),lo,z+.047]],[s,0,0],lower);
  }
  for(const z of [-.71,.018]){
   const y=interp(deck,z,2)-.089,w=interp(deck,z,1);
   face([[s*(w+.001),y,z],[s*(w+.001),y,z+.128],[s*(w+.002),y+.021,z+.113],[s*(w+.002),y+.021,z+.009]],[s,0,0],0x9caeae);
  }
  const v=(x:number,y:number,z:number):V=>[x*s,y,z];
  const a=v(.816,.985,.62),b=v(.853,.984,.74),c=v(1.041,1.007,.687),d=v(1.019,1.014,.530),e=v(.894,1.066,.612);
  face([a,b,c,d],[0,-1,0],black);face([b,c,e],[0,0,1],roof);face([c,d,e],[s,0,0],paint);face([d,a,e],[0,0,-1],0x536d77);face([a,b,e],[0,1,0],paint);
 }
 const g=new T.BufferGeometry();
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.computeVertexNormals();
 return g;
}
