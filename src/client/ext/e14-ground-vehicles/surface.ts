/** E14 original local-space mesh tools. +Y up, +Z forward. All graphics are baked
 * once into plain non-indexed triangles. No atlas, font or texture request. */
import * as T from 'three';

export type V = [number, number, number];
export type Level = 0 | 1 | 2;
export const both = [-1, 1] as const;
export const ink=0x172430, rubber=0x20262c, steel=0x617280, satin=0xa9bbc0, rim=0xc9d3d0;
export const cream=0xf2ecda, ice=0xe2f7fd, red=0xc83532, gold=0xffb33c, sea=0x117a79;
export const glass=[0x192e40,0x274759,0x45677a,0x89aab6,0xb6d0d1];
const polished=new Set([satin,rim,steel,0x91a0a5,0x626f74]);
const soft=new Set([rubber,ink,0x101920,0x303b43,0x131b23]);
const tint=new T.Color();
const plus=(o:V,d:V,n:number):V=>[o[0]+n*d[0],o[1]+n*d[1],o[2]+n*d[2]];
function cross(a:V,b:V):V {
 return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
}
const sub=(a:V,b:V):V=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const unit=(v:V):V=>{const n=Math.hypot(...v)||1;return [v[0]/n,v[1]/n,v[2]/n];};
const dot=(a:V,b:V)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
type Row=[height:number,width:number,back:number,front:number,bevel:number];
export class Shell {
 private positions:number[]=[];
 private colours:number[]=[];
 private finishes:number[]=[];
 readonly near:boolean;
 readonly mid:boolean;
 constructor(public readonly level:Level){
  this.near=level===0; this.mid=level<2;
 }
 face(points:V[],out:V,c:number|number[]){
  for(let j=1;j<points.length-1;j++){
   const n=cross(sub(points[j],points[0]),sub(points[j+1],points[0]));
   if(dot(n,n)<1e-16)continue;
   for(const i of (dot(n,out)<0?[0,j+1,j]:[0,j,j+1])){
    const hex=typeof c==='number'?c:c[i];
    tint.setHex(hex);
    this.positions.push(...points[i]);this.colours.push(tint.r,tint.g,tint.b);
    const [rough,metal]=polished.has(hex)?[.32,.57]:glass.includes(hex)?[.17,.22]:
     soft.has(hex)?[.88,.015]:[.46,.13];
    this.finishes.push(rough,metal);
   }
  }
 }
 // Each station has an independent front, rear and plan-view fillet.
 hull(rows:Row[],tones:number[],x=0){
  const loops=rows.map(([y,width,b,f,bevel])=>{
   const w=width/2,r=Math.min(bevel,w*.95,(f-b)*.45);
   const p:V[]=[];
   const segs=this.near?4:1;
   for(const [a,z0,sgn] of [[0,f-r,1],[Math.PI/2,f-r,-1],[Math.PI,b+r,-1],[Math.PI*1.5,b+r,1]]){
    for(let n=0;n<=segs;n++){
     const t=a+n*Math.PI/2/segs;
     p.push([x+sgn*(w-r)+Math.cos(t)*r,y,z0+Math.sin(t)*r]);
    }
   }
   return p;
  });
  for(let j=1;j<loops.length;j++){
   const q=loops[j],p=loops[j-1];
   for(let i=0;i<p.length;i++){
    const k=(i+1)%p.length,d=sub(p[k],p[i]);
    this.face([p[i],p[k],q[k],q[i]],[d[2],0,-d[0]],tones[j-1]);
   }
  }
  this.face(loops[0],[0,-1,0],tones[0]);
  this.face(loops[loops.length-1],[0,1,0],tones[tones.length-1]);
 }
 box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,r=0){
  if(r&&this.mid){
   const b=Math.min(r*.43,w*.18,h*.21,d*.18),lo=y-h/2,hi=y+h/2,f=z+d/2,t=z-d/2;
   this.hull([[lo,w-b*2,t+b,f-b,r*.74],[lo+b,w,t,f,r],
    [hi-b,w,t,f,r],[hi,w-2*b,t+b,f-b,r*.74]],[col,col,col],x);
   return;
  }
  const q:V[]=[];
  for(const s of both)for(const a of both)for(const b of both)q.push([x+w*s/2,y+h*a/2,z+d*b/2]);
  for(const [a,b,c,e,n,m,l] of [[0,1,3,2,-1,0,0],[4,5,7,6,1,0,0],[0,1,5,4,0,-1,0],[2,3,7,6,0,1,0],[0,2,6,4,0,0,-1],[1,3,7,5,0,0,1]])
   this.face([q[a],q[b],q[c],q[e]],[n,m,l],col);
 }
 bar(a:V,b:V,width:number,color:number,depth=width){
  const n=unit(sub(b,a)),u=unit(cross(n,Math.abs(n[1])<.9?[0,1,0]:[0,0,1])),v=cross(n,u);
  const ring=(p:V)=>[[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j])=>plus(plus(p,u,i*width/2),v,j*depth/2));
  const p=ring(a),q=ring(b);
  for(let i=0;i<4;i++){
   const j=(i+1)%4;
   this.face([p[i],p[j],q[j],q[i]],sub(p[i],a),color);
  }
  this.face(p,sub(a,b),color);this.face(q,n,color);
 }
 // Horizontal, local X cylinders. The outer contour can have inset faces.
 lathe(y:number,z:number,profile:[number,number][],paint:number[],steps=this.near?32:this.mid?16:8){
  const loops=profile.map(([x,r])=>Array.from({length:steps},(_,i):V=>{
   const a=i*Math.PI*2/steps;return [x,y+r*Math.cos(a),z+r*Math.sin(a)];
  }));
  for(let j=1;j<loops.length;j++){
   const p=loops[j-1],q=loops[j];
   for(let i=0;i<steps;i++){
    const k=(i+1)%steps;
    const a=(i+.5)*Math.PI*2/steps;
    const dx=profile[j][0]-profile[j-1][0],dr=profile[j][1]-profile[j-1][1];
    this.face([p[i],p[k],q[k],q[i]],[-dr,dx*Math.cos(a),dx*Math.sin(a)],paint[j-1]);
   }
  }
 }
 side(s:number,x:number,y:number,z:number){return new Plate(this,[x*s,y,z],[0,0,-s],[0,1,0],[s,0,0]);}
 end(s:number,z:number,y:number,x=0){return new Plate(this,[x,y,z],[s,0,0],[0,1,0],[0,0,s]);}
 roof(y:number,z:number,x=0){return new Plate(this,[x,y,z],[1,0,0],[0,0,-1],[0,1,0]);}
 done(withFinish=true){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
  g.setAttribute('color',new T.Float32BufferAttribute(this.colours,3));
  if(withFinish)g.setAttribute('e14Finish',new T.Float32BufferAttribute(this.finishes,2));
  g.computeVertexNormals();g.computeBoundingSphere();g.computeBoundingBox();return g;
 }
}
// Tiny original 3 × 5 stencil glyphs. Horizontal runs are coalesced before baking.
const alphabet:Record<string,number[]>={
 A:[2,5,7,5,5],B:[6,5,6,5,6],C:[7,4,4,4,7],D:[6,5,5,5,6],E:[7,4,6,4,7],
 F:[7,4,6,4,4],G:[7,4,5,5,7],H:[5,5,7,5,5],I:[7,2,2,2,7],J:[1,1,1,5,7],
 K:[5,5,6,5,5],L:[4,4,4,4,7],M:[5,7,7,5,5],N:[5,7,7,7,5],O:[7,5,5,5,7],
 P:[7,5,7,4,4],Q:[7,5,5,7,1],R:[6,5,6,5,5],S:[7,4,7,1,7],T:[7,2,2,2,2],
 U:[5,5,5,5,7],V:[5,5,5,5,2],W:[5,5,7,7,5],X:[5,5,2,5,5],Y:[5,5,2,2,2],Z:[7,1,2,4,7],
 '0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],'3':[7,1,7,1,7],'4':[5,5,7,1,1],
 '5':[7,4,7,1,7],'6':[7,4,7,5,7],'7':[7,1,1,2,2],'8':[7,5,7,5,7],'9':[7,5,7,1,7],'-':[0,0,7,0,0]
};
export class Plate {
 constructor(readonly shell:Shell,private o:V,private u:V,private v:V,private n:V){}
 at(x:number,y:number,d:number){return plus(plus(plus(this.o,this.u,x),this.v,y),this.n,d);}
 poly(p:number[][],c:number|number[],d=.003){this.shell.face(p.map(([x,y])=>this.at(x,y,d)),this.n,c);}
 rect(x:number,y:number,w:number,h:number,c:number,d=.003,r=0){
  const a=x-w/2,b=x+w/2,l=y-h/2,t=y+h/2;
  r=Math.min(w*.45,h*.45,r);
  this.poly(r?[[a+r,l],[b-r,l],[b,l+r],[b,t-r],[b-r,t],[a+r,t],[a,t-r],[a,l+r]]:
   [[a,l],[b,l],[b,t],[a,t]],c,d);
 }
 line(x:number,y:number,X:number,Y:number,w:number,c:number,d=.005){
  const m=w*.5/Math.hypot(X-x,Y-y),a=m*(Y-y),b=m*(x-X);
  this.poly([[x+a,y+b],[x-a,y-b],[X-a,Y-b],[X+a,Y+b]],c,d);
 }
 disk(x:number,y:number,r:number,c:number,d=.005,n=12){
  this.poly(Array.from({length:n},(_,j)=>[x+r*Math.cos(j*2*Math.PI/n),y+r*Math.sin(j*2*Math.PI/n)]),c,d);
 }
 label(text:string,x:number,y:number,h:number,c:number,d=.008){
  const k=h/5;
  [...text].forEach((ch,i)=>{
   alphabet[ch]?.forEach((row,j)=>{
    for(let s=0;s<3;s++){
     if(!(row&(4>>s)))continue;
     const a=s;
     while(s<2&&(row&(4>>(s+1))))s++;
     this.rect(x+(4*(i-(text.length-1)/2)+(a+s)/2-1)*k,y+(2-j)*k,(s-a+1)*k,k,c,d);
    }
   });
  });
 }
 // Painted horizon, split gasket, bevel returns and oblique reflection.
 pane(x:number,y:number,w:number,h:number,depth=.005,warm=false){
  this.rect(x,y,w,h,ink,depth,this.shell.mid?.055:0);
  const a=x-w*.463,b=x+w*.463,l=y-h*.442,t=y+h*.442;
  const [lo,mid,hi]=warm?[0x715545,0xcf9668,0xfce4ac]:[glass[0],glass[1],glass[3]];
  this.poly([[a,l],[b,l],[b,t],[a,t]],[lo,lo,hi,hi],depth+.004);
  if(!this.shell.mid)return;
  this.poly([[a,l],[b,l],[b,y+h*.052],[a,y-h*.039]],[mid,mid,lo,lo],depth+.006);
  this.rect(x,t-h*.039,b-a,h*.078,mid,depth+.008);
  if(!this.shell.near)return;
  this.line(a,l,b,l,.017,satin,depth+.009);
  this.poly([[a+.14*w,l],[a+.23*w,l],[a+.58*w,t-.08*h],[a+.49*w,t-.08*h]],
    [mid,mid,hi,hi],depth+.01);
  this.line(a+.32*w,l+.06*h,a+.615*w,t-.12*h,.008,hi,depth+.012);
 }
}

