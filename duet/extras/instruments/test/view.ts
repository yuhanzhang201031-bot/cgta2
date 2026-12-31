// Rough software 3D view of the seat (flat shading, painter's sort), adapted from
// cockpit-panels/test/render.ts. Preview only, not shipped.
import * as T from 'three';
import {createCanvas,type Canvas} from '@napi-rs/canvas';
// ---------- rough software renderer (flat shading, painter's sort, seat space) ----------
// Eye as in the V143 bundle: 0.038 m above the seat node, looking +Z; pilot's right is -X.
export function view(seat:T.Object3D,face:Canvas,w:number,h:number,dpr:number,hfovDeg:number,pitchDeg=0,acPitch=0,acRoll=0){
 seat.updateMatrixWorld(true);
 const cv=createCanvas(w*dpr,h*dpr),c=cv.getContext('2d');c.scale(dpr,dpr);
 const pd=pitchDeg*Math.PI/180,eye=new T.Vector3(0,.038,0);
 const fwd=new T.Vector3(0,-Math.sin(pd),Math.cos(pd)),right=new T.Vector3(-1,0,0),up=new T.Vector3().crossVectors(right,fwd);
 const f=(w/2)/Math.tan(hfovDeg*Math.PI/360);
 const proj=(p:T.Vector3)=>{const v=p.clone().sub(eye),z=v.dot(fwd);return {x:w/2+v.dot(right)/z*f,y:h/2-v.dot(up)/z*f,z};};
 // sky and ground with the horizon where the camera pitch puts it
 // the outside horizon for an aircraft at acPitch/acRoll (degrees), seen from the seat
 const hy=h/2+Math.tan(acPitch*Math.PI/180-pd)*f;
 c.save();c.translate(w/2,h/2);c.rotate(-acRoll*Math.PI/180);c.translate(-w/2,-h/2);
 const sk=c.createLinearGradient(0,hy-h,0,hy);sk.addColorStop(0,'#5d93c6');sk.addColorStop(1,'#c9e0ee');c.fillStyle=sk;c.fillRect(-w,hy-3*h,3*w,3*h);
 const gr=c.createLinearGradient(0,hy,0,hy+h);gr.addColorStop(0,'#9aa58c');gr.addColorStop(1,'#59614f');c.fillStyle=gr;c.fillRect(-w,hy,3*w,3*h);
 c.restore();
 type Tri={z:number;behind?:boolean;draw:()=>void};const tris:Tri[]=[];
 const L=new T.Vector3(-.25,.8,-.55).normalize();
 const facePlane=seat.getObjectByName('gallery-glass');const planeN=new T.Vector3(),planeP=new T.Vector3();
 if(facePlane){facePlane.getWorldPosition(planeP);planeN.set(0,0,1).transformDirection(facePlane.matrixWorld);}
 const textured=(m:T.Mesh,src:CanvasImageSource,nx:number,ny:number,mode:'face'|'add')=>{
  const g=m.geometry as T.PlaneGeometry,{width:PW,height:PH}=g.parameters,SW=(src as any).width,SH=(src as any).height;
  for(let a=0;a<nx;a++)for(let b=0;b<ny;b++){
   const P=(i:number,j:number)=>m.localToWorld(new T.Vector3(-PW/2+PW*i/nx,PH/2-PH*j/ny,0));
   const q=[P(a,b),P(a+1,b),P(a+1,b+1),P(a,b+1)].map(proj);if(q.some(p=>p.z<.05))continue;
   const s=[[SW*a/nx,SH*b/ny],[SW*(a+1)/nx,SH*b/ny],[SW*(a+1)/nx,SH*(b+1)/ny],[SW*a/nx,SH*(b+1)/ny]];
   for(const [i0,i1,i2] of [[0,1,2],[0,2,3]] as const){
    const z=(q[i0]!.z+q[i1]!.z+q[i2]!.z)/3;
    tris.push({z,behind:false,draw(){
     const [p0,p1,p2]=[q[i0]!,q[i1]!,q[i2]!],[s0,s1,s2]=[s[i0]!,s[i1]!,s[i2]!];
     c.save();c.beginPath();c.moveTo(p0.x,p0.y);c.lineTo(p1.x,p1.y);c.lineTo(p2.x,p2.y);c.closePath();c.clip();
     const den=s0[0]!*(s1[1]!-s2[1]!)+s1[0]!*(s2[1]!-s0[1]!)+s2[0]!*(s0[1]!-s1[1]!);
     const A=(p0.x*(s1[1]!-s2[1]!)+p1.x*(s2[1]!-s0[1]!)+p2.x*(s0[1]!-s1[1]!))/den;
     const B=(p0.x*(s2[0]!-s1[0]!)+p1.x*(s0[0]!-s2[0]!)+p2.x*(s1[0]!-s0[0]!))/den;
     const C=(p0.x*(s1[0]!*s2[1]!-s2[0]!*s1[1]!)+p1.x*(s2[0]!*s0[1]!-s0[0]!*s2[1]!)+p2.x*(s0[0]!*s1[1]!-s1[0]!*s0[1]!))/den;
     const D=(p0.y*(s1[1]!-s2[1]!)+p1.y*(s2[1]!-s0[1]!)+p2.y*(s0[1]!-s1[1]!))/den;
     const E=(p0.y*(s2[0]!-s1[0]!)+p1.y*(s0[0]!-s2[0]!)+p2.y*(s1[0]!-s0[0]!))/den;
     const F=(p0.y*(s1[0]!*s2[1]!-s2[0]!*s1[1]!)+p1.y*(s2[0]!*s0[1]!-s0[0]!*s2[1]!)+p2.y*(s0[0]!*s1[1]!-s1[0]!*s0[1]!))/den;
     c.transform(A,D,B,E,C,F);if(mode==='add')c.globalCompositeOperation='lighter';c.drawImage(src as any,-1,-1,SW+2,SH+2);c.restore();
    }});
   }
  }
 };
 seat.traverse(o=>{
  if(o instanceof T.Sprite&&o.visible){const p=proj(new T.Vector3().setFromMatrixPosition(o.matrixWorld));if(p.z<.1)return;
   const r=Math.max(3,o.scale.x/p.z*f),col=(o.material.map!.image as any);
   tris.push({z:p.z,behind:false,draw(){c.save();c.globalCompositeOperation='lighter';c.drawImage(col,p.x-r,p.y-r,2*r,2*r);c.restore();}});return;}
  if(!(o instanceof T.Mesh)||!o.visible)return;
  let vis=true;o.traverseAncestors(a=>{if(!a.visible)vis=false;});if(!vis)return;
  if(o.name==='gallery-glass'){textured(o,face,24,8,'face');return;}
  if(o.name==='gallery-hud'){textured(o,(o.material as any).map.image,6,6,'add');return;}
  if(o.name==='gallery-hud-glass')return;
  const g=o.geometry as T.BufferGeometry,pos=g.attributes.position!,idx=g.index,n=idx?idx.count:pos.count;
  if(o.name==='gallery-laser'){
   const pts:T.Vector3[]=[];for(let i=0;i<pos.count;i++)pts.push(new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld));
   pts.sort((a,b)=>a.z-b.z);const near=pts[0]!.clone(),far=pts.at(-1)!.clone();near.x=0;far.x=0;
   const N=60,col='#'+(o.material as T.MeshBasicMaterial).color.getHexString();
   for(let i=0;i<N;i++){
    const a=near.clone().lerp(far,Math.pow(i/N,3)),b=near.clone().lerp(far,Math.pow((i+1)/N,3)),pa=proj(a),pb=proj(b);if(pa.z<.1)continue;
    tris.push({z:pa.z,behind:false,draw(){c.save();c.globalCompositeOperation='lighter';c.strokeStyle=col;c.globalAlpha=.25;c.lineWidth=5;
     c.beginPath();c.moveTo(pa.x,pa.y);c.lineTo(pb.x,pb.y);c.stroke();c.globalAlpha=.9;c.lineWidth=1.6;c.stroke();c.restore();}});
   }
   return;
  }
  const col=new T.Color(o.userData.color??0x888888);
  const behindFace=facePlane&&o.parent===facePlane.parent;
  for(let t=0;t<n;t+=3){
   const v=[0,1,2].map(k=>new T.Vector3().fromBufferAttribute(pos,idx?idx.getX(t+k):t+k).applyMatrix4(o.matrixWorld));
   const nrm=new T.Vector3().subVectors(v[1]!,v[0]!).cross(new T.Vector3().subVectors(v[2]!,v[0]!)).normalize();
   const cen=v[0]!.clone().add(v[1]!).add(v[2]!).divideScalar(3);
   if(nrm.dot(eye.clone().sub(cen))<=0)continue;
   const p=v.map(proj);if(p.some(q=>q.z<.05))continue;
   const sh=.42+.58*Math.max(0,nrm.dot(L)),fillc='#'+col.clone().multiplyScalar(sh).getHexString();
   const behind=!!behindFace&&cen.clone().sub(planeP).dot(planeN)<0;
   tris.push({z:(p[0]!.z+p[1]!.z+p[2]!.z)/3,behind,draw(){c.fillStyle=fillc;c.strokeStyle=fillc;c.lineWidth=.6;c.beginPath();c.moveTo(p[0]!.x,p[0]!.y);c.lineTo(p[1]!.x,p[1]!.y);c.lineTo(p[2]!.x,p[2]!.y);c.closePath();c.fill();c.stroke();}});
  }
 });
 // two passes: shell behind the face plane, then everything else far to near
 tris.sort((a,b)=>b.z-a.z);for(const t of tris)if(t.behind)t.draw();for(const t of tris)if(!t.behind)t.draw();
 return cv;
}

