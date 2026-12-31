// Export the real first-person cockpit scene (createModel + galleryCabin) to a
// binary mesh dump for the OpenGL preview renderer (glrender.py). Not shipped.
const noop=()=>{};
const {createCanvas}=await import('/home/user/work/tools/node_modules/@napi-rs/canvas/index.js') as any;
const g:any=globalThis;
g.document={createElement:(n:string)=>n==='canvas'?createCanvas(1,1):{style:{},appendChild:noop,setAttribute:noop,addEventListener:noop,classList:{add:noop,toggle:noop}},
 createElementNS:()=>createCanvas(1,1),body:{appendChild:noop},documentElement:{lang:'zh-CN'},addEventListener:noop};
g.window=g;g.addEventListener=noop;g.innerWidth=1280;g.innerHeight=720;g.devicePixelRatio=1;
g.matchMedia=()=>({matches:false,addEventListener:noop});
try{Object.defineProperty(g,'navigator',{value:{maxTouchPoints:0,language:'zh-CN',userAgent:'node'},configurable:true});}catch{}
const store:Record<string,string>={};g.localStorage={getItem:(k:string)=>store[k]??null,setItem:(k:string,v:string)=>{store[k]=v;},removeItem:(k:string)=>{delete store[k];}};
g.OffscreenCanvas=class{constructor(w:number,h:number){return createCanvas(w,h);}};
const napi=await import('/home/user/work/tools/node_modules/@napi-rs/canvas/index.js') as any;
// preview only: decode file:// atlases so converted cockpits attach like in the browser
g.Image=class{onload:any;onerror:any;decoding='';width=0;height=0;_i:any;set src(v:string){
 if(process.env.FG!=='1'||!v.startsWith('file:')){return;}
 try{const fs2=g.__fs;const im=new napi.Image();im.onload=()=>{this._i=im;this.width=im.width;this.height=im.height;this.onload?.();};im.onerror=(e:any)=>this.onerror?.(e);im.src=fs2.readFileSync(new URL(v));}catch(e){this.onerror?.(e);}
}};
g.requestAnimationFrame=noop;g.HTMLCanvasElement=Object.getPrototypeOf(createCanvas(1,1)).constructor;
const fs=await import('node:fs');g.__fs=fs;
const T=await import('three');
const SRC=process.env.SRC!,OUT=process.env.OUT!;fs.mkdirSync(OUT,{recursive:true});
const {createModel}=await import(SRC+'/client/render/models.ts');
const {galleryCabin}=await import(SRC+'/client/render/galleryCabin.ts');
const {W,H}=await import(SRC+'/client/render/galleryCabinFaces.ts');
const {SAMPLES,fly}=await import(process.env.SIM!);
const id=process.argv[2]!,sampleName=process.argv[3]??'level';
const level={name:'level',label:'',V:180,alt:2000,pitchDeg:4,bankDeg:20,g:1.06,thr:.75,ab:false,gear:false,hdg:40};
const sample=sampleName==='level'?level:SAMPLES.find((s:any)=>s.name===sampleName);
const m=createModel(id,undefined,false,false);
const seat=m.cockpit as T.Object3D;
const live=new T.MeshBasicMaterial();const make=()=>createCanvas(W,H);
const cv=createCanvas(W,H);live.map=new T.CanvasTexture(cv as any);
const cab=galleryCabin({id,seat,hinge:m.canopyHinge},live,make,0)!;
if(process.env.FG==='1')await new Promise(r=>setTimeout(r,2500));
const {v}=fly(id,sample,8);
console.error('vals',JSON.stringify({speed:v.speed,y:v.y,ias:v.av?.ias,mach:v.av?.mach,rpm:v.av?.rpm,egt:v.av?.egt}));
for(let k=0;k<3;k++)cab.draw(cv.getContext('2d'),v);
m.root.updateMatrixWorld(true);
const inv=new T.Matrix4().copy(seat.matrixWorld).invert();
const meta:any[]=[];const bufs:Buffer[]=[];let off=0;const texs=new Map<any,string>();
let ti=0;
m.root.traverseVisible((o:any)=>{
 if(!o.isMesh)return;if(o.name==='gallery-laser')return;
 const mat:any=Array.isArray(o.material)?o.material[0]:o.material;if(!mat||mat.visible===false)return;
 const geo=o.geometry as T.BufferGeometry;const pos=geo.attributes.position;if(!pos)return;
 const g2=geo.index?geo.toNonIndexed():geo;const P=g2.attributes.position,N=g2.attributes.normal,U=g2.attributes.uv,C=g2.attributes.color;
 const mw=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld),nm=new T.Matrix3().getNormalMatrix(mw);
 const flip=mw.determinant()<0;const n=P.count,arr=new Float32Array(n*11),p=new T.Vector3(),q=new T.Vector3();
 for(let j=0;j<n;j++){const i=flip?(j-j%3)+(2-j%3):j;
  p.fromBufferAttribute(P,i).applyMatrix4(mw);arr.set([p.x,p.y,p.z],j*11);
  if(N){q.fromBufferAttribute(N,i).applyMatrix3(nm).normalize();arr.set([q.x,q.y,q.z],j*11+3);}
  if(U)arr.set([U.getX(i),U.getY(i)],j*11+6);
  arr.set(mat.vertexColors&&C?[C.getX(i),C.getY(i),C.getZ(i)]:[1,1,1],j*11+8);
 }
 let tex:string|null=null;const map=mat.map??mat.uniforms?.map?.value;
 let im=map?.image;if(im&&im._i){const cv2=createCanvas(im.width,im.height);cv2.getContext('2d').drawImage(im._i,0,0);im=map.image=cv2;}
 if(map&&map.image&&typeof map.image.toBuffer==='function'){
  if(!texs.has(map.image)){const f=`tex${ti++}.png`;fs.writeFileSync(`${OUT}/${f}`,map.image.toBuffer('image/png'));texs.set(map.image,f);}
  tex=texs.get(map.image)!;
 }
 const col=mat.color?[mat.color.r,mat.color.g,mat.color.b]:[.55,.57,.58];
 const emis=mat.emissive?[mat.emissive.r*(mat.emissiveIntensity??1),mat.emissive.g*(mat.emissiveIntensity??1),mat.emissive.b*(mat.emissiveIntensity??1)]:[0,0,0];
 meta.push({name:o.name,parent:o.parent?.name??'',off,n,tex,col,emis,alpha:mat.transparent?(mat.opacity??1):1,additive:mat.blending===T.AdditiveBlending,
  unlit:!!mat.isMeshBasicMaterial,metal:mat.metalness??0,rough:mat.roughness??1,blend:!!mat.transparent,side:mat.side,emisTex:!!mat.emissiveMap,envr:mat.isMeshStandardMaterial&&mat.transparent&&mat.roughness<.2?1:0,order:o.renderOrder});
 const b=Buffer.from(arr.buffer);bufs.push(b);off+=b.length;
});
fs.writeFileSync(`${OUT}/${id}.bin`,Buffer.concat(bufs));
fs.writeFileSync(`${OUT}/${id}.json`,JSON.stringify({id,eye:[0,.038,0],meshes:meta,pitch:sample.pitchDeg,roll:sample.bankDeg}));
console.log(id,meta.length,'meshes',off/44/3|0,'tris');
