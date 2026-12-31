const noop=()=>{};const {createCanvas}=await import('/home/user/work/tools/node_modules/@napi-rs/canvas/index.js') as any;
const g:any=globalThis;g.document={createElement:(n:string)=>n==='canvas'?createCanvas(1,1):{style:{},appendChild:noop,setAttribute:noop,addEventListener:noop,classList:{add:noop,toggle:noop}},createElementNS:()=>createCanvas(1,1),body:{appendChild:noop},documentElement:{lang:'zh-CN'},addEventListener:noop};
g.window=g;g.addEventListener=noop;g.innerWidth=1280;g.innerHeight=720;g.matchMedia=()=>({matches:false,addEventListener:noop});
try{Object.defineProperty(g,'navigator',{value:{maxTouchPoints:0,language:'zh-CN',userAgent:'node'},configurable:true});}catch{}
const st:any={};g.localStorage={getItem:(k:string)=>st[k]??null,setItem:(k:string,v:string)=>{st[k]=v;}};g.requestAnimationFrame=noop;
const T=await import('three');const SRC=process.env.SRC!;
const {createModel}=await import(SRC+"/client/render/models.ts");
const m=createModel(process.argv[2],undefined,false,false);m.root.updateMatrixWorld(true);const seat=m.cockpit;const fit=seat.userData.cabinFit;console.log(JSON.stringify(fit));
const inv=new T.Matrix4().copy(seat.matrixWorld).invert();
m.root.traverse((o:any)=>{if(!o.isMesh||o.name!=='paint'||!o.visible)return;let p=o;while(p){if(!p.visible)return;p=p.parent;}const g=o.geometry,pa=g.attributes.position,ix=g.index?g.index.array:[...Array(pa.count).keys()];const mm=new T.Matrix4().multiplyMatrices(inv,o.matrixWorld);
 for(let i=0;i<ix.length;i+=3){const t=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(pa,ix[i+j]).applyMatrix4(mm));const c=t.reduce((a,b)=>a.add(b.clone()),new T.Vector3()).multiplyScalar(1/3);
  if(Math.abs(c.x)<.5&&c.y>-.4&&c.y<.1&&c.z>0&&c.z<.75) console.log(i/3,t.map(v=>v.toArray().map(x=>x.toFixed(2)).join(',')).join(' | '));}});
