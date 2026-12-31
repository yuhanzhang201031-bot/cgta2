// minimal canvas/document stubs so texture builders don't crash (textures are not used by the software preview)
const ctx2d=new Proxy({}, {get(t,p){ if(p==='canvas')return undefined; if(p==='getImageData'||p==='createImageData') return (x,y,w=1,h=1)=>({data:new Uint8ClampedArray(Math.max(1,(w|0)*(h|0))*4),width:w,height:h}); if(p==='measureText')return()=>({width:10}); if(/^create/.test(p)) return ()=>({addColorStop(){}}); return typeof p==='string'?(()=>{}):undefined;}, set(){return true}});
function canvas(){return {width:1,height:1,style:{},getContext:()=>ctx2d,toDataURL:()=>'',addEventListener(){}}}
globalThis.document ??= {createElement:(t)=>canvas(),createElementNS:()=>canvas(),body:{appendChild(){}}};
globalThis.window ??= globalThis; globalThis.navigator ??= {userAgent:'node'}; globalThis.localStorage ??= {getItem:()=>null,setItem(){}};
globalThis.matchMedia ??= ()=>({matches:false,addEventListener(){}}); globalThis.innerWidth=1280; globalThis.innerHeight=720;
