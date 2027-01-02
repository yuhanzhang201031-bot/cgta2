/** Cockpits converted from open-source FlightGear aircraft (GPL, see fgCockpitData/ and
 * licenses/). The data modules are edited with tools/mig21-cockpit/cockpit_edit.py: quantised, indexed geometry in
 * the seat frame, one texture atlas, and the needle animations re-expressed for this game's flight
 * data. Each cockpit loads on demand (its own chunk) and only replaces the built-in panel once its
 * atlas has decoded, so a slow or failed load simply leaves the built-in cockpit in place. */
import * as T from 'three';
import {heading,type Values} from './galleryCabinFaces';

type Op={t:'r'|'t'|'x';p:string;f?:number;o?:number;min?:number;max?:number;tab?:[number,number][];step?:number;scroll?:number;bias?:number;c:number[];a:number[]};
type Part={g:number;tr:boolean;v:number;i:number;vo:number;io:number};
export type FgMeta={v:number;id:string;lo:number[];span:number[];idx16:boolean;parts:Part[];groups:{name:string;ops:Op[];rect:number[]|null}[];stride:number;
 credit:{name:string;authors:string;repo:string;commit:string;version:string;license:string}};
type Src={META:FgMeta;DATA:string};

const SOURCES:Record<string,()=>Promise<Src>>={
 mig21:()=>import('./fgCockpitData/mig21'),
};
const ATLAS:Record<string,()=>string>={
 mig21:()=>new URL('./fgCockpitData/fg-mig21-cockpit.webp',import.meta.url).href,
};
export const hasFgCockpit=(id:string)=>id in SOURCES;

export type FgCockpit={group:T.Group;update(f:Values):void;dispose():void;triangles:number};

function decode(b64:string):Uint8Array{
 const s=atob(b64),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;
}
const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));

/** FlightGear property values from the game's flight values (same sources as the built-in panel). */
export function props(f:Values,st:{t0:number;sx:number;sy:number;last?:Values}):Record<string,number>{
 const a=f.av,deg=180/Math.PI,ias=a?a.ias:Math.max(0,f.speed),alt=f.y*3.28084,hdg=f.yaw===undefined?0:heading(f.yaw);
 if(st.last){let dr=f.roll-st.last.roll;dr=Math.atan2(Math.sin(dr),Math.cos(dr));const dp=f.pitch-st.last.pitch;
  st.sx+=(clamp(dr*20/1.5,-1,1)-st.sx)*.3;st.sy+=(clamp(dp*20/.6,-1,1)-st.sy)*.3;}
 st.last={...f};
 const d=new Date(),sec=d.getHours()*3600+d.getMinutes()*60+d.getSeconds()+d.getMilliseconds()/1000;
 const rpm=a?.rpm[0]??clamp((f.thr??.3)*100,0,110),gear=f.gear?1:0,fuelLb=(a?.fuel??2000)*2.20462;
 return{
  'instrumentation/airspeed-indicator/indicated-speed-kt':ias*1.94384,
  'instrumentation/airspeed-indicator/indicated-mach':a?a.mach:Math.max(0,f.speed)/340.3,
  'instrumentation/altimeter/indicated-altitude-ft':alt,'position/altitude-agl-ft':Math.max(0,(a?.agl??f.y)*3.28084),
  'orientation/pitch-deg':f.pitch*deg,'orientation/roll-deg':f.roll*deg,
  'orientation/heading-magnetic-deg':hdg,'instrumentation/heading-indicator/indicated-heading-deg':hdg,
  'autopilot/internal/vert-speed-fpm':(a?a.vs:f.speed*Math.sin(f.pitch))*196.85,
  'orientation/alpha-deg':a?.aoa??0,'fdm/jsbsim/accelerations/Nz':a?.g??1,'accelerations/nlf':a?.g??1,
  'engines/engine/n1':rpm,'engines/engine[0]/n1':rpm,'engines/engine[0]/n2':rpm,'engines/engine/n2':rpm,
  'engines/engine/egt-degf':(a?.egt[0]??400)*9/5+32,'engines/engine/fuel-flow_pph':(a?.ff??0)*2.20462,
  'consumables/fuel/tank[0]/level-lbs':fuelLb,'engines/engine[0]/oilp-norm':rpm>20?.65:rpm/40,'engines/engine[0]/mp-osi':rpm>20?.5:0,
  'gear/gear[0]/position-norm':gear,'gear/gear[1]/position-norm':gear,'gear/gear[2]/position-norm':gear,'surface-positions/flap-pos-norm':0,
  'controls/engines/engine[0]/throttle':clamp(f.thr??0,0,1),'controls/engines/engine[1]/throttle':clamp(f.thr??0,0,1),
  'controls/flight/elevator':-st.sy,'controls/flight/aileron':st.sx,'controls/flight/rudder':0,
  'instrumentation/clock/indicated-sec':sec,'instrumentation/clock/elapsed-sec':(performance.now()-st.t0)/1000,
  'systems/electrical/volts':28,'systems/electrical/amps':40,'instrumentation/slip-skid-ball/indicated-slip-skid':0,'autopilot/settings/heading-bug-deg':0,
 };
}
function value(o:Op,p:Record<string,number>){
 const v=p[o.p]??0;
 if(o.tab){const t=o.tab;if(v<=t[0]![0])return t[0]![1];for(let i=1;i<t.length;i++)if(v<=t[i]![0]){const [a,b]=t[i-1]!,[c,d]=t[i]!;return b+(d-b)*(v-a)/((c-a)||1);}return t[t.length-1]![1];}
 let r=v*(o.f??1)+(o.t==='x'?0:(o.o??0));
 if(o.t==='x'){if(o.step){const s=o.step,sc=o.scroll??0,base=Math.floor(r/s)*s,frac=r-base;r=sc>0&&frac>s-sc?base+(frac-(s-sc))/sc*s:base;}r+=o.o??0;}
 if(o.min!==undefined)r=Math.max(r,o.min);if(o.max!==undefined)r=Math.min(r,o.max);
 return r;
}

/** Load the converted cockpit for `id`; resolves once geometry and atlas are ready (rejects otherwise). */
export async function loadFgCockpit(id:string):Promise<FgCockpit>{
 const src=await SOURCES[id]!();
 const url=ATLAS[id]!();
 const img=await new Promise<HTMLImageElement>((ok,no)=>{
  if(typeof Image==='undefined'){no(new Error('no Image'));return;}
  const im=new Image();im.decoding='async';im.onload=()=>ok(im);im.onerror=()=>no(new Error('atlas'));im.src=url;
 });
 return build(src.META,decode(src.DATA),img);
}

export function build(M:FgMeta,bytes:Uint8Array,img:TexImageSource|HTMLImageElement):FgCockpit{
 const group=new T.Group();group.name='fg-cockpit:'+M.id;
 const tex=new T.Texture(img as any);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;
 const solid=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.72,metalness:.12,alphaTest:.45,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.12});
 const glass=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:.06,metalness:0,transparent:true,opacity:.28,depthWrite:false,envMapIntensity:1.3});
 const vb=bytes.subarray(0,(M.parts.reduce((n,p)=>n+p.v,0))*M.stride),ib=bytes.subarray(vb.length);
 const dv=new DataView(vb.buffer,vb.byteOffset,vb.byteLength),S=M.stride,[lx,ly,lz]=M.lo as [number,number,number],[sx,sy,sz]=M.span as [number,number,number];
 const idx=M.idx16?new Uint16Array(ib.buffer.slice(ib.byteOffset,ib.byteOffset+ib.byteLength)):new Uint32Array(ib.buffer.slice(ib.byteOffset,ib.byteOffset+ib.byteLength));
 const geos:T.BufferGeometry[]=[];let triangles=0;
 type Anim={g:number;geo:T.BufferGeometry;rest:Float32Array;nrest:Float32Array;uvrest?:Float32Array};
 const anims:Anim[]=[];
 // static parts are drawn as they are; animated groups are collected into one dynamic geometry per material
 const dyn={solid:[] as Part[],glass:[] as Part[]};
 const make=(parts:Part[])=>{
  const nv=parts.reduce((n,p)=>n+p.v,0),ni=parts.reduce((n,p)=>n+p.i,0);
  const pos=new Float32Array(nv*3),nrm=new Float32Array(nv*3),uv=new Float32Array(nv*2),col=new Uint8Array(nv*3),ix=new Uint32Array(ni);
  let v0=0,i0=0;const ranges:[number,number,number][]=[];
  for(const p of parts){
   for(let k=0;k<p.v;k++){
    const o=(p.vo+k)*S,w=v0+k;
    pos[w*3]=lx+sx*dv.getUint16(o,true)/65535;pos[w*3+1]=ly+sy*dv.getUint16(o+2,true)/65535;pos[w*3+2]=lz+sz*dv.getUint16(o+4,true)/65535;
    // octahedral normal
    let x=dv.getInt8(o+6)/127,y=dv.getInt8(o+7)/127,z=1-Math.abs(x)-Math.abs(y);
    if(z<0){const ox=x;x=(1-Math.abs(y))*Math.sign(ox||1);y=(1-Math.abs(ox))*Math.sign(y||1);}
    const l=Math.hypot(x,y,z)||1;nrm[w*3]=x/l;nrm[w*3+1]=y/l;nrm[w*3+2]=z/l;
    uv[w*2]=dv.getUint16(o+8,true)/65535;uv[w*2+1]=dv.getUint16(o+10,true)/65535;
    col[w*3]=vb[o+12]!;col[w*3+1]=vb[o+13]!;col[w*3+2]=vb[o+14]!;
   }
   for(let k=0;k<p.i;k++)ix[i0+k]=idx[p.io+k]!+v0;
   ranges.push([p.g,v0,p.v]);v0+=p.v;i0+=p.i;
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('normal',new T.BufferAttribute(nrm,3));
  g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setAttribute('color',new T.BufferAttribute(col,3,true));
  g.setIndex(new T.BufferAttribute(nv<65536?Uint16Array.from(ix):ix,1));g.computeBoundingSphere();
  geos.push(g);triangles+=ni/3;
  return {g,ranges};
 };
 for(const p of M.parts){
  if(p.g>=0){(p.tr?dyn.glass:dyn.solid).push(p);continue;}
  const {g}=make([p]);const m=new T.Mesh(g,p.tr?glass:solid);m.name='fg-static';if(p.tr)m.renderOrder=2;group.add(m);
 }
 for(const [list,mat] of [[dyn.solid,solid],[dyn.glass,glass]] as const){
  if(!list.length)continue;
  const {g,ranges}=make(list);const m=new T.Mesh(g,mat);m.name='fg-needles';m.frustumCulled=false;if(mat===glass)m.renderOrder=2;group.add(m);
  (g.attributes.position as T.BufferAttribute).setUsage(T.DynamicDrawUsage);(g.attributes.normal as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
  const P=g.attributes.position.array as Float32Array,N=g.attributes.normal.array as Float32Array,U=g.attributes.uv.array as Float32Array;
  for(const [gi,v0,n] of ranges){
   const hasX=M.groups[gi]!.ops.some(o=>o.t==='x');
   anims.push({g:gi,geo:g,rest:P.slice(v0*3,(v0+n)*3),nrest:N.slice(v0*3,(v0+n)*3),uvrest:hasX?U.slice(v0*2,(v0+n)*2):undefined,...{v0,n}} as Anim&{v0:number;n:number});
  }
 }
 const st={t0:performance.now(),sx:0,sy:0} as {t0:number;sx:number;sy:number;last?:Values};
 const m4=new T.Matrix4(),op=new T.Matrix4(),tmp=new T.Matrix4(),nm=new T.Matrix3(),ax=new T.Vector3(),v=new T.Vector3();
 return{group,triangles,
  update(f){
   const p=props(f,st);const touched=new Set<T.BufferGeometry>();
   for(const a of anims as (Anim&{v0:number;n:number})[]){
    const grp=M.groups[a.g]!;m4.identity();let du=0,dvv=0;
    for(const o of grp.ops){
     const val=value(o,p);
     if(o.t==='r'){ax.set(o.a[0]!,o.a[1]!,o.a[2]!);
      op.makeTranslation(o.c[0]!,o.c[1]!,o.c[2]!).multiply(tmp.makeRotationAxis(ax,val*Math.PI/180)).multiply(tmp.makeTranslation(-o.c[0]!,-o.c[1]!,-o.c[2]!));m4.premultiply(op);}
     else if(o.t==='t'){op.makeTranslation(o.a[0]!*val,o.a[1]!*val,o.a[2]!*val);m4.premultiply(op);}
     else{du+=o.a[0]!*val;dvv+=o.a[1]!*val;}
    }
    nm.getNormalMatrix(m4);
    const P=a.geo.attributes.position.array as Float32Array,N=a.geo.attributes.normal.array as Float32Array;
    for(let k=0;k<a.n;k++){
     v.fromArray(a.rest,k*3).applyMatrix4(m4).toArray(P,(a.v0+k)*3);
     v.fromArray(a.nrest,k*3).applyMatrix3(nm).toArray(N,(a.v0+k)*3);
    }
    if(a.uvrest&&grp.rect){
     const U=a.geo.attributes.uv.array as Float32Array,[rx,ry,rw,rh]=grp.rect as [number,number,number,number];
     for(let k=0;k<a.n;k++){
      const lu=(a.uvrest[k*2]!-rx)/rw,lv=(a.uvrest[k*2+1]!-ry)/rh;
      U[(a.v0+k)*2]=rx+(((lu+du)%1+1)%1)*rw;U[(a.v0+k)*2+1]=ry+(((lv+dvv)%1+1)%1)*rh;
     }
     a.geo.attributes.uv.needsUpdate=true;
    }
    touched.add(a.geo);
   }
   for(const g of touched){g.attributes.position.needsUpdate=true;g.attributes.normal.needsUpdate=true;}
  },
  dispose(){group.removeFromParent();for(const g of geos)g.dispose();solid.dispose();glass.dispose();tex.dispose();}
 };
}
