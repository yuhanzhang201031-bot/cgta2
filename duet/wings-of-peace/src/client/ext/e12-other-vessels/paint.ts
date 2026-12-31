/** Indexed, opaque colour geometry. All coordinates are in the game's local art space. */
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';

export type Surface = (u:number, v:number, offset:number) => Vector3;
export const pt = (x:number, y:number, z:number) => new Vector3(x,y,z);
export const tau = 2*Math.PI;
export const ivory=0xf1e8cd, ink=0x1b303a, slate=0x465963, edge=0xabb8b5;
export const vermilion=0xe65026, brass=0xd79e55, rubber=0x28343b;
export const sideWall = (x:number,y:number,z:number,s:number):Surface =>
  (u,v,d)=>pt(x+s*d,y+v,z-s*u);
export const endWall = (x:number,y:number,z:number,s:number):Surface =>
  (u,v,d)=>pt(x+s*u,y+v,z+s*d);

// The artwork uses a small original single-stroke alphabet. No fonts or bitmap decals.
const lettering:Record<string,string> = {
  A:'00296980 1464', B:'00096988856404 6483816000',
  C:'8869290801206081', D:'00095987725000', E:'89090080 0474',
  F:'890900 0474', G:'88692908012060818444', H:'0009 8089 0484',
  I:'0969 3930 0060', J:'298981602001', K:'0009 0589 0580',
  L:'090080', M:'0009458980', N:'00098089', O:'296988816020010829',
  P:'00096988856404', Q:'296988816020010829 4380', R:'00096988856404 4480',
  S:'886929080624648381602001', T:'0989 4940', U:'090120608189',
  V:'094089', W:'0920456089', X:'0980 0089', Y:'094489 4440', Z:'09890080',
  '0':'296988816020010829 0179', '1':'174940 1070', '2':'08296988860080',
  '3':'0989854484816000', '4':'290383 6960', '5':'8909056583816000',
  '6':'89692401106081846404', '7':'098920', '8':'2464858869290806246483816020010324',
  '9':'8564240508296988816020', '-':'0474'
};

export class Paint {
  private readonly p:number[]=[];
  private readonly c:number[]=[];
  private readonly i:number[]=[];
  private readonly colors=new Map<number,Color>();
  private point(v:Vector3,hex:number) {
    let c=this.colors.get(hex);
    if(!c){c=new Color(hex);this.colors.set(hex,c);}
    this.p.push(v.x,v.y,v.z);
    this.c.push(c.r,c.g,c.b);
  }
  tri(a:Vector3,b:Vector3,c:Vector3,tone:number,top=tone) {
    const k=this.p.length/3;
    this.point(a,tone);this.point(b,tone);this.point(c,top);
    this.i.push(k,k+1,k+2);
  }
  quad(a:Vector3,b:Vector3,c:Vector3,d:Vector3,tone:number,top=tone) {
    const k=this.p.length/3;
    this.point(a,tone);this.point(b,tone);this.point(c,top);this.point(d,top);
    this.i.push(k,k+1,k+2,k,k+2,k+3);
  }
  patch(f:Surface,u:number,y:number,w:number,h:number,d:number,tone:number,top=tone,n=1) {
    for(let i=0;i<n;i++){
      const a=u+w*i/n,b=u+w*(i+1)/n;
      this.quad(f(a,y,d),f(b,y,d),f(b,y+h,d),f(a,y+h,d),tone,top);
    }
  }
  line(f:Surface,a:number,b:number,c:number,d:number,r:number,off:number,tone:number) {
    const k=.5*r/Math.hypot(c-a,d-b), x=(d-b)*k,y=(a-c)*k;
    this.quad(f(a+x,b+y,off),f(c+x,d+y,off),f(c-x,d-y,off),f(a-x,b-y,off),tone);
  }
  text(f:Surface,text:string,x:number,y:number,height:number,off:number,tone:number) {
    const w=height*.82;
    let u=x-(text.length-.23)*w*.5;
    for(const ch of text){
      for(const curve of (lettering[ch]??'').split(' ')){
        for(let i=2;i<curve.length;i+=2) {
          const xx=(j:number)=>u+w*.095*Number(curve[j]);
          const yy=(j:number)=>y+height*Number(curve[j])/9;
          this.line(f,xx(i-2),yy(i-1),xx(i),yy(i+1),height*.115,off,tone);
        }
      }
      u+=w;
    }
  }
  /** Octagonal prism. The local contour runs from the bow to the right-hand flank. */
  block(x:number,y:number,z:number,w:number,h:number,l:number,c:number,cut=0,top=c,base=c) {
    const a=w/2,b=l/2,q=Math.min(cut,.88*a,.88*b);
    const ring=q>0?[[-a+q,b],[a-q,b],[a,b-q],[a,-b+q],[a-q,-b],[-a+q,-b],[-a,-b+q],[-a,b-q]]:
      [[-a,b],[a,b],[a,-b],[-a,-b]];
    const v=(k:number,dy:number)=>pt(x+ring[k][0],y+dy,z+ring[k][1]);
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      this.quad(v(i,0),v(j,0),v(j,h),v(i,h),base,c);
      if(i>0&&j!==0){
        this.tri(v(0,h),v(i,h),v(j,h),top);
        this.tri(v(0,0),v(j,0),v(i,0),base);
      }
    }
  }
  tube(a:Vector3,b:Vector3,r:number,color:number,n=6,taper=r,caps=false) {
    const axis=b.clone().sub(a).normalize();
    const ux=pt(0,Math.abs(axis.y)<.9?1:0,Math.abs(axis.y)<.9?0:1).cross(axis).normalize();
    const uy=axis.clone().cross(ux);
    const vec=(i:number)=>ux.clone().multiplyScalar(Math.cos(i*tau/n)).addScaledVector(uy,Math.sin(i*tau/n));
    const v=(p:Vector3,i:number,rad:number)=>p.clone().addScaledVector(vec(i),rad);
    for(let i=0;i<n;i++){
      const p=v(a,i,r),q=v(a,i+1,r),s=v(b,i+1,taper),t=v(b,i,taper);
      this.quad(p,q,s,t,color);
      if(caps){this.tri(a,q,p,color);this.tri(b,t,s,color);}
    }
  }
  disk(f:Surface,u:number,v:number,r:number,d:number,c:number,inner=0,n=12,shade=c) {
    const p=(i:number,radius:number)=>f(u+radius*Math.cos(i*tau/n),v+radius*Math.sin(i*tau/n),d);
    for(let i=0;i<n;i++){
      const col=i<n/2?c:shade;
      if(inner>0)this.quad(p(i,r),p(i+1,r),p(i+1,inner),p(i,inner),col);
      else this.tri(p(i,r),p(i+1,r),f(u,v,d),col);
    }
  }
  mesh(){
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(this.p,3));
    g.setAttribute('color',new Float32BufferAttribute(this.c,3));
    g.setIndex(this.i);
    g.computeVertexNormals();g.computeBoundingSphere();
    return g;
  }
}
