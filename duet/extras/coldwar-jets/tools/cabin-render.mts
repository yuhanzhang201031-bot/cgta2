// Headless check and preview renderer for the detailed cockpit interiors. Builds the real
// aircraft model (createModel), opens the local gallery seat with the interior, counts
// triangles and draw calls at both detail levels, checks that nothing of the interior
// pokes outside the airframe's cockpit opening, and renders first-person views with a
// small z-buffer software rasterizer (flat lambert shading, no shadows, no reflections).
// Not shipped with the game. Usage: SRC=<repo>/src OUT=<dir> tsx cabin-render.mts id...
const noop=()=>{};
const {createCanvas}=await import('/home/user/work/cw-tools/node_modules/@napi-rs/canvas/index.js') as any;
const g:any=globalThis;
g.document={createElement:(n:string)=>n==='canvas'?createCanvas(1,1):{style:{},appendChild:noop,setAttribute:noop,addEventListener:noop,classList:{add:noop,toggle:noop}},
 createElementNS:()=>createCanvas(1,1),body:{appendChild:noop},documentElement:{lang:'zh-CN'},addEventListener:noop};
g.window=g;g.addEventListener=noop;g.innerWidth=1280;g.innerHeight=720;g.devicePixelRatio=1;
g.matchMedia=()=>({matches:false,addEventListener:noop});
try{Object.defineProperty(g,'navigator',{value:{maxTouchPoints:0,language:'zh-CN',userAgent:'node'},configurable:true});}catch{}
const store:Record<string,string>={};g.localStorage={getItem:(k:string)=>store[k]??null,setItem:(k:string,v:string)=>{store[k]=v;},removeItem:(k:string)=>{delete store[k];}};
g.OffscreenCanvas=class{constructor(w:number,h:number){return createCanvas(w,h);}};g.Image=class{onload:any;set src(_v:string){}};
g.requestAnimationFrame=noop;g.HTMLCanvasElement=Object.getPrototypeOf(createCanvas(1,1)).constructor;
const fs=await import('node:fs');
const T=await import('three');
const SRC=process.env.SRC!,OUT=process.env.OUT!;fs.mkdirSync(OUT,{recursive:true});
const {createModel,disposeModel}=await import(SRC+'/client/render/models.ts');
const {galleryCabin}=await import(SRC+'/client/render/galleryCabin.ts');
const {W,H}=await import(SRC+'/client/render/galleryCabinFaces.ts');
const ids=process.argv.slice(2);
const quick=!!process.env.QUICK;

// ---------------------------------------------------------------- rasterizer
type Cam={eye:T.Vector3;q:T.Quaternion;vfov:number;w:number;h:number};
const SUN=new T.Vector3(-.35,.85,.4).normalize();
let skinBox:{inv:T.Matrix4;fit:any;mw:T.Matrix4;zGlass:number;covered:(p:any)=>boolean}|null=null,skinHits=0,skinPts:number[][]=[];
function render(root:T.Object3D,cam:Cam,file:string,ss=2){
 root.updateMatrixWorld(true);
 const w=cam.w*ss,h=cam.h*ss,col=new Float32Array(w*h*3),zb=new Float32Array(w*h).fill(Infinity),skinAt=new Uint8Array(w*h);
 const inv=new T.Matrix4().compose(cam.eye,cam.q,new T.Vector3(1,1,1)).invert();
 const f=(h/2)/Math.tan(cam.vfov*Math.PI/360);
 const camRot=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(cam.q));
 // sky / ground backdrop by view direction
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const d=new T.Vector3((x-w/2)/f,-(y-h/2)/f,-1).applyMatrix3(camRot).normalize();
  const i=(y*w+x)*3;
  if(d.y>0){const t=Math.pow(d.y,.5);col[i]=.78-.42*t;col[i+1]=.86-.3*t;col[i+2]=.95-.12*t;}
  else{const t=Math.min(1,-d.y*3);col[i]=.55-.15*t;col[i+1]=.58-.13*t;col[i+2]=.48-.12*t;}
 }
 type Tri={skin?:boolean;p:T.Vector3[];c:T.Color[];uv?:T.Vector2[];tex?:{d:Uint8ClampedArray;w:number;h:number};alpha:number;add:boolean;lit:boolean};
 const opaque:Tri[]=[],blend:Tri[]=[];
 const v=[new T.Vector3(),new T.Vector3(),new T.Vector3()],n=new T.Vector3(),e1=new T.Vector3(),e2=new T.Vector3();
 root.traverseVisible(o=>{
  if(!(o instanceof T.Mesh))return;
  if(o.name==='gallery-laser')return;
  const mat:any=Array.isArray(o.material)?o.material[0]:o.material;if(!mat||mat.visible===false)return;
  const geo=o.geometry as T.BufferGeometry,pos=geo.attributes.position;if(!pos)return;
  const cl=geo.attributes.color,uvA=geo.attributes.uv,idx=geo.index;
  const base=mat.color?mat.color.clone():new T.Color(1,1,1);const mirror=o.name==='cockpit-mirror';if(mirror)base.setRGB(.55,.62,.7);
  if(mat.emissive&&mat.emissiveIntensity)base.add(mat.emissive.clone().multiplyScalar(mat.emissiveIntensity*.3));
  const add=mat.blending===T.AdditiveBlending,alpha=mat.transparent?(mat.opacity??1):1;
  const lit=!mirror&&!(mat instanceof T.MeshBasicMaterial)&&!(mat instanceof T.SpriteMaterial);
  let tex:Tri['tex'];
  if(mat.map&&(o.name==='gallery-glass'||o.name==='gallery-hud')){const img=mat.map.image;const c2=img.getContext('2d');tex={d:c2.getImageData(0,0,img.width,img.height).data,w:img.width,h:img.height};}
  if(mat.isShaderMaterial&&!mat.color)return;
  const mw=o.matrixWorld,cnt=idx?idx.count:pos.count;
  for(let t=0;t<cnt;t+=3){
   const ia=[0,1,2].map(j=>idx?idx.getX(t+j):t+j);
   ia.forEach((ii,j)=>v[j]!.fromBufferAttribute(pos,ii).applyMatrix4(mw));
   e1.subVectors(v[1]!,v[0]!);e2.subVectors(v[2]!,v[0]!);n.crossVectors(e1,e2).normalize();
   // like the game: single-sided materials only show their front face
   if(process.env.CULL&&mat.side!==T.DoubleSide&&n.dot(new T.Vector3().subVectors(cam.eye,v[0]!))*(mat.side===T.BackSide?-1:1)<0)continue;
   const cs=ia.map(ii=>{const c=base.clone();if(mat.vertexColors&&cl)c.multiply(new T.Color(cl.getX(ii),cl.getY(ii),cl.getZ(ii)));return c;});
   if(lit){
    const toEye=new T.Vector3().subVectors(cam.eye,v[0]!);const nn=n.dot(toEye)<0?n.clone().negate():n;
    const l=.42+.5*Math.max(0,nn.dot(SUN))+.12*Math.max(0,nn.y);
    const spec=mat.metalness>.8?.25*Math.pow(Math.max(0,nn.dot(new T.Vector3().addVectors(SUN,toEye.normalize()).normalize())),20):0;
    cs.forEach(c=>{c.multiplyScalar(l);c.addScalar(spec);});
   }
   const tri:Tri={skin:o.name==='paint',p:v.map(p=>p.clone().applyMatrix4(inv)),c:cs,alpha,add,lit};
   if(tex&&uvA){tri.uv=ia.map(ii=>new T.Vector2(uvA.getX(ii),uvA.getY(ii)));tri.tex=tex;}
   (alpha<.999||add?blend:opaque).push(tri);
  }
 });
 const near=.02;
 function clip(tri:Tri):Tri[]{
  const ins=tri.p.map(p=>-p.z>=near);if(ins.every(Boolean))return [tri];if(!ins.some(Boolean))return [];
  const P:T.Vector3[]=[],C:T.Color[]=[],U:T.Vector2[]=[];
  for(let i=0;i<3;i++){const j=(i+1)%3,a=tri.p[i]!,b=tri.p[j]!,ia=ins[i],ib=ins[j];
   if(ia){P.push(a);C.push(tri.c[i]!);if(tri.uv)U.push(tri.uv[i]!);}
   if(ia!==ib){const s=(-near-a.z)/(b.z-a.z);P.push(a.clone().lerp(b,s));C.push(tri.c[i]!.clone().lerp(tri.c[j]!,s));if(tri.uv)U.push(tri.uv[i]!.clone().lerp(tri.uv[j]!,s));}}
  const out:Tri[]=[];for(let i=1;i+1<P.length;i++)out.push({...tri,p:[P[0]!,P[i]!,P[i+1]!],c:[C[0]!,C[i]!,C[i+1]!],uv:tri.uv?[U[0]!,U[i]!,U[i+1]!]:undefined});return out;
 }
 function raster(tri:Tri,write:boolean){
  for(const t of clip(tri)){
   const s=t.p.map(p=>({x:w/2+p.x/-p.z*f,y:h/2-p.y/-p.z*f,iz:1/-p.z}));
   const x0=Math.max(0,Math.floor(Math.min(s[0]!.x,s[1]!.x,s[2]!.x))),x1=Math.min(w-1,Math.ceil(Math.max(s[0]!.x,s[1]!.x,s[2]!.x)));
   const y0=Math.max(0,Math.floor(Math.min(s[0]!.y,s[1]!.y,s[2]!.y))),y1=Math.min(h-1,Math.ceil(Math.max(s[0]!.y,s[1]!.y,s[2]!.y)));
   const area=(s[1]!.x-s[0]!.x)*(s[2]!.y-s[0]!.y)-(s[2]!.x-s[0]!.x)*(s[1]!.y-s[0]!.y);if(Math.abs(area)<1e-9)continue;
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const px=x+.5,py=y+.5;
    const b0=((s[1]!.x-px)*(s[2]!.y-py)-(s[2]!.x-px)*(s[1]!.y-py))/area,b1=((s[2]!.x-px)*(s[0]!.y-py)-(s[0]!.x-px)*(s[2]!.y-py))/area,b2=1-b0-b1;
    if(b0<0||b1<0||b2<0)continue;
    const iz=b0*s[0]!.iz+b1*s[1]!.iz+b2*s[2]!.iz,z=1/iz,k=y*w+x;
    if(z>=zb[k]!)continue;
    const w0=b0*s[0]!.iz*z,w1=b1*s[1]!.iz*z,w2=b2*s[2]!.iz*z;
    let r=w0*t.c[0]!.r+w1*t.c[1]!.r+w2*t.c[2]!.r,gg=w0*t.c[0]!.g+w1*t.c[1]!.g+w2*t.c[2]!.g,bb=w0*t.c[0]!.b+w1*t.c[1]!.b+w2*t.c[2]!.b,a=t.alpha;
    if(t.tex&&t.uv){const u=w0*t.uv[0]!.x+w1*t.uv[1]!.x+w2*t.uv[2]!.x,vv=w0*t.uv[0]!.y+w1*t.uv[1]!.y+w2*t.uv[2]!.y;
     const tx=Math.min(t.tex.w-1,Math.max(0,Math.floor(u*t.tex.w))),ty=Math.min(t.tex.h-1,Math.max(0,Math.floor((1-vv)*t.tex.h))),q=(ty*t.tex.w+tx)*4;
     r*=t.tex.d[q]!/255;gg*=t.tex.d[q+1]!/255;bb*=t.tex.d[q+2]!/255;a*=t.tex.d[q+3]!/255;}
    const i=k*3;
    if(write){zb[k]=z;col[i]=r;col[i+1]=gg;col[i+2]=bb;skinAt[k]=t.skin?1:0;}
    else if(t.add){col[i]+=r*a;col[i+1]+=gg*a;col[i+2]+=bb*a;}
    else{col[i]=col[i]!*(1-a)+r*a;col[i+1]=col[i+1]!*(1-a)+gg*a;col[i+2]=col[i+2]!*(1-a)+bb*a;}
   }
  }
 }
 for(const t of opaque)raster(t,true);
 // airframe skin seen inside the cockpit opening (between the walls, above the interior sill, within its length)
 if(skinBox){const cw=new T.Matrix4().compose(cam.eye,cam.q,new T.Vector3(1,1,1)),m=new T.Matrix4().multiplyMatrices(skinBox.inv,cw),F=skinBox.fit,P=new T.Vector3();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const k=y*w+x;if(!skinAt[k])continue;const z=zb[k]!;P.set((x+.5-w/2)/f*z,-(y+.5-h/2)/f*z,-z).applyMatrix4(m);
   if(P.x>F.wallR+.01&&P.x<F.wallL-.01&&P.y>F.sill+.01&&P.y<.3&&P.z>Math.min(F.zRear,-F.zFront)&&P.z<Math.max(F.zFront,-F.zRear)&&P.z<skinBox.zGlass&&skinBox.covered(P)){skinHits++;if(process.env.SKINDUMP&&skinHits%3===0)skinPts.push(P.clone().applyMatrix4(skinBox.mw).toArray().map(v=>+v.toFixed(3)));}}}
 blend.sort((a,b)=>(a.p[0]!.z+a.p[1]!.z+a.p[2]!.z)-(b.p[0]!.z+b.p[1]!.z+b.p[2]!.z));
 for(const t of blend)raster(t,false);
 const cv=createCanvas(cam.w,cam.h),cx=cv.getContext('2d'),img=cx.createImageData(cam.w,cam.h);
 for(let y=0;y<cam.h;y++)for(let x=0;x<cam.w;x++){let r=0,gg=0,bb=0;
  for(let a=0;a<ss;a++)for(let b=0;b<ss;b++){const i=((y*ss+a)*w+x*ss+b)*3;r+=col[i]!;gg+=col[i+1]!;bb+=col[i+2]!;}
  const q=(y*cam.w+x)*4,s2=ss*ss,gam=(c:number)=>255*Math.pow(Math.min(1,Math.max(0,c/s2)),1/1.25);
  img.data[q]=gam(r);img.data[q+1]=gam(gg);img.data[q+2]=gam(bb);img.data[q+3]=255;}
 cx.putImageData(img,0,0);fs.writeFileSync(file,cv.toBuffer('image/jpeg',88));
 return opaque.length+blend.length;
}

// ---------------------------------------------------------------- checks per aircraft
const report:any[]=[];
for(const id of ids){
 const r:any={id};
 const m=createModel(id,undefined,false,false);
 m.root.updateMatrixWorld(true);
 const seat=m.cockpit as T.Object3D;
 const live=new T.MeshBasicMaterial({map:new T.CanvasTexture(createCanvas(W,H) as any),toneMapped:false});
 const make=()=>createCanvas(W,H) as any;
 for(const detail of [1,0] as const){
  const cab=galleryCabin({id,seat,hinge:m.canopyHinge},live,make,detail);
  if(!cab){r.noCabin=true;break;}
  const it=seat.getObjectByName('cockpit-interior:'+id);
  let tris=0,draws=0;const count=(o:T.Object3D)=>o.traverse(c=>{if(c instanceof T.Mesh){draws++;const g2=c.geometry;tris+=(g2.index?g2.index.count:g2.attributes.position.count)/3;}});
  if(it)count(it);m.canopyHinge?.getObjectByName('cockpit-interior-canopy:'+id)&&count(m.canopyHinge.getObjectByName('cockpit-interior-canopy:'+id)!);
  r['tris'+detail]=Math.round(tris);r['draws'+detail]=draws;
  if(detail===1){cab.dispose();continue;}
  // generic tub hidden while the interior is shown, restored afterwards
  let hiddenNow=0;m.root.traverse(o=>{if(o.userData.genericCabin&&!o.visible)hiddenNow++;});r.genericHidden=hiddenNow;
  // interior bounds against the cockpit opening (seat frame)
  const fit=seat.userData.cabinFit;r.fit=Object.fromEntries(Object.entries(fit).map(([k,v])=>[k,Array.isArray(v)?v.map((x:number)=>+x.toFixed(3)):+(v as number).toFixed(3)]));
  m.root.updateMatrixWorld(true);
  if(it){const bb=new T.Box3(),inv=new T.Matrix4().copy(seat.matrixWorld).invert();
   it.traverse(c=>{if(c instanceof T.Mesh){const g2=c.geometry.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,c.matrixWorld));g2.computeBoundingBox();bb.union(g2.boundingBox!);g2.dispose();}});
   r.bounds={x:[+bb.min.x.toFixed(3),+bb.max.x.toFixed(3)],y:[+bb.min.y.toFixed(3),+bb.max.y.toFixed(3)],z:[+bb.min.z.toFixed(3),+bb.max.z.toFixed(3)]};
   r.inside=bb.min.x>=fit.wallR-.02&&bb.max.x<=fit.wallL+.02&&bb.min.y>=fit.floor-.045;}
  cab.draw(live.map!.image.getContext('2d'),{speed:160,y:2400,pitch:.08,roll:.25,yaw:1,thr:.72,gear:false,hook:false,laser:false});live.map!.needsUpdate=true;
  if(m.pilotHead)m.pilotHead.visible=false;
  {const ps=m.root.getObjectByName('sh-cabin-screen');if(ps)ps.visible=false;} // FlightPanel hides it in the game
  const body=new T.Quaternion();seat.getWorldQuaternion(body);
  const eye=new T.Vector3();seat.getWorldPosition(eye);eye.add(new T.Vector3(0,.038,0).applyQuaternion(body));
  // skin ahead of the windscreen is the outside of the nose seen through the glass, not skin inside the cockpit
  let zGlass=-Infinity;{const iv=new T.Matrix4().copy(seat.matrixWorld).invert();m.root.getObjectByName('canopy')?.traverse((o:any)=>{if(!o.isMesh||!o.material?.transparent)return;const q=o.geometry.attributes.position,w=new T.Vector3();for(let i=0;i<q.count;i++)zGlass=Math.max(zGlass,w.fromBufferAttribute(q,i).applyMatrix4(o.matrixWorld).applyMatrix4(iv).z);});}
  if(!isFinite(zGlass))zGlass=Infinity;
  // only skin under the canopy counts (with 5 mm of glass over it, to skip the line where glass meets skin): skin above the glass is the outside of the airframe seen through it
  const glassMs:any[]=[];m.root.getObjectByName('canopy')?.traverse((o:any)=>{if(o.isMesh&&o.material?.transparent)glassMs.push(o);});
  const upW=new T.Vector3(0,1,0).transformDirection(seat.matrixWorld),rcG=new T.Raycaster();
  const covered=(P:any)=>{if(!glassMs.length)return true;rcG.set(P.clone().applyMatrix4(seat.matrixWorld).addScaledVector(upW,.005),upW);rcG.far=3;const sd=glassMs.map(g=>g.material.side);glassMs.forEach(g=>g.material.side=T.DoubleSide);const h=rcG.intersectObjects(glassMs,false).length>0;glassMs.forEach((g,i)=>g.material.side=sd[i]);return h;};
  skinBox={inv:new T.Matrix4().copy(seat.matrixWorld).invert(),fit,mw:seat.matrixWorld.clone(),zGlass,covered};skinHits=0;skinPts=[];
  const view=(name:string,yaw:number,pitch:number,w=1280,h=720,vfov=70)=>{
   const q=body.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(pitch,Math.PI+yaw,0,'YXZ')));
   const t0=Date.now();render(m.root,{eye,q,vfov,w,h},`${OUT}/${id}-${name}.jpg`,quick?1:2);return Date.now()-t0;};
  if(process.env.EXT){const e2=eye.clone().add(new T.Vector3(4,1.6,1).applyQuaternion(body));const look=new T.Matrix4().lookAt(e2,eye,new T.Vector3(0,1,0));
   render(m.root,{eye:e2,q:new T.Quaternion().setFromRotationMatrix(look),vfov:40,w:800,h:450},`${OUT}/${id}-ext.jpg`,1);}
  if(process.env.RAY){m.root.updateMatrixWorld(true);for(const d of (process.env.RAYD?JSON.parse(process.env.RAYD):[[.47,-.62,1],[.4,-.55,1],[.3,-.5,1]])){const dir=new T.Vector3(...d as [number,number,number]).normalize().applyQuaternion(body);
   const rc=new T.Raycaster(eye,dir,.02,3);rc.camera=new T.PerspectiveCamera();const hs=rc.intersectObject(m.root,true).filter(h=>{let o:any=h.object;while(o){if(!o.visible)return false;o=o.parent;}return true;}).slice(0,4);
   console.error(d,hs.map(h=>{const ch:string[]=[];let o:any=h.object;while(o&&o!==m.root){ch.push(o.name||o.userData.role||o.type);o=o.parent;}return h.distance.toFixed(2)+' '+ch.join('<')+' '+(h.object as any).material?.color?.getHexString();}));}}
  if(process.env.PICK){m.root.updateMatrixWorld(true);const q=body.clone().multiply(new T.Quaternion().setFromEuler(new T.Euler(-.12,Math.PI,0,'YXZ')));const tf=Math.tan(35*Math.PI/180);
   for(const pr of process.env.PICK.split(';')){const [px,py]=pr.split(',').map(Number);const nx=px/640-1,ny=1-py/360;const dir=new T.Vector3(nx*tf*1280/720,ny*tf,-1).normalize().applyQuaternion(q);
   const rc=new T.Raycaster(eye,dir,.02,3);rc.camera=new T.PerspectiveCamera();const hs=rc.intersectObject(m.root,true).filter(h=>{let o:any=h.object;while(o){if(!o.visible)return false;o=o.parent;}return true;}).slice(0,3);
   console.error(pr,hs.map(h=>{const ch:string[]=[];let o:any=h.object;while(o&&o!==m.root){ch.push(o.name||o.userData.role||o.type);o=o.parent;}return h.distance.toFixed(2)+' '+ch.join('<')+' '+(h.object as any).material?.name+' '+(h.object as any).material?.color?.getHexString()+' f'+h.faceIndex;}));}}
  if(process.env.NEARLIST){m.root.updateMatrixWorld(true);m.root.traverseVisible((o:any)=>{if(!o.isMesh&&!o.isLine)return;const g=o.geometry;g.computeBoundingSphere();const c=g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld);
   const loc=seat.worldToLocal(c.clone());if(loc.length()<1.2&&!(o.parent?.name||'').startsWith('gallery')&&!(o.parent?.name||'').startsWith('cockpit-interior')){const ch:string[]=[];let p:any=o;while(p&&p!==m.root){ch.push(p.name||p.userData.role||p.type);p=p.parent;}console.error(o.type,ch.join('<'),loc.toArray().map((x:number)=>x.toFixed(2)),g.boundingSphere.radius.toFixed(2),o.material?.color?.getHexString(),o.layers.mask);}});}
  if(process.env.PAINTRED){m.root.traverse((o:any)=>{if(o.isMesh&&o.name==='paint'){o.material=new T.MeshBasicMaterial({color:0xff0000});}});}
  if(process.env.TAG){m.root.traverse((o:any)=>{if(o.isMesh&&!(o.parent?.name||'').startsWith('gallery')&&!(o.parent?.name||'').startsWith('cockpit-interior')&&o.name!=='paint'){o.material=new T.MeshBasicMaterial({color:0x00ff00});}});}
  if(process.env.HIDEINT){const ig=seat.getObjectByName('cockpit-interior:'+id);if(ig)ig.visible=false;}
  r.renderMs=view('front',0,-.12);
  if(!quick){view('down',0,-.75);view('left',.95,-.55);view('right',-.95,-.55);view('portrait',0,-.18,540,960,80);if(fit.rear)view('back',1.34,-.1);}
  r.skinPixels=skinHits;skinBox=null;if(process.env.SKINDUMP)(await import('fs')).writeFileSync(process.env.SKINDUMP+'/'+id+'.json',JSON.stringify(skinPts));
  cab.dispose();
  let restored=0;m.root.traverse(o=>{if(o.userData.genericCabin&&!o.visible)restored++;});r.genericStillHidden=restored;
 }
 disposeModel(m);
 report.push(r);console.log(JSON.stringify(r));
}
fs.writeFileSync(OUT+'/check.json',JSON.stringify(report,null,1));
