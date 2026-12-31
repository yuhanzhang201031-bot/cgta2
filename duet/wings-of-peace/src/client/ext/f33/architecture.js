import { TAU, circle, rect } from './mesh.js';
import { tree, planters } from './street.js';

const ivory=0xe9e5d8,bronze=0xc49562,slate=0x36434d, silver=0xbac9c7;
const podiums=[
  [-92,-48,64,59,8.8], [0,-48,65,57,11], [92,-48,61,59,8],
  [-92,46,65,54,7.3], [92,46,65,53,9.5],
];

// The kit's recessed surfaces form the rear wings and the two staggered
// commercial volumes. Only their simplified massing is needed beyond LOD0.
const wings=[
  ['E',-19,-58,11,22,163,22,Math.PI],['E',19,-58,11,21,128,21,Math.PI],
  ['C',80,38,9.5,23,86,26,0], ['C',104,53,9.5,24,59,25,Math.PI],
];
function commercial(b,original) {
  for(const [id,x,z,y,w,h,d,rot] of wings){
    if(original||b.lod===0) b.kenney(id,x,z,original?.24:y,w,h,d,rot,original);
    else {
      b.box('glass',0x99afb7,x,y,z,w*.94,h*.97,d*.93);
      b.box('stone',silver,x,y+h*.97,z,w*.8,h*.03,d*.8);
      if(b.lod===1) for(const s of [-1,1])for(const t of [-1,1])
        b.box('stone',ivory,x+s*w*.453,y,z+t*d*.45,1.3,h,1.2);
    }
    if(!original && b.lod!==2){
      // Secondary curtain walls on the large plain side panels of the kit.
      const depth=id==='E'?d*.57:d*.54;
      for(const sign of [-1,1]){
        const face=x+sign*(w*.5+.14);
        b.box('glass',0x93aab8,face,y+2.3,z,.46,h-5.7,depth);
        for(let i=-3;i<=3;i++){
          b.box('alloy',i%3?slate:bronze,face+sign*.26,y+2.3,z+i*depth/6,.22,h-5.7,.23);
        }
        for(let j=1;j<5;j++)b.box('stone',silver,face,y+h*j/5,z,.94,.42,depth+.62);
      }
      if(id==='E'){
        for(const side of [-1,1]){
          b.box('alloy',bronze,x+side*9.35,y+4,z-10.98,.47,h-6,.54);
        }
      }
    }
  }
}
function base(b,x,z,w,d,h) {
  const n=b.lod===2?1:4;
  b.extrude('shop',0xa5b5b3,rect(x,z,w-2,d-2,5,n),.21,h-.47);
  b.extrude('stone',ivory,rect(x,z,w,d,5,n),h-.72,.72);
  if(b.lod===2)return;
  b.extrude('alloy',slate,rect(x,z,w+.3,d+.3,5,n),h-.94,.23);
  b.extrude('alloy',bronze,rect(x,z,w+.4,d+.4,5,n),4.18,.32);
  const count=Math.floor((w-11)/5.5), span=(w-11)/count;
  for(const sign of [-1,1]){
    const edge=z+sign*(d/2-.85);
    b.box('alloy',slate,x,3.84,edge+sign*1.12,w-10,.32,3.8);
    for(let j=0;j<=count;j++){
      const a=x+(j-count/2)*span;
      b.box('stone',0xd0c6b3,a,.21,edge,.44,h-.93,.86);
      if(j===count||b.lod===1)continue;
      const xx=a+span/2;
      const accent=[0x863f31,0x3c645f,0xb99365,0x496370][Math.abs(Math.floor(x+z)+j)%4];
      b.box('alloy',accent,xx,3.18,edge+sign*1.24,span-.31,.44,2.8);
      b.box('light',0xffdfae,xx,3.14,edge+sign*2.54,span-.48,.06,.1);
      for(const side of [-1,1]){
        b.box('alloy',bronze,xx+side*.88,.21,edge,.08,3,.28);
        b.box('alloy',silver,xx+side*.14,1.2,edge+sign*.18,.04,.49,.06);
      }
    }
    for(let j=-3;j<=3;j++) b.box('stone',silver,x+sign*(w/2-.8),.22,z+j*6,.6,h-.94,.39);
  }
}
function roof(b,x,z,y,w,d) {
  if(b.lod===2)return;
  b.box('alloy',slate,x,y,z,w,1.65,d);
  b.box('stone',silver,x,y+1.65,z,w+.36,.29,d+.36);
  if(b.lod)return;
  for(const s of [-1,1])for(let i=-1;i<=1;i++){
    const a=x+i*w*.285,t=z+s*d*.24;
    b.extrude('alloy',0x707e83,circle(a,t,d*.18,d*.18,10),y+1.94,.13);
    b.extrude('stone',slate,circle(a,t,d*.145,d*.145,10),y+2.07,.03);
  }
}

// Twin harbour gate with continuous curved corners, raked crowns and a
// planted, open-air ribbon across the gap. No accessible interior.
function gate(b){
  const n=[6,3,1][b.lod], fins=[11,5,0][b.lod];
  for(const s of [-1,1]){
    const x=s*19,z=-39,h=s===-1?185:150;
    const ring=(ex=0)=>rect(x,z,25+ex,29+ex,7+ex/2,n);
    b.loft('glass',0x88bbce,ring(),ring(),11,h,true,3.68,s*.31);
    const end=h+9;
    // The rim climbs to one side, leaving an asymmetric crown against the sky.
    const rim=ring(.9), edge=([xx,zz])=>[xx,end+s*(xx-x)*.53,zz];
    for(let i=0;i<rim.length;i++){
      const p=rim[i],q=rim[(i+1)%rim.length];
      b.panel('glass',0x688d9f,[p[0],h,p[1]],edge(p),edge(q),[q[0],h,q[1]],.38,.38+Math.hypot(q[0]-p[0],q[1]-p[1])/48,.33,.54);
      if(b.lod!==2)b.beam('alloy',bronze,edge(p),edge(q),.49,.7);
      if(i>0&&i<rim.length-1) b.tri('alloy',slate,edge(rim[0]),edge(q),edge(p));
    }
    for(const y of [h*.29,h*.53,h*.82,h-.75]){
      b.extrude('alloy',slate,ring(.85),y-1.26,1.45);
      b.extrude('alloy',bronze,ring(1.15),y,.41);
    }
    for(let i=0;i<fins;i++){
      const a=x+(i/(fins-1)-.5)*10.9;
      b.box('alloy',i%5===0?bronze:silver,a,11,z+14.6,i%5===0?.34:.12,end+s*(a-x)*.53-11,.61);
    }
    for(const sign of [-1,1]){
      const a=x+sign*12.53;
      b.box('alloy',bronze,a,11,z-1,.64,h-11,2.3);
      if(b.lod!==2){
        for(let j=-2;j<=2;j++)b.box('alloy',silver,a,11,z+j*3.45,.32,h-11,.23);
        b.box('light',0xffdeb3,a+sign*.33,11,z-.87,.09,h-11,.17);
      }
    }
    if(b.lod===0){
      for(let i=0;i<4;i++)for(let j=1;j<6;j++){
        const [a,c]=rim[i*7+j];
        b.box('alloy',silver,a,11,c,.2,edge([a,c])[1]-11,.2);
      }
    }
  }
  b.box('glass',0x91afbd,0,107,-39,16,8.3,12);
  for(const y of [106.4,115.3]){
    b.extrude('alloy',bronze,rect(0,-39,19,15,3,n),y,.87);
    b.box('light',ivory,0,y+.4,-31.43,14,.13,.1);
  }
  if(b.lod===2)return;
  for(const side of [-1,1]){
    const z=-39+side*6.32;
    for(let i=0;i<4;i++) b.beam('alloy',ivory,[-7+i*3.5,i%2?115.4:107,z],[-3.5+i*3.5,i%2?107:115.4,z],.42);
    b.box('alloy',slate,0,116.17,z,14,1.03,.22);
    for(let i=-1;i<=1;i++) tree(b,i*3.7,z-side*2.1,116.17,2.75+i*.18,20+i);
  }
}

// Double-curved glazed drum with a continuous diamond sun screen.
function lantern(b){
  const x=92,z=-48, n=[40,20,10][b.lod], h=148;
  const at=(v,pad=0)=>{
    const r=15.2+6*Math.sin(v*Math.PI)-3*v*v+pad;
    return circle(x,z,r,r*.89,n);
  };
  const steps=b.lod===2?5:10;
  for(let i=0;i<steps;i++){
    const a=i/steps,c=(i+1)/steps;
    b.loft('glass',0x83bdb8,at(a),at(c),8+a*h,8+c*h,false,3.7);
  }
  for(const t of [0,.5,1]){
    b.extrude('alloy',bronze,at(t,.6),8+t*h-.61,1.06);
    if(b.lod!==2)b.extrude('alloy',slate,at(t,.4),8+t*h-1.39,.78);
  }
  b.extrude('alloy',slate,circle(x,z,10,8.9,n),156.45,3);
  roof(b,x,z,159.45,9,6);
  if(b.lod===2)return;
  const divs=10;
  for(let k=0;k<10;k++){
    for(let j=0;j<divs;j++){
      const pt=(row,i)=>{
        const index=Math.round((i+row*.5)*n/divs+n)%n;
        const p=at(row/10,1.05)[index];
        return [p[0],8+h*row/10,p[1]];
      };
      const a=pt(k,j);
      for(const step of [0,-1])b.beam('alloy',step===0?0xe6bb82:0xc7ad8c,a,pt(k+1,j+step),.43,.51);
      if(!b.lod)b.box('alloy',ivory,a[0],a[1]-.41,a[2],.84,.86,.84);
    }
  }
}

function clover(b) {
  // Three rounded lobes set around a common spine, each terminating independently.
  const n=[32,16,10][b.lod];
  b.extrude('glass',0x648490,circle(-92,-48,9,9,n),8.8,111);
  for(let i=0;i<3;i++){
    const t=TAU*i/3+.29,x=-92+13*Math.cos(t),z=-48+13*Math.sin(t),h=[124,98,143][i];
    b.extrude('glass',0xb8a998,circle(x,z,11.2,11.2,n),8.8,h-8.8);
    if(b.lod!==2){
      const count=b.lod===0?24:12;
      for(let j=0;j<count;j++){
        const a=j*TAU/count;
        b.box('stone',0xe4ceb0,x+11.26*Math.sin(a),8.8,z+11.26*Math.cos(a),.31,h-8.8,.31);
      }
      for(let y=19;y<h-2;y+=b.lod?22.2:11.1)b.extrude('alloy',bronze,circle(x,z,11.63,11.63,n),y,.37);
    }
    b.extrude('stone',ivory,circle(x,z,11.64,11.64,n),h-.85,.88);
    b.extrude('alloy',slate,circle(x,z,9.3,9.3,n),h+.03,2.8);
    roof(b,x,z,h+2.83,8,5);
  }
}

function crescent(b) {
  // Join inner and outer arcs explicitly to leave the courtyard open.
  const n=[28,16,8][b.lod];
  const strip=(mat,color,r1,r2,y,h)=>{
    const pt=(i,r,height)=>{
      const a=(i/n-.5)*2.66;
      return [-92+Math.sin(a)*r,height,61-Math.cos(a)*r];
    };
    let u=0;
    for(let i=0;i<n;i++){
      const v=u+r2*2.66/n/48;
      const a=pt(i,r2,y),c=pt(i+1,r2,y),d=pt(i,r1,y),e=pt(i+1,r1,y);
      const A=pt(i,r2,y+h),C=pt(i+1,r2,y+h),D=pt(i,r1,y+h),E=pt(i+1,r1,y+h);
      b.panel(mat,color,a,A,C,c,u,v,y/43.8,(y+h)/43.8);
      b.panel(mat,color,e,E,D,d,u,v,y/43.8,(y+h)/43.8);
      b.panel(mat,color,A,D,E,C);
      b.panel(mat,color,a,c,e,d);
      if(i===0)b.panel(mat,color,d,D,A,a,0,.29,y/43.8,(y+h)/43.8);
      if(i===n-1)b.panel(mat,color,c,C,E,e,0,.29,y/43.8,(y+h)/43.8);
      u=v;
    }
  };
  strip('glass',0x7b9ba6,14,28,7.3,73);
  for(let i=0;i<=20;i+=b.lod===0?1:b.lod===1?2:5){
    const y=7.3+i*3.65;
    strip('stone',ivory,12.5,29.5,y,.36);
    if(!b.lod&&i<20){
      strip('alloy',0x729294,12.56,12.66,y+.36,.79);
      strip('alloy',0x729294,29.34,29.45,y+.36,.79);
    }
  }
  roof(b,-92,40,80.66,12,5);
  if(!b.lod) for(let j=0;j<=18;j++){
    const a=(j/18-.5)*2.66;
    const r=j%2?28.22:13.9;
    b.box('alloy',bronze,-92+Math.sin(a)*r,7.3,61-Math.cos(a)*r,.34,73,.35);
  }
}

function bookends(b){
  for(const [x,z,w,d,h,s] of [[80,51,23,10,89,1],[104,40,24,10,62,-1]]){
    b.extrude('glass',0xaebbc1,rect(x,z,w,d,3,b.lod?1:4),9.5,h-9.5);
    b.extrude('stone',ivory,rect(x,z,w+1,d+1,3,2),h,1);
    if(b.lod===2)continue;
    for(let i=-5;i<=5;i++) {
      const delta=(3+3*Math.cos(i*.62))*s;
      b.box('alloy',0xc78b60,x+i*1.74,9.5,z+s*5,.41,h-9.5+Math.abs(delta),1.34);
    }
    for(let i=1;i<5;i++)b.box('alloy',ivory,x,9.5+i*(h-9.5)/5,z,w+.85,.58,d+2);
  }
}

function court(b){
  const n=b.lod===2?2:6;
  const p=(w,d)=>rect(0,40,w,d,d*.45,n);
  b.extrude('shop',0xb5b3ac,p(46,25),.21,9.75);
  for(const y of [4.4,9.94])b.extrude('stone',ivory,p(51,30),y,.7);
  b.extrude('foliage',0x657941,p(47,26),10.64,.19);
  b.extrude('alloy',slate,p(25,10),10.83,1.22);
  b.extrude('glass',0x87b8bf,p(24,9),12.05,.4);
  if(b.lod===2)return;
  for(let i=-4;i<=4;i++)for(const s of [-1,1]){
    b.box('alloy',bronze,i*3,.21,40+s*12.8,.3,9.78,.67);
    if(i%2===0)tree(b,i*3.8,40+s*8.8,10.83,3+Math.sin(i),i+6);
  }
  if(b.lod===0){
    for(const s of [-1,1]){
      const front=40+s*13;
      b.box('alloy',slate,0,3.11,front,17,1.22,.34);
      b.box('alloy',bronze,0,3,front+s*.99,17.5,.13,2.45);
      for(let j=-8;j<=8;j++)b.box('alloy',bronze,j*.93,.24,front,.073,2.82,.36);
      for(let j=-6;j<=6;j++) b.box('alloy',ivory,j*1.61,5.14,front,.073,4.8,.28);
      for(const k of [-1,1])b.box('light',ivory,k*6.6,3.63,front+s*.19,2.68,.082,.08);
    }
    // Custom geometric wordmark on the civic pavilion.
    const letters=[
      [[0,1,.5,.52],[1,1,.5,.52],[.5,.52,.5,0]],
      [[0,0,.5,1],[.5,1,1,0],[.24,.42,.76,.42]],
      [[0,.12,.14,0],[.14,0,.86,0],[.86,0,1,.12],[1,.12,1,.88],[1,.88,.86,1],[.86,1,.14,1],[.14,1,0,.88],[0,.88,0,.12]],
      [[0,1,.22,0],[.22,0,.5,.59],[.5,.59,.78,0],[.78,0,1,1]],
      null,[[0,0,0,1],[0,1,1,0],[1,0,1,1]]
    ];
    letters[4]=letters[1];
    letters.forEach((strokes,i)=>{
      const x=-3.37+i*1.14+(i>2?.45:0);
      for(const [a,c,d,e] of strokes)b.beam('light',ivory,[x+a*.71,3.35+c*.69,53.26],[x+d*.71,3.35+e*.69,53.26],.064);
    });
    for(const s of [-1,1]){
      const x=s*21;
      for(const t of [-1,1])b.box('alloy',bronze,x+1.16*t,.27,56,.17,3.18,.17);
      for(let j=-8;j<=8;j++)b.box('alloy',0xa27245,x+j*.42,3.45,55,.19,.29,4.6);
      b.box('stone',ivory,x,.23,56,6.2,.46,1);
      b.box('foliage',0x6f8449,x,.69,56,6,.75,.83);
    }
  }
  // Sculptural loop on a shallow reflecting pool in the forecourt.
  b.extrude('stone',ivory,circle(0,66,10,6,32),.21,.43);
  b.extrude('alloy',0x479b9e,circle(0,66,9.4,5.4,32),.64,.09);
  const segments=b.lod?32:96;
  const knot=(i,j)=>{
    const t=i*TAU/segments, u=j*TAU/8;
    const fat=.37+.16*Math.sin(t*3);
    return [(4+fat*Math.cos(u))*Math.sin(t),5.5+(4.95+fat*Math.cos(u))*Math.cos(t),
      66+1.42*Math.sin(t*2)+.65*Math.sin(u)];
  };
  for(let j=0;j<8;j++)for(let i=0;i<segments;i++)
    b.panel('alloy',0xff9349,knot(i,j),knot(i,j+1),knot(i+1,j+1),knot(i+1,j));
}

export function architecture(b,original=false){
  commercial(b,original);
  if(original)return;
  for(const args of podiums)base(b,...args);
  gate(b);
  lantern(b);
  clover(b);
  crescent(b);
  bookends(b);
  court(b);
  if(b.lod!==2)for(const [x,z,w,d,h] of podiums){
    for(const side of [-1,1]) planters(b,x+side*(w/2-3.5),z,h,d*.69,side);
  }
}

