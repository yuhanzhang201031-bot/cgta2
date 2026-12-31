import { circle, rect, random } from './mesh.js';

const stone=0xc0b8a5,dark=0x34424b,white=0xe3ded0;

function bush(b,x,y,z,r,h,seed){
  const rng=random(seed+951), n=b.lod?5:7;
  const pal=[0x396142,0x507644,0x668a46,0x779a52,0x879c4f];
  const leaf=pal[Math.floor(rng()*4)];
  const ring=(radius,phase)=>circle(x,z,radius,radius*.94,n,phase).map(([a,c])=>[a+r*(rng()-.5)*.38,c+r*(rng()-.5)*.32]);
  const lower=ring(r*.9,0),upper=ring(r*.77,.4);
  b.loft('foliage',leaf,lower,upper,y-h*.23,y+h*.24,false);
  for(let j=0;j<n;j++){
    const a=upper[j],c=upper[(j+1)%n],d=lower[j],e=lower[(j+1)%n];
    b.tri('foliage',pal[2+Math.floor(rng()*3)],[x,y+h*.49,z],[c[0],y+h*.24,c[1]],[a[0],y+h*.24,a[1]]);
    b.tri('foliage',pal[0],[x,y-h*.49,z],[d[0],y-h*.23,d[1]],[e[0],y-h*.23,e[1]]);
  }
}
export function tree(b,x,z,y,h,seed){
  if(b.lod===2)return;
  b.box('stone',0x554b3a,x,y,z,h*.041,h*.63,h*.041);
  bush(b,x,y+h*.71,z,h*.28,h*.64,seed*7391);
  if(b.lod===0)for(let j=0;j<3;j++){
    const t=j*2.094+seed;
    const a=x+h*.194*Math.cos(t),c=z+h*.194*Math.sin(t);
    const v=y+h*(.58+.12*Math.cos(j*13+seed));
    b.beam('stone',0x534533,[x,y+h*.37,z],[a,v,c],h*.024);
    bush(b,a,v,c,h*.18,h*.47,seed*1709+j*337);
  }
}
export function planters(b,x,z,y,d,side) {
  b.box('stone',stone,x,y,z,3.7,.55,d);
  b.box('foliage',0x617947,x,y+.55,z,3.24,.46,d-.41);
  for(let i=-2;i<=2;i++)tree(b,x,z+i*d*.19,y+.63,3.14+Math.cos(i+z+side),Math.floor(x*i+z));
}
function lamp(b,x,z,s){
  b.box('alloy',dark,x,.22,z,.16,6,.16);
  b.beam('alloy',dark,[x,6.15,z],[x+s*1.27,6.63,z],.135);
  b.box('alloy',dark,x+s*1.52,6.54,z,.87,.15,.41);
  b.box('light',white,x+s*1.52,6.49,z,.77,.08,.35);
}
function bench(b,x,z){
  for(const s of [-1,1]) b.box('alloy',dark,x+s*1.12,.24,z,.1,.45,.59);
  for(let i=0;i<4;i++) b.box('stone',0x9e643e,x,.69,z+(i-1.5)*.163,2.88,.089,.145);
  for(let i=0;i<2;i++) b.box('stone',0xac754c,x,.95+i*.15,z-.34,2.88,.121,.08);
}
function parasol(b,x,z,i){
  b.box('alloy',dark,x,.22,z,.09,3.26,.09);
  b.extrude('stone',stone,circle(x,z,.86,.86,10),1.06,.09);
  const points=circle(x,z,2.4,2.4,10);
  for(let j=0;j<10;j++){
    const a=points[j],c=points[(j+1)%10];
    const col=j%2===0?white:i%2?0xb05836:0x427170;
    const v=[x,3.74,z],u=[a[0],3.1,a[1]],w=[c[0],3.1,c[1]];
    b.tri('stone',col,v,w,u);
    b.tri('stone',col,v,u,w);
    if(j%2===0){
      const xx=x+(a[0]-x)*.54,zz=z+(a[1]-z)*.54;
      b.box('alloy',dark,xx,.24,zz,.11,.5,.12);
      b.box('stone',0xb68555,xx,.74,zz,.48,.08,.49);
    }
  }
}
function paint(b,x,z,w,d,y,col){
  b.panel('paint',col,[x-w/2,y,z-d/2],[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],
    0,d*.1,0,w*.1);
}

export function streets(b) {
  b.box('stone',0x555d5e,0,-2.6,0,282,2.6,196);
  paint(b,0,0,282,196,.014,0x41474d);
  for(const x of [-92,0,92]) for(const z of [-45,45]){
    b.extrude('stone',0xd4cfc5,rect(x,z,78,76,4,b.lod===2?1:4),.025,.19);
    paint(b,x,z,75,73,.225,0xb7b3a6);
  }
  b.box('stone',0xa09b8e,0,.04,92,282,.19,12);
  b.box('stone',0x938f85,0,.04,-92,282,.19,12);
  for(const s of [-1,1])b.box('stone',0xb4ac9f,s*137,.045,0,8,.18,171);
  if(b.lod===2)return;
  for(const x of [-46,46]){
    for(const s of [-1,1]){
      for(let j=0;j<11;j++)paint(b,x,s*(13+j*6.8),.17,3.26,.037,0xeecc80);
      for(let i=-5;i<=5;i++){
        paint(b,x+i*1.05,s*9.1,.47,3,.045,white);
        paint(b,x+s*9.1,i*1.04,3,.47,.045,white);
      }
      paint(b,x+s*3.15,s*45,.125,70,.035,white);
      paint(b,x+s*5.95,s*45,.15,72,.035,white);
      for(let j=-3;j<=3;j++){
        if(j===0)continue;
        lamp(b,x+s*8.4,25*j,-s);
      }
    }
  }
  for(let i=-22;i<=22;i++){
    const x=i*5.7;
    if(Math.abs(Math.abs(x)-46)<12)continue;
    paint(b,x,0,3,.16,.04,0xffce7b);
    for(const s of [-1,1])paint(b,x,s*4.9,5.7,.13,.04,white);
  }
  for(const x of [-92,0,92]){
    for(let i=-3;i<=3;i++){
      const a=x+i*10.25;
      for(const z of [-10,10,79,-79]){
        if(i%3===0&&z===-79)continue;
        b.box('stone',stone,a,.23,z,3.27,.31,3.27);
        b.box('foliage',0x526536,a,.54,z,2.9,.17,2.9);
        tree(b,a,z,.62,6.26+Math.cos(i+x+z),i*279+z+x);
      }
      if(b.lod===0){
        if(i%2===0)bench(b,a+2.9,78);
        if(x===0&&i!==0)parasol(b,a*1.04,54+Math.abs(i)*4.5,i);
        for(const s of [-1,1])paint(b,a,s*45,.046,69,.234,0x9d998e);
      }
    }
  }
  if(b.lod!==0)return;
  for(const x of [-46,46]) for(const s of [-1,1]){
    const a=x+s*10.45;
    for(let j=0;j<8;j++){
      const z=(j<4?-1:1)*(18.5+j%4*17.1);
      b.box('stone',stone,a,.23,z,1.63,.44,9);
      b.box('foliage',0x546740,a,.67,z,1.48,.56,8.75);
      tree(b,a,z,.73,5.4+Math.sin(j*13.4+x),j*753+x*s);
      for(let i=-3;i<=3;i++)bush(b,a,1.26,z+i*1.15,.79,1,j*31+i*763);
    }
  }
  for(const s of [-1,1]){
    for(let j=-22;j<=22;j++){
      const x=j*6;
      b.box('alloy',dark,x,.23,s*96,.13,1.13,.13);
      if(j%3===0){
        bench(b,x,91);
        lamp(b,x+2,88,s);
        tree(b,x-2.7,89,.23,5.84+Math.cos(x),j*532);
      }
    }
    for(const y of [.69,1.31])b.box('alloy',dark,0,y,s*96,264,.087,.092);
    for(let i=-4;i<=4;i++)paint(b,0,92*s+i,278,.049,.24,0x767363);
    for(let i=-12;i<=12;i++){
      b.box('stone',0x777b74,i*11,-2.53,s*98.03,.72,2.6,.33);
      b.box('alloy',0x383f41,i*11,-1.72,s*98.3,.55,1.46,.39);
    }
  }
}

