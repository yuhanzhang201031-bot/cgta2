import { Batch, seed, tau, tone, mix } from './mesh.js';

const cream=0xffedc3, trim=0xf9d290, timber=0x794431, shade=0x402e2c;
const blue=0x246a71, dark=0x153f4f, red=0xc6492b;
export const houseX=-7.5, houseZ=-3.5;
const front=5.6;

// A broad, two-pitch timber shell with an inset opening. Even at distance
// the breaks in the roof and the daylight lantern remain geometry.
export function hangar(parent,level,light) {
  const b=new Batch(), rand=seed(34), late=light==='dusk';
  const close=level===0, detail=level<2;
  const box=(...args)=>b.box(...args);
  const beam=(a,v,r,c)=>b.pole(a,v,r,c,r,4);
  const strip=(a,v,r,z,c)=>beam([...a,z],[...v,z],r,c);
  const outline=[[0,7.42],[4.97,6.36],[7.54,4.05]];
  for(const s of [-1,1]){
    box(7.06*s,2.13,0,.24,4.26,11.2,0xe6b56e);
    box(7.17*s,.27,0,.16,.54,11.2,timber);
    box(s*6.27,2.12,5.44,1.64,4.24,.32,trim);
    box(s*5.48,1.95,5.39,.21,3.9,.54,timber);
    for(const z of [-front,front]){
      const ridge=[0,7.42,z], shoulder=[s*4.97,6.36,z];
      b.quad([0,4,z],[s*7.45,4,z],shoulder,ridge,0xad5630,0xb46339,0xd87941,0xc85f37);
    }
    for(let j=0;j<2;j++){
      const [x0,y0]=outline[j],[x1,y1]=outline[j+1];
      const p=(t,z,offset=0)=>[s*(x0+(x1-x0)*t+offset*(j?.78:.22)),y0+(y1-y0)*t+offset,z];
      const slabs=detail?20:1;
      for(let i=0;i<slabs;i++){
        const z=-6+12*i/slabs,Z=-6+12*(i+1)/slabs;
        const c=tone(j?0xb83e25:0xd3542f,.86+.24*rand());
        b.quad(p(0,z),p(1,z),p(1,Z),p(0,Z),c,tone(c,.79),tone(c,.88),c);
        if(detail) beam(p(0,z,.02),p(1,z,.02),.031,0xe78253);
        if(close){
          for(let k=0;k<4;k++){
            const t=rand()*.88,w=.02+rand()*.08,v=z+.08+.41*rand();
            b.quad(p(t,v,.009),p(t+w,v,.009),p(t+w,v+.019,.009),p(t,v+.033,.009),tone(c,.62+.7*rand()));
          }
        }
      }
      for(const z of [-6,6]){
        beam(p(0,z),p(1,z),.155,cream);
        if(detail) beam(p(0,z-.03,.14),p(1,z-.03,.14),.05,red);
      }
      beam(p(1,-6),p(1,6),.075,j?shade:0xfa9162);
    }
    if(detail) {
      for(let i=0;i<44;i++){
        const z=-5.48+.25*i;
        box(7.195*s,2.24,z,.032,3.44,.225,tone(0xf9cb86,.72+.26*rand()));
      }
      for(let k=-2;k<=2;k++){
        const z=k*2.13;
        box(7.23*s,2.18,z,.07,1.81,1.85,timber);
        box(7.28*s,2.18,z,.055,1.66,1.71,dark);
        for(let iy=0;iy<3;iy++) for(let ix=0;ix<3;ix++){
          const x=7.32*s,y=1.66+iy*.52,q=z+(ix-1)*.54;
          const c=late?mix(0xd87435,0xffe6a1,.14+iy*.29+rand()*.12):mix(0x26424b,0xa0d6d2,.1+iy*.25+rand()*.15);
          b.quad([x,y-.23,q-.24],[x,y-.23,q+.24],[x,y+.23,q+.24],[x,y+.23,q-.24],tone(c,.55),tone(c,.72),c,c);
        }
        box(7.32*s,1.25,z,.24,.09,1.95,cream);
        box(7.32*s,3.12,z,.22,.1,1.95,cream);
      }
      for(let i=0;i<=5;i++) box(s*7.3,2.03,(i-2.5)*2.13,.14,4.05,.12,cream);
      box(7.24*s,3.88,0,.28,.22,11.65,timber);
      // Sun bleached tongue-and-groove boards in the loft.
      for(let i=0;i<33;i++){
        const x=.11+i*.22, y=x<4.97?7.42-1.06*x/4.97:6.36-2.31*(x-4.97)/2.57;
        if(y>4.2) box(s*x,(4.13+y)/2,5.62,.202,y-4.15,.035,tone(0xcf6740,.82+.22*rand()));
      }
      for(const z of [-5.52,5.52]){
        box(s*7.13,2.05,z,.32,4.1,.32,cream);
        box(s*7.13,.35,z,.38,.7,.38,timber);
      }
    } else {
      box(s*7.19,2.2,0,.09,1.56,10.5,late?0xffad4b:0x416576);
      for(let k=-2;k<=2;k++) box(s*7.26,2.11,k*2.16,.09,2.05,.13,cream);
      for(let k=0;k<3;k++) box(s*(1.85+k*1.2),5.13,5.67,1.01,.94,.09,late?0xffbf67:0x437682);
      strip([s*2.51,.22],[s*6.69,2.54],.13,5.976,0x98c6ac);
      box(s*4.58,2.6,5.98,4.43,.13,.09,0x9acab0);
    }
    // Sliding door leaves and an inset glazed band.
    box(s*4.58,1.97,5.79,4.43,3.94,.22,blue);
    box(s*4.58,3.05,5.92,4.15,.75,.04,0x1a4655);
    if(detail){
      for(let i=0;i<18;i++) box(s*(2.5+i*.243),1.32,5.913,.219,2.46,.026,tone(0x378990,.75+.33*rand()));
      for(let i=0;i<8;i++){
        const x=s*(2.78+i*.517);
        const c=mix(0x5b969e,0xafddd0,.5*rand());
        b.quad([x-.231,2.75,5.948],[x+.231,2.75,5.948],[x+.231,3.35,5.948],[x-.231,3.35,5.948],0x234651,0x385465,c,c);
      }
      for(const y of [.21,2.61,3.48,3.85]) box(s*4.58,y,5.976,4.43,.095,.082,0x9acab0);
      for(const x of [2.47,4.59,6.68]) box(s*x,1.98,5.983,.113,3.82,.083,0xbfe0c3);
      for(const m of [0,1]) strip([s*(2.52+2.1*m),.27],[s*(4.54+2.1*m),2.55],.092,5.951,0x8bc2ac);
      if(close){
        box(s*2.66,1.21,6.06,.057,.38,.11,shade);
        for(let y of [.3,2.57,3.76]) for(let x of [2.48,4.59,6.67]) b.oval(s*x,y,6.036,.034,.034,.02,timber,5,2);
      }
    }
  }
  box(0,2.02,-5.47,14.05,4.04,.24,0xcd8952);
  // A secondary elevation for the reverse orbit, with boarded bays,
  // a single painted garden door and a small ventilation louvre.
  box(0,.23,-5.66,14.21,.46,.13,timber);
  box(0,4.01,-5.74,14.81,.17,.32,cream);
  for(let i=-3;i<=3;i++) {
    const x=i*1.99;
    if(detail){
      for(let j=0;j<7;j++) box(x-.858+j*.286,2.22,-5.619,.267,3.47,.039,tone(0xebaa68,.82+rand()*.16));
    }
    if(i===2){
      box(x,1.29,-5.73,1.36,2.58,.13,dark);
      box(x,1.25,-5.82,1.16,2.47,.07,blue);
      if(detail){
        box(x,1.86,-5.88,.99,.85,.05,cream);
        box(x,1.86,-5.92,.86,.72,.04,late?0xf1a552:0x537b84);
        box(x+.42,1.21,-5.94,.088,.22,.09,trim);
      }
    } else {
      box(x,2.73,-5.7,1.54,1.25,.13,timber);
      box(x,2.73,-5.79,1.38,1.11,.08,late?0xf0a551:0x4b7784);
      if(detail){
        box(x,2.73,-5.85,1.39,.052,.064,cream);
        box(x,2.73,-5.85,.052,1.13,.069,cream);
        box(x,2.04,-5.81,1.68,.091,.27,cream);
      }
    }
    if(detail) box(x+.99,2.15,-5.73,.114,3.67,.2,trim);
  }
  if(detail){
    for(const s of [-1,1]){
      strip([s*.11,4.16],[s*4.95,6.14],.1,-5.72,trim);
      strip([s*4.95,6.14],[s*4.95,4.19],.103,-5.72,trim);
      strip([s*.11,4.16],[s*.11,7.26],.123,-5.72,trim);
    }
    box(0,5.72,-5.84,2.5,1.37,.09,cream);
    box(0,5.72,-5.93,2.26,1.12,.09,dark);
    for(let k=-2;k<=2;k++) box(0,5.72+k*.196,-6,2.24,.09,.06,blue);
  }
  box(0,.035,.1,14.4,.07,11.7,0x816d55);
  // Sunlight falls away behind the open doors.
  b.quad([-5.55,0,3],[5.55,0,3],[5.55,4.2,3],[-5.55,4.2,3],0x41382d,0x504239,0x151d29,0x141e2b);
  box(0,4.05,5.52,14.53,.26,1.25,timber);
  box(0,4.19,5.99,14.71,.14,.48,cream);
  if(detail) {
    for(let i=-2;i<=2;i++) box(i*1.56,1.99,3.1,.115,3.98,.14,0x392e2a);
    for(let i=-1;i<=1;i++) {
      box(i*1.56+.78,2.2,3.16,1.18,.79,.081,0x4d777a);
      box(i*1.56+.78,2.2,3.21,1.2,.052,.035,0x213439);
      box(i*1.56+.78,2.2,3.21,.049,.8,.035,0x213439);
    }
    for(const s of [-1,1]){
      for(let k=0;k<3;k++){
        const x=s*(1.85+k*1.2);
        box(x,5.13,5.69,1.18,1.08,.09,cream);
        box(x,5.13,5.751,1.051,.95,.05,dark);
        for(let u of [-1,1]) for(let v of [-1,1])
          box(x+u*.255,5.13+v*.23,5.786,.447,.402,.04,late?(v<0?0xf58e36:0xffdb91):(v<0?0x427e8a:0x98c7c8));
      }
      strip([s*4.93,4.35],[s*4.93,6.18],.116,5.757,cream);
      strip([s*4.93,4.35],[s*5.94,5.32],.09,5.76,cream);
    }
  }
  if(close){
    // Small wooden fruit cases just inside the door, against a band of light.
    for(const [x,y,z] of [[-1.96,.33,4.99],[-.94,.33,4.93],[-1.57,.87,4.91],[2.09,.33,4.22]]){
      box(x,y,z,.91,.48,.68,0x85502c);
      for(let j=-1;j<=1;j++) box(x,y+.165*j,z+.357,.93,.127,.035,0xc1854c);
      for(const s of [-1,1])box(x+s*.39,y,z+.39,.083,.55,.042,0xd39a5f);
      box(x,y+.15,z+.383,.24,.062,.017,0x53372a);
    }
    for(const x of [-1.7,1.65]){
      box(x,3.81,4.45,.025,.56,.025,shade);
      b.pole([x,3.46,4.45],[x,3.63,4.45],.212,blue,.072,9);
      b.oval(x,3.45,4.45,.112,.109,.111,late?0xffcc65:cream,7,4);
    }
    box(0,.083,5.78,4.84,.037,.37,0x9d7e57);
    for(let i=-7;i<=7;i++) box(i*.29,.077,4.61,.017,.01,1.86,0x47382d);
    for(let s of [-1,1]){
      box(s*6.99,2.42,5.89,.128,.28,.14,shade);
      box(s*6.99,2.58,5.99,.16,.256,.15,0xffc260);
      box(s*6.99,2.746,5.99,.25,.075,.24,dark);
    }
  }
  // Long glazed ridge lantern with a second eave.
  box(0,7.47,-.37,2.09,.97,6.3,timber);
  for(const s of [-1,1]){
    box(s*1.06,7.54,-.37,.05,.56,6.2,0x457983);
    if(detail)for(let i=0;i<=9;i++) box(s*1.1,7.56,-3.45+i*.685,.087,.69,.07,cream);
    b.quad([0,8.32,-3.85],[0,8.32,3.12],[1.41*s,7.96,3.12],[1.41*s,7.96,-3.85],0x983422);
    for(const z of [3.12,-3.85]) strip([0,8.32],[1.41*s,7.96],.103,z,cream);
    box(1.35*s,7.92,-.36,.123,.14,6.92,cream);
  }
  beam([0,7.42,-6],[0,7.42,6],.092,0xffad72);
  // The swallow and sun crest uses only original polygons.
  const spot=(r,i,z)=>[Math.sin(i*tau/32)*r,5.46+Math.cos(i*tau/32)*r,z];
  for(let i=0;i<32;i++) {
    b.tri([0,5.46,5.71],spot(1.065,i,5.71),spot(1.065,i+1,5.71),cream);
    b.tri([0,5.46,5.73],spot(.925,i,5.73),spot(.925,i+1,5.73),0xffb12e);
  }
  for(const s of [-1,1]) {
    b.tri([0,5.45,5.78],[s*.82,5.75,5.78],[s*.23,5.26,5.78],dark);
    b.tri([0,5.45,5.78],[s*.25,5.31,5.78],[0,5.08,5.78],dark);
    b.tri([0,5.39,5.78],[0,5.12,5.78],[s*.24,4.91,5.78],dark);
  }
  b.tri([-.09,5.4,5.78],[.16,5.62,5.78],[.11,5.32,5.78],dark);
  const shell=b.attach(parent,'f34 / Swallow Vale • timber hall');
  shell.position.set(houseX,0,houseZ);
}
