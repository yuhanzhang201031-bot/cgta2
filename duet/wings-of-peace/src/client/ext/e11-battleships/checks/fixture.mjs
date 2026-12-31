// Spliced into the isolated draw test, never into the production model factory.
import * as THREE from 'three';
import { M, MAT, Part, box, tr, cylX, cylY } from './kit';
import { marineBuild, middleOf, rememberMid, compactShip } from './marinePack';
import { hullTrim } from './plating';
import { hullNumber } from './shipFinish';
import { VESSELS } from './register';

/*DRAW*/

// Explicit art-only test curves substitute for data outside the render boundary.
function smoothstep(a,b,x){
  const t=THREE.MathUtils.clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
const hullDeckY = (hf,t)=>hf.base + 2.43*smoothstep(.65,1,t) - .43*(1-smoothstep(0,.14,t));
const hullKeelY = (_,t)=> -7.3 + 4*(1-smoothstep(0,.19,t)) + 2.9*smoothstep(.82,1,t);
function hullX(hf,t,y){
  const contour = t<.34 ? (.14+.86*Math.pow(Math.max(0,Math.sin(t/.34*Math.PI*.5)),.53))
    : Math.pow(Math.max(0,Math.cos(Math.max(0,(t-.59)/.41)*Math.PI*.5)),1.04);
  const lift = Math.max(0,-y/-hullKeelY(hf,t));
  return hf.B*.5*contour*(.95+.05*Math.max(0,y)/hullDeckY(hf,t))*(1-.96*Math.pow(lift,3.5));
}
function rails(c){
  for (const {pts,y,h} of c.rails) {
    for(let i=0;i<pts.length;i++){
      const [x,z]=pts[i], [u,v]=pts[(i+1)%pts.length];
      const n=Math.max(1,Math.round(Math.hypot(u-x,v-z)/1.8));
      for(let k=0;k<n;k++) c.dp.add(BMAT.fit(),cylY(.035,.035,h,4).translate(x+(u-x)*k/n,y+h*.5,z+(v-z)*k/n));
      for(const f of [.5,1]) rod(c.dp,BMAT.fit(),V(x,y+h*f,z),V(u,y+h*f,v),.025);
    }
  }
}
export function createModel(id){
  return marineBuild(()=>{
    const L=VESSELS[id]?.length ?? (id==='montana'?275:270);
    const B=VESSELS[id]?.beam ?? (id==='montana'?37:38);
    const hf={L,B,base:id==='bismarck'?6.25:7.45,bowStart:.73,rake:.039,modern:false};
    const c={L,B,def:{id,cls:'battleship'},rails:[],supports:[],root:new THREE.Group(),p:new Part(.03),dp:new Part(.05),
      camo:new THREE.MeshStandardMaterial({color:0x94a1a8,roughness:.69,metalness:.18,vertexColors:true})};
    c.camo.userData.skinSlot=true;
    const {hull,deck,deckHeight,halfBreadth}=hullGeometry(hf,144,17),mid=hullGeometry(hf,56,10);
    c.dy=deckHeight;c.hb=halfBreadth;
    rememberMid(hull,mid.hull);rememberMid(deck,mid.deck);
    /*APPLY*/
    layouts[id](c);
    rails(c);
    c.p.build(c.root);
    const detail=new THREE.Group(); detail.userData.role='lod'; c.dp.build(detail); c.root.add(detail);
    const far=new THREE.Group();
    for (const child of c.root.children) if (child.isMesh) {
      const shape=middleOf(child.geometry);
      if(shape)far.add(new THREE.Mesh(shape,child.material));
    }
    compactShip(c.root,()=>false);
    return {root:c.root,detail,far,flames:[],c};
  });
}
