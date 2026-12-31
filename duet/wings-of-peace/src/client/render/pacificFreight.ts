// Original freight-depot scenery for the fictional Pacific map; no facility plans.
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {Building, World} from '../../shared/world';
import {isPacificWharf} from './pacificQuay';

const digits = [
  'abcdef','bc','abdeg','abcdg','bcfg','acdfg','acdefg','abc','abcdefg','abcdfg',
];
const parts = {
  a:[0,.23,.15,.047], b:[.095,.116,.048,.18], c:[.095,-.116,.048,.18],
  d:[0,-.23,.15,.047], e:[-.095,-.116,.048,.18], f:[-.095,.116,.048,.18], g:[0,0,.15,.047],
} as const;
const tint = new T.Color();

export function pacificFreightSites(w:World) {
  if (!isPacificWharf(w)) return [];
  const p = w.piers[1];
  return w.buildings.filter(b=>b.type==='warehouse' &&
    Math.abs(b.z-p.z-230)<.01 && Math.abs(b.y-p.y+.3)<.01 &&
    b.rot===p.rot && b.w===70 && b.d===40 && b.h===14 && Math.abs(b.x-p.x)<240)
    .sort((a,b)=>a.x-b.x);
}

/** Four closed loading shutters per building, on the apron-facing wall.
 * Leave the building footprint and the opposite facade (including its existing door) unchanged.
 * Main projections are overhead, with no added ground furniture or collision shapes.
 */
export function freightWarehouseFront(w:World,b:Building,serial:number):T.BufferGeometry {
  const art:T.BufferGeometry[]=[];
  const face=-b.d*.5, tintTrim=[0x516970,0x647670,0x526573,0x6d7262][serial%4];
  function add(g:T.BufferGeometry,hex:number){
    tint.setHex(hex);
    const c=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<c.length;i+=3){c[i]=tint.r;c[i+1]=tint.g;c[i+2]=tint.b;}
    g.setAttribute('color',new T.BufferAttribute(c,3));art.push(g);
  }
  const box=(x:number,y:number,away:number,w:number,h:number,d:number,col:number)=>{
    add(new T.BoxGeometry(w,h,d).translate(x,y,face-away),col);
  };
  // Geometric stamps and seams: no atlas or extra fetch, and normals face the apron.
  const panel=(x:number,y:number,away:number,w:number,h:number,col:number)=>{
    add(new T.PlaneGeometry(w,h).rotateY(Math.PI).translate(x,y,face-away),col);
  };
  const stamp=(digit:number,x:number,y:number)=>{
    for(const a of digits[digit]) {
      const [dx,dy,w,h]=parts[a as keyof typeof parts];
      panel(x-dx,y+dy,.12,w,h,0xe5e1cd);
    }
  };
  const row=b.w*.80;
  const grade=(lx:number)=>{
    const dx=lx*b.cos+face*b.sin,dz=-lx*b.sin+face*b.cos;
    return w.groundAt(b.x+dx,b.z+dz)-b.y;
  };
  const gradePeak=Math.max(...Array.from({length:13},(_,i)=>grade((i/12-.5)*row)));
  const canopy=gradePeak+5.68;
  box(0,canopy,.84,row,.16,1.69,0x35454a);
  box(0,canopy-.07,1.71,row+.10,.32,.13,tintTrim);
  // Paired rainwater leaders at the gable edges; shaded gutter and roof seams.
  for(const side of [-1,1]){
    const x=side*(row/2-.36), base=grade(x)+.40, top=canopy-.045;
    box(x,(base+top)/2,.095,.12,top-base,.15,0x7a7f73);
    box(x,base+.02,.129,.16,.19,.24,0x5c625d);
    box(x+side*.02,canopy-.06,1.64,.16,.34,.21,0x929585);
  }
  for(let i=0;i<4;i++){
    const x=(i-1.5)*row/4, doorColor=[0x879299,0x737e7d,0x9b9d90,0x7e9299][(i+serial)%4];
    const label=serial*4+(4-i), y=grade(x);
    // Dark rubber seals frame a separate corrugated door leaf; the tiny inset is
    // dark-painted art, never an open passage into the solid warehouse.
    box(x,y+2.63,.05,4.94,4.70,.11,0x313c40);
    panel(x,y+2.54,.114,4.16,4.20,doorColor);
    box(x,y+4.87,.14,4.32,.29,.26,0x596260);
    box(x,y+.45,.108,4.22,.21,.16,0x4e595b);
    for(let k=0;k<11;k++){
      panel(x,y+.75+k*.349,.12,4.10,.046,0x586766);
      panel(x,y+.806+k*.349,.122,4.10,.027,0xaeb4ac);
    }
    for(const side of [-1,1]){
      box(x+side*2.3,y+2.53,.116,.23,4.32,.20,0x42494a);
      box(x+side*2.32,y+.82,.193,.29,.42,.24,0xb6934f);
      box(x+side*2.32,y+.83,.323,.28,.079,.024,0x333c40);
    }
    box(x,canopy-.45,.052,.93,.70,.104,0x31464d);
    stamp(Math.floor(label/10),x+.16,canopy-.45);stamp(label%10,x-.16,canopy-.45);
    box(x+3.08,y+4.56,.10,.28,.57,.21,0x353f39);
    panel(x+3.08,y+4.66,.208,.14,.13,0xc8a957);
    panel(x+3.08,y+4.44,.208,.14,.13,0x546b62);
    // Front skirt reinforcing tabs atop the canopy; no extra shadow pass.
    box(x,canopy+.097,.84,.065,.047,1.63,0x7a8a84);
    box(x,canopy-.36,.25,.18,.49,.34,0x465551);
  }
  // Crew doors are flush and visibly closed, between the central shutter pair.
  const crew=grade(0);
  box(0,crew+1.49,.043,1.28,2.41,.09,0x443e36);
  panel(0,crew+1.49,.105,1.12,2.27,tintTrim);
  panel(-.37,crew+1.49,.11,.21,.049,0xbac3b5);
  panel(0,crew+2.07,.11,.41,.29,0x3d4e50);
  // The stock warehouse ridge runs along X, with 40 cm eave overhang.
  // Keep the skylights parallel to both pitches and bake the opaque glazing
  // into the existing close-range batch (no transparent sort or new draw).
  const run=b.d/2+.4, rise=.12*b.d, pitch=Math.atan2(rise,run);
  const ridge=b.h+rise;
  box(0,ridge+.035,face,b.w+.8,.15,.56,0x53646a);
  for(const side of [-1,1]){
    const roofPart=(x:number,t:number,lift:number,w:number,h:number,d:number,color:number)=>{
      const z=side*t*run;
      add(new T.BoxGeometry(w,h,d).rotateX(side*pitch)
        .translate(x,ridge-rise*t+lift,z),color);
    };
    box(0,b.h-.08,face-side*run,b.w+.8,.30,.23,tintTrim);
    for(let i=0;i<=10;i++){
      roofPart((i-5)*7,.504,.028,.12,.092,Math.hypot(run,rise)*.981,0xa1a8a7);
    }
    for(let bay=-4;bay<=4;bay+=2){
      // Set each bank between standing seams. One bay is a louvred
      // smoke vent, staggered along the quay to break up repetitions.
      const x=(bay+.5)*7, vent=bay===2*(serial-2);
      roofPart(x,.46,.08,5.8,.22,4.70,0x42515a);
      if(vent){
        for(let j=-3;j<=3;j++){
          add(new T.BoxGeometry(5.44,.10,.60).rotateX(side*(pitch+.38))
            .translate(x,ridge-rise*.46+.30-j*.59*Math.sin(pitch),side*(run*.46+j*.59*Math.cos(pitch))),0x97a39c);
        }
      }else{
        for(let j=-1;j<=1;j++){
          roofPart(x+1.83*j,.46,.21,1.70,.088,4.36,
            j===0 ? 0x7d9fa7 : 0x92afb0);
        }
        roofPart(x,.46,.28,5.64,.064,.105,0xc4ccbe);
      }
    }
  }
  // Transom, sill and mullions above the loading line. The remaining
  // wall bays carry a pair of diagonal ties at the ends of the canopy.
  const sill=b.h-3.88;
  box(0,sill-.08,.19,row+.24,.22,.42,0x78848a);
  box(0,sill+2.05,.16,row+.24,.19,.37,tintTrim);
  for(let i=0;i<=8;i++){
    const x=(i-4)*7;
    box(x,(b.h+canopy)/2,.11,.26,b.h-canopy,.27,tintTrim);
    // Tension stays anchored to the post and the projecting fascia.
    add(new T.BoxGeometry(.095,.095,Math.hypot(1.55,1.20))
      .rotateX(-Math.atan2(1.20,1.55))
      .translate(x,canopy+.64,face-.91),0x465456);
    if(i===8)break;
    box(x+3.5,sill+1,.07,6.82,2,.17,0x2f4348);
    for(let j=0;j<4;j++){
      const pane=x+1.055+j*1.63;
      panel(pane,sill+1,.17,1.50,1.79,[0x69848b,0x627d82,0x799297][(j+i+serial)%3]);
      panel(pane,sill+1.76,.18,1.50,.20,0x9cb2af);
    }
    if(i===0||i===7){
      const a=canopy+.3,h=sill-.22-a;
      add(new T.BoxGeometry(.16,Math.hypot(6.8,h),.15)
        .rotateZ((i===0?1:-1)*Math.atan2(6.8,h))
        .translate(x+3.5,a+h/2,face-.17),0x9ca6a3);
    }
  }
  const merged=mergeGeometries(art)!;
  art.forEach(g=>g.dispose());
  return merged.rotateY(b.rot).translate(b.x,b.y,b.z);
}
