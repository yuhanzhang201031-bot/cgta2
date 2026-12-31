// Pure geometry. Coordinates use the project's +Y up, +Z nose convention.
import * as T from 'three';
export const both=[-1,1], pi=Math.PI, {cos,sin}=Math;
export const black=0x1b2426, tire=0x24272a, hub=0x58625d, silver=0xb1b8af,
 brass=0xd69c52, bone=0xf3ddad, red=0xb23e2e, wood=0xa26839, ply=0xd69b5f, pane=0x375566;
const sub=(a,b)=>a.map((v,i)=>v-b[i]), add=(a,b)=>a.map((v,i)=>v+b[i]);
const mul=(p,k)=>p.map(x=>x*k);
const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u];
const unit=p=>mul(p,1/Math.hypot(...p));
const ring=(n,fn)=>Array.from({length:n},(_,i)=>fn(2*pi*i/n,i));
const axes=[[1,0,0],[0,1,0],[0,0,1]];
const metal=new Set([hub,silver,brass,0x888c83,0xdce1ca]);
export function tint(c,f){
 let v=0;
 for(const shift of [16,8,0])v=v*256+Math.min(255,Math.max(0,Math.round(((c>>shift)&255)*f)));
 return v;
}
// Four point profiles in this file are counterclockwise when seen from the front.
function section(x,y,z,w,h,r,n){
 const a=w/2,b=h/2;
 if(!r||!n)return [[x+a,y-b,z],[x+a,y+b,z],[x-a,y+b,z],[x-a,y-b,z]];
 r=Math.min(r,a*.995,b*.995);
 const p=[];
 for(let i=0;i<4;i++)for(let k=0;k<=n;k++){
  const t=(i+k/n)*pi/2;
  p.push([x+(i===0||i===3?a-r:r-a)+r*cos(t),y+(i<2?b-r:r-b)+r*sin(t),z]);
 }
 return p;
}
export class Batch{
 constructor(level){
  if(![0,1,2].includes(level))throw new RangeError('F31 level must be 0, 1 or 2');
  this.level=level; this.near=level===0; this.mid=level<2;
  this.p=[];this.rgb=[];this.uv=[];this.paint=new Map();
 }
 count(n,m,f){return this.near?n:this.mid?m:f}
 tri(a,b,c,col,coat){
  if(coat===undefined)coat=metal.has(col)?1:col===pane?2:col===tire||col===black?3:0;
  if(!this.paint.has(col))this.paint.set(col,new T.Color(col));
  const {r,g,b:bl}=this.paint.get(col);
  for(const v of [a,b,c]){
   this.p.push(...v);
   // Mild contact darkening kept in the colours, including on the far shell.
   const shade=.73+.27*Math.min(1,Math.max(0,v[1]/1.6));
   this.rgb.push(r*shade,g*shade,bl*shade);this.uv.push((coat+.5)/4,.5);
  }
 }
 quad(a,b,c,d,col,coat){this.tri(a,b,c,col,coat);this.tri(a,c,d,col,coat)}
 cap(loop,col,back=false,coat){
  for(let j=1;j<loop.length-1;j++)this.tri(loop[0],loop[back?j+1:j],loop[back?j:j+1],col,coat);
 }
 bridge(a,b,c,coat){
  for(let i=0;i<a.length;i++){let j=(i+1)%a.length;this.quad(a[i],a[j],b[j],b[i],c,coat)}
 }
 loft(rings,c,caps=true,coat){
  for(let i=1;i<rings.length;i++)this.bridge(rings[i-1],rings[i],c,coat);
  if(caps){this.cap(rings[0],c,true,coat);this.cap(rings.at(-1),c,false,coat)}
 }
 // Stations [longitudinal position, centre height, width, height, radius, lateral offset].
 body(rows,col,n=this.count(4,2,0),caps=true,coat){
  this.loft(rows.map(([z,y,w,h,r,x=0])=>section(x,y,z,w,h,r,n)),col,caps,coat)
 }
 box(x,y,z,w,h,d,col,r=0,n=this.count(2,1,0),coat){
  this.body([[z-d/2,y,w,h,r,x],[z+d/2,y,w,h,r,x]],col,r?n:0,true,coat);
 }
 // Extrude a counterclockwise side profile in (height,longitudinal position).
 cheek(x,width,outline,col){
  this.loft(both.map(s=>outline.map(([y,z])=>[x+s*width/2,y,z])),col)
 }
 rod(a,b,r,col,n=this.count(8,6,4),depth=0){
  const dir=unit(sub(b,a));
  const u=unit(cross(Math.abs(dir[1])<.98?axes[1]:axes[2],dir)),v=cross(dir,u);
  const p=(o,i,j)=>add(add(o,mul(u,i)),mul(v,j));
  this.loft([a,b].map(o=>depth?[[r,-depth],[r,depth],[-r,depth],[-r,-depth]].map(([i,j])=>p(o,i,j)):
   ring(n,t=>p(o,r*cos(t),r*sin(t)))),col);
 }
 // Surface of revolution, profile ordered along the positive axis.
 spin(axis,x,y,z,rows,col,n=this.count(28,16,8),caps=true,coat){
  const A=axes[axis],U=axes[(axis+1)%3],V=axes[(axis+2)%3];
  this.loft(rows.map(([d,r])=>ring(n,t=>add([x,y,z],add(mul(A,d),add(mul(U,r*cos(t)),mul(V,r*sin(t))))))),col,caps,coat);
 }
 disc(axis,x,y,z,r,d,col,n,coat){this.spin(axis,x,y,z,[[-d/2,r],[d/2,r]],col,n,true,coat)}
 part([points,faces],x,y,z,sx,sy=sx,sz=sx,bright=1){
  const ps=points.map(([i,j,k])=>[x+i*sx/1e3,y+j*sy/1e3,z+k*sz/1e3]);
  for(const [a,b,c,col] of faces)this.tri(ps[a],ps[b],ps[c],tint(col,bright),3);
 }
 done(){
  const g=new T.BufferGeometry();
  for(const [key,v,s] of [['position',this.p,3],['color',this.rgb,3],['uv',this.uv,2]])
   g.setAttribute(key,new T.Float32BufferAttribute(v,s));
  g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;
 }
}
export function finish(){
 // RGBA swatches for ordinary enamel, plated trim, glass and dull surfaces.
 const tex=new T.DataTexture(new Uint8Array([0,152,46,255,0,76,164,255,0,48,82,255,0,229,5,255]),4,1);
 tex.needsUpdate=true;
 const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:1,metalnessMap:tex,roughnessMap:tex});
 mat.addEventListener('dispose',()=>tex.dispose());return mat;
}
