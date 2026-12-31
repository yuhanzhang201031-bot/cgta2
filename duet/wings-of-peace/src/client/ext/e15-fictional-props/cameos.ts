/**
 * E15 • Comet cameos. Freehand decorative curves in a unitless artwork grid.
 * XY is the face of the cameo, Y up, viewer on +Z. For the isolated exhibit only.
 */
import * as T from 'three';

export const collection = [
  { name: '流萤', title: 'Firefly', caption: '青金与湖绿交叠，细碎的星光藏在长长的弧线里。',
    dark: 0x063457, mid: 0x037b8b, light: 0x60fce0, ivory: 0xd7fff1, gold: 0xe5a85a, sky:'#0c5164' },
  { name: '绛霞', title: 'Afterglow', caption: '落日染红卷云，琥珀色的光点在褶皱间明灭。',
    dark: 0x610f38, mid: 0xd52649, light: 0xff9859, ivory: 0xffe6ae, gold: 0xe99549, sky:'#692735' },
  { name: '月汐', title: 'Moontide', caption: '银白的弯月托起紫晶，潮水在月影下回旋。',
    dark: 0x201c67, mid: 0x6a50ce, light: 0xbb9cff, ivory: 0xe5faff, gold: 0x98c8ec, sky:'#36286a' },
] as const;

export type Quality = 0 | 1 | 2;
type Pigment = typeof collection[number];
type Point = [number, number, number];
type Path = (t: number) => T.Vector3;
const {sin, cos, PI, pow} = Math;
const turn = 2 * PI;
const V = T.Vector3;
const color = (hex: number) => new T.Color(hex);
const blend = (a:T.Color, b:T.Color, t:number) => a.clone().lerp(b, t);
const polar = (c:T.Vector3, r:number, a:number, dz=0) =>
  c.clone().add(new V(r*cos(a), r*sin(a), dz));

/** One indexed buffer for each finish. Surfaces sharing a finish are batched. */
class Surface {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  add(p:T.Vector3, c:T.Color) {
    this.positions.push(p.x, p.y, p.z);
    this.colors.push(c.r, c.g, c.b);
    return this.positions.length/3 - 1;
  }
  facet(a:T.Vector3, b:T.Vector3, c:T.Vector3, shade:T.Color) {
    this.indices.push(this.add(a, shade), this.add(b, shade), this.add(c, shade));
  }
  // Having separate border vertices keeps the break between enamel and gilt crisp.
  span(previous:number, current:number, count:number) {
    for(let j=0;j<count;j++) {
      const a = previous+j, b = current+j;
      this.indices.push(a,b,b+1, a,b+1,a+1);
    }
  }
  finish(group:T.Group, name:string, material:T.Material) {
    if(!this.indices.length) { material.dispose(); return; }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    const mesh = new T.Mesh(g,material);
    mesh.name = name;
    group.add(mesh);
  }
}

function pen(points:Point[]):Path {
  const curve = new T.CatmullRomCurve3(points.map(p=>new V(...p)));
  return t => curve.getPoint(t);
}

class Atelier {
  gilt = new Surface();
  glaze = new Surface();
  jewel = new Surface();
  gold: T.Color;
  bright: T.Color;
  pale: T.Color;
  mid: T.Color;
  dark: T.Color;
  constructor(p:Pigment, readonly lod:Quality) {
    this.gold=color(p.gold);
    this.bright=color(p.light);
    this.pale=color(p.ivory);
    this.mid=color(p.mid);
    this.dark=color(p.dark);
  }

  // A polished thread following a freehand line. Use a smooth closed normal seam.
  thread(path:Path, radius:number, tint=this.gold, segments=32, surface=this.gilt, exact=false) {
    const sides=[8,5,3][this.lod];
    const n=exact?segments:Math.max(6,Math.round(segments*[1,.65,.37][this.lod]));
    const start=surface.positions.length/3;
    for(let i=0;i<=n;i++) {
      const t=i/n, p=path(t);
      const tangent=path(Math.min(1,t+.001)).sub(path(Math.max(0,t-.001))).normalize();
      const e=new V(-tangent.y,tangent.x,0).normalize();
      const f=tangent.clone().cross(e);
      for(let j=0;j<sides;j++) {
        const a=j*turn/sides;
        const pos=p.clone().addScaledVector(e,radius*cos(a)).addScaledVector(f,radius*sin(a));
        const v=surface.add(pos,tint);
        if(i>0) {
          const w=start+i*sides+(j+1)%sides;
          surface.indices.push(v-sides,v,w, v-sides,w,w-sides);
        }
      }
    }
  }

  // The broad, convex paint stroke has two finished faces for turntable viewing.
  scroll(points:Point[], width:number, kind:number, flourish=true) {
    const path=pen(points);
    const taper=(t:number)=>width*(.016+.984*pow(Math.max(0,sin(t*PI)),.84))*(.69+.57*t);
    const point=(t:number,u:number,side=1)=>{
      const d=path(Math.min(1,t+.001)).sub(path(Math.max(0,t-.001)));
      const n=new V(-d.y,d.x,0).normalize();
      const w=taper(t);
      const v=path(t).addScaledVector(n,w*u);
      v.z+=w*(side*(.10+.27*(1-u*u))+.18*u*sin(6*t+kind));
      return v;
    };
    const rows=[48,25,12][this.lod], cols=[10,6,4][this.lod];
    const ink=[this.dark,this.mid,this.bright,this.pale][kind];
    const edge=blend(this.gold,this.pale,.38);
    for(const face of [1,-1]) {
      for(let i=0;i<=rows;i++) {
        const t=i/rows;
        const start=this.glaze.positions.length/3;
        for(let j=0;j<=cols;j++) {
          const u=face*(2*j/cols-1);
          const soft=pow(Math.max(0,1-u*u),.46);
          const light=pow(.5+.5*sin(t*8-u*2-kind*.7),2);
          const paint=blend(ink,kind<2?this.bright:this.pale, .016+light*.35);
          const shade=blend(this.dark,paint,.16+.84*soft).multiplyScalar(.32+.60*soft);
          this.glaze.add(point(t,u,face),shade);
        }
        if(i) this.glaze.span(start-cols-1,start,cols);
      }
      for(let i=0;i<=rows;i++){
        const k=this.gilt.add(point(i/rows,face,1),edge);
        this.gilt.add(point(i/rows,face,-1),this.gold);
        if(i) this.gilt.span(k-2,k,1);
      }
      this.thread(t=>point(t,face),this.lod===2?1.7:1.15,this.gold,rows,this.gilt,true);
      if(this.lod<2 && flourish) {
        this.thread(s=>point(.11+.83*s,.62-.96*s+.16*sin(s*PI*2),face),.74,edge,44);
        if(!this.lod) {
          this.thread(s=>point(.21+.57*s,-.76+.4*s,face),.50,this.pale,32);
          for(let j=0;j<10;j++) {
            const t=.35+j*.042;
            const pos=point(t,.71,face);
            this.cut(pos, .77+.30*sin(j*.34), 5, edge, this.gilt);
          }
        }
      }
    }
  }

  // Alternating crown facets with distinct pigments, on front and reverse.
  cut(c:T.Vector3,r:number,count:number,hue:T.Color, surface=this.jewel, angle=0, depth=1) {
    const sides=this.lod===2?Math.min(8,count):count;
    for(const face of [1,-1]) {
      const step=face*turn/sides;
      const facet=(i:number,k:number,z:number)=>polar(c,r*k,step*i+angle,face*z*r*depth);
      for(let i=0;i<sides;i++) {
        const v=facet(i,1,0), w=facet(i+1,1,0);
        const b=facet(i+.50,.66,.39), d=facet(i+1.50,.66,.39);
        const a=facet(i,.40,.56), e=facet(i+1,.40,.56);
        const shade=.27+.73*pow(.5+.5*cos(i*4.327),2);
        const top=blend(hue,this.pale,.14+.54*shade);
        const base=hue.clone().multiplyScalar(shade*.66);
        if(r<4 || this.lod===2) {
          surface.facet(v,w,facet(0,0,.78),i%2?top:base);
        } else {
          surface.facet(v,w,b,base);
          surface.facet(b,w,d,blend(hue,this.dark,shade*.66));
          surface.facet(b,d,e,top);
          surface.facet(a,b,e,blend(hue,this.dark,1-shade));
          surface.facet(a,e,facet(0,0,.62),blend(hue,this.pale,shade*.36));
        }
      }
    }
  }

  star(c:T.Vector3, r:number, rot=0) {
    for(const f of [1,-1]) {
      for(let i=0;i<8;i++) {
        const pt=(j:number)=>polar(c,r*(j%2?.27:1),rot+f*j*PI/4);
        this.gilt.facet(pt(i),pt(i+1),c.clone().add(new V(0,0,f*.35*r)),i%2?this.pale:this.gold);
      }
    }
  }

  crown(c:T.Vector3, r:number, count:number) {
    // Fold both sides of the intersecting brush strokes under the gem.
    // The slight darkening near the inner rim gives soft contact shadows.
    for(const layer of [this.glaze,this.gilt,this.jewel]) {
      const xyz=layer.positions;
      for(let i=0;i<xyz.length;i+=3) {
        const d=Math.hypot(xyz[i]-c.x,xyz[i+1]-c.y)/r;
        const k=T.MathUtils.smoothstep(d,.90,1.58);
        xyz[i+2]*=.05+.95*k;
        for(let j=0;j<3;j++) layer.colors[i+j]*=.45+.55*k;
      }
    }
    const ring=(s:number,z:number,w:number,tint=this.gold)=>
      this.thread(t=>polar(c,r*s,t*turn,z),w,tint,96);
    // Bright stone, dark ground, raised inlay, and scalloped outer lace.
    this.cut(c,r*.93,count*2,this.dark,this.glaze,0,.34);
    this.cut(c,r*.74,count,this.bright,this.jewel,PI/count);
    ring(.94,0,4.4);
    for(const face of [1,-1]) {
      ring(.738,face*7,2.8);
      if(this.lod<2) {
        ring(.79,face*8,1.0,this.pale);
        ring(.67,face*12,1.1);
      }
      for(let j=0;j<count;j++) {
        const a=j*turn/count;
        this.cut(polar(c,.838*r,a,face*7),j%2?2.3:3.5,6,j%2?this.pale:this.bright);
        if(!this.lod) {
          for(const k of [-.23,.23])
            this.cut(polar(c,.854*r,a+k*turn/count,face*6.6),1.15,6,this.gold,this.gilt);
        }
      }
    }
    const scallop=(t:number)=>polar(c,(1.01+.14*pow(sin(count*t*PI),2))*r,turn*t);
    this.thread(scallop,1.55,this.gold,count*14);
    for(let i=0;i<count;i++) {
      const p=scallop((i+.5)/count);
      if(!(i%2)) this.star(p,9.6,(i+.5)*turn/count);
      else this.cut(p,4.5,6,this.pale);
    }
    if(!this.lod) {
      for(const face of [1,-1]) {
        for(let i=0;i<count*4;i++) this.cut(polar(c,.94*r,i*turn/(count*4),face*4.35),1,5,this.pale);
        this.star(polar(c,r*.27,2.28,face*r*.44),r*.105,.07);
      }
    }
  }

  garland(points:Point[],dots:number) {
    const path=pen(points);
    this.thread(path, this.lod===2?1.35:.96, this.gold,64);
    for(let i=0;i<=dots;i++) {
      const p=path(i/dots);
      if(i%4===0) this.star(p,6+i%3,i*.15);
      else if(this.lod<2) this.cut(p,i%2===0?3:1.6,6,i%2?this.pale:this.bright);
    }
  }

  build() {
    const group=new T.Group();
    const props={vertexColors:true,side:T.DoubleSide};
    this.gilt.finish(group,'Gilt',new T.MeshStandardMaterial({
      ...props,metalness:.86,roughness:.26
    }));
    this.glaze.finish(group,'Cloisonné',new T.MeshPhysicalMaterial({
      ...props,metalness:.36,roughness:.29,clearcoat:this.lod===2?0:.35,clearcoatRoughness:.20
    }));
    this.jewel.finish(group,'Prism',new T.MeshPhysicalMaterial({
      ...props,metalness:.36,roughness:.14,clearcoat:.85,clearcoatRoughness:.10,
      iridescence:this.lod===2?0:.18,emissive:this.mid,emissiveIntensity:.14
    }));
    // Centre and fit inside a common four-unit artwork span for every variant.
    const bounds=new T.Box3().setFromObject(group,true);
    const center=bounds.getCenter(new V());
    const scale=4/bounds.getSize(new V()).x;
    for(const child of group.children as T.Mesh[]) {
      child.geometry.translate(-center.x,-center.y,-center.z);
      child.geometry.scale(scale,scale,scale);
    }
    return group;
  }
}

/** Three independent paintings. Only the exhibit imports this module. */
export function paint(index:number, lod:Quality) {
  const art=new Atelier(collection[index],lod);
  if(index===0) {
    // Firefly: split fan of long, curling strokes and an open halo.
    art.garland([[-210,15,-10],[-155,89,-8],[-59,91,-10],[35,27,-9],[136,-19,-8],[183,20,-9]],16);
    art.scroll([[-193,92,-4],[-139,54,-3],[-70,37,-3],[12,44,-4],[79,30,-6]],15,2);
    art.scroll([[-231,26,0],[-169,45,0],[-105,28,0],[-23,7,0],[56,15,0]],23,0);
    art.scroll([[-155,-75,-5],[-102,-82,-6],[-28,-45,-4],[34,17,-4],[75,46,-4]],24,1);
    art.scroll([[-224,-41,12],[-152,-10,13],[-76,-18,14],[-12,-26,14],[49,-11,13],[88,26,10]],18,2);
    art.scroll([[-98,-107,6],[-34,-92,6],[37,-52,6],[108,-47,6],[163,-21,5]],11,3,false);
    art.scroll([[74,13,-8],[81,71,-7],[121,101,-5],[155,104,-5]],13,1);
    art.scroll([[82,1,-4],[153,0,-3],[176,42,-1],[155,80,2],[127,72,4]],11,0);
    art.garland([[-163,-29,9],[-122,-60,8],[-37,-77,9],[29,-82,7],[103,-51,6]],12);
    art.crown(new V(86,20,0),50,12);
    art.star(new V(194,56,0),17,.21);
    art.star(new V(13,95,-2),11,.5);
    art.star(new V(-176,-68,1),10,.58);
  } else if(index===1) {
    // Afterglow: layered plumage gathered around a sunburst.
    art.garland([[-187,-42,-7],[-154,59,-8],[-66,95,-7],[39,85,-7],[116,25,-5]],16);
    art.scroll([[-161,100,-6],[-107,60,-7],[-45,59,-7],[14,38,-7],[56,-12,-8]],25,0);
    art.scroll([[-91,120,0],[-23,97,0],[25,60,0],[57,2,0]],15,2);
    art.scroll([[-200,77,1],[-157,17,3],[-100,8,4],[-36,22,5],[26,-3,5]],24,1);
    art.scroll([[-211,-15,9],[-157,-38,10],[-97,-21,10],[-49,-7,10],[-5,-22,10],[43,-27,9]],15,3);
    art.scroll([[-162,-93,0],[-92,-91,0],[-33,-57,0],[16,-41,1],[69,-57,1]],27,0);
    art.scroll([[-93,-124,9],[-25,-96,9],[21,-80,9],[110,-84,9],[152,-60,8]],10,2,false);
    art.scroll([[162,113,0],[109,83,0],[88,54,0],[66,6,0]],17,1);
    art.scroll([[106,-26,4],[154,3,4],[175,45,5],[169,88,4]],16,2);
    art.garland([[-118,-56,12],[-85,-65,12],[-39,-50,11],[24,-59,12],[76,-81,12],[132,-62,11]],12);
    art.crown(new V(75,-7,0),58,10);
    art.star(new V(52,109,0),16,.23);
    art.star(new V(189,-38,0),13,.56);
    art.star(new V(-194,15,0),9,.21);
  } else {
    // Moontide: sweeping crescent and nested, opposing waves.
    art.garland([[-182,38,-6],[-119,98,-9],[-6,76,-6],[44,2,-9],[137,-5,-6]],16);
    art.scroll([[-166,89,-4],[-85,73,-5],[-24,26,-5],[7,-27,-7],[67,-66,-6]],20,1);
    art.scroll([[-215,43,4],[-162,9,5],[-103,31,5],[-57,31,5],[-11,-5,4],[52,-18,4]],13,3);
    art.scroll([[-210,-36,-3],[-134,-12,-2],[-81,-26,-1],[-38,-68,-4],[38,-85,-6],[114,-40,-4]],27,0);
    art.scroll([[-172,-88,4],[-124,-52,5],[-76,-48,6],[-13,-64,7],[54,-57,7],[97,-7,8]],15,2);
    art.scroll([[-99,-113,1],[-32,-107,2],[47,-86,4],[133,-61,4],[177,18,4],[161,86,4],[120,112,4]],18,3);
    art.scroll([[54,2,-9],[99,21,-10],[121,59,-9],[99,97,-10],[63,101,-10]],12,0);
    art.garland([[-45,81,10],[-21,111,10],[46,120,10],[113,90,10],[141,44,10]],8);
    art.crown(new V(46,15,0),49,8);
    art.star(new V(201,76,2),15,.24);
    art.star(new V(-181,-61,1),12,.17);
    art.star(new V(151,-90,1),9,.31);
  }
  return art.build();
}
