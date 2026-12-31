import * as T from 'three';
import {RNG,lerp,smoothstep} from '../../shared/noise';
import type {World} from '../../shared/world';
import {Reserve} from '../street/grid';

// Two existing rocky banks of the fictional fjord. Solve the exposed
// elevation contours on the actual slope; nothing is written to World.
export const FJORD_BANKS=[
 {side:-1,from:-1790,to:-1456,seed:57},
 {side:1,from:-1078,to:-502,seed:83},
] as const;
type Bench={x:number;z:number;y:number;dx:number;dz:number;side:number;span:number;depth:number;rise:number;key:number;vein:number};
const slope=(z:number)=>700+Math.sin(z*.0011)*180;

// Same two shore faces in the existing terrain atlas. Amount is baked into
// the original Alpine rock field, not a new overlay texture or geometry.
export function fjordExposure(x:number,z:number,h:number,grade:number){
 if(h<.2||h>27||grade<.27)return 0;
 for(const bank of FJORD_BANKS){
   if(z<bank.from||z>bank.to)continue;
   const across=(x-slope(z))*bank.side;
   if(across<135||across>410)continue;
   const length=smoothstep(bank.from,bank.from+27,z)*(1-smoothstep(bank.to-27,bank.to,z));
   const height=smoothstep(.2,3,h)*(1-smoothstep(16,27,h));
   const ash=.78+.16*Math.sin(z*.025+x*.017)+.06*Math.cos(z*.072-x*.23);
   return height*length*smoothstep(.27,.54,grade)*ash;
 }
 return 0;
}

function contour(w:World,z:number,side:number,y:number){
 const o=slope(z),h=(x:number)=>w.heightAt(o+side*x,z);
 let lo=108,hi=392;
 if(h(lo)>=y||h(hi)<y)return undefined;
 for(let p=0;p<13;p++){const m=(lo+hi)*.5;if(h(m)<y)lo=m;else hi=m;}
 return o+side*(lo+hi)*.5;
}

export function fjordBenches(w:World):Bench[]{
 if(w.def.id!=='alpine')return [];
 const guard=new Reserve(w),answer:Bench[]=[];
 for(const line of FJORD_BANKS){
  const r=new RNG(w.def.seed+line.seed);
  for(let k=0;k<4;k++){
   // Across the short shore face, exposed upper ledges grow wider and
   // lighter. Interrupted rows read as ribs of the same folded rock, not
   // a row of identical boulders.
   for(let z=line.from+k*7+r.range(0,10);z<line.to-8;){
    const here=z,span=r.range(9,29);
    z+=span*r.range(.92,1.44);
    if(r.next()<.15)continue;
    const height=[2.22,5.25,8.85,13.35][k]+1.66*Math.sin(here*.024+k*.68)+r.range(-.58,.56);
    const x=contour(w,here,line.side,height),a=contour(w,here-4,line.side,height),b=contour(w,here+4,line.side,height);
    if(x===undefined||a===undefined||b===undefined)continue;
    const a0=Math.hypot(b-a,8),dx=(b-a)/a0,dz=8/a0;
    const depth=r.range(1.7,4.10)+k*.18;
    const lean=.34*Math.sin(here*.035+k*.94)+r.range(-.17,.17);
    const cs=Math.cos(lean),sn=Math.sin(lean);
    const reach=Math.hypot(.58*span,depth+1.4);
    // Do not make a road bank, pier, building facade or navigable water
    // look solid in a different place from the existing scenery.
    if(guard.paved(x,here,reach+3)||w.pierAt(x,here,reach+8)||
      w.bridges.some(b=>Math.abs(here-b.z1)<48&&Math.abs(here-b.z2)<48)||
      w.buildings.some(b=>Math.hypot(x-b.x,here-b.z)<Math.hypot(b.w,b.d)*.5+reach+3))continue;
    const ny=w.normalAt(x,here)[1];
    if(ny>.98||ny<.47)continue;
    answer.push({x,z:here,y:w.heightAt(x,here),dx:dx*cs+dz*sn,dz:dz*cs-dx*sn,side:line.side,span,depth,
      rise:r.range(.48,.98),key:r.int(50,999999),vein:k});
   }
  }
 }
 return answer;
}

export const ledgeGrain=/* glsl */ `
  float foliation = vFjordPoint.y * 1.77 + dot(vFjordPoint.xz,vec2(.069,.102));
  float warp = sin(dot(vFjordPoint.xz,vec2(.44,-.22)));
  float band = abs(fract(foliation + .23*warp)-.5);
  float falloff = 1.0-smoothstep(.035,.38,fwidth(foliation));
  float joint = (1.0-smoothstep(.038,.095,band))*falloff;
  float mica = .82 + .19*(.5+.5*sin(foliation*1.32+warp*1.73));
  diffuseColor.rgb *= mica * (1.0 - .33*joint);
`;

export function dressFjord(w:World,low=false){
 const group=new T.Group();group.name='Alpine | bedded fjord ledges';
 const benches=fjordBenches(w);
 if(!benches.length)return group;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:.94,flatShading:true});
 if(!low){
 mat.customProgramCacheKey=()=> 'fjord-bedrock';
 mat.onBeforeCompile=(shader)=>{
  const coord='varying vec3 vFjordPoint;\n';
  shader.vertexShader=coord+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvFjordPoint=transformed;');
  shader.fragmentShader=coord+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n'+ledgeGrain);
 };
 }
 const piles=new Map<number,{pos:number[];colors:number[];tris:number[]}>();
 const mineral=[0x515757,0x646766,0x6c6f69,0x777870];
 const wetted=new T.Color(0x35484c), oxidized=new T.Color(0x847b61);
 const moss=new T.Color(0x6b7051), finish=new T.Color();
 for(const a of benches){
  const tile=Math.floor(a.z/240);
  const d=piles.get(tile)??{pos:[],colors:[],tris:[]};
  piles.set(tile,d);
  const n=8,off=d.pos.length/3, r=new RNG(a.key), tilt=r.range(-.16,.16);
  const xIn=a.dz*a.side,zIn=-a.dx*a.side;
  // An asymmetric fractured slab; long sides remain continuous through
  // the bedding line. Do not make uniformly rounded mound silhouettes.
  const plan=[[.50,.48],[.28,.88],[-.27,1.0],[-.48,.72],[-.56,-.36],[-.35,-.84],[.24,-.95],[.51,-.61]];
  const fx=plan.map(([x])=>2*x*r.range(.86,1.12)),fz=plan.map(([,z])=>z*r.range(.68,1.18));
  const l=new T.Color(mineral[a.vein]).multiplyScalar(r.range(.85,1.14));
  for(let layer=0;layer<3;layer++) {
   for(let j=0;j<n;j++){
    const k=layer===0?1:layer===1?.97:.89;
    const drift=(layer-1)*.16;
    const u=fx[j]*a.span*.5*k,v=fz[j]*a.depth*k+drift;
    const x=a.x+a.dx*u+xIn*v,z=a.z+a.dz*u+zIn*v,g=w.heightAt(x,z);
    // Landward edges are buried. The exposed lip only projects on
    // the downhill side; the slab cannot read as a floating stone pad.
    const top=g+a.rise*(.12-1.01*fz[j])+fx[j]*tilt*.54;
    const bottom=Math.min(g-1.10,top-2.20);
    const y=layer===0?bottom:layer===1?lerp(bottom,top,.72):top;
    d.pos.push(x,y,z);
    const shade=(layer===0?.56:layer===1?.72:1.14)*r.range(.90,1.09);
    if(low) {
     d.colors.push(l.r*shade,l.g*shade,l.b*shade);
    } else {
     // The bottom shelves carry a matte, dark splash zone. Interrupt the
     // oxidized lip and moss with short gaps instead of a shoreline stripe.
     const patch=.5+.5*Math.sin(z*.32+x*.091+Math.sin(z*.07)*2.1);
     const splash=(1-smoothstep(.6,4.6,y))*(.52+.31*patch);
     const lip=smoothstep(.7,2.2,y)*(1-smoothstep(4.5,7.7,y))
       *smoothstep(.44,.85,patch)*(layer===2?.70:.29);
     const green=smoothstep(1.3,3.2,y)*(1-smoothstep(6,8.2,y))
       *smoothstep(.54,.91,.5+.5*Math.cos(z*.164-x*.21))*(layer===2?.55:.16);
     finish.copy(l).lerp(wetted,splash).lerp(oxidized,lip).lerp(moss,green);
     d.colors.push(finish.r*shade,finish.g*shade,finish.b*shade);
    }
    if(layer){
     const q=off+(layer-1)*n,i=off+layer*n, h=(j+1)%n;
     if(a.side<0)d.tris.push(q+j,i+j,q+h,q+h,i+j,i+h);
     else d.tris.push(q+j,q+h,i+j,q+h,i+h,i+j);
    }
   }
  }
  const roof=off+2*n;
  for(let j=1;j<n-1;j++){
   if(a.side<0)d.tris.push(roof,roof+j+1,roof+j);
   else d.tris.push(roof,roof+j,roof+j+1);
  }
 }
 for(const [name,d] of piles){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(d.pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(d.colors,3));
  g.setIndex(d.tris);g.computeVertexNormals();g.computeBoundingSphere();
  const m=new T.Mesh(g,mat);m.name='Fjord slate '+name;m.receiveShadow=true;group.add(m);
 }
 return group;
}

// Pockets of tussock and dried seed heads above the slate shelf. Use the
// real height sample for every tuft root and fade the whole patch by range.
export function dressFjordSedge(w:World,low=false){
 const group=new T.Group();group.name='Alpine | shoreline sedge';
 if(low||w.def.id!=='alpine')return group;
 const r=new RNG(w.def.seed+2106),guard=new Reserve(w);
 const mat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:1});
 const soils=[0x627444,0x77854f,0x84784c,0x5d6947], base=new T.Color(0x384835);
 for(const bank of FJORD_BANKS)for(let z=bank.from+35;z<bank.to-35;z+=r.range(64,98)){
  const pos:number[]=[],color:number[]=[];
  for(let i=0;i<22;i++){
   const zz=z+r.range(-9,9),h=r.range(8,22),x=contour(w,zz,bank.side,h);
   if(x===undefined||guard.paved(x,zz,4)||w.pierAt(x,zz,8)||
      w.bridges.some(b=>Math.abs(zz-b.z1)<50&&Math.abs(zz-b.z2)<50)||
      w.buildings.some(b=>Math.hypot(x-b.x,zz-b.z)<Math.hypot(b.w,b.d)*.5+4))continue;
   const y=w.heightAt(x,zz),ny=w.normalAt(x,zz)[1];if(ny<.57||y<7)continue;
   for(let j=0;j<8;j++){
    const a=r.range(0,Math.PI*2),dx=Math.cos(a),dz=Math.sin(a),b=r.range(.25,.80),l=r.range(.24,.69);
    const u=x+dx*b*.25,v=zz+dz*b*.25,root=w.heightAt(u,v)-.025;
    const width=r.range(.028,.087), bend=b*.53;
    const footA=[u-dz*width,root,v+dx*width],footB=[u+dz*width,root,v-dx*width];
    const midA=[u+dx*bend-dz*width*.65,root+l*.65,v+dz*bend+dx*width*.65];
    const midB=[u+dx*bend+dz*width*.65,root+l*.65,v+dz*bend-dx*width*.65];
    const tip=[u+dx*b,root+l,v+dz*b];
    pos.push(...footA,...footB,...midA,...midA,...footB,...midB,...midA,...midB,...tip);
    const ink=new T.Color(soils[(i+j)%soils.length]),light=ink.clone().lerp(new T.Color(0xd0b284),j%5===0?.42:.09);
    for(const c of [base,base,ink,ink,base,ink,ink,ink,light])color.push(c.r,c.g,c.b);
   }
  }
  if(!pos.length)continue;
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(color,3));g.computeVertexNormals();
  const mesh=new T.Mesh(g,mat);mesh.name='Dry sedge clumps';mesh.receiveShadow=true;mesh.userData.fjordSedge=true;group.add(mesh);
 }
 if(!group.children.length)mat.dispose();
 return group;
}
