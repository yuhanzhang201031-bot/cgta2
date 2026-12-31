/** Geometric far-to-mid handoff check. No DOM or WebGL needed. */
import {strict as assert} from 'node:assert';
import * as T from 'three';
import {saplings} from '../src/client/render/grove';

const mid=saplings('mid',0x325923),far=saplings('far',0x325923);
const w=160,h=94;
const us=new Float32Array(3*w*h); // spare room for the largest single-species projection
const origin=new T.Vector3(), d=new T.Vector3(), v=new T.Vector3();
function sample(g:T.BufferGeometry,cam:T.OrthographicCamera){
  const attr=g.attributes.position, out=new Uint8Array(w*h), indices=g.index!.array;
  assert(attr.count*2<=us.length);
  for(let i=0;i<attr.count;i++){
    v.fromBufferAttribute(attr,i).project(cam);
    us[i*2]=(v.x*.5+.5)*w;us[i*2+1]=(v.y*.5+.5)*h;
  }
  const cross=(x:number,y:number,u:number,v:number)=>x*v-y*u;
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*2,b=indices[i+1]*2,c=indices[i+2]*2,ax=us[a],ay=us[a+1],bx=us[b],by=us[b+1],cx=us[c],cy=us[c+1];
    const area=cross(bx-ax,by-ay,cx-ax,cy-ay);
    if(Math.abs(area)<1e-9)continue;
    for(let y=Math.max(0,Math.floor(Math.min(ay,by,cy)));y<Math.min(h,Math.ceil(Math.max(ay,by,cy)));y++)
      for(let x=Math.max(0,Math.floor(Math.min(ax,bx,cx)));x<Math.min(w,Math.ceil(Math.max(ax,bx,cx)));x++){
        const ix=x+.5,iy=y+.5;
        const j=cross(bx-ax,by-ay,ix-ax,iy-ay)*area;
        const k=cross(cx-bx,cy-by,ix-bx,iy-by)*area;
        const l=cross(ax-cx,ay-cy,ix-cx,iy-cy)*area;
        if(j>=0&&k>=0&&l>=0)out[y*w+x]=1;
      }
  }
  return out;
}
function middle(a:number[]){a.sort((a,b)=>a-b);const m=Math.floor(a.length/2);return (a[m]+a[a.length-1-m])/2;}
const metrics:object[]=[];
for(const [species,span,minOverlap] of [[0,13.4,.60],[4,5.8,.78],[5,8.9,.56]] as const){
  const overlaps:number[]=[],density:number[]=[];
  for(const yaw of [-162,-126,-90,-54,-18,18,54,90,126,162])for(const pitch of [-6,13,34]){
    const a=yaw*Math.PI/180,p=pitch*Math.PI/180;
    const cam=new T.OrthographicCamera(-span*.67,span*.67,span*.57,-span*.57,.05,300);
    origin.set(0,span*.45,0);d.set(Math.cos(a)*Math.cos(p),Math.sin(p),Math.sin(a)*Math.cos(p));
    cam.position.copy(origin).addScaledVector(d,95);cam.lookAt(origin);cam.updateMatrixWorld(true);
    const lhs=sample(far[species],cam),rhs=sample(mid[species],cam);
    let match=0,union=0,l=0,r=0;
    for(let i=0;i<lhs.length;i++){const a=lhs[i],b=rhs[i];match+=a&b;union+=a|b;l+=a;r+=b;}
    assert(l>40&&r>40);
    overlaps.push(match/union);density.push(l/r);
  }
  const geometry=far[species], n=geometry.index!.count/3, io=middle(overlaps), cover=middle(density);
  assert(n<=32&&io>minOverlap,geometry.name+' loses its silhouette across LOD '+io);
  assert(cover>.80&&cover<1.14,geometry.name+' drastic gain/loss of crown area '+cover);
  metrics.push({ species:geometry.name, yawPitchPairs:overlaps.length, triangles:n, overlap:+io.toFixed(3), coverage:+cover.toFixed(3) });
}
console.log(metrics);
