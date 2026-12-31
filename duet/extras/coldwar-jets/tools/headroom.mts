// For each seat: highest point of the seat / pilot parts vs the canopy glass straight above it (world y), in metres.
const noop=()=>{};const {createCanvas}=await import('/home/user/work/cw-tools/node_modules/@napi-rs/canvas/index.js') as any;
const g:any=globalThis;g.document={createElement:(n:string)=>n==='canvas'?createCanvas(1,1):{style:{},appendChild:noop,setAttribute:noop,addEventListener:noop,classList:{add:noop,toggle:noop}},createElementNS:()=>createCanvas(1,1),body:{appendChild:noop},documentElement:{lang:'zh-CN'},addEventListener:noop};
g.window=g;g.addEventListener=noop;g.innerWidth=1280;g.innerHeight=720;g.matchMedia=()=>({matches:false,addEventListener:noop});
try{Object.defineProperty(g,'navigator',{value:{maxTouchPoints:0,language:'zh-CN',userAgent:'node'},configurable:true});}catch{}
const st:any={};g.localStorage={getItem:(k:string)=>st[k]??null,setItem:(k:string,v:string)=>{st[k]=v;}};g.requestAnimationFrame=noop;
const T=await import('three');const SRC=process.env.SRC!;
const {createModel}=await import(SRC+"/client/render/models.ts");
for(const id of process.argv.slice(2)){const m=createModel(id,undefined,false,false);m.root.updateMatrixWorld(true);
 const can=m.root.getObjectByName('canopy');const glass:any[]=[];can?.traverse((o:any)=>{if(o.isMesh&&o.material?.transparent)glass.push(o);});
 const out:string[]=[];const cb=new T.Box3().setFromObject(can);let worst=1e9,wz=0;
 const parts:any[]=[];m.root.traverse((o:any)=>{if(!o.isMesh)return;let q=o,v=true,inCan=false;while(q){if(!q.visible||q.name==='far')v=false;if(q===can)inCan=true;q=q.parent;}if(v&&!inCan)parts.push(o);});
 const pts:any[]=[];for(const o of parts){const pa=o.geometry.attributes.position,w=new T.Vector3();for(let i=0;i<pa.count;i++){w.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);if(Math.abs(w.x)<.3&&w.z>cb.min.z&&w.z<cb.max.z&&w.y>cb.min.y)pts.push(w.clone());}}
 for(let z=cb.min.z+.1;z<cb.max.z-.1;z+=.1){let top=-1e9;for(const w of pts)if(Math.abs(w.z-z)<.05)top=Math.max(top,w.y);if(top<-1e8)continue;
  const rc=new T.Raycaster(new T.Vector3(0,cb.max.y+1,z),new T.Vector3(0,-1,0),0,5);const h=rc.intersectObjects(glass,true)[0];if(!h)continue;const c=h.point.y-top;if(c<worst){worst=c;wz=z;}}
 if(process.env.WHO){const seen=new Set();for(const o of parts){const pa=o.geometry.attributes.position,w=new T.Vector3();for(let i=0;i<pa.count;i++){w.fromBufferAttribute(pa,i).applyMatrix4(o.matrixWorld);if(Math.abs(w.x)>.25||w.z<cb.min.z+.3||w.z>cb.max.z-.3)continue;
  const rc=new T.Raycaster(new T.Vector3(w.x,cb.max.y+1,w.z),new T.Vector3(0,-1,0),0,5);const h=rc.intersectObjects(glass,true)[0];if(h&&w.y>h.point.y+.005&&!seen.has(o)){seen.add(o);const ch:string[]=[];let q=o;while(q&&q!==m.root){ch.push(q.name||q.userData.role||q.type);q=q.parent;}console.log('  above glass:',ch.join('<'),(o.material?.name||''),'z',w.z.toFixed(2),'by',(w.y-h.point.y).toFixed(3));}}}}
 console.log(id,'least clearance under the glass',worst.toFixed(3),'at z',wz.toFixed(2),'canopy z',cb.min.z.toFixed(2)+'..'+cb.max.z.toFixed(2));}
