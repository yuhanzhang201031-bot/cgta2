// Independent offline scenery prototype, in fictional game metres.
// No shared World, multiplayer catalog, vehicle or weapons subsystem.
import {Noise2D,lerp,smoothstep,clamp} from '../../src/shared/noise';

export const RADIUS=250_000, TILE=4096, STEPS=32, GRID_SIDE=STEPS+1, RINGS=3;
export const MAX_CHUNKS=(2*RINGS+1)**2;
// World-space frequencies for decorative sea variation. Send only phases
// modulo 2π from the moving origin, not large float32 world offsets.
export const WATER_BANDS=[[.011,.006],[.014,-.017],[.086,.062],[.19,-.053],[.0035,-.0018]] as const;
const turn=2*Math.PI;
export function waterPhase(x:number,z:number){
  return WATER_BANDS.map(([a,b])=>((x*a+z*b)%turn+turn)%turn);
}

export const WAY=[
  {x:-233500,z:-20800,y:1330,name:'盐湾岛 Salt Bay'},
  {x:-153000,z:-71000,y:1660,name:'西风水道 Westerly Reach'},
  {x:-63000,z:-9500,y:1710,name:'西云带 West Cloud Belt'},
  {x:29000,z:-57000,y:1880,name:'海上曙色 Pelagic Light'},
  {x:130000,z:-6500,y:1790,name:'东云带 East Cloud Belt'},
  {x:233500,z:-21900,y:1430,name:'石门岛 Stonegate'},
] as const;
export const DIRECT=Math.hypot(WAY.at(-1)!.x-WAY[0].x,WAY.at(-1)!.z-WAY[0].z);
export const ROUTE=WAY.slice(1).reduce((d,p,i)=>d+Math.hypot(p.x-WAY[i].x,p.z-WAY[i].z),0);

const n=new Noise2D(69817),hills=new Noise2D(49312),rock=new Noise2D(99181);
// Just two deliberately asymmetric islands, surrounded by open sea.
// The map contains no mainland or additional shoal breaking the surface.
export const ISLANDS=[
  [-232_500,-19_000,2950,2270,605],
  [234_500,-19_000,3380,2850,1150],
] as const;

// Outside the exact support of relief() only the seabed remains. The
// opaque sea plane covers the entire tile window. Keep edge contacts.
const extentX=1.43,extentZ=1.38;
export function mayContainLand(a:number,b:number){
  const x=a*TILE,z=b*TILE;
  return ISLANDS.some(([cx,cz,w,d])=>x<=cx+w*extentX&&x+TILE>=cx-w*extentX&&
    z<=cz+d*extentZ&&z+TILE>=cz-d*extentZ);
}

export function relief(x:number,z:number):number{
  let y=-136+12*n.noise(x*.00042,z*.00043);
  for(const [i,[cx,cz,w,d,rise]] of ISLANDS.entries()){
    if(Math.abs(x-cx)>w*extentX||Math.abs(z-cz)>d*extentZ)continue;
    const a=(x-cx)+.19*(z-cz),b=z-cz;
    const warp=n.fbm(x*.0012,z*.00132,4);
    const r=Math.hypot(a/w,b/d)+warp*.093;
    const land=1-smoothstep(.79,1.07,r);
    const crags=rock.ridged((x+z*.22)*.00091,(z-x*.18)*.001,4);
    const folds=hills.fbm(x*.00135,z*.0015,4);
    const saddle=i===0?1:.41+.59*smoothstep(350,1250,Math.abs(a-.48*b));
    const face=(15+rise*(1-smoothstep(.09,.98,r))*(.45+.6*crags)*
      saddle+94*folds)*land;
    if(land>0)y=Math.max(y,lerp(y,face,land));
  }
  return y;
}

export const PATCH_INDICES=(()=>{
  const a=new Uint16Array(STEPS*STEPS*6);let o=0;
  for(let j=0;j<STEPS;j++)for(let i=0;i<STEPS;i++){
    const v=j*GRID_SIDE+i,r=v+1,b=v+GRID_SIDE,c=b+1;
    a.set([v,b,r,r,b,c],o);o+=6;
  }return a;
})();
const colors=[
  [.048,.201,.232], [.16,.39,.39], [.66,.65,.40], [.16,.32,.20], [.24,.36,.25], [.35,.36,.31], [.71,.74,.70],
];
export type TileData={pos:Float32Array;normal:Float32Array;color:Float32Array};
export function tileData(a:number,b:number):TileData {
  const side=GRID_SIDE, cell=TILE/STEPS,s=side+2;
  const sample=new Float32Array(s*s);
  for(let j=-1;j<=side;j++)for(let i=-1;i<=side;i++)
    sample[(j+1)*s+i+1]=relief(a*TILE+i*cell,b*TILE+j*cell);
  const pos=new Float32Array(side*side*3),normal=new Float32Array(pos.length),color=new Float32Array(pos.length);
  for(let j=0;j<side;j++)for(let i=0;i<side;i++){
    const k=(j*side+i)*3,q=(j+1)*s+i+1, y=sample[q];
    const dx=(sample[q-1]-sample[q+1])/(2*cell), dz=(sample[q-s]-sample[q+s])/(2*cell);
    const l=Math.hypot(dx,1,dz), grade=Math.hypot(dx,dz);
    const x=a*TILE+i*cell,z=b*TILE+j*cell,dune=n.noise(x*.000612,z*.000813),fold=rock.noise(x*.00034,z*.00043);
    pos[k]=i*cell;pos[k+1]=y;pos[k+2]=j*cell;
    normal[k]=dx/l;normal[k+1]=1/l;normal[k+2]=dz/l;
    let cold=clamp((x-13_500)/40_000,0,1);
    const tint=y<0?lerp(0,1,smoothstep(-125,4,y)):
      y<75?lerp(2,3,smoothstep(5,75,y+14*dune)):
      lerp(lerp(3,4,smoothstep(165,1000,y)),5,smoothstep(.20,.53,grade));
    const t=Math.max(0,Math.min(5,tint)), i0=Math.floor(t),snow=(1-smoothstep(.65,1.22,grade))*
      smoothstep(930-cold*410,1240-cold*480,y+130*fold)*smoothstep(15_000,37_000,x);
    for(let v=0;v<3;v++)color[k+v]=lerp(lerp(colors[i0][v],colors[i0+1][v],t-i0),colors[6][v],snow)*
       (1+.049*dune+.043*fold+.019*Math.sin((x*.34+z*.9)*.045));
  }
  return {pos,normal,color};
}

/** Bounded active set, with dirty updates only after crossing a tile. */
export class TileWindow<T> {
  centerA=NaN;centerB=NaN;
  readonly active=new Map<string,{a:number;b:number;value:T}>();
  constructor(private make:(a:number,b:number)=>T,private drop:(v:T)=>void,
    private include?:(a:number,b:number)=>boolean){}
  update(x:number,z:number){
    const a=Math.floor(x/TILE),b=Math.floor(z/TILE);
    if(a===this.centerA&&b===this.centerB)return false;
    this.centerA=a;this.centerB=b;
    for(const [id,o] of this.active)if(Math.abs(o.a-a)>RINGS||Math.abs(o.b-b)>RINGS){
      this.drop(o.value);this.active.delete(id);
    }
    for(let i=-RINGS;i<=RINGS;i++)for(let j=-RINGS;j<=RINGS;j++){
      const x=a+i,z=b+j,id=x+':'+z;
      if(!this.active.has(id)&&(!this.include||this.include(x,z)))this.active.set(id,{a:x,b:z,value:this.make(x,z)});
    }
    return true;
  }
  get baseX(){return this.centerA*TILE;}
  get baseZ(){return this.centerB*TILE;}
  dispose(){for(const o of this.active.values())this.drop(o.value);this.active.clear();}
}

export type State={x:number;z:number;y:number;heading:number;rate:number;next:number;distance:number;finish:boolean;limit:boolean};
const angle=(v:number)=>Math.atan2(Math.sin(v),Math.cos(v));
export function start(reverse=false):State {
  const first=WAY[reverse?WAY.length-1:0],next=WAY[reverse?WAY.length-2:1];
  return {x:first.x,z:first.z,y:first.y,heading:Math.atan2(next.z-first.z,next.x-first.x),rate:290,next:1,distance:0,finish:false,limit:false};
}
export type Input={yaw:number;rise:number;pace:number;follow:boolean};
export function advance(s:State,dt:number,input:Input,reverse=false){
  // Fixed 250m scenic arrival radius; no teleport or usable aircraft calculation.
  // Waypoint progression runs in small time steps and has the same visual
  // turn radius in normal view and in fast-forward.
  let target=WAY[reverse?WAY.length-1-s.next:s.next];
  const rem=Math.hypot(target.x-s.x,target.z-s.z);
  if(rem<250){
    if(s.next===WAY.length-1)s.finish=true;
    else{ s.next++;target=WAY[reverse?WAY.length-1-s.next:s.next]; }
  }
  if(s.finish&&input.follow)return;
  const yaw=input.follow?clamp(angle(Math.atan2(target.z-s.z,target.x-s.x)-s.heading)*1.9,-1,1):input.yaw;
  s.heading=angle(s.heading+yaw*.66*dt);
  s.rate=lerp(s.rate,clamp(input.pace,95,480),1-Math.exp(-dt*1.3));
  const xx=s.x+Math.cos(s.heading)*s.rate*dt,zz=s.z+Math.sin(s.heading)*s.rate*dt;
  s.limit=Math.hypot(xx,zz)>RADIUS-85;
  const scale=s.limit?(RADIUS-85)/Math.hypot(xx,zz):1;
  s.distance+=Math.hypot(xx*scale-s.x,zz*scale-s.z);s.x=xx*scale;s.z=zz*scale;
  const aim=input.follow?target.y:s.y+input.rise*330*dt;
  s.y=lerp(s.y,clamp(aim,Math.max(250,relief(s.x,s.z)+145),3700),
    input.follow?1-Math.exp(-dt*.44):1);
}
