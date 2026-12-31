/**
 * Adaptive terrain under roads. A ribbon belongs to one fixed surface; it
 * must not sample a different grid on each side of a far-LOD seam. Only
 * the cells carrying roads, runway strips and bridge ends stay at level 0.
 * Coarse cells stitch their edge to their finer neighbours with a small fan.
 */
import {CELL,GRID,HALF,World} from '../../shared/world';
export type SurfacePlan={
 nodes:number[];indices:number[];skirts:number[][];
 // Triangle groups indexed by full-resolution cell; for the few moving
 // ground props that need the displayed height between two levels.
 first:Uint16Array;last:Uint16Array;span:number;
};
const pitch=GRID+1;
export class Corridor {
 private sum=new Uint32Array(pitch*pitch);
 constructor(w:World){
  const bits=new Uint8Array(GRID*GRID);
  const mark=(x:number,z:number,r:number)=>{
   const loX=Math.max(0,Math.floor((x+HALF-r)/CELL)),hiX=Math.min(GRID-1,Math.floor((x+HALF+r)/CELL));
   const loZ=Math.max(0,Math.floor((z+HALF-r)/CELL)),hiZ=Math.min(GRID-1,Math.floor((z+HALF+r)/CELL));
   for(let j=loZ;j<=hiZ;j++)for(let i=loX;i<=hiX;i++)bits[j*GRID+i]=1;
  };
  const pin=(ax:number,az:number,bx:number,bz:number,r:number)=>{
   const n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)/8));
   for(let i=0;i<=n;i++)mark(ax+(bx-ax)*i/n,az+(bz-az)*i/n,r+4.5);
  };
  for(const rd of w.roads){
   if(rd.deck)continue;
   for(let j=1;j<rd.pts.length;j++){
    const [x,z]=rd.pts[j-1],[u,v]=rd.pts[j];pin(x,z,u,v,rd.width*.5);
   }
  }
  for(const b of w.bridges){
   mark(b.x1,b.z1,b.width+16);mark(b.x2,b.z2,b.width+16);
  }
  for(const a of w.airfields){
   const x=Math.sin(a.heading)*a.length*.5,z=Math.cos(a.heading)*a.length*.5;
   pin(a.x-x,a.z-z,a.x+x,a.z+z,a.width*.5+3);
  }
  // Insets retain their original four terrain corners at every LOD.
  if(w.relief)for(const cell of w.relief.keys())bits[cell]=1;
  for(let z=0;z<GRID;z++){
   let row=0;
   for(let x=0;x<GRID;x++){
    row+=bits[z*GRID+x];
    this.sum[(z+1)*pitch+x+1]=row+this.sum[z*pitch+x+1];
   }
  }
 }
 has(x:number,z:number,n=1){
  const k=z*pitch+x,j=k+n*pitch,s=this.sum;
  return s[j+n]-s[j]-s[k+n]+s[k]>0;
 }
 plan(x0:number,z0:number,n:number,step:number,hole:(x:number,z:number)=>boolean):SurfacePlan{
  const nodes:number[]=[],indices:number[]=[],leaves:number[]=[],grid=new Int16Array((n+1)*(n+1)).fill(-1);
  const find=(x:number,z:number)=>grid[z*(n+1)+x];
  const vertex=(x:number,z:number)=>{
   const k=z*(n+1)+x;
   if(grid[k]<0){grid[k]=nodes.length/2;nodes.push(x,z);}
   return grid[k];
  };
  const visit=(x:number,z:number,h:number)=>{
   if(h>1&&this.has(x0+x,z0+z,h)){
    const half=h/2;
    visit(x,z,half);visit(x+half,z,half);visit(x,z+half,half);visit(x+half,z+half,half);return;
   }
   vertex(x,z);vertex(x+h,z);vertex(x,z+h);vertex(x+h,z+h);
   leaves.push(x,z,h);
  };
  for(let z=0;z<n;z+=step)for(let x=0;x<n;x+=step)visit(x,z,step);
  // Connect the permanent terrain rim at full resolution. Only refine the
  // edge, not the entire row of cells. The existing fans include these
  // samples in both rendering and sampleCorridor at every distance.
  for(let k=0;k<=n;k++){
   if(x0===0)vertex(0,k);
   if(x0+n===GRID)vertex(n,k);
   if(z0===0)vertex(k,0);
   if(z0+n===GRID)vertex(k,n);
  }
  const first=new Uint16Array(n*n),last=new Uint16Array(n*n);
  const border:number[]=[];
  for(let i=0;i<leaves.length;i+=3){
   const x=leaves[i],z=leaves[i+1],h=leaves[i+2];
   if(h===1&&hole(x+x0,z+z0))continue;
   const begin=indices.length;
   border.length=0;
   const pick=(a:number,b:number)=>{const k=find(a,b);if(k>=0)border.push(k);};
   for(let j=0;j<h;j++)pick(x,z+j);
   for(let j=0;j<h;j++)pick(x+j,z+h);
   for(let j=0;j<h;j++)pick(x+h,z+h-j);
   for(let j=0;j<h;j++)pick(x+h-j,z);
   if(border.length===4){
    const [a,c,d,b]=border;
    indices.push(a,d,b,a,c,d);
   }else{
    const m=vertex(x+h/2,z+h/2);
    for(let j=0;j<border.length;j++)indices.push(m,border[j],border[(j+1)%border.length]);
   }
   for(let j=z;j<z+h;j++)for(let k=x;k<x+h;k++){
    first[j*n+k]=begin;last[j*n+k]=indices.length;
   }
  }
  const skirts:number[][]=[[],[],[],[]];
  for(let k=0;k<=n;k++){
   const ids=[find(k,0),find(k,n),find(0,k),find(n,k)];
   for(let i=0;i<4;i++)if(ids[i]>=0)skirts[i].push(ids[i]);
  }
  return {nodes,indices,skirts,first,last,span:n};
 }
}
/** Exact barycentric lookup in the same indexed mesh used by WebGL. */
export function sampleCorridor(p:SurfacePlan,xyz:ArrayLike<number>,gx:number,gz:number){
 const {nodes,indices,first,last,span}=p;
 const cell=(Math.floor(gz)%span)*span+(Math.floor(gx)%span),x=gx%span,z=gz%span;
 for(let i=first[cell];i<last[cell];i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2];
  const ax=nodes[a*2],az=nodes[a*2+1],bx=nodes[b*2]-ax,bz=nodes[b*2+1]-az,cx=nodes[c*2]-ax,cz=nodes[c*2+1]-az;
  const det=bx*cz-bz*cx;
  const u=((x-ax)*cz-(z-az)*cx)/det,v=(bx*(z-az)-bz*(x-ax))/det;
  if(u>=-1e-6&&v>=-1e-6&&u+v<1.000001)return xyz[3*a+1]*(1-u-v)+xyz[3*b+1]*u+xyz[3*c+1]*v;
 }
 return undefined;
}
