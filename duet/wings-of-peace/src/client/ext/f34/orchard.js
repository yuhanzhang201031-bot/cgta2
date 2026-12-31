import * as T from 'three';
import { Batch, seed, tone, tau, mix } from './mesh.js';
import { cerca_madeira, arbustos } from './garden.js';

// CC0 garden pieces share the local palette and draw call. Transform
// expanded face vertices instead of loading an external asset at runtime.
function gardenPart(b,data,x,y,z,s,angle,palette) {
  const C=Math.cos(angle)*s*.0001, S=Math.sin(angle)*s*.0001;
  data.forEach(([points,idx],k)=>{
    const vertices=[];
    for(let i=0;i<points.length;i+=3){
      const a=points[i],v=points[i+1],d=points[i+2];
      vertices.push([x+C*a-S*d,y+v*s*.0001,z+S*a+C*d]);
    }
    for(let j=0;j<idx.length;j+=3){
      b.tri(vertices[idx[j]],vertices[idx[j+1]],vertices[idx[j+2]],palette[k]);
    }
  });
}
export function orchard(parent,level) {
  const near=level===0, mid=level<2;
  const b=new Batch(), contact=new Batch();
  function shade(x,z,s){
    const p=a=>[x+Math.cos(a)*s,.013,z+Math.sin(a)*s*.9];
    for(let i=0;i<10;i++){
      contact.tri([x,.013,z],p(i*tau/10),p((i+1)*tau/10),0x857260,0xffffff,0xffffff);
    }
  }
  let rand=seed(664);
  // Narrow groups of Lombardy poplars, warm at the tips.
  function tree(x,z,h,w,kind,key){
    shade(x,z,w*1.4);
    const r=seed(key),lean=(r()-.5)*.7;
    const c=[0x628334,0x8b982d,0x427044,0x467051][kind];
    b.pole([x,-.04,z],[x+lean,h*.65,z],h*.027,0x75553b,h*.013,5);
    const layers=near?6:mid?3:1;
    for(let i=0;i<layers;i++){
      const t=i/layers;
      const radius=w*(1-.57*t);
      const shade=mix(c,0xbfc64c,t*.55);
      const a=x+lean*t+.16*Math.sin(17*t), d=z+.22*Math.sin(7*t);
      if(mid){
        b.oval(a,h*(.37+.56*t),d,radius,h*(.26-.11*t),radius*.88,shade,near?7:5,near?4:3,.13);
        if(near)for(let k=0;k<3;k++){
          const q=tau*k/3+5*t,s=radius*(.38+r()*.24);
          b.oval(a+Math.sin(q)*radius*.77,h*(.345+.59*t)+r()*.45,d+Math.cos(q)*radius*.77,s,s*1.45,s,tone(shade,.78+.4*r()),5,3,.08);
        }
      } else b.oval(x,h*.58,z,w,h*.46,w,c,6,4,lean);
    }
  }
  const trees=[[-17,1,9,1.6],[-18,-1.4,12,1.65],[-20,3,7,1.5],
    [-2.1,-11,10,1.32],[.1,-13,12,1.59],[1.2,-10.2,7,1.04],
    [-1,-17.4,8.3,1.3],[-10,-14,9,1.64],[-16,-14,12.4,1.91],
    [18.1,-5.5,8.5,1.55],[20.2,-8,11,1.7],[22,-6,7,1.5],
    [20.3,10,9,1.85],[-21,15,10,1.98],[-23,19,7,1.74],[-25,15,9,2]];
  trees.forEach(([x,z,h,w],k)=>tree(x,z,h,w,k%4,k+70));
  for(let j=0;j<105;j++) {
    const a=rand()*tau, r=36+rand()*21, x=r*Math.sin(a),z=r*Math.cos(a);
    if(x>1.6&&x<15.8) continue;
    const size=1.55+rand()*1.86,h=(1.11+rand()*.91)*size;
    const c=mix(0x375c45,0x8f9d51,rand());
    shade(x,z,size*1.46);
    b.oval(x,h*.35,z,size,h*.68,size,c,mid?7:6,mid?4:3,.27);
    if(mid) {
      b.oval(x+size*.79,h*.22,z,size*.71,h*.49,size*.68,tone(c,1.12),6,3);
      b.oval(x-size*.59,h*.19,z+size*.4,size*.87,h*.53,size*.79,tone(c,.85),6,3);
    }
  }
  // Only short fragments around the wild flower garden.
  if(mid){
    for(const [x,z,v] of [[-.85,6.6,.47],[-5.7,5.99,-.19],[-13.6,4.48,-.17],[-17.9,5.5,-.32],[1.62,-7,1.46]]){
      gardenPart(b,cerca_madeira,x,0,z,2.48,v,[0x885b38,0xedbb78]);
    }
    for(const [x,z,s] of [[-13,4.7,2.7],[-14.5,4.9,2],[-12.3,4.9,1.48],[-1,7,2.08],[-1.96,6.65,2.62],[-.6,7.46,1.74],[-4.8,6.6,2.31],[-.2,-2.9,2.39],[.46,-1.54,2.23],[.26,.08,1.55],[.2,-6.5,2.58],[.17,-7.67,2.67],[-15.1,1,2.85]]){
      shade(x,z,s*.48);
      gardenPart(b,arbustos,x,0,z,s,rand()*tau,[0x8da534,0x436531,0x687d25,0xf05243,0xffd252]);
    }
  }
  // Hay rounds and rings of straw beside the meadow.
  for(const [x,z,h] of [[-17,8,.83],[-15.33,8.23,.88],[-16.24,8.1,.79],[16.5,-8,1],[17.15,-10,1.1],[-3,-22,.81],[.4,-24,1]]){
    const y=x===-16.24?2.19:h;
    shade(x,z,1.68);
    b.pole([x,y,z-1],[x,y,z+.71],h,0xda9335,h,mid?14:7);
    if(mid) for(const v of [-.65,.35]) b.pole([x,y,z+v],[x,y,z+v+.05],h*1.016,0x897139,h*1.016,14);
    if(near)for(let k=0;k<4;k++){
      const p=(i,r)=>[x+Math.cos(i*tau/14)*r*h,y+Math.sin(i*tau/14)*r*h,z+.718];
      for(let i=0;i<14;i++) b.quad(p(i,.18+k*.2),p(i+1,.18+k*.2),p(i+1,.24+k*.2),p(i,.24+k*.2),0xf8c359);
    }
  }
  // A sagging string of festival pennants pinned to the corner of the hall.
  if(mid){
    const point=t=>[-.33+t*2.48,3.82-1.07*Math.sin(t*3.11)-.73*t,2.16-t*7.87];
    b.pole([2.15,0,-5.71],[2.15,3.26,-5.71],.052,0x613824,.042);
    for(let i=0;i<14;i++){
      const l=point(i/14),r=point((i+1)/14),v=point((i+.48)/14);
      b.pole(l,r,.015,0x59403b,.015,3);
      v[1]-=.47; v[0]+=.22+rand()*.19; v[2]+=.16;
      b.tri(l,point((i+.82)/14),v,[0xe75136,0xffe9c3,0xf8af22,0x2b8e93][i%4]);
    }
  }
  const darken=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,
    blending:T.MultiplyBlending,premultipliedAlpha:true,depthWrite:false,fog:false});
  darken.forceSinglePass=true;
  contact.attach(parent,'f34 / tree and hay shade',darken,false);
  b.attach(parent,'f34 / poplars, hay and cottage garden');
  if(!mid) return;
  const grass=new Batch();
  rand=seed(5737);
  const leaves=[0x8c9e2e,0xb5b938,0x9ba434,0xc4ae3a,0xdab444,0x71912f];
  function tuft(x,z,h,n){
    for(let k=0;k<n;k++){
      const q=rand()*tau, u=Math.cos(q),v=Math.sin(q),w=.019+rand()*.038;
      const a=x+rand()*.22,d=z+rand()*.21,y=h*(.47+rand()*.74);
      const col=leaves[Math.floor(rand()*leaves.length)];
      grass.tri([a-u*w,-.02,d-v*w],[a+u*w,-.02,d+v*w],[a+.38*y+v*y*.33,y,d-u*y*.33],tone(col,.49),tone(col,.62),tone(col,1.32));
    }
  }
  function bloom(x,z,h){
    const y=h*(.78+.54*rand()), a=.34*y;
    const c=[0xf9f1bb,0xe7391b,0xffbf1a,0xffffff,0xce3015][Math.floor(rand()*5)];
    grass.tri([x-.017,0,z],[x+.014,0,z],[x+a,y,z],0x5e7823);
    const w=.042+rand()*.051;
    const p=(i,r)=>[x+a+w*r*Math.sin(i*tau/6),y+w*r*(.51-.51*Math.cos(i*tau/6)),z+w*r*Math.cos(i*tau/6)];
    for(let i=0;i<6;i++) grass.tri([x+a,y,z],p(i,.92),p(i+1,1.15),c,c,tone(c,1.1));
    grass.tri(p(0,.42),p(2,.41),p(4,.46),c===0xffffff?0xfdbb1c:0x60261f);
  }
  for(let i=0;i<(near?5500:1320);i++){
    const side=rand()<.66?-1:1;
    const z=rand()*46-23;
    const x=8.7+side*(5.24+rand()**1.7*5.2+.14*Math.sin(z*1.7));
    if(z>1.4+rand()*.6&&z<5.8+rand()*.93&&side<0) continue;
    if(x<-.47&&z<2.2&&z>-9.2) continue;
    tuft(x,z,.17+rand()*.36,near?4:2);
  }
  for(let i=0;i<(near?2600:620);i++){
    const x=-19+rand()*21,z=5.9+rand()*10;
    tuft(x,z,.12+rand()*.31,near?4:2);
  }
  for(const [X,Z,rx,rz] of [[1.1,8,1.66,1.6],[-4.5,7,2.92,1.32],[-13.3,5,2.7,1.64],[1.92,-1.4,1.02,1.82],[1.5,-8.6,1.03,1.22],[14.9,4.9,.81,4.7],[2,14,1,1.8],[-9.5,10,2.5,1.86],[14.94,13,.89,2.7]]) {
    for(let i=0;i<(near?110:17);i++){
      const a=rand()*tau,s=Math.sqrt(rand());
      bloom(X+Math.sin(a)*s*rx,Z+Math.cos(a)*s*rz,.22+rand()*.36);
    }
  }
  grass.attach(parent,'f34 / wildflowers and verge',null,false);
}
