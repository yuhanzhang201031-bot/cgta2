// Headless check for the gallery cabins: builds every roster aircraft with a
// stand-in seat, paints the face at sample game values, checks layout overlap,
// counts triangles, compares faces pairwise and renders a rough software 3D
// view at landscape and portrait phone sizes. Not shipped with the game.
import * as T from 'three';
import {createCanvas,type Canvas} from '@napi-rs/canvas';
import * as fs from 'node:fs';
import {galleryCabin} from '../src/galleryCabin';
import {SPECS,LEGACY,controlsOf} from '../src/galleryCabinSpecs';
import {box,W,H,type Values} from '../src/galleryCabinFaces';

const out=process.argv[2]!, roster=process.argv[3]!;
fs.mkdirSync(out+'/faces',{recursive:true});fs.mkdirSync(out+'/view',{recursive:true});
(globalThis as any).document={createElement:()=>createCanvas(1,1)};
const make=()=>createCanvas(W,H) as unknown as HTMLCanvasElement;

const ids=fs.readFileSync(roster,'utf8').replace(/^\uFEFF/,'').trim().split(/\r?\n/).slice(1).map(l=>l.split(',')[2]!);
const samples:Record<string,Values>={
 cruise:{speed:160,y:2400,pitch:.12,roll:.35,yaw:1,thr:.7,gear:false,hook:false},
 ground:{speed:0,y:14,pitch:0,roll:0,yaw:0,thr:0,gear:true,hook:true},
 extreme:{speed:700,y:18000,pitch:-.6,roll:-2.5,yaw:4,thr:1,gear:false},
 bare:{speed:120,y:-5,pitch:.05,roll:-.2},
};
const report:any[]=[];const problems:string[]=[];
const grey:Record<string,Float32Array>={};

function canvasPixels(cv:Canvas){return cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;}
function small(cv:Canvas){const s=createCanvas(96,32);s.getContext('2d').drawImage(cv,0,0,96,32);const d=canvasPixels(s);
 const g=new Float32Array(96*32*3);for(let i=0;i<96*32;i++){g[i*3]=d[i*4]!;g[i*3+1]=d[i*4+1]!;g[i*3+2]=d[i*4+2]!;}return g;}

// ---------- rough software renderer (flat shading, painter's sort, seat space) ----------
// Eye as in the V143 bundle: 0.038 m above the seat node, looking +Z; pilot's right is -X.
function view(seat:T.Object3D,face:Canvas,w:number,h:number,dpr:number,hfovDeg:number,pitchDeg=0){
 seat.updateMatrixWorld(true);
 const cv=createCanvas(w*dpr,h*dpr),c=cv.getContext('2d');c.scale(dpr,dpr);
 const pd=pitchDeg*Math.PI/180,eye=new T.Vector3(0,.038,0);
 const fwd=new T.Vector3(0,-Math.sin(pd),Math.cos(pd)),right=new T.Vector3(-1,0,0),up=new T.Vector3().crossVectors(right,fwd);
 const f=(w/2)/Math.tan(hfovDeg*Math.PI/360);
 const proj=(p:T.Vector3)=>{const v=p.clone().sub(eye),z=v.dot(fwd);return {x:w/2+v.dot(right)/z*f,y:h/2-v.dot(up)/z*f,z};};
 // sky and ground with the horizon where the camera pitch puts it
 const hy=h/2-Math.tan(pd)*f;const sky=c.createLinearGradient(0,0,0,h);
 const k=Math.max(0,Math.min(1,hy/h));sky.addColorStop(0,'#5d93c6');sky.addColorStop(Math.max(0,k-.001),'#c9e0ee');sky.addColorStop(k,'#9aa58c');sky.addColorStop(1,'#59614f');
 c.fillStyle=sky;c.fillRect(0,0,w,h);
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

for(const id of ids){
 const spec=SPECS.find(s=>s.id===id);
 if(!spec){problems.push(id+': no spec');continue;}
 const seat=new T.Object3D();
 const live=new T.MeshBasicMaterial();
 const cab=galleryCabin({id,seat},live,make);
 if(!cab){problems.push(id+': galleryCabin returned nothing');continue;}
let tri=0;seat.traverse(o=>{if(o instanceof T.Mesh){const g=o.geometry as T.BufferGeometry;tri+=(g.index?g.index.count:g.attributes.position!.count)/3;}});
 const face=createCanvas(W,H);
 for(const [name,v] of Object.entries(samples)){
  cab.draw(face.getContext('2d') as unknown as CanvasRenderingContext2D,v);
  const d=canvasPixels(face);let nan=false;for(let i=0;i<d.length;i+=4097)if(Number.isNaN(d[i]))nan=true;
  if(nan)problems.push(id+': NaN pixels in '+name);
  fs.writeFileSync(`${out}/faces/${id}-${name}.png`,face.toBuffer('image/png'));
 }
 cab.draw(face.getContext('2d') as unknown as CanvasRenderingContext2D,samples.cruise!);
 grey[id]=small(face);
 // layout: overlaps and bounds
 if(!LEGACY.has(id)){
  const bs=spec.inst.map(i=>({i,b:box(i)}));
  for(const {i,b} of bs)if(b[0]<4||b[1]<0||b[2]>860||b[3]>288)problems.push(`${id}: ${i.k} at ${i.x},${i.y} outside panel [${b.map(Math.round)}]`);
  for(let a=0;a<bs.length;a++)for(let q=a+1;q<bs.length;q++){
   const A=bs[a]!.b,B=bs[q]!.b,ox=Math.min(A[2],B[2])-Math.max(A[0],B[0]),oy=Math.min(A[3],B[3])-Math.max(A[1],B[1]);
   if(ox>1&&oy>1)problems.push(`${id}: ${bs[a]!.i.k}@${bs[a]!.i.x},${bs[a]!.i.y} overlaps ${bs[q]!.i.k}@${bs[q]!.i.x},${bs[q]!.i.y} by ${Math.round(ox)}x${Math.round(oy)}`);
  }
 }
 // settle the grips on a steady state, then a short roll-in so the stick shows a deflection
 for(const v of [samples.cruise!,samples.cruise!,{...samples.cruise!,roll:samples.cruise!.roll+.06,pitch:samples.cruise!.pitch+.02}])cab.draw(face.getContext('2d') as unknown as CanvasRenderingContext2D,v);
 for(const [tag,w,h,dpr,fov,pitch] of [['landscape',900,540,1,99,0],['portrait',390,844,2,99,0],['lookdown',900,540,1,99,42]] as const){
  const v=view(seat,face,w,h,dpr,fov,pitch);fs.writeFileSync(`${out}/view/${id}-${tag}.png`,v.toBuffer('image/png'));
 }
 const t0=performance.now();for(let k=0;k<20;k++)cab.draw(face.getContext('2d') as unknown as CanvasRenderingContext2D,samples.cruise!);
 const ms=(performance.now()-t0)/20;
 cab.dispose();
 if(seat.children.length)problems.push(id+': dispose left children');
 const ctl=controlsOf(id);
 report.push({id,stick:ctl?.stick,throttle:ctl?.throttle,laser:ctl?.laser?(ctl.laser.hud?'beam+hud':'beam'):'',kinds:LEGACY.has(id)?'legacy':[...new Set(spec.inst.map(i=>i.k))].join(' '),instruments:spec.inst.length,triangles:tri,drawMs:+ms.toFixed(2)});
}
// pairwise difference of the cruise faces
let minPair={a:'',b:'',d:1e9};const pairs:string[]=[];
for(let a=0;a<ids.length;a++)for(let b=a+1;b<ids.length;b++){
 const A=grey[ids[a]!],B=grey[ids[b]!];if(!A||!B)continue;
 let s=0;for(let i=0;i<A.length;i++)s+=Math.abs(A[i]!-B[i]!);const d=s/A.length;
 if(d<minPair.d)minPair={a:ids[a]!,b:ids[b]!,d};if(d<18)pairs.push(`${ids[a]} ~ ${ids[b]}: ${d.toFixed(1)}`);
}
// contact sheet
const cols=4,tw=432,th=144,pad=26,sheet=createCanvas(cols*tw+(cols+1)*10,Math.ceil(ids.length/cols)*(th+pad)+70);
const sc=sheet.getContext('2d');sc.fillStyle='#101314';sc.fillRect(0,0,sheet.width,sheet.height);
sc.fillStyle='#e8e4d4';sc.font='bold 22px "DejaVu Sans"';sc.fillText('钢铁前线 · 座舱仪表盘预览（巡航示例值：576 km/h · 2400 m · 俯仰 +7° · 滚转 20°）',14,36);
const {loadImage}=require('@napi-rs/canvas');
(async()=>{
 for(const [k,id] of ids.entries()){
  const img=await loadImage(fs.readFileSync(`${out}/faces/${id}-cruise.png`));
  const x=10+(k%cols)*(tw+10),y=58+Math.floor(k/cols)*(th+pad);
  sc.drawImage(img,x,y+pad-6,tw,th);sc.fillStyle='#cfd6d2';sc.font='15px "DejaVu Sans Mono"';
  const s=SPECS.find(q=>q.id===id);sc.fillText(`${k+1}. ${id}  ${s?.name??''}${LEGACY.has(id)?'  (草稿画面)':''}`,x,y+12);
 }
 fs.writeFileSync(out+'/contact-sheet.png',sheet.toBuffer('image/png'));
 // landscape view sheet
 const vw=300,vh=180;const vs=createCanvas(cols*vw+(cols+1)*8,Math.ceil(ids.length/cols)*(vh+22)+16),vc=vs.getContext('2d');
 vc.fillStyle='#101314';vc.fillRect(0,0,vs.width,vs.height);
 for(const [k,id] of ids.entries()){
  const img=await loadImage(fs.readFileSync(`${out}/view/${id}-landscape.png`));
  const x=8+(k%cols)*(vw+8),y=8+Math.floor(k/cols)*(vh+22);
  vc.drawImage(img,x,y+18,vw,vh);vc.fillStyle='#cfd6d2';vc.font='13px "DejaVu Sans Mono"';vc.fillText(`${k+1}. ${id}`,x,y+12);
 }
 fs.writeFileSync(out+'/view-sheet-landscape.png',vs.toBuffer('image/png'));
 const ls=createCanvas(cols*vw+(cols+1)*8,Math.ceil(ids.length/cols)*(vh+22)+16),lc=ls.getContext('2d');
 lc.fillStyle='#101314';lc.fillRect(0,0,ls.width,ls.height);
 for(const [k,id] of ids.entries()){
  const img=await loadImage(fs.readFileSync(`${out}/view/${id}-lookdown.png`));
  const x=8+(k%cols)*(vw+8),y=8+Math.floor(k/cols)*(vh+22),ct=controlsOf(id);
  lc.drawImage(img,x,y+18,vw,vh);lc.fillStyle='#cfd6d2';lc.font='13px "DejaVu Sans Mono"';lc.fillText(`${k+1}. ${id}  ${ct?.stick??''}/${ct?.throttle??''}${ct?.laser?'  LASER':''}`,x,y+12);
 }
 fs.writeFileSync(out+'/view-sheet-lookdown.png',ls.toBuffer('image/png'));
 fs.writeFileSync(out+'/check.json',JSON.stringify({aircraft:ids.length,problems,closestPair:minPair,similarPairs:pairs,report},null,1));
 console.log(JSON.stringify({aircraft:ids.length,problems,closestPair:minPair,similarPairs:pairs},null,1));
})();
