/** Fictional art courtyard attached to the north end of the existing pier walk.
 * Coordinates are local to the boardwalk; no data from an actual port. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export const printFixtures=[
 {x:0,z:-28.25,w:2.8,d:1.16,front:{x:0,z:-26.95}},
 {x:6.1,z:-26.5,w:1.45,d:1.37,front:{x:4.68,z:-26.5}},
 {x:6.7,z:-31,w:4.5,d:.34,front:{x:6.7,z:-29.95}},
] as const;
export function onQuay(x:number,z:number){
 // Rounded avatar edges stay inside the pier, both rails and the studio counters.
 const ground=(Math.abs(x)<=2.03&&z>=-16.21&&z<=16.2)
  ||(Math.abs(x)<=1.25&&z>=-21.65&&z<=-16.2)
  ||(x>=-2.63&&x<=9.38&&z>=-31.82&&z<=-21.64);
 return ground&&!printFixtures.some(f=>Math.hypot(Math.max(0,Math.abs(x-f.x)-f.w/2),Math.max(0,Math.abs(z-f.z)-f.d/2))<.28);
}
export function walkQuay(x:number,z:number,dx:number,dz:number){
 const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.07));
 for(let i=0;i<n;i++){if(onQuay(x+dx/n,z))x+=dx/n;else if(z>=-16.2)x=T.MathUtils.clamp(x+dx/n,-2.03,2.03);
  if(onQuay(x,z+dz/n))z+=dz/n;else if(z>=-16.2&&z+dz/n>16.2)z=16.2;}
 return {x,z};
}
export const printNear=(x:number,z:number,stage:number)=>stage>=0&&stage<3&&Math.hypot(x-printFixtures[stage].front.x,z-printFixtures[stage].front.z)<.97;
export function buildSunprint(){
 const root=new T.Group();root.name='Sunprint Yard · shutter, rinse and drying line';
 const pieces:T.BufferGeometry[]=[],ink=new T.Color();
 const add=(src:T.BufferGeometry,c:number)=>{
  const g=src.index?src.toNonIndexed():src;if(g!==src)src.dispose();const n=g.getAttribute('position').count,col=new Float32Array(n*3);
  ink.setHex(c);for(let i=0;i<n;i++)ink.toArray(col,i*3);g.setAttribute('color',new T.BufferAttribute(col,3));pieces.push(g);
 };
 const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>add(new T.BoxGeometry(w,h,d).translate(x,y,z),c);
 const rod=(x:number,y:number,z:number,X:number,Y:number,Z:number,r:number,c:number)=>{
  const a=new T.Vector3(x,y,z),b=new T.Vector3(X,Y,Z),v=b.clone().sub(a);add(new T.CylinderGeometry(r,r,v.length(),7).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize())).translate((x+X)/2,(y+Y)/2,(z+Z)/2),c);};
 const blue=0x284e72,teal=0x4c8689,tile=0xc7bca6,ochre=0xcf904d,steel=0x597076,pale=0xefdcad;
 box(0,-.06,-19.3,3.2,.18,5.20,tile);box(3.35,-.08,-26.88,12.9,.22,11.1,0xd4c5af);
 for(let i=0;i<11;i++)box(3.35,.032,-21.58-i*1.01,12.85,.012,.024,0xa7a294);
 for(let i=0;i<13;i++)box(-2.66+i,.033,-26.9,.02,.014,11.0,0xb1a997);
 // Brass floor inlays are continuous directions, not points or collectible gates.
 for(const x of [-.54,.54])box(x,.043,-21.45,.04,.018,9.2,ochre);
 for(const x of [-1.58,1.58]){
  for(const z of [-17.35,-19.55,-21.60])box(x,.48,z,.09,.9,.12,steel);
  box(x,.91,-19.44,.11,.075,4.25,teal);}
 for(const x of [-3.0,9.73]){
  for(let i=0;i<5;i++)box(x,.48,-21.67-i*2.65,.1,.92,.10,steel);
  box(x,.96,-26.88,.12,.09,10.72,teal);}
 for(const [x,w] of [[-2.32,1.35],[5.72,8.04]])box(x,.92,-21.51,w,.1,.1,teal);
 box(3.36,.64,-32.36,12.9,1.21,.18,blue);
 for(let i=0;i<18;i++)box(-2.63+i*.69,.67,-32.25,.63,.77,.031,[teal,0x698c8b,0x80a294][i%3]);
 // A stepped wing of high cloth strips stands behind the rack, so no flat roof blocks the player.
 for(let i=0;i<3;i++){
  const x=-2+i*4.7;rod(x,.02,-32.2,x,3.35,-32.2,.065,steel);
  rod(x,3.3,-32.2,x,3.77,-30.62,.045,steel);
  const cover=new T.BoxGeometry(4.3,.055,1.48).rotateX(-.26).translate(x+1.78,3.51,-31.41);add(cover,[0xce9a55,0x688885,0xd8ba80][i]);}
 const [frame,tub,rack]=printFixtures;
 for(const s of [-1,1])for(const z of [-1,1])box(frame.x+s*1.18,.46,frame.z+z*.45,.13,.9,.13,blue);
 box(frame.x,.94,frame.z,frame.w,.16,frame.d,ochre);
 box(0,1.035,frame.z,1.67,.045,.86,0x2e5d73);box(0,1.07,frame.z,.93,.025,.64,0xe7dcb9);
 // Tray has four enamel sides around a recessed water surface.
 box(tub.x,.55,tub.z,1.34,1.02,1.24,teal);box(tub.x,1.09,tub.z,1.36,.035,1.28,0x559da2);
 for(const s of [-1,1]){box(tub.x+s*.69,1.13,tub.z,.08,.2,1.37,pale);box(tub.x,1.13,tub.z+s*.645,1.33,.2,.08,pale);}
 for(const s of [-1,1]){box(rack.x+s*2.16,1.12,rack.z,.13,2.15,.18,steel);box(rack.x+s*2.16,.10,rack.z,.34,.2,.34,teal);}
 rod(rack.x-2.16,1.96,rack.z,rack.x+2.16,1.96,rack.z,.018,blue);
 for(const xx of [rack.x-1.42,rack.x+1.48]){box(xx,1.35,rack.z,.75,1.02,.045,pale);box(xx,1.40,rack.z+.03,.62,.81,.025,teal);}
 const merged=mergeGeometries(pieces)!;pieces.forEach(g=>g.dispose());const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.84});
 root.add(new T.Mesh(merged,m));pieces.length=0;
 // Finished cyan postcard: a pale branching seaweed silhouette on a Prussian-blue panel.
 box(6.7,1.40,rack.z+.04,1.24,1.11,.045,0x224974);
 for(const s of [-1,1])box(6.7+s*.43,1.96,rack.z+.05,.065,.16,.07,ochre);
 rod(6.50,.96,rack.z+.076,6.89,1.84,rack.z+.076,.023,pale);
 for(let i=0;i<5;i++){const x=6.57+i*.062,y=1.11+i*.135;
  rod(x,y,rack.z+.076,x-.21,y+.126,rack.z+.076,.027,pale);rod(x+.04,y+.05,rack.z+.076,x+.22,y+.27,rack.z+.076,.024,pale);}
 const leafGeo=mergeGeometries(pieces)!;pieces.forEach(g=>g.dispose());const sheet=new T.Mesh(leafGeo,m);root.add(sheet);sheet.visible=false;
 const plate=new T.Mesh(new T.BoxGeometry(.95,.045,.68),new T.MeshStandardMaterial({color:0xc99f68}));
 plate.position.set(0,1.13,frame.z-.23);root.add(plate);
 const proof=new T.Mesh(new T.BoxGeometry(.70,.016,.72),new T.MeshStandardMaterial({color:0x2b60a0}));
 proof.position.set(tub.x,1.12,tub.z);root.add(proof);
 const sync=(stage:number)=>{plate.rotation.x=stage===1?-.82:0;plate.position.y=stage===1?1.42:1.13;proof.visible=stage===2;sheet.visible=stage>=3;};sync(0);
 return {root,sheet,sync};
}
