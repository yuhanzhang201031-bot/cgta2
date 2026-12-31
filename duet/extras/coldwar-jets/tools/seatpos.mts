const noop=()=>{};const {createCanvas}=await import('/home/user/work/cw-tools/node_modules/@napi-rs/canvas/index.js') as any;
const g:any=globalThis;g.document={createElement:(n:string)=>n==='canvas'?createCanvas(1,1):{style:{},appendChild:noop,setAttribute:noop,addEventListener:noop,classList:{add:noop,toggle:noop}},createElementNS:()=>createCanvas(1,1),body:{appendChild:noop},documentElement:{lang:'zh-CN'},addEventListener:noop};
g.window=g;g.addEventListener=noop;g.innerWidth=1280;g.innerHeight=720;g.matchMedia=()=>({matches:false,addEventListener:noop});
try{Object.defineProperty(g,'navigator',{value:{maxTouchPoints:0,language:'zh-CN',userAgent:'node'},configurable:true});}catch{}
const st:any={};g.localStorage={getItem:(k:string)=>st[k]??null,setItem:(k:string,v:string)=>{st[k]=v;}};g.requestAnimationFrame=noop;
const T=await import('three');const SRC=process.env.SRC!;
const {createModel}=await import(SRC+"/client/render/models.ts");
for(const id of process.argv.slice(2)){const m=createModel(id,undefined,false,false);m.root.updateMatrixWorld(true);const p=new T.Vector3();m.cockpit.getWorldPosition(p);
 const can=m.root.getObjectByName('canopy');let cz='';if(can){const b=new T.Box3().setFromObject(can);cz=`canopy z ${b.min.z.toFixed(2)}..${b.max.z.toFixed(2)} top ${b.max.y.toFixed(2)}`;}
 console.log(id,'seat',p.toArray().map(v=>v.toFixed(3)).join(' '),'eye y',(p.y+.038).toFixed(3),cz);}
