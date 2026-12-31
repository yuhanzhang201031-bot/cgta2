const ctx2d=new Proxy({}, {get(t,p){ if(p==='canvas')return undefined; if(p==='getImageData'||p==='createImageData') return (x,y,w=1,h=1)=>({data:new Uint8ClampedArray(Math.max(1,(w|0)*(h|0))*4),width:w,height:h}); if(p==='measureText')return()=>({width:10}); if(/^create/.test(p)) return ()=>({addColorStop(){}}); return typeof p==='string'?(()=>{}):undefined;}, set(){return true}});
function canvas(){return {width:1,height:1,style:{},getContext:()=>ctx2d,toDataURL:()=>'',addEventListener(){},setAttribute(){},appendChild(){},classList:{add(){},remove(){}}}}
const store={};
globalThis.document ??= {createElement:(t)=>canvas(),createElementNS:()=>canvas(),body:{appendChild(){},classList:{add(){},remove(){}}},addEventListener(){},querySelector:()=>null,getElementById:()=>null,documentElement:{style:{},classList:{add(){}}}};
globalThis.window ??= globalThis; try{Object.defineProperty(globalThis,'navigator',{value:{userAgent:'node',maxTouchPoints:0,hardwareConcurrency:8},configurable:true})}catch(e){}
globalThis.localStorage ??= {getItem:(k)=>store[k]??null,setItem(k,v){store[k]=v},removeItem(k){delete store[k]}};
globalThis.matchMedia ??= ()=>({matches:false,addEventListener(){}}); globalThis.innerWidth=1280; globalThis.innerHeight=720;
globalThis.addEventListener ??= ()=>{}; globalThis.requestAnimationFrame ??= ()=>0; globalThis.location ??= {search:'',hash:'',href:'http://x/',hostname:'x'};
globalThis.Image ??= class{ set src(v){} };
