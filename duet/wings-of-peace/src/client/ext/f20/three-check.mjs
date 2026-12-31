// Independent Three.js r186 renderer, only static F20 artwork.
import * as T from './three.module.js';
const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true});
render.setSize(840,530);
document.body.appendChild(render.domElement);
const scene=new T.Scene();
const camera=new T.OrthographicCamera(-1.37,1.37,.865,-.865,.01,20);
camera.position.set(2.43,2.05,4.28);
camera.lookAt(0,0,0);
scene.add(new T.HemisphereLight(0xf7fbff,0x7890a8,2.0));
const key=new T.DirectionalLight(0xfff5dc,2);
key.position.set(4,4.5,6);scene.add(key);
const rim=new T.DirectionalLight(0xc5dfff,1.1);
rim.position.set(-4,2,-3);scene.add(rim);
globalThis.testModel=(id,level)=>{
 const obj=F20Art.make(T,id,level);
 scene.add(obj);
 const bbox=new T.Box3().setFromObject(obj);
 const checks=obj.children.map(o=>{
   const {position,color,normal}=o.geometry.attributes,ix=o.geometry.index;
   if(![position,color,normal].every(a=>a.count===position.count&&a.array.every(Number.isFinite)))throw Error('invalid vertex');
   if(!ix.count||ix.count%3||ix.array.some(x=>x>=position.count))throw Error('bad index');
   return ix.count/3;
 });
 if(bbox.isEmpty())throw Error('empty scene');
 render.render(scene,camera);
 const gl=render.getContext(),buf=new Uint8Array(840*530*4);
 gl.readPixels(0,0,840,530,gl.RGBA,gl.UNSIGNED_BYTE,buf);
 let painted=0;
 for(let j=3;j<buf.length;j+=4)painted+=buf[j]>0;
 const expected=checks.reduce((x,y)=>x+y,0);
 if(painted<500||gl.getError()!==gl.NO_ERROR||render.info.render.triangles!==expected)throw Error('render error');
 const result={id,level,triangles:expected,draws:render.info.render.calls,painted,revision:T.REVISION};
 scene.remove(obj);F20Art.dispose(obj);
 if(render.info.memory.geometries!==0)throw Error('geometry still retained');
 return result;
};

