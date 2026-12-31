/**
 * Small fixed landforms on the solo maps. Not event-driven: no dependency
 * on FX, weapons or frame rate. One baked height asset is installed in both
 * copies of the local world, never in a network room or a flight lesson.
 */
import { Color } from 'three';
import { CELL, GRID, HALF, type World } from '../../shared/world';
import { RNG, smoothstep } from '../../shared/noise';
import { PITCH, SUBDIV, type ReliefTile } from '../../shared/relief';

// Centres picked on clear, fairly level soil outside the road reserve.
// First two clusters: visible on the way out of either starting yard.
const clearings: Record<string,[number,number][]> = {
  pacific: [
    [-2130,-1230],[-2110,-1270],[-2010,-1210],[-2070,-1270],
    [2170,-1330],[2190,-1290],[2110,-1210],[2150,-1290],
    [-130,-2870],[-50,-2670],[-270,-2990],[50,-1090],[-190,-1290],[-590,-870],[-530,3150],[-150,3110],[-370,2990]
  ],
  desert: [
    [-2750,350],[-2730,310],[-2690,330],[-2650,290],[-2670,250],
    [2750,250],[2730,290],[2650,330],[2670,270],[2690,350],
    [-70,210],[-50,410],[-250,30],[1750,-1810],[1610,-1730],[1490,-2050],[-1110,-870],[-1070,-1350],[-870,-970]
  ],
  alpine: [
    [-2630,-290],[-2630,-330],[-2690,-350],[2850,250],[2830,330],
    [770,70],[610,90],[570,70],[-1750,-1550],[2130,-1030],[1670,-1050],[2230,-1430]
  ],
  metro: [
    [-3250,-250],[-3230,-290],[-3190,-270],[-3210,-350],
    [2270,1530],[2210,1550],[2110,1550],[2190,1510],[2150,1590],
    [630,-1530],[870,-1410],[930,-1450],[-2450,-10],[-2250,-90],[-2310,150],[3650,-2630],[3670,-2690],[3670,-2590]
  ]
};

function bake(ix:number,iz:number,seed:number):ReliefTile {
  const r = new RNG(seed + ix * 781 + iz * 7091);
  const offset = new Float32Array(PITCH*PITCH), soil = new Float32Array(offset.length), shade = new Float32Array(offset.length);
  const phase = r.range(0,Math.PI*2), depth = r.range(1.24,1.68);
  const sx = r.range(.95,1.06), sz = r.range(.96,1.05);
  // Low, broken lip; a broad floor with off-centre ripples. Keep the two
  // outer rows neutral so the four fans can meet unmodified cell corners.
  for(let j=2;j<SUBDIV-1;j++)for(let i=2;i<SUBDIV-1;i++){
    const p=j*PITCH+i;
    const x=(i-SUBDIV/2)*sx, z=(j-SUBDIV/2)*sz;
    const a=Math.atan2(z,x), grain=r.range(-1,1);
    const t=Math.hypot(x,z)/(6.72+.42*Math.sin(3*a+phase)+.27*Math.cos(5*a-phase));
    const bed=1-smoothstep(.26,.81,t);
    const rim=smoothstep(.6,.78,t)*(1-smoothstep(.78,1,t));
    const split=.52+.24*Math.sin(5*a+phase)+.23*grain;
    offset[p]=-bed*(depth+.045*grain) + (.13+.29*split)*rim;
    soil[p]=1-smoothstep(.72,1.04,t);
    shade[p]=.92-.59*bed+.47*rim*split+.135*grain;
  }
  return {ix,iz,offset,soil,shade};
}

export function installSoloRelief(w:World, home?:World) {
  const sites=clearings[w.def.id];
  if(!home || home===w || home.def.id!==w.def.id || home.def.seed!==w.def.seed || !sites)return;
  const tiles=new Map<number,ReliefTile>();
  for(const [x,z] of sites){
    const ix=Math.floor((x+HALF)/CELL), iz=Math.floor((z+HALF)/CELL);
    tiles.set(iz*GRID+ix,bake(ix,iz,w.def.seed));
  }
  w.relief=home.relief=tiles;
}

const INNER=SUBDIV-1;
export const VERTICES_PER_TILE=INNER*INNER;

interface Batch {
  pos:Float32Array; nor:Float32Array; col:Float32Array; uv:Float32Array; idx:number[];
}
/** Insert the refined surface directly into the existing chunk. The four
 * borders share the original corner indices so that even distant chunks
 * have no cracks, overlapping base plane, extra materials or draw calls. */
export function insertTile(w:World, t:ReliefTile, first:number, corners:number[], buffers:Batch) {
  const {pos,nor,col,uv,idx}=buffers, [a,c,d,b]=corners;
  const dirt=new Color(w.def.palette.dirt);
  const x0=t.ix*CELL-HALF,z0=t.iz*CELL-HALF,step=CELL/SUBDIV;
  const interp=(arr:Float32Array,k:number,u:number,v:number)=>{
    const h=arr[a*3+k], r=arr[b*3+k], s=arr[c*3+k], e=arr[d*3+k];
    return u>v ? h + (r-h)*u+(e-r)*v : h + (s-h)*v+(e-s)*u;
  };
  let next=first;
  for(let j=1;j<SUBDIV;j++)for(let i=1;i<SUBDIV;i++){
    const p=j*PITCH+i, v=next++, x=x0+i*step,z=z0+j*step, u0=i/SUBDIV,v0=j/SUBDIV;
    pos[v*3]=x;pos[v*3+1]=interp(pos,1,u0,v0)+t.offset[p];pos[v*3+2]=z;
    uv[v*2]=x/22;uv[v*2+1]=z/22;
    const nx=interp(nor,0,u0,v0)+(t.offset[p-1]-t.offset[p+1])/(2*step);
    const ny=interp(nor,1,u0,v0);
    const nz=interp(nor,2,u0,v0)+(t.offset[p-PITCH]-t.offset[p+PITCH])/(2*step);
    const len=Math.hypot(nx,ny,nz);
    nor[v*3]=nx/len;nor[v*3+1]=ny/len;nor[v*3+2]=nz/len;
    for(let k=0;k<3;k++){
      const soil=(k===0?dirt.r:k===1?dirt.g:dirt.b)*t.shade[p];
      const orig=interp(col,k,u0,v0);
      col[v*3+k]=orig+(soil-orig)*t.soil[p];
    }
    if(i<INNER && j<INNER)idx.push(v,v+INNER+1,v+1,v,v+INNER,v+INNER+1);
  }
  // Walk the inner and outer rings in the same winding direction.
  const starts=[first,first+INNER*(INNER-1),next-1,first+INNER-1];
  const stride=[INNER,1,-INNER,-1];
  for(let k=0;k<4;k++){
    const outer=corners[k],end=(k+1)%4;
    idx.push(outer,corners[end],starts[end]);
    for(let j=0;j<INNER-1;j++){
      const here=starts[k]+stride[k]*j;
      idx.push(outer,here+stride[k],here);
    }
  }
  return next;
}
