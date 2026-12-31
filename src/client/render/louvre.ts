/** Folded side trim for the inspection view and the local player's model.
 * The broad shadow plate belongs to the existing silhouette. Only this
 * near-detail surface is new; all faces join the boatyard metal batch. */
import * as T from 'three';
type Point = [number,number,number];
export type SideSurface = (u:number,v:number,lift:number)=>Point;

/** u goes screen-right when facing this side, v goes up. Keeping this
 * convention on both sides preserves highlights and outward normals. */
export function wallFace(s:number,x:number,y:number,z:number,lean:number):SideSurface {
  return (u,v,lift)=>[x+s*(lift-v*lean),y+v,z-s*u];
}

export function louvre(at:SideSurface,w:number,h:number,rows:number) {
  const points:number[]=[],colors:number[]=[],indices:number[]=[];
  const rgb=new T.Color();
  function face(a:Point,b:Point,c:Point,d:Point,tint:number,other=tint) {
    const k=points.length/3;
    points.push(...a,...b,...c,...d);
    for(const tone of [tint,other]){
      rgb.setHex(tone);colors.push(rgb.r,rgb.g,rgb.b,rgb.r,rgb.g,rgb.b);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const edge=Math.min(.081,w*.061,h*.071),step=(h-2*edge)/rows;
  const depth=Math.min(.144,.52*step),half=w*.5-edge,high=h*.5-edge;
  const ring=(r:number,lift:number)=>[
    at(-half-r,-high-r,lift),at(half+r,-high-r,lift),
    at(half+r,high+r,lift),at(-half-r,high+r,lift)
  ];
  const seat=ring(edge,-.021),lip=ring(edge*.72,depth+.043);
  const reveal=ring(0,depth+.035),back=ring(0,.007);
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    face(seat[i],seat[j],lip[j],lip[i],0x425263,i===2?0xadbac0:0x6b7c88);
    face(lip[i],lip[j],reveal[j],reveal[i],0x91a2ac,0x7e8c93);
    face(reveal[i],reveal[j],back[j],back[i],i===0?0x586773:0x334450,0x192734);
  }
  face(back[0],back[1],back[2],back[3],0x233644,0x101b25);
  // Two distinct folds per blade, not a pair of coplanar stripes.
  for(let j=0;j<rows;j++){
    const y=-high+(j+.23)*step;
    const a=at(-half,y,depth),b=at(half,y,depth);
    const c=at(half,y+.12*step,depth+.013),d=at(-half,y+.12*step,depth+.013);
    face(a,b,c,d,0x5e717e,0x92a2ac);
    face(d,c,at(half,y+.63*step,.014),at(-half,y+.63*step,.014),0x536975,0x263745);
  }
  // Split long spans with narrow folded mullions. Do not make a full
  // row of narrow identical stripes on small panels.
  const bays=Math.min(4,Math.ceil(w/2.32));
  for(let i=1;i<bays;i++){
    const x=half*(2*i/bays-1),r=Math.min(edge*.59,.045);
    const rib=(a:number,b:number,lo:number,hi:number,col:number)=>
      face(at(x+a,-high,lo),at(x+b,-high,hi),at(x+b,high,hi),at(x+a,high,lo),col);
    rib(-r,-r*.59,.014,depth+.038,0x425868);
    rib(-r*.59,r*.59,depth+.038,depth+.038,0xa2b2bc);
    rib(r*.59,r,depth+.038,.014,0x41505b);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(points,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}
