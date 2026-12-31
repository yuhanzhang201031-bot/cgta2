/** Small visual accents are baked into one vertex-colour surface per moving group.
 * No decals from outside assets, no textures to download or update per frame. */
import * as T from 'three';
import { Part, M } from './kit';

export type Spot = T.Vector3;
export type Brush = (u:number,v:number)=>Spot;
export const dot=(x:number,y:number,z:number)=>new T.Vector3(x,y,z);
const tones=new Map<number,T.Color>();
function rgb(t:number) {
  let c=tones.get(t);
  if(!c){ c=new T.Color(t);tones.set(t,c); }
  return c;
}
export function finish(brushed=false){
  return M('studio-trim-'+brushed,()=>new T.MeshStandardMaterial({
    vertexColors:true,side:T.DoubleSide,
    roughness:brushed?.42:.68, metalness:brushed?.52:.13,
  }));
}
export class Brushwork {
  p:number[]=[];
  c:number[]=[];
  point(v:Spot,tone:number) {
    const c=rgb(tone);this.p.push(v.x,v.y,v.z);this.c.push(c.r,c.g,c.b);
  }
  tri(a:Spot,b:Spot,c:Spot,tone:number,bt=tone,ct=tone){
    this.point(a,tone);this.point(b,bt);this.point(c,ct);
  }
  quad(a:Spot,b:Spot,c:Spot,d:Spot,tone:number,end=tone){
    this.tri(a,b,c,tone,tone,end);this.tri(c,d,a,end,end,tone);
  }
  /** A conforming coloured patch parameterised along an existing 3D surface. */
  patch(at:Brush,x:number,y:number,u:number,v:number,tone:number,n=1,m=1,end=tone){
    for(let i=0;i<n;i++)for(let j=0;j<m;j++){
      const a=x+(u-x)*i/n,b=x+(u-x)*(i+1)/n,
      c=y+(v-y)*j/m,d=y+(v-y)*(j+1)/m;
      this.quad(at(a,c),at(b,c),at(b,d),at(a,d),tone,end);
    }
  }
  /** A strip in artwork coordinates, not a screen line. */
  rule(at:Brush,x:number,y:number,u:number,v:number,width:number,tone:number,n=1){
    const dx=u-x,dy=v-y,len=Math.max(1e-6,Math.hypot(dx,dy)),r=.5*width/len;
    const pt=(f:number,w:number)=>at(x+f*dx-dy*w*r,y+f*dy+dx*w*r);
    for(let i=0;i<n;i++)this.quad(pt(i/n,-1),pt((i+1)/n,-1),pt((i+1)/n,1),pt(i/n,1),tone);
  }
  edge(at:Brush,path:[number,number][],w:number,t:number,n=1) {
    for(let i=1;i<path.length;i++){
      this.rule(at,path[i-1][0],path[i-1][1],path[i][0],path[i][1],w,t,n);
    }
  }
  badge(at:Brush,x:number,y:number,rx:number,ry:number,tone:number,n=5,inner=.44){
    const pt=(i:number)=>at(x+rx*Math.sin(i*Math.PI/n)*(i%2===0?1:inner),y+ry*Math.cos(i*Math.PI/n)*(i%2===0?1:inner));
    for(let i=0;i<n*2;i++)this.tri(at(x,y),pt(i+1),pt(i),tone);
  }
  /** Straight stencil strokes laid on the mesh, including on moving fins. */
  label(at:Brush,label:string,x:number,y:number,w:number,h:number,t:number){
    const glyph:Record<string,string>={
      '0':'012345','1':'12','2':'01643','3':'01623','4':'5612','5':'05623','6':'056234','7':'012','8':'0123456','9':'012356',
      'A':'501246','C':'0543','E':'05436','F':'0546','H':'15426','L':'543','P':'50146','S':'05623','U':'15423','-':'6'
    };
    const segments=[[.1,.95,.9,.95],[.88,.91,.88,.54],[.88,.46,.88,.09],[.1,.05,.9,.05],[.12,.46,.12,.09],[.12,.91,.12,.54],[.1,.5,.9,.5]];
    const unit=w/label.length;
    for(let i=0;i<label.length;i++){
      const frame:Brush=(a,b)=>at(x+unit*(i+.08+a*.84),y+h*b);
      for(const k of glyph[label[i]]??''){
        const [x0,y0,x1,y1]=segments[+k];
        this.rule(frame,x0,y0,x1,y1,x1===x0?.18:.122,t);
      }
    }
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.computeVertexNormals();
    return g;
  }
  bake(p:Part,brushed=false) {
    if(this.p.length)p.add(finish(brushed),this.geometry());
  }
}
