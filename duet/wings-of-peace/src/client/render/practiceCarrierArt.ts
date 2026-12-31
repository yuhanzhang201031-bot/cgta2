import * as T from 'three';
import { deckReady } from '../flightRoster';
import type { PracticeCarrier } from '../carrierPractice';

function box(g:T.Object3D,mat:T.Material,w:number,h:number,l:number,x:number,y:number,z:number,name='') {
  const m=new T.Mesh(new T.BoxGeometry(w,h,l),mat);
  m.name=name;m.position.set(x,y,z);g.add(m);return m;
}
/** Original stationary scenic hull, no weapon systems or real ship dimensions. */
export function carrierArt(c:PracticeCarrier) {
  const g=new T.Group(), f=c.strip;
  const {length:l,width:w,y:h}=f;
  const mat=(color:number,r=.8,m=.21)=>new T.MeshStandardMaterial({color,roughness:r,metalness:m});
  const deck=mat(c.color),body=mat(c.variant?0x73868b:0x616e77),edge=mat(0x34424c), glass=mat(0x163039,.25,.48);
  const light=mat(0xe5edf4),gold=mat(0xf1be6a),track=mat(0x252f39),orange=mat(0xb45c43);
  box(g,deck,w,1.1,l,0,-.55,0,'flight-deck');
  // Distinct side galleries well below the lane; no protrusions in the collision surface.
  if(c.variant){
    box(g,edge,11,.95,103,-w*.5-1.9,-1.26,-l*.11);
    box(g,body,7,1.2,92,-w*.5-2.4,-2.4,-l*.10);
  }else{
    box(g,edge,8,1.25,58,w*.5+1.8,-1.61,-l*.22);
    box(g,edge,9,1.25,70,-w*.5-2.4,-1.61,l*.25);
  }
  const shape=[[-.5,-.5],[.5,-.5],[.56,-.28],[.56,.30],[.41,.44],[.17,.53],[-.22,.53],[-.47,.42],[-.56,.24],[-.56,-.33]];
  const pos:number[]=[],tri=(a:number[],b:number[],c:number[])=>pos.push(...a,...b,...c);
  for(let i=0;i<shape.length;i++){
    const [sx,sz]=shape[i],[tx,tz]=shape[(i+1)%shape.length];
    const a=[sx*w,-1.1,sz*l], b=[tx*w,-1.1,tz*l], c=[tx*w*.76,-h-2,tz*l*.94], d=[sx*w*.76,-h-2,sz*l*.94];
    tri(a,c,b);tri(a,d,c);tri([0,-1.1,0],a,b);
  }
  const hull=new T.BufferGeometry();hull.setAttribute('position',new T.Float32BufferAttribute(pos,3));hull.computeVertexNormals();
  body.side=T.DoubleSide;g.add(new T.Mesh(hull,body));
  for(const side of [-1,1]) {
    box(g,edge,1,1.2,l*.97,side*(w*.5-.6),-1.3,0);
    for(let z=-l*.45;z<l*.46;z+=14) {
      box(g,gold,.38,.028,1.3,side*(w*.5-1.6),.014,z);
      box(g,edge,2.2,.9,3.8,side*w*.51,-1.5,z);
      if(z<l*.32&&z>-l*.43)box(g,light,1.8,.10,.16,side*w*.48,.052,z);
      if((Math.round((z+l*.45)/14))%3===0){
        box(g,body,1.7,1.6,6.6,side*w*.51,-3,z+.32);
        box(g,track,1.72,1.14,5.8,side*w*.51,-3,z+.32);
        box(g,orange,1.73,.41,4.3,side*w*.51,-3.07,z+.32);
      }
      box(g,light,.3,.024,1.2,side*11,.014,z);
    }
  }
  for(let z=-l*.46;z<l*.46;z+=15) box(g,light,.4,.022,8,0,.014,z);
  for(const z of [-l*.46,l*.46]) for(let x=-10;x<=10;x+=4) box(g,light,1.8,.024,5.5,x,.02,z);
  for(const z of [-.12,-.08,-.04]) box(g,gold,23,.024,.33,0,.019,z*l);
  for(const side of [-1,1]){
    box(g,track,.42,.022,l*.45,side*2.3,.011,l*.14);
    for(let j=0;j<12;j++)box(g,j%3===0?gold:edge,.25,.022,4.2,side*(w*.31+j*(c.variant?.4:.14)),.016,-l*.34+j*11);
  }
  for(const z of [l*.27,-l*.225]) {
    const x=c.variant?-w*.38:w*.35;
    box(g,edge,12,.025,21,x,.014,z);
    for(const a of [-5.9,5.9])box(g,gold,.22,.021,21,x+a,.028,z);
    for(const a of [-10.1,10.1])box(g,gold,12,.021,.22,x,.028,z+a);
  }
  const x=w*.37,z=l*(c.variant?.18:.09);
  box(g,body,w*.22,8,35,x,4,z);box(g,edge,w*.23,1,36,x,8.5,z);
  box(g,body,w*.2,5,27,x,11,z+2);box(g,glass,w*.212,1.8,26,x,12.15,z+2);
  box(g,body,w*.24,.9,30,x,13.5,z+2);
  for(let i=0;i<8;i++)box(g,body,w*.22,1.88,.28,x,12.16,z-9+i*3.2);
  for(const dz of [-10,9]){
    box(g,body,w*.27,1,3,x,8,z+dz);
    box(g,light,w*.275,.12,.16,x,8.67,z+dz);
  }
  for(const edgeX of [-1,1]){
    box(g,track,.19,.37,25,x+edgeX*w*.114,5.7,z);
    for(let j=0;j<6;j++)box(g,glass,.21,.64,1.24,x+edgeX*w*.11,4.5,z-10+j*3.8);
  }
  for(let j=0;j<4;j++){
    box(g,light,.28,.28,.91,x-2.1+j*1.42,14.08,z+14);
  }
  box(g,edge,1.2,7,1.2,x,17,z-3);
  box(g,orange,7,.32,.35,x,19.25,z-3);
  if(c.variant){
    box(g,body,6,6,13,x,3,z-31);box(g,glass,6.2,1.25,12,x,5.25,z-31);
    box(g,edge,1.25,11,1.25,x-2,11,z-32);
    box(g,light,4,.35,.42,x-2,15.3,z-32);
    box(g,edge,8.4,1,16,x,1.9,z-31);
  } else {
    box(g,body,7.2,3.4,7.5,x+1,14.56,z-10);
    box(g,edge,8,1,8.4,x+1,16.5,z-10);
    box(g,glass,6.2,1.26,.45,x+1,15.45,z-13.6);
  }
  g.rotation.y=f.heading;g.position.set(f.x,h,f.z);g.name=c.label;
  return g;
}

const HOOK='practice-arrest-hook';
export function fitHook(root:T.Group,id:string,L:number) {
  if(!deckReady(id))return;
  const hook=new T.Group();hook.name=HOOK;
  const z=-L*(id==='f14d'?.353:.415);
  hook.position.set(0,-.34,z);
  const dark=new T.MeshStandardMaterial({color:0x343c40,roughness:.64,metalness:.6});
  const metal=new T.MeshStandardMaterial({color:0x9da6a8,roughness:.41,metalness:.72});
  const near=root.getObjectByName('near')??root;
  box(near,dark,.36,.095,1.66,0,-.285,z-.624,'hook-recess');
  const shaft=new T.Mesh(new T.CylinderGeometry(.055,.067,1.35,10).rotateX(Math.PI/2),metal);
  shaft.position.z=-.65;hook.add(shaft);
  box(hook,dark,.20,.17,.24,0,-.08,-1.30);
  box(hook,metal,.205,.115,.15,0,-.14,-1.39);
  near.add(hook);
}
export function showHook(root:T.Group,amount:number) {
  const hook=root.getObjectByName(HOOK);
  if(hook)hook.rotation.x=-.87*amount;
}
export function disposeCarrier(g:T.Group){
  const materials=new Set<T.Material>();
  g.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();if(o.material instanceof T.Material)materials.add(o.material);}});
  for(const m of materials)m.dispose();
}
