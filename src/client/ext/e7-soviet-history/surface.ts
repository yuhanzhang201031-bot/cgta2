import * as T from 'three';
import type {Study,Edge} from './catalog';
export const V = T.Vector3;
type V3 = T.Vector3;
type RGB = string | number | T.Color;
type Point = (u:number,v:number)=>V3;
type Colour = RGB | ((u:number,v:number)=>RGB);
type UV = (u:number,v:number)=>[number,number];
export const turn = Math.PI*2;
export const sides = [-1,1] as const;
export const lerp=T.MathUtils.lerp;
// Shape-preserving interpolation avoids overshoot at the last, closed station.
export function sample<T extends number[]>(rows:T[],x:number):T {
  let i=0; while(i+2<rows.length && rows[i+1][0]<x) i++;
  const a=rows[i], b=rows[i+1], h=b[0]-a[0];
  const t=TClamp((x-a[0])/h);
  const slope=(i:number,j:number)=>(rows[i+1][j]-rows[i][j])/(rows[i+1][0]-rows[i][0]);
  const tangent=(i:number,j:number)=>{
    if(!i)return slope(0,j); if(i===rows.length-1)return slope(i-1,j);
    const p=slope(i-1,j),q=slope(i,j);
    return p*q<=0?0:2*p*q/(p+q);
  };
  return a.map((v,j)=>j?lerp(v,b[j],t*t*(3-2*t))+h*t*(1-t)*((1-t)*tangent(i,j)-t*tangent(i+1,j)):x) as T;
}
function TClamp(n:number){return Math.min(1,Math.max(0,n));}
export function z(s:Study,d:number){return (.5-d)*s.length;}
function rounded(n:number,exponent:number){return Math.sign(n)*Math.pow(Math.abs(n),exponent);}
export function shell(s:Study,d:number,a:number,extra=0){
  const [,w,t,b]=sample(s.shell,d), exp=s.id==='po2'&&d>.133?.632:1;
  return new V((w+extra)*rounded(Math.sin(a),exp),(t+b)/2+((t-b)/2+extra)*rounded(Math.cos(a),exp),z(s,d));
}
export function edge(s:Study,rows:Edge[],side:number,vsign:number,vertical:boolean,u:number,v:number) {
  const x=lerp(rows[0][0],rows[rows.length-1][0],u);
  const [,a,b,y,h]=sample(rows,x);
  const depth=z(s,lerp(a,b,v));
  const t=h*(Math.sqrt(Math.max(0,4*v*(1-v)))*(1.365-v*.89));
  return vertical?new V(y+vsign*t,x,depth):new V(side*x,y+vsign*t,depth);
}
/** Indexed surface batch. One geometry per paint or finish per LOD. */
export class Batch {
  positions:number[]=[]; colours:number[]=[]; uv:number[]=[]; indices:number[]=[];
  grid(m:number,n:number,point:Point,col:Colour=0xffffff,uv?:UV,flip=false){
    const start=this.positions.length/3;
    const colour=new T.Color();
    for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
      const u=i/m,v=j/n,p=point(u,v);
      this.positions.push(p.x,p.y,p.z);
      colour.set(typeof col==='function'?col(u,v):col);
      this.colours.push(colour.r,colour.g,colour.b);
      if(uv)this.uv.push(...uv(u,v));
      if(i===m||j===n)continue;
      const a=start+i*(n+1)+j,b=a+n+1;
      if(flip)this.indices.push(a,a+1,b,b,a+1,b+1);
      else this.indices.push(a,b,a+1,b,b+1,a+1);
    }
  }
  rod(a:V3,b:V3,radius:number,colour:RGB,n=7,endRadius=radius){
    const p=b.clone().sub(a).normalize();
    const x=new V().crossVectors(p,Math.abs(p.y)>.92?new V(1,0,0):new V(0,1,0)).normalize();
    const y=new V().crossVectors(p,x);
    this.grid(1,n,(u,v)=>a.clone().lerp(b,u)
      .addScaledVector(x,Math.cos(v*turn)*lerp(radius,endRadius,u))
      .addScaledVector(y,Math.sin(v*turn)*lerp(radius,endRadius,u)),colour,undefined,true);
  }
  oval(center:V3,x:number,y:number,z:number,colour:RGB,n=12,orient?:T.Euler){
    this.grid(n,Math.max(4,Math.ceil(n/2)),(u,v)=>{
      const a=u*turn,b=(v-.5)*Math.PI;
      const p=new V(x*Math.cos(a)*Math.cos(b),y*Math.sin(b),z*Math.sin(a)*Math.cos(b));
      if(orient)p.applyEuler(orient);return p.add(center);
    },colour,undefined,true);
  }
  line(points:V3[],r:number,c:RGB,n=6){
    for(let i=1;i<points.length;i++)this.rod(points[i-1],points[i],r,c,n);
  }
  mesh(g:T.Group,mat:T.Material,label:string) {
    if(!this.positions.length)return;
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(this.colours,3));
    if(this.uv.length)geo.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    geo.setIndex(this.indices); geo.computeVertexNormals(); geo.computeBoundingSphere();
    const mesh=new T.Mesh(geo,mat);
    mesh.name=label;mesh.castShadow=!mat.transparent;mesh.receiveShadow=!mat.transparent;g.add(mesh);
  }
}
export function seq(n:number,f:(u:number)=>V3){return Array.from({length:n+1},(_,i)=>f(i/n));}
export function skin(g:T.Group,s:Study,hi:boolean,materials:T.Material[]){
  const hull=new Batch(),n=hi?64:24;
  const d0=s.shell[0][0];
  const dots:number[]=[];
  for(let i=1;i<s.shell.length;i++){
    const a=s.shell[i-1][0], b=s.shell[i][0];
    const count=Math.max(1,Math.ceil((b-a)*(hi?102:24)));
    for(let k=0;k<count;k++)dots.push(lerp(a,b,k/count));
  }
  dots.push(1);
  const pos=(u:number)=>dots[Math.round(u*(dots.length-1))];
  hull.grid(dots.length-1,n,(u,v)=>shell(s,pos(u),(v-.5)*turn),0xffffff,(u,v)=>[pos(u),v],true);
  hull.grid(1,n,(u,v)=>{
    const p=shell(s,d0,(v-.5)*turn);
    return p.lerp(new V(0,0,p.z),u);
  },0xffffff,(_,v)=>[d0,v]);
  hull.mesh(g,materials[0],'fuselage');
  const chord=(v:number)=>(1-Math.cos(v*Math.PI))/2;
  function foil(rows:Edge[],vertical:boolean,mat:T.Material,label:string){
    const form=new Batch(), m=hi?34:13,n=hi?28:11;
    for(const x of vertical?[1]:sides)for(const y of sides){
      const span=(u:number)=>Math.sin(u*Math.PI/2);
      form.grid(m,n,(u,v)=>edge(s,rows,x,y,vertical,span(u),chord(v)),0xffffff,
        (u,v)=>vertical?[chord(v),1-span(u)]:[span(u),((y===1?0:1)+chord(v))*.5],
        vertical?y>0:x*y<0);
    }
    form.mesh(g,mat,label);
  }
  foil(s.wings[0],false,materials[1],'wing');
  foil(s.tail,false,materials[2],'tailplane');
  foil(s.fin,true,materials[3],'fin');
  if(s.wings.length>1)foil(s.wings[1],false,materials[4],'upper wing');
}

