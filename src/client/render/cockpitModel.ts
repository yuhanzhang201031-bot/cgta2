/** Whole cockpits converted from open-source aircraft models (tools/fg-cockpits): panel, consoles, stick, throttles,
 * ejection seat, sills and canopy frame in one model, lit by the scene's own sun and sky.
 *
 * A file pair per type: fg-<id>.bin (geometry, light bake, moving groups) and fg-<id>.webp (dial faces and lettering),
 * plus a -low pair for phones. Both load on demand; until they are there, or if loading fails, the built-in cockpit stays.
 *
 * Light: every corner carries how open it is to the sky and a small fit of "the sky is visible in direction d". The near
 * version adds a shadow map of the cockpit alone (the game's own map has texels wider than an instrument), redrawn only
 * when the sun moves against the airframe or the stick moves. */
import * as T from 'three';
import {heading,type Values} from './galleryCabinFaces';
import {HUD_MOUNT} from './hudCombiner';
import {ownershipPlate,sovietCabins} from './ownershipPlate';

type Op={t:'r'|'t'|'x';p:string;f?:number;o?:number;min?:number;max?:number;tab?:[number,number][];step?:number;scroll?:number;c:number[];a:number[]};
type Meta={id:string;lo:number[];span:number;stride:number;verts:number;index:number;
 /** kind (s solid, g glass), moving group or -1, first vertex, vertices, first index, indices */ parts:['s'|'g',number,number,number,number,number][];
 groups:{name:string;ops:Op[];rect?:number[]}[];
 /** sight glass: centre and size; display screen: corners and texture coordinates */ hud?:{c:number[];w:number;h:number};screen?:{p:number[];u:number[]};
 canopy?:boolean;/** where the Soviet state property plate is riveted */ plate?:{p:number[];n:number[];w:number};/** seat space the airframe's own skin is cleared from */ tub?:[number[],number[]];credit:{name:string;authors:string;repo:string;commit:string;license:string}};

const FILES:Record<string,{near:[string,string];low:[string,string]}>={
 su27:{near:[new URL('./cockpitModels/fg-su27.bin',import.meta.url).href,new URL('./cockpitModels/fg-su27.webp',import.meta.url).href],
  low:[new URL('./cockpitModels/fg-su27-low.bin',import.meta.url).href,new URL('./cockpitModels/fg-su27-low.webp',import.meta.url).href]},
};
/** Needles the source model drives wrongly for the dial they sit on, by group name (checked against the dial artwork). */
const FIXES:Record<string,Record<string,(o:Op)=>void>>={
 su27:{
  // 40 m read as about 70: the source table has 73 degrees between 21 (20 m) and 54 (50 m)
  'rdr.altimtr.needle':o=>{o.tab=o.tab?.map(([v,a])=>[v,v===40?43:a]);},
  // the load scale runs anticlockwise from 0 up to 9
  'G-indic-Gload-needle':o=>{o.tab=o.tab?.map(([v,a])=>[v,-a]);},
  // the turn needle leans towards the turn
  'DA-200.Needle1':o=>{o.f=-(o.f??1);},
  // this dial is marked in m/s, the value comes in ft/s
  'DA-200.Needle2':o=>{o.tab=o.tab?.map(([v,a])=>[v*3.28084,a]);},
  // marked 0 to 1200 degrees C, the value comes in Fahrenheit
  'Turbine-Needle-right':o=>{o.tab=[[32,0],[2192,262]];},
 },
};
export const hasCockpitModel=(id:string)=>id in FILES;
/** Part of the live instrument canvas (face units) that the model's display shows. */
export const SCREEN_SLOT:[number,number,number,number]=[0,0,384,286];

export type CockpitModel={group:T.Group;triangles:number;canopy:boolean;tub?:{min:T.Vector3;max:T.Vector3};hud?:T.Object3D;screen:boolean;meta:Meta;update(f:Values):void;dispose():void};

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
type Ease={t0:number;sx:number;sy:number;turn:number;last?:Values&{at:number}};
/** Source property names from the game's flight values. */
function props(f:Values,st:Ease):Record<string,number>{
 const a=f.av,deg=180/Math.PI,now=performance.now()/1000,ias=a?a.ias:Math.max(0,f.speed),hdg=f.yaw===undefined?0:heading(f.yaw);
 if(st.last){
  let dr=f.roll-st.last.roll;dr=Math.atan2(Math.sin(dr),Math.cos(dr));const dp=f.pitch-st.last.pitch;
  st.sx+=(clamp(dr*20/1.5,-1,1)-st.sx)*.3;st.sy+=(clamp(dp*20/.6+((a?.g??1)-1)*.07,-1,1)-st.sy)*.3;
  const dt=now-st.last.at;
  if(dt>.01&&f.yaw!==undefined&&st.last.yaw!==undefined){let dh=hdg-heading(st.last.yaw);dh=((dh+540)%360)-180;st.turn+=(clamp(dh/dt/3,-1.5,1.5)-st.turn)*.15;} // standard rates
 }
 st.last={...f,at:now};
 const d=new Date(),sec=(d.getHours()%12)*3600+d.getMinutes()*60+d.getSeconds(),thr=clamp(f.thr??0,0,1),F=(c:number|undefined)=>(c??400)*1.8+32;
 const rpm=(i:number)=>clamp(a?.rpm[i]??a?.rpm[0]??thr*100,0,110),fuel=a?.fuel??2600;
 return{
  'su-27/instrumentation/ASI/airspeed-kmh':ias*3.6,'su-27/instrumentation/UV-30-3/indicated-altitude-m':Math.max(0,f.y),'su-27/instrumentation/Rdr.Altimeter/altitude':clamp(a?.agl??f.y,0,1600),
  'velocities/vertical-speed-fps':(a?a.vs:f.speed*Math.sin(f.pitch))*3.28084,
  'engines/engine/n2':rpm(0),'engines/engine[1]/n2':rpm(1),'engines/engine/egt-degf':F(a?.egt[0]),'engines/engine[1]/egt-degf':F(a?.egt[1]??a?.egt[0]),
  'orientation/pitch-deg':f.pitch*deg,'orientation/roll-deg':f.roll*deg,'orientation/heading-deg':hdg,'instrumentation/magnetic-compass/indicated-heading-deg':hdg,
  'orientation/alpha-deg':a?.aoa??0,'fdm/jsbsim/forces/load-factor':a?.g??1,
  'instrumentation/slip-skid-ball/indicated-slip-skid':0,'instrumentation/turn-indicator/indicated-turn-rate':st.turn,
  'controls/flight/elevator':-st.sy,'controls/flight/aileron':st.sx,'controls/flight/rudder':0,
  'controls/engines/engine/throttle':thr,'controls/engines/engine[1]/throttle':thr,
  'instrumentation/clock/indicated-sec':sec,'consumables/fuel/total-fuel-kg':fuel,'consumables/fuel/tank[1]/level-kg':Math.min(2600,fuel*.5),
  'controls/gear/gear-down':f.gear?1:0,
 };
}
function value(o:Op,p:Record<string,number>){
 const v=p[o.p]??0;let r:number;
 if(o.tab){
  const t=o.tab;r=t[t.length-1]![1];
  if(v<=t[0]![0])r=t[0]![1];
  else for(let i=1;i<t.length;i++)if(v<=t[i]![0]){const [a,b]=t[i-1]!,[c,d]=t[i]!;r=b+(d-b)*(v-a)/((c-a)||1);break;}
 }else r=v*(o.f??1);
 r+=o.o??0;
 if(o.min!==undefined)r=Math.max(r,o.min);if(o.max!==undefined)r=Math.min(r,o.max);
 return r;
}

/** The files are stored gzipped (servers do not compress .bin); a browser without DecompressionStream keeps the built-in cockpit. */
async function unzip(b:ArrayBuffer):Promise<ArrayBuffer>{
 const h=new Uint8Array(b,0,2);if(h[0]!==0x1f||h[1]!==0x8b)return b; // already unpacked on the way
 return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
}

export async function loadCockpitModel(id:string,low:boolean,live:T.Texture):Promise<CockpitModel>{
 const [bin,pic]=FILES[id]![low?'low':'near'];
 const image=new Promise<HTMLImageElement>((ok,no)=>{
  if(typeof Image==='undefined'){no(new Error('no Image'));return;}
  const im=new Image();im.decoding='async';im.onload=()=>ok(im);im.onerror=()=>no(new Error('atlas'));im.src=pic;
 });
 const data=fetch(bin).then(r=>{if(!r.ok)throw new Error('cockpit '+r.status);return r.arrayBuffer();}).then(unzip);
 const [buf,img]=await Promise.all([data,image]);
 return buildCockpitModel(buf,img,low,live);
}

const COMMON=/* glsl */`
varying vec4 vLit;varying float vSunFit;varying vec3 vSeat;
`;
const NOISE=/* glsl */`
float ckH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ckN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
 return mix(mix(mix(ckH(i),ckH(i+vec3(1,0,0)),f.x),mix(ckH(i+vec3(0,1,0)),ckH(i+vec3(1,1,0)),f.x),f.y),mix(mix(ckH(i+vec3(0,0,1)),ckH(i+vec3(1,0,1)),f.x),mix(ckH(i+vec3(0,1,1)),ckH(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;

/** Worn paint: small chips down to the primer on painted metal, more of them where hands and boots reach. */
const CHIPS=`float ckP=step(vLit.z,.01)*smoothstep(.45,.55,vLit.y)*(1.-smoothstep(.68,.74,vLit.y))*smoothstep(.06,.14,dot(diffuseColor.rgb,vec3(.3,.6,.1)));
float ckC=ckN(vSeat*110.)*.5+ckN(vSeat*330.)*.5+.16*smoothstep(.5,.8,ckN(vSeat*7.+4.));
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.31,.25),ckP*.5*smoothstep(.845,.87,ckC));`;
/** Decoded file to scene objects. `img` may be any texture source (the checks pass a canvas). */
export function buildCockpitModel(buf:ArrayBuffer,img:TexImageSource,low:boolean,live:T.Texture):CockpitModel{
 const head=new DataView(buf);if(head.getUint32(0,true)!==0x32474653)throw new Error('cockpit file');
 const nj=head.getUint32(4,true),M=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,8,nj))) as Meta;
 for(const g of M.groups){const fix=FIXES[M.id]?.[g.name];if(fix)g.ops.forEach(fix);}
 const S=M.stride,at=8+nj,dv=new DataView(buf,at,M.verts*S),raw=new Uint8Array(buf,at,M.verts*S),idx=new Uint32Array(buf.slice(at+M.verts*S,at+M.verts*S+M.index*4));
 const group=new T.Group();group.name='cockpit-model:'+M.id;
 const tex=new T.Texture(img as HTMLImageElement);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=low?2:8;tex.needsUpdate=true;
 const [lx,ly,lz]=M.lo as [number,number,number];
 type Part=Meta['parts'][number];type Moving={g:number;v0:number;n:number;rest:Float32Array;nrest:Float32Array;uv?:Float32Array;geo:T.BufferGeometry;was?:string};
 const geos:T.BufferGeometry[]=[],moving:Moving[]=[];let triangles=0;
 const make=(parts:Part[])=>{
  const nv=parts.reduce((n,p)=>n+p[3],0),ni=parts.reduce((n,p)=>n+p[5],0);
  const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nv*2),col=new Float32Array(nv*3),lit=new Uint8Array(nv*4),sky=new Int8Array(nv*4),ix=nv<65536?new Uint16Array(ni):new Uint32Array(ni);
  let w=0,i0=0;
  for(const [,g,vo,n,io,m] of parts){
   const v0=w;
   for(let k=0;k<n;k++,w++){
    const o=(vo+k)*S;
    pos[w*3]=lx+M.span*dv.getUint16(o,true)/65535;pos[w*3+1]=ly+M.span*dv.getUint16(o+2,true)/65535;pos[w*3+2]=lz+M.span*dv.getUint16(o+4,true)/65535;
    let x=dv.getInt16(o+6,true)/32767,y=dv.getInt16(o+8,true)/32767;const z=1-Math.abs(x)-Math.abs(y);
    if(z<0){const q=x;x=(1-Math.abs(y))*(q>=0?1:-1);y=(1-Math.abs(q))*(y>=0?1:-1);}
    const l=Math.hypot(x,y,z)||1;nor[w*3]=x/l;nor[w*3+1]=y/l;nor[w*3+2]=z/l;
    uv[w*2]=dv.getUint16(o+10,true)/65535;uv[w*2+1]=dv.getUint16(o+12,true)/65535;
    for(let c=0;c<3;c++)col[w*3+c]=(raw[o+14+c]!/255)**2;
    const b=raw[o+22]!;lit[w*4]=raw[o+17]!;lit[w*4+1]=(b&15)*17;lit[w*4+2]=(b>>4&3)*85;lit[w*4+3]=(b>>6)*85;
    for(let c=0;c<4;c++)sky[w*4+c]=dv.getInt8(o+18+c);
   }
   for(let k=0;k<m;k++)ix[i0++]=idx[io+k]!+v0;
   if(g>=0)moving.push({g,v0,n,rest:pos.slice(v0*3,w*3),nrest:nor.slice(v0*3,w*3),uv:M.groups[g]!.rect?uv.slice(v0*2,w*2):undefined,geo:undefined!});
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('color',new T.BufferAttribute(col,3));
  geo.setAttribute('aLit',new T.BufferAttribute(lit,4,true));geo.setAttribute('aSky',new T.BufferAttribute(sky,4));geo.setIndex(new T.BufferAttribute(ix,1));
  geo.boundingSphere=new T.Sphere(new T.Vector3(0,-.3,0),2.2);geos.push(geo);triangles+=ni/3;
  for(const q of moving)q.geo??=geo;
  return geo;
 };
 // ---- materials
 const shade={uSun:{value:new T.Vector3(0,1,0)},uShadow:{value:new T.Matrix4()},uDepth:{value:null as T.Texture|null},uNight:{value:0}};
 const solid=new T.MeshStandardMaterial({map:tex,vertexColors:true,roughness:1,metalness:1,alphaTest:.45,emissive:0xffffff,emissiveMap:tex,emissiveIntensity:.14,side:T.DoubleSide});
 solid.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shade);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aLit;attribute vec4 aSky;uniform vec3 uSun;${COMMON}`).replace('#include <begin_vertex>',`#include <begin_vertex>
vLit=aLit;vSeat=position;vSunFit=(aSky.x+dot(aSky.yzw,uSun))/63.;`);
  const sun=low?`float ckSun(vec3 n){return smoothstep(.25,.75,vSunFit);}`:`uniform sampler2D uDepth;uniform mat4 uShadow;
float ckSun(vec3 n){vec3 q=(uShadow*vec4(vSeat,1.)).xyz;q=q*.5+.5;float b=.0012+.0035*(1.-n.z),s=0.;vec2 f=fract(q.xy*1024.-.5),c=(floor(q.xy*1024.-.5)+.5)/1024.;
 // 4 x 4 taps with tent weights: a crisp edge that does not crawl
 for(int i=-1;i<3;i++)for(int j=-1;j<3;j++){vec2 o=vec2(i,j),w=max(vec2(0.),1.-abs(o-f)*.5);s+=w.x*w.y*step(q.z-b,unpackRGBAToDepth(texture2D(uDepth,c+o/1024.)));}
 return clamp(s*.25,0.,1.);}`;
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
#include <packing>
uniform vec3 uSun;uniform float uNight;${COMMON}${NOISE}${sun}`)
   .replace('#include <color_fragment>',`#include <color_fragment>
float ckW=ckN(vSeat*21.)*.6+ckN(vSeat*83.)*.4;
// dust settles where the sky does not reach; the paint is never one even tone
diffuseColor.rgb*=(.9+.2*ckW)*mix(.74,1.,smoothstep(.12,.6,vLit.x+(ckW-.5)*.35));
${low?'':CHIPS}`)
   .replace('#include <roughnessmap_fragment>',`float roughnessFactor=clamp(vLit.y+(ckW-.5)*.24,.06,1.);`)
   .replace('#include <metalnessmap_fragment>',`float metalnessFactor=vLit.z;`)
   .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
// by day the faces are only a little lifted; by night the panel lighting brings out lettering and needles
totalEmissiveRadiance*=vLit.w*vColor.rgb*mix(1.,1.2+9.*dot(totalEmissiveRadiance,vec3(2.1,4.2,.7)),uNight);`)
   .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );',`getDirectionalLightInfo( directionalLight, directLight );
directLight.color*=ckS;`).replace(/^/,`float ckS=ckSun(vec3(0.,0.,abs(dot(normalize(vSeatN),uSun))));
`))
   .replace('#include <aomap_fragment>',`float ckA=vLit.x;reflectedLight.indirectDiffuse*=mix(.2,1.,ckA);
#if defined(USE_ENVMAP)&&defined(STANDARD)
reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometryNormal,geometryViewDir)),ckA,material.roughness);
#endif`);
  s.vertexShader=s.vertexShader.replace('varying vec3 vSeat;','varying vec3 vSeat;varying vec3 vSeatN;').replace('vSeat=position;','vSeat=position;vSeatN=normal;');
  s.fragmentShader=s.fragmentShader.replace('varying vec3 vSeat;','varying vec3 vSeat;varying vec3 vSeatN;');
 };
 solid.customProgramCacheKey=()=>'cockpit-model'+(low?'-low':'');
 // Dial covers, sight glass and canopy: what they add to the view is only what they reflect, so they are drawn on top of it.
 const glass=new T.MeshStandardMaterial({color:0,vertexColors:false,roughness:.05,metalness:0,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide});
 glass.onBeforeCompile=s=>{
  Object.assign(s.uniforms,shade);
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
attribute vec4 aLit;varying vec3 vSeat;varying vec3 vEye;varying float vKind;`).replace('#include <begin_vertex>',`#include <begin_vertex>
vSeat=position;vEye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;vKind=aLit.y;`);
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform vec3 uSun;varying vec3 vSeat;varying vec3 vEye;varying float vKind;${NOISE}`)
   .replace('#include <opaque_fragment>',`if(vKind>.01&&vKind<.1){
// canopy: weaker reflection, and the fine scratches that light up around the sun
 vec3 d=normalize(vSeat-vEye);float s=max(dot(d,uSun),0.);vec3 q=cross(d,uSun);float a=atan(q.y,q.x+1e-4);
 outgoingLight*=.08;outgoingLight+=vec3(1.,.95,.86)*(pow(s,24.)*.10*(.35+ckN(vec3(a*40.,s*90.,3.))*ckN(vSeat*60.))+pow(s,6.)*.012);
}
#include <opaque_fragment>`);
 };
 glass.customProgramCacheKey=()=>'cockpit-model-glass';
 // ---- meshes: fixed and moving, solid and glass
 const meshes:T.Mesh[]=[];
 for(const [kind,mat] of [['s',solid],['g',glass]] as const)for(const move of [false,true]){
  const list=M.parts.filter(p=>p[0]===kind&&(p[1]>=0)===move);if(!list.length)continue;
  const geo=make(list),mesh=new T.Mesh(geo,mat);mesh.name=(move?'cockpit-model-moving-':'cockpit-model-')+(kind==='s'?'solid':'glass');mesh.frustumCulled=false;if(kind==='g')mesh.renderOrder=4;
  if(move)for(const n of ['position','normal','uv'])(geo.attributes[n] as T.BufferAttribute).setUsage(T.DynamicDrawUsage);
  meshes.push(mesh);group.add(mesh);
 }
 // ---- display: a part of the live instrument canvas
 let screenMat:T.MeshBasicMaterial|undefined;
 if(M.screen){
  const [x,y,w,h]=SCREEN_SLOT,g=new T.BufferGeometry(),uv=M.screen.u.map((v,i)=>i%2?1-(y+(1-v)*h)/288:(x+v*w)/864);
  g.setAttribute('position',new T.Float32BufferAttribute(M.screen.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.computeVertexNormals();geos.push(g);
  screenMat=new T.MeshBasicMaterial({map:live,side:T.DoubleSide,toneMapped:false,fog:false});const m=new T.Mesh(g,screenMat);m.name='cockpit-model-screen';group.add(m);triangles+=2;
 }
 let plate:ReturnType<typeof ownershipPlate>|undefined;
 if(M.plate&&sovietCabins.has(M.id)){
  plate=ownershipPlate(M.plate.w);const n=new T.Vector3().fromArray(M.plate.n).normalize();plate.position.fromArray(M.plate.p).addScaledVector(n,.0015);
  const x=new T.Vector3(0,1,0).cross(n).normalize();plate.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,n.clone().cross(x),n));group.add(plate);
 }
 let hud:T.Object3D|undefined;
 if(M.hud){hud=new T.Object3D();hud.name=HUD_MOUNT;hud.position.fromArray(M.hud.c);hud.userData.w=M.hud.w;hud.userData.h=M.hud.h;group.add(hud);}
 // ---- the cockpit's own shadow map
 let target:T.WebGLRenderTarget|undefined,depthMat:T.ShaderMaterial|undefined,dirty=true,sunLight:T.DirectionalLight|undefined,look=0;
 const casters=new T.Scene(),cam=new T.Camera(),drawn=new T.Vector3(9,9,9),sun=new T.Vector3(),inv=new T.Matrix4(),clear=new T.Color();
 if(!low){
  target=new T.WebGLRenderTarget(1024,1024,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false});shade.uDepth.value=target.texture;
  depthMat=new T.ShaderMaterial({uniforms:{uShadow:shade.uShadow,map:{value:tex}},side:T.DoubleSide,
   vertexShader:'uniform mat4 uShadow;varying vec2 vUv2;varying float vZ;void main(){vUv2=uv;vec4 p=uShadow*vec4(position,1.);vZ=p.z*.5+.5;gl_Position=p;}',
   fragmentShader:'#include <packing>\nuniform sampler2D map;varying vec2 vUv2;varying float vZ;void main(){if(texture2D(map,vUv2).a<.45)discard;gl_FragColor=packDepthToRGBA(vZ);}'});
  for(const m of meshes)if(m.material===solid){const c=new T.Mesh(m.geometry,depthMat);c.frustumCulled=false;casters.add(c);}
 }
 const C=new T.Vector3(0,-.3,.05),R=1.3,vx=new T.Vector3(),vy=new T.Vector3();
 const first=meshes[0]!;
 first.onBeforeRender=(renderer,scene)=>{
  if(!sunLight?.parent||look++%600===0){
   sunLight=undefined;let best=-1;
   scene.traverse(o=>{const l=o as T.DirectionalLight;if(l.isDirectionalLight&&l.visible&&l.intensity+(l.castShadow?1e3:0)>best){best=l.intensity+(l.castShadow?1e3:0);sunLight=l;}});
  }
  if(!sunLight)return;
  shade.uNight.value=renderer.toneMapping===T.CustomToneMapping?1:0; // the night sky's own curve (game.ts)
  sun.setFromMatrixPosition(sunLight.matrixWorld).sub(vx.setFromMatrixPosition(sunLight.target.matrixWorld)).transformDirection(inv.copy(group.matrixWorld).invert());
  shade.uSun.value.copy(sun);
  if(!target||(!dirty&&sun.distanceToSquared(drawn)<1e-5))return;
  dirty=false;drawn.copy(sun);
  vx.crossVectors(Math.abs(sun.y)<.9?vy.set(0,1,0):vy.set(0,0,1),sun).normalize();vy.crossVectors(sun,vx);
  shade.uShadow.value.set(vx.x/R,vx.y/R,vx.z/R,-vx.dot(C)/R, vy.x/R,vy.y/R,vy.z/R,-vy.dot(C)/R, -sun.x/R,-sun.y/R,-sun.z/R,sun.dot(C)/R, 0,0,0,1);
  const was=renderer.getRenderTarget(),xr=renderer.xr.enabled,auto=renderer.shadowMap.autoUpdate,ac=renderer.autoClear,alpha=renderer.getClearAlpha();renderer.getClearColor(clear);
  renderer.xr.enabled=false;renderer.shadowMap.autoUpdate=false;renderer.autoClear=true;renderer.setClearColor(0xffffff,1);
  renderer.setRenderTarget(target);renderer.render(casters,cam);
  renderer.setRenderTarget(was);renderer.xr.enabled=xr;renderer.shadowMap.autoUpdate=auto;renderer.autoClear=ac;renderer.setClearColor(clear,alpha);
 };
 // ---- needles, stick, throttles
 const st:Ease={t0:performance.now(),sx:0,sy:0,turn:0},m4=new T.Matrix4(),op=new T.Matrix4(),tmp=new T.Matrix4(),nm=new T.Matrix3(),ax=new T.Vector3(),v=new T.Vector3();
 return{group,triangles,canopy:!!M.canopy,tub:M.tub&&{min:new T.Vector3().fromArray(M.tub[0]),max:new T.Vector3().fromArray(M.tub[1])},hud,screen:!!M.screen,meta:M,
  update(f){
   const p=props(f,st),touched=new Set<T.BufferGeometry>();
   for(const a of moving){
    const g=M.groups[a.g]!,vals=g.ops.map(o=>value(o,p)),key=vals.map(x=>x.toFixed(g.rect?5:3)).join();
    if(key===a.was)continue;a.was=key;
    m4.identity();let du=0,dw=0;
    g.ops.forEach((o,i)=>{ // outermost first
     const val=vals[i]!;
     if(o.t==='r'){ax.set(o.a[0]!,o.a[1]!,o.a[2]!);
      op.makeTranslation(o.c[0]!,o.c[1]!,o.c[2]!).multiply(tmp.makeRotationAxis(ax,val*Math.PI/180)).multiply(tmp.makeTranslation(-o.c[0]!,-o.c[1]!,-o.c[2]!));m4.multiply(op);}
     else if(o.t==='t')m4.multiply(op.makeTranslation(o.a[0]!*val,o.a[1]!*val,o.a[2]!*val));
     else{du+=o.a[0]!*val;dw+=o.a[1]!*val;}
    });
    nm.getNormalMatrix(m4);
    const P=a.geo.attributes.position!.array as Float32Array,N=a.geo.attributes.normal!.array as Float32Array;
    for(let k=0;k<a.n;k++){v.fromArray(a.rest,k*3).applyMatrix4(m4).toArray(P,(a.v0+k)*3);v.fromArray(a.nrest,k*3).applyMatrix3(nm).toArray(N,(a.v0+k)*3);}
    if(a.uv&&g.rect){const U=a.geo.attributes.uv!.array as Float32Array,[,ry,rw,rh]=g.rect as [number,number,number,number];
     for(let k=0;k<a.n;k++){U[(a.v0+k)*2]=a.uv[k*2]!+du*rw;U[(a.v0+k)*2+1]=clamp(a.uv[k*2+1]!+dw*rh,ry,ry+rh);}
     a.geo.attributes.uv!.needsUpdate=true;}
    if(a.n>200)dirty=true; // the stick, throttles and pedals throw a shadow worth redrawing
    touched.add(a.geo);
   }
   for(const g of touched){g.attributes.position!.needsUpdate=true;g.attributes.normal!.needsUpdate=true;}
  },
  dispose(){group.removeFromParent();for(const g of geos)g.dispose();solid.dispose();glass.dispose();screenMat?.dispose();plate?.geometry.dispose();plate?.material.dispose();tex.dispose();target?.dispose();depthMat?.dispose();}
 };
}
