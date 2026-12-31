import * as T from 'three';
import type {Building, World} from '../../shared/world';

/** Original fictional gallery models. These are cutaway-ready visual layers, not plans
 * for real structures. This module does not register a world entity or change collision. */
export const METRO_EXHIBIT_ANCHORS = [
  {id:'M4421-084',ordinal:84,x:375,z:-125,style:'twist',name:'潮汐中心',label:'TIDEGLASS'},
  {id:'M4421-100',ordinal:100,x:525,z:175,style:'terrace',name:'海堤阶台',label:'SEAWALL TERRACES'},
  {id:'M4421-113',ordinal:113,x:675,z:25,style:'blade',name:'岚刃大厦',label:'BLUE LANTERN'},
] as const;
type Anchor = typeof METRO_EXHIBIT_ANCHORS[number];
type Style = Anchor['style'];
type P = [number,number,number];
type View = 'exterior'|'cutaway';
type Detail = 'full'|'massing';
type Options = {view?:View;detail?:Detail};
export type MetroExhibitStorey = Readonly<{
  number:number;y:number;top:number;zone:'lobby'|'studio'|'winter-garden'|'crown';
}>;
export type MetroExhibitLot = {anchor:Anchor;lot:Building};
export function metroExhibitLots(world:World):MetroExhibitLot[]{
  if(world.def.id!=='metro'||world.def.seed!==4421)return [];
  return METRO_EXHIBIT_ANCHORS.flatMap(anchor=>{
    const lot=world.buildings[anchor.ordinal-1];
    return lot&&lot.type==='skyscraper'&&lot.x===anchor.x&&lot.z===anchor.z ?[{anchor,lot}]:[];
  });
}
const config={
 twist:{main:0x536f85,deep:0x294450,lit:0x8eacb0,soft:0xc4d6cb,base:0x314453,slab:0x9dada6,mark:0xa3cccc,interior:0xb8c2af},
 terrace:{main:0x8b7c6f,deep:0x385856,lit:0xa3a898,soft:0xd6c6a7,base:0x535650,slab:0xc3b69d,mark:0xc6a877,interior:0xc0b693},
 blade:{main:0x45678a,deep:0x2d4d69,lit:0x819dbb,soft:0xc1d7de,base:0x2a4356,slab:0xa8bfcc,mark:0x84c4c8,interior:0xaab6bf},
} as const;
const sides=8;
const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
const lerpP=(a:P,b:P,t:number):P=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)];
function slices(h:number,style:Style):MetroExhibitStorey[]{
 const n=Math.max(4,Math.round(h/(style==='blade'?4.15:style==='terrace'?4.3:3.95)));
 // A taller public podium and cap. Mid floors share one regular visual palette.
 const lobby=h*.075, cap=h*.04, body=(h-lobby-cap)/(n-3);
 return Array.from({length:n},(_,i)=>{
  const y=i<2?i*lobby/2:i===n-1?h-cap:lobby+(i-2)*body;
  const top=i<2?(i+1)*lobby/2:i===n-1?h:lobby+(i-1)*body;
  return {number:i+1,y,top,zone:i<2?'lobby':i===n-1?'crown':i%9===4?'winter-garden':'studio'};
 });
}
function ring(b:Building,style:Style,y:number,floorIndex:number,n:number):P[]{
 const t=y/b.h;
 let wx:number,dz:number,cut:number,angle=0,shift=0;
 if(style==='twist'){
   const u=Math.max(0,(t-.075)/.925);
   wx=.965-.30*u;dz=.89-.37*u;cut=.35;angle=-.12+u*.28;shift=u*.025*b.w;
 }else if(style==='terrace'){
   const tier=Math.min(4,Math.floor(floorIndex*5/n));
   wx=.975-.105*tier;dz=.985-.117*tier;cut=.13;shift=tier*.022*b.w;
 }else{
   const u=Math.max(0,(t-.075)/.925);
   wx=.96-.13*u-.30*Math.max(0,(u-.84)/.16);dz=.92-.37*u;cut=.26;angle=.10*u;shift=.05*u*b.w;
 }
 // Podium retains a separate grounded silhouette, with one folded skin above.
 if(t<.075-.0001){wx=Math.max(wx,.96);dz=Math.max(dz,.94);angle*=t/.075;}
 const x=b.w*wx*.5,z=b.d*dz*.5,k=Math.min(x,z)*cut,c=Math.cos(angle),s=Math.sin(angle);
 return [[x-k,z],[-x+k,z],[-x,z-k],[-x,-z+k],[-x+k,-z],[x-k,-z],[x,-z+k],[x,z-k]]
    .map(([u,v])=>[u*c+v*s+shift,y,-u*s+v*c]);
}
class Paint {
 private p:number[]=[];
 private c:number[]=[];
 private idx:number[]=[];
 private swatches=new Map<number,T.Color>();
 triangle(a:P,b:P,c:P,color:number){
  const ax=b[0]-a[0],ay=b[1]-a[1],az=b[2]-a[2],dx=c[0]-a[0],dy=c[1]-a[1],dz=c[2]-a[2];
  if((ay*dz-az*dy)**2+(az*dx-ax*dz)**2+(ax*dy-ay*dx)**2<1e-12)return;
  this.poly([a,b,c],color);
 }
 quad(a:P,b:P,c:P,d:P,color:number){this.poly([a,b,c,d],color);}
 private poly(pts:P[],color:number){
  let c=this.swatches.get(color);if(!c){c=new T.Color(color);this.swatches.set(color,c);}
  const offset=this.p.length/3;for(const p of pts){this.p.push(...p);this.c.push(c.r,c.g,c.b);}
  this.idx.push(offset,offset+1,offset+2);
  if(pts.length===4)this.idx.push(offset,offset+2,offset+3);
 }
 geometry(){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
  g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
}
const brighten=(c:number,t:number)=>new T.Color(c).lerp(new T.Color(0xe4ead7),t).getHex();
export function createMetroTowerExhibit(spec:MetroExhibitLot,{view='exterior',detail='full'}:Options={}){
 const {anchor,lot:b}=spec,style=anchor.style,a=config[style], floors=slices(b.h,style), n=floors.length;
 const ink=new Paint(), open=view==='cutaway';
 // Remove only the two gallery-facing facades (-Z and +X) and the shared corner.
 const shown=(i:number)=>!open||![4,5,6].includes(i);
 const raised=(p:P,y:number):P=>[p[0],y,p[2]];
 function plane(l:P[],r:P[],i:number,u:number,v:number,k=0):P{
   const j=(i+1)%l.length, p=lerpP(lerpP(l[i],l[j],u),lerpP(r[i],r[j],u),v);
   const ex=l[j][0]-l[i][0],ez=l[j][2]-l[i][2],len=Math.hypot(ex,ez);
   return [p[0]+ez/len*k,p[1],p[2]-ex/len*k];
 }
 function strip(l:P[],r:P[],i:number,u1:number,u2:number,v1:number,v2:number,c:number,depth=0){
  ink.quad(plane(l,r,i,u1,v1,depth),plane(l,r,i,u1,v2,depth),
           plane(l,r,i,u2,v2,depth),plane(l,r,i,u2,v1,depth),c);
 }
 function top(r:P[],col:number,upper=true){
   for(let j=1;j<r.length-1;j++){if(upper)ink.triangle(r[0],r[j+1],r[j],col);else ink.triangle(r[0],r[j],r[j+1],col);}
 }
 function flat(r:P[],low:number,high:number,tint:number,lit:number,underside:boolean){
  const b=r.map(p=>raised(p,low)),t=r.map(p=>raised(p,high));
  top(t,lit);if(underside)top(b,tint,false);
  for(let i=0;i<r.length;i++)strip(b,t,i,0,1,0,1,tint);
 }
 // Reveal from southeast (-Z/+X). The floor plate ends at the same gallery
 // cut plane on every level so a low view still reads the stacked interiors.
 function clippedFloor(r:P[]):P[]{
  const dst:P[]=[];
  const side=(p:P)=>p[0]/b.w-p[2]/b.d-.03;
  for(let j=0;j<r.length;j++){
   const a=r[j],b=r[(j+1)%r.length],aa=side(a),bb=side(b);
   if(aa<=0)dst.push(a);
   if((aa<0&&bb>0)||(aa>0&&bb<0))dst.push(lerpP(a,b,aa/(aa-bb)));
  }
  return dst;
 }
 for(let f=0;f<n;f++){
  const {y,top:high,zone}=floors[f],l=ring(b,style,y,f,n),r=ring(b,style,high,f,n);
  const special=zone==='lobby'||zone==='crown',guide=style==='terrace'&&f%9===5||style==='twist'&&f%11===6;
  function paneColor(f:number,i:number){return ((f*3+i*5)%17)>13?a.lit:((i+f*3)%19===13&&zone!=='lobby'?0xa08a61:a.deep);}
  for(let i=0;i<sides;i++)if(shown(i)){
    if(open){
      // Reverse-facing sanded backing is not shown in the intact model.
      // Leave a fine horizontal seam instead of filling the displayed floor bands.
      const b1=plane(l,r,i,0,.051,-.09),b2=plane(l,r,i,1,.051,-.09),
            b3=plane(l,r,i,1,.956,-.09),b4=plane(l,r,i,0,.956,-.09);
      ink.quad(b1,b2,b3,b4,zone==='winter-garden'?0x58756e:a.base);
    }
    const color=(f+i)%7===0?a.lit:(f+Math.floor(i/2))%10===2?brighten(a.deep,.17):a.deep;
    const chamfer=i%2===1, rows=detail==='massing'?0:chamfer?1:zone==='lobby'?7:style==='twist'?8:style==='blade'?7:6;
    if(!rows){strip(l,r,i,0,1,0,1,special?a.base:guide?a.slab:paneColor(f,i));continue;}
    // Separate opaque spandrels and glazing. Set slab band back on every row,
    // then project the shade fins from the glazed bay rather than repainting a solid box.
    strip(l,r,i,0,1,0,1,zone==='lobby'?a.base:a.main);
    const upper=zone==='lobby'?.88:zone==='winter-garden'?.88:.79,low=zone==='lobby'?.16:.125;
    for(let j=0;j<rows;j++){
      const u=j/rows,left=u+.035/rows,right=(j+1)/rows-.036/rows;
      const c=style==='blade'&&((i===0||i===4)&&j===1)
         ?a.mark:(f*11+i*3+j*5)%23===8&&zone!=='lobby'?0xc5ae7c:color;
      strip(l,r,i,left,right,low,upper,c,.022);
      if(!chamfer){
        const c2=zone==='lobby'?a.lit:style==='twist'&&f%4>1?brighten(c,.19):a.lit;
        strip(l,r,i,left,right,upper-.06,upper,c2,.031);
        const rr=style==='blade'?.08:style==='terrace'?.053:.039;
        if(j>0)strip(l,r,i,u-rr/rows,u+rr/rows,low,upper+.035,a.slab,style==='terrace'?.25:.16);
      }
    }
    const ms=guide?.17:style==='blade'?.098:.069;
    strip(l,r,i,0,1,1-ms,1,guide?a.mark:a.slab,.13);
    if(!chamfer&&((style==='blade'&&i%4===0)||(style==='twist'&&guide)||(style==='terrace'&&f<2))){
      const dz=style==='terrace'?1.45:style==='blade'?.63:.70;
      for(const u of (style==='terrace'?[.20,.45,.70]:[.27,.73])){
        const pl=plane(l,r,i,u,.12,.02),pr=plane(l,r,i,u,.90,.18),
              qa=plane(l,r,i,u,.12,dz),qb=plane(l,r,i,u,.90,dz+.16);
        // Back-to-back flat-metal sun baffle; tiny gauge at its cap, no raycasting.
        ink.quad(pl,pr,qb,qa,a.soft);ink.quad(qa,qb,pr,pl,a.slab);
      }
    }
  }
  const upper=f===n-1?hCap(b):open?high-.14:high;
  if(open){
    flat(clippedFloor(l),y,Math.min(y+.22,high),a.mark,a.interior,true);
    // Repeated abstract blocks expose floor height changes without providing a layout.
    if(detail==='full'&&f%2===0){
      const inner=l.map(p=>[p[0]*.28-(b.w*.12),p[1],p[2]*.26+b.d*.10] as P);
      flat(inner,y+.20,y+(high-y)*.53,zone==='winter-garden'?0x56776e:a.main,a.lit,false);
    }
  }
  // Exterior terraces get caps/coping even when the next floor set-back moves their roof.
  const step=style==='terrace'&&(f===n-1||Math.floor(f*5/n)!==Math.floor((f+1)*5/n));
  if(f===n-1||step){
    if(open&&f<n-1)continue;
    flat(open?clippedFloor(r):r,Math.max(y,upper-.21),upper,a.base,zone==='crown'?a.soft:a.slab,open);
    if(detail==='full'&&zone==='crown'){
      const glass=r.map(p=>[p[0]*.46, p[1], p[2]*.60] as P);
      flat(open?clippedFloor(glass):glass,upper,high,a.lit,a.mark,false);
    }
  }
 }
 const g=ink.geometry(), mat=new T.MeshLambertMaterial({vertexColors:true});
 const mesh=new T.Mesh(g,mat);mesh.name=anchor.id+' / '+view+' / '+anchor.name;mesh.raycast=()=>{};
 return {mesh,storeys:Object.freeze(floors.map(f=>Object.freeze(f))),anchor,view,detail};
}
function hCap(b:Building){return b.h-.36;}
