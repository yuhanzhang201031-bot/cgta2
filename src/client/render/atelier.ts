/**
 * Crosswake colour pass. Display only. No simulation, teams or entity IDs.
 *   1. Pigments are display-space paint swatches on one cached source tile.
 *   2. The tile is sampled once in linear colour by Three or the CPU viewer.
 *   3. Finish and light can separate silk, chalk paint and glass without
 *      repainting the mesh with a team's HUD colour.
 */
import * as T from 'three';
export const surfaces={
 ship:{rough:.72,metal:.093,reflection:.67,coat:.845,chroma:.90,sky:.45,exposure:1.24,ambient:.403,edge:.036},
 air:{rough:.54,metal:.127,reflection:.64,coat:.75,chroma:.85,sky:.38,exposure:1.14,ambient:.358,edge:.052},
 ground:{rough:.82,metal:.087,reflection:.58,coat:.97,chroma:.77,sky:.19,exposure:1.23,ambient:.37,edge:.022},
 arcade:{rough:.61,metal:.26,reflection:.64,coat:1,chroma:.82,sky:.32,exposure:1.17,ambient:.39,edge:.051}
} as const;
export type Surface=keyof typeof surfaces;
export type Finish=typeof surfaces[Surface];

/** These three reflectors only exist for the one-time hangar PMREM bake.
 * Their soft horizontal and vertical strips are legible on curved glass.
 * They add no per-frame geometry or lights to the battle renderer. */
export function softboxes(){
 const room=new T.Scene();
 room.background=new T.Color(0x7c8994);
 const panel=(x:number,y:number,z:number,w:number,h:number,color:number,power=1)=>{
  const surface=new T.MeshBasicMaterial({side:T.DoubleSide,color,toneMapped:false});
  surface.color.multiplyScalar(power);
  const box=new T.Mesh(new T.PlaneGeometry(w,h),surface);
  box.position.set(x,y,z);box.lookAt(0,0,0);room.add(box);
 };
 panel(0,7,-6,23,4.3,0xfff3da,1.86);
 panel(-7,2,0,3,11,0xd5e5fa,1.55);
 panel(0,-6,0,32,34,0x463e38);
 return room;
}
export function hangarLights(){
 const sun=new T.DirectionalLight(0xfff1da,3.0),edge=new T.DirectionalLight(0xd5e4f5,1.42);
 const bounce=new T.HemisphereLight(0xe1e9f2,0x73675a,1.12);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 sun.shadow.bias=-.00024;sun.shadow.radius=2;
 edge.position.set(-29,21,-49);
 const set=(type:Surface,size:number)=>{
  const air=type==='air',ship=type==='ship';
  sun.intensity=air?2.62:ship?3.03:2.92;
  sun.color.setHex(air?0xffefdc:ship?0xfff4e3:0xfff1df);
  edge.intensity=air?1.68:ship?1.36:1.12;
  edge.color.setHex(air?0xc6dcf4:ship?0xd0e3f4:0xd1dce3);
  bounce.intensity=air?1.12:ship?1.20:1.24;
  bounce.groundColor.setHex(air?0x665f58:ship?0x566373:0x78634d);
  const span=Math.max(12,size*.76);
  sun.position.set(48,68,29).normalize().multiplyScalar(span*2.8);
  const c=sun.shadow.camera; c.left=c.bottom=-span;c.top=c.right=span;
  c.near=.2*span;c.far=5.2*span;c.updateProjectionMatrix();
  sun.shadow.normalBias=span/850;
 };
 set('ship',200);
 return {sun,edge,bounce,set};
}

/** Matrix-free transfer curve. Toe = faint studio bounce, shoulder keeps
 * bright paint and specular highlights separate instead of hard white. */
export const toLinear=new Float32Array(256),studioPrint=new Uint8ClampedArray(16385);
for(let i=0;i<256;i++){
 const v=i/255;
 toLinear[i]=v<=.04045?v/12.92:Math.pow((v+.055)/1.055,2.4);
}
for(let i=0;i<studioPrint.length;i++){
 const v=i/8192,hi=Math.max(0,v-.51);
 const x=Math.min(v,.51)+.49*hi/(.49+hi)+.0068/(1+v*44);
 studioPrint[i]=255*(x<=.0031308?12.92*x:1.055*Math.pow(x,1/2.4)-.055);
}
export const studioIndex=(value:number)=>Math.min(16384,Math.max(0,(value*8192)|0));

