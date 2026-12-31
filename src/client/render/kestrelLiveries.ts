// One hand-authored painted map for each cosmetic, shared by both model LODs.
// No added draw batches; existing wing hinges keep their paint as they move.
import * as T from 'three';
import type {KestrelPaint} from '../../shared/kestrelPaintIds';
type Pt=[number,number];
const swatches:Record<KestrelPaint,string[]>={
 'k-yellowbird':['#e9b83b','#202d35','#ffde72','#994b35'],
 'k-tidal':['#a3b5b1','#3f6268','#d0d8c6','#d58150'],
 'k-starmail':['#cbbce0','#483455','#f09cad','#f7ead4'],
 'k-ribbon':['#e7e9de','#183651','#d8523e','#64a8aa'],
 'k-jubilee':['#233e48','#dfb963','#5e918a','#eee1bd']
};
const finishes=new Map<KestrelPaint,T.MeshStandardMaterial>();
const mapped=new WeakMap<T.BufferGeometry,Map<string,T.BufferGeometry>>();
export function paintAtlas(id:KestrelPaint){
 const cv=document.createElement('canvas');cv.width=cv.height=512; const g=cv.getContext('2d')!;
 const [base,ink,accent,light]=swatches[id];g.fillStyle=base;g.fillRect(0,0,512,512);
 const poly=(c:string,...p:Pt[])=>{g.fillStyle=c;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill();};
 const stroke=(c:string,w:number,...p:Pt[])=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();p.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();};
 const circle=(c:string,x:number,y:number,r:number)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill()};
 const star=(c:string,x:number,y:number,r:number)=>{const pts:Pt[]=Array.from({length:8},(_,i)=>[x+Math.sin(i*Math.PI/4)*(i%2?r*.30:r),y+Math.cos(i*Math.PI/4)*(i%2?r*.30:r)]);poly(c,...pts);};
 const disc=(x:number,y:number,r:number)=>{circle(ink,x,y,r);circle(accent,x,y,r*.76);circle(ink,x,y,r*.49);};
 // Wing artwork is composed in top projection; x=256 at the spine and the nose is at the top.
 for(let side=0;side<2;side++){
  g.save();if(side){g.translate(512,0);g.scale(-1,1);}
  if(id==='k-yellowbird'){
   poly(ink,[226,0],[247,0],[251,86],[246,149],[238,103]);poly(ink,[14,270],[30,270],[30,426],[14,426]);
   for(let x=26;x<50;x+=8)for(let y=238;y<395;y+=8)if(((x-26)/8+(y-238)/8)%2===0)poly(ink,[x,y],[x+8,y],[x+8,y+8],[x,y+8]);
   disc(94,297,14);
  }else if(id==='k-tidal'){
   poly(ink,[7,253],[58,255],[149,290],[233,381],[203,396],[142,329],[35,310]);
   stroke(light,6,[28,301],[130,327],[172,363]);for(let i=0;i<5;i++)stroke(accent,2.5,[64+i*8,278],[58+i*8,291]);
  }else if(id==='k-starmail'){
   poly(ink,[15,204],[108,248],[179,291],[220,332],[150,307],[72,302]);stroke(accent,8,[22,271],[102,284],[172,318]);
   for(const [x,y,r] of [[46,303,6],[74,269,4],[119,295,5],[164,301,8],[200,282,4]])star(light,x,y,r);
   // Original winged postal mascot: paper ears, envelope body, ink face and a coral seal.
   poly(ink,[101,308],[81,285],[92,286],[113,299],[119,281],[128,279],[128,309],[117,322]);
   poly(light,[90,302],[128,295],[132,314],[94,321]);stroke(accent,2.5,[92,303],[111,311],[128,297]);
   circle(ink,103,310,1.8);circle(ink,119,307,1.8);circle(accent,112,314,2.5);
  }else if(id==='k-ribbon'){
   poly(ink,[253,45],[249,213],[226,272],[120,324],[5,343],[9,314],[104,297],[202,249]);
   poly(accent,[250,106],[243,201],[213,252],[116,300],[3,323],[6,307],[114,281],[196,237]);
   stroke(light,4,[20,342],[119,322],[207,283]);star(ink,95,310,8);
  }else{
   for(let i=0;i<3;i++)stroke(i===0?accent:ink,i===0?11:2.5,[25,251+i*10],[105,285+i*10],[195,349+i*10],[251,390+i*10]);
   // Laurel around the custom "01" launch mark; no real unit number or emblem.
   for(let i=0;i<7;i++){const x=91+i*3,y=310-i*2;poly(ink,[x,y],[x-8,y-5],[x+1,y-3]);poly(ink,[x,y],[x+3,y+6],[x+4,y-1]);}
   star(light,120,289,7);
  }g.restore();
 }
 if(id==='k-jubilee'){g.font='bold 21px sans-serif';g.fillStyle=light;g.fillText('01',105,311);}
 return cv;
}
function getMaterial(id:KestrelPaint){
 let m=finishes.get(id);if(m)return m;
 const map=new T.CanvasTexture(paintAtlas(id));map.colorSpace=T.SRGBColorSpace;map.anisotropy=2;
 m=new T.MeshStandardMaterial({map,vertexColors:true,roughness:id==='k-jubilee'?.42:.56,metalness:.16,envMapIntensity:.54});
 m.userData.skinSlot=true;m.name=id;finishes.set(id,m);return m;
}
function unwrap(src:T.BufferGeometry,xf:T.Matrix4){
 // Share the original vertex, normal, index and colour buffers. Only UVs are new.
 const key=xf.elements.map(n=>n.toFixed(5)).join(',');let variants=mapped.get(src);
 if(!variants){variants=new Map();mapped.set(src,variants);}const hit=variants.get(key);if(hit)return hit;
 const g=new T.BufferGeometry();for(const k of Object.keys(src.attributes))g.setAttribute(k,src.getAttribute(k));
 g.setIndex(src.index);g.groups=src.groups.map(q=>({...q}));g.boundingBox=src.boundingBox;g.boundingSphere=src.boundingSphere;
 const pos=src.attributes.position,uv=new Float32Array(pos.count*2),p=new T.Vector3();
 for(let i=0;i<pos.count;i++){p.fromBufferAttribute(pos,i).applyMatrix4(xf);
   uv[2*i]=Math.min(.999,Math.max(.001,.5+p.x/11));uv[2*i+1]=Math.min(.999,Math.max(.001,.5+p.z/14.8));}
 g.setAttribute('uv',new T.BufferAttribute(uv,2));variants.set(key,g);return g;
}
export function applyKestrelLivery(root:T.Group,id:KestrelPaint){
 const material=getMaterial(id);root.updateMatrixWorld(true);
 root.traverse(o=>{const mesh=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
   if(mesh.isMesh&&mesh.material.userData?.skinSlot){mesh.geometry=unwrap(mesh.geometry,mesh.matrixWorld);mesh.material=material;}});
}
