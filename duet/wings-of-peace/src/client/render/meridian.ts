// Fictional expedition deck architecture. No game systems are attached to this geometry.
// Long-range geometry stays in p; trim and lamp housings drop out at distance via dp.
import * as T from 'three';
import { box, cylY, MAT, sphere, tr } from './kit';
import { block, type Ctx } from './models_bb';
import { rod } from './airkit';
import { Brushwork } from './studioBrush';
import { dockTrimMetal } from './boatyard';

export function expeditionDeck(c: Ctx, aft: number, front: number, top: number, amber: T.Material) {
  const { p, dp, camo, def } = c;
  const z = (aft + front) / 2, length = front - aft;
  const span = Math.min(...[aft, z, front].map(pos => c.hb(pos, c.dy(pos)))) - 1.25;
  const beam = Math.min(span, 8.5);
  const v = (x: number, y: number, t: number) => new T.Vector3(x, top + y, z + t);
  function plate(x: number, y: number, t: number, w: number, h: number, d: number, m: T.Material, detail = false) {
    (detail ? dp : p).add(m, tr(box(w, h, d), x, top + y, z + t));
  }
  function shell(x: number, y: number, t: number, w: number, h: number, d: number, m: T.Material, k = .04) {
    const cut = Math.min(w,d)*.19;
    p.add(m, tr(block(w, d, h, cut, cut, k), x, top + y, z + t));
  }
  function gallery(x: number, y: number, t: number, w: number, d: number) {
    shell(x,y,t,w,.48,d,camo);
    shell(x,y+.48,t,w-.38,1.63,d-.38,MAT.lens(),-.07);
    shell(x,y+2.11,t,w+.23,.35,d+.23,MAT.white());
    for (const side of [-1,1]) {
      for (let j = -2; j <= 2; ++j) plate(x+side*(w/2-.09),y+1.26,t+j*d*.135,.19,1.67,.13,camo,true);
      for (let j = -2; j <= 2; ++j) plate(x+j*w*.135,y+1.26,t+side*(d/2-.09),.13,1.67,.19,camo,true);
    }
  }
  // Fictional sealed panel arrays. Recessed insets, painted edges, identification strips.
  for (const side of [-1,1]) {
    const x = side*beam*.52, t = -length*.305;
    shell(x,0,t,3.95,.56,5.2,MAT.dark());
    for (const i of [-1,0,1]) for (const j of [-1.5,-.5,.5,1.5]) {
      const a = x+i*1.16, b = t+j*1.16;
      plate(a,.61,b,1.04,.17,1.04,camo);
      plate(a,.707,b,.83,.036,.83,MAT.steel(),true);
      plate(a,.747,b-.29,.52,.043,.11,amber,true);
    }
    for (const i of [-1,1]) plate(x+i*1.89,.31,t,.095,.19,4.4,amber,true);
    for (let i=0; i<14; ++i) {
      const u = (i/13-.5)*(length-1.6), a = side*beam;
      plate(a,.5,u,.07,1,.07,MAT.steel(),true);
      if (i%3===0) plate(a,1.06,u,.22,.12,.22,MAT.glow(),true);
    }
    for (const y of [.44,.95]) plate(side*beam,y,0,.08,.08,length-1.6,MAT.steel(),true);
    for (let i=0; i<6; ++i) plate(side*beam*.92,.042,-length*.43+i*.96,.21,.05,.56,amber,true);
  }
  const t = length*.16;
  if(def.id==='sh_auriga'){
    // A glass observation sphere with a twin-ring arch and two walkways.
    c.root.userData.science='amber-gallery';
    const ring=Math.min(beam*.781,5.12);
    const gY=ring+1.27;
    for(const k of [-1,1]){
      const a=t+k*2.91;
      p.add(amber,new T.TorusGeometry(ring,.39,7,28).translate(0,top+gY,z+a));
      dp.add(MAT.white(),new T.TorusGeometry(ring-.45,.077,5,28).translate(0,top+gY,z+a));
      for(const s of [-1,1]){
        shell(s*ring*.81,0,a,1.39,1.57,2.54,MAT.dark(),.06);
        p.add(camo,rod(v(s*ring*.85,1.02,a),v(s*ring*.97,gY+.31,a),.47,8));
        dp.add(MAT.steel(),rod(v(s*ring*.83,1.41,a+k*.82),v(s*ring*.96,gY*.76,a),.132,6));
        for(const e of [0,.62,1.24])plate(s*ring*.93,gY*.74+e,a,.94,.15,.99,MAT.white(),true);
      }
    }
    for(const s of [-1,1]){
      plate(s*ring,gY,t,.98,.5,6.34,camo);
      gallery(s*ring,gY+.24,t,2.1,4.7);
      dp.add(MAT.steel(),rod(v(s*.8,gY+.79,t),v(s*.8,gY+ring-.33,t),.115,7));
    }
    plate(0,gY+ring-.08,t,2.41,.71,6.32,MAT.dark());
    plate(0,gY+ring+.36,t,2.08,.18,5.38,MAT.white());
    const r=ring*.63;
    p.add(MAT.lens(),sphere(r,24,16).translate(0,top+gY-.83,z+t));
    for(const j of [0,.5,1,1.5])dp.add(amber,new T.TorusGeometry(r+.03,.107,6,20).rotateY(j*.5*Math.PI).translate(0,top+gY-.83,z+t));
    p.add(MAT.white(),cylY(r+.09,r+.15,.32,20).translate(0,top+gY-.83,z+t));
  }else if(def.id==='sh_headland'){
    c.root.userData.science='cobalt-wings';
    const blue=new T.MeshStandardMaterial({color:0x244d83,metalness:.36,roughness:.53});
    shell(0,0,t,9.4,3.87,8.32,camo,.094);
    gallery(0,3.87,t,8.65,7.65);
    gallery(0,6.33,t+.73,6.98,5.33);
    p.add(MAT.white(),sphere(2.74,18,11).scale(1,.69,1).translate(0,top+8.86,z+t+.18));
    for(const s of [-1,1]){
      const base=beam*.448,tilt=s*1.109;
      const wing=(col:T.Material,du:number,dv:number,u:number,b:number,h:number,d:number,detail=false)=>{
        const x=base*s+du*Math.cos(tilt)-dv*Math.sin(tilt),y=3.21+du*Math.sin(tilt)+dv*Math.cos(tilt);
        (detail?dp:p).add(col,box(b,h,d).rotateZ(tilt).translate(x,top+y,z+t+u));
      };
      wing(MAT.steel(),4.8*s,0,0,10.47,.57,9.14);
      for(const k of [-1,1]){
        wing(blue,4.8*s,.321*k,0,10.07,.145,8.82);
        for(let n=-3;n<=3;n++)wing(MAT.white(),4.8*s,.433*k,n*1.17,10.09,.069,.062,true);
        for(let n=0;n<7;n++)wing(MAT.white(),(n*1.34+.76)*s,.433*k,0,.076,.068,8.89,true);
        wing(amber,10.01*s,.038*k,0,.42,.72,9.67);
        p.add(camo,rod(v(s*beam*.77,0,t+3.62*k),v(s*base,3.14,t+1.6*k),.47,7));
      }
    }
  }else if (def.id==='sh_sundog') {
    // Sundog: a flared survey bell and a braced gantry. The stands
    // and upper cable plate belong to the main silhouette at every LOD.
    const detail = new Brushwork();
    const point = (x:number,y:number,u:number) => v(x,y,t+u);
    const bands = (material:T.Material, profile:[number,number][]) =>
      p.add(material,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),18)
        .translate(0,top,z+t));
    // One continuous section: no longer a solid ball intersecting a drum.
    bands(amber,[[1.83,0],[1.83,.21],[1.42,.57],[1.42,.68]]);
    bands(MAT.white(),[[1.42,.68],[1.75,.98],[1.98,1.44],[2.13,1.56]]);
    bands(MAT.lens(),[[2.13,1.56],[2.13,1.74],[2.08,2.85],[2.08,2.99]]);
    bands(MAT.white(),[[2.08,2.99],[2.01,3.14],[1.7,3.56],[1.12,3.98],[.77,4.06]]);
    p.add(amber,cylY(.77,.77,.22,18).translate(0,top+4.17,z+t));
    // The sill, reflection cuts and slender frames share the workboat trim
    // batch. Every pane meets its neighbour at the same 18-sided section.
    for(let j=0;j<18;j++){
      const rim=(u:number,r:number,y:number)=>{
        const at=(i:number)=>point(r*Math.sin(i*Math.PI/9),y,r*Math.cos(i*Math.PI/9));
        return at(j).lerp(at(j+1),u);
      };
      detail.quad(rim(0,2.15,1.6),rim(1,2.15,1.6),rim(1,2.15,1.76),rim(0,2.15,1.76),0x344450,0x91a7af);
      detail.quad(rim(0,2.12,2.81),rim(1,2.12,2.81),rim(1,2.12,2.97),rim(0,2.12,2.97),0x1c303a,0x75929f);
      const silver=j%3===0;
      const w=silver?.174:.082;
      detail.quad(rim(.0,2.19,1.62),rim(w,2.19,1.62),rim(w,2.15,2.93),rim(0,2.15,2.93),
        silver?0x92a6aa:0x1e3643,silver?0xe2e9e6:0x61747e);
      detail.quad(rim(w+.01,2.128,2.47),rim(.98,2.12,2.61),rim(.98,2.12,2.78),rim(w+.01,2.12,2.78),
        0x36536a,j%3===1?0x76a7b1:0x5e879a);
    }
    for(const s of [-1,1]){
      shell(s*4,0,t,2,1.4,6,MAT.dark());
      for(const k of [-1,1]){
        p.add(amber,rod(point(s*4,.6,k*2.4),point(s*3.45,10,0),.5,6));
        // The old outriggers ended in the air outside the raised plinths.
        plate(s*4,.12,t+k*3.8,.72,.24,.81,MAT.dark(),true);
        dp.add(MAT.steel(),rod(point(s*4,.15,k*3.8),point(s*3.85,4,k*1.55),.15,5));
        // Steel ties between the orange posts, with a cleat on each leg.
        dp.add(MAT.steel(),rod(point(s*3.86,3,k*1.77),point(s*3.68,6,-k*1.01),.088,4));
        plate(s*3.88,3,t+k*1.77,1.12,.53,.54,amber,true);
        const a=point(s*4,.6,k*2.4), b=point(s*3.45,10,0);
        // Thin contrasting cuffs cut the plain legs at the upper brace.
        const collar=new T.CylinderGeometry(.526,.526,.34,6,1,true);
        collar.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),
          b.clone().sub(a).normalize()));
        dp.add(MAT.white(),collar.translate(...a.lerp(b,.71).toArray()));
      }
      for(const y of [3,6])plate(s*3.8,y,t,.55,.24,5-y*.44,MAT.white());
      const face=(offset:number)=>(x:number,y:number)=>point(s*(5.016-.04*y+offset),y,-s*x);
      detail.patch(face(0),-2.22,.31,2.22,1.03,0x455661,1,1,0x79878d);
      for(let i=0;i<8;i++){
        const u=-2.18+.52*i,at=face(.023);
        detail.quad(at(u,.41),at(u+.23,.41),at(u+.49,.94),at(u+.26,.94),0xf1b44b);
      }
      // Inset gantry sign and a shaded hoist wheel on each side of the beam.
      const end=(lift:number)=>(x:number,y:number)=>point(s*(4.3+lift),y,-s*x);
      detail.patch(end(.015),-.47,9.59,.47,10.41,0x203543,1,1,0x486177);
      detail.label(end(.035),'07',-.37,9.72,.74,.56,0xfbf2ce);
      const sign=(lift:number)=>(x:number,y:number)=>point(s*x,y,s*(.6+lift));
      detail.patch(sign(.014),-4.12,9.61,4.12,10.39,0x914623,1,1,0xba5721);
      detail.patch(sign(.027),-1.11,9.62,1.11,10.38,0x1c3340,1,1,0x435665);
      detail.label(sign(.045),'S-07',-.93,9.71,1.86,.58,0xfbf2ce);
      for(const k of [-1,1])for(let i=0;i<3;i++){
        const u=k*(2.79+.39*i),at=sign(.033);
        detail.quad(at(u,9.65),at(u+.18,9.65),at(u+.38,10.35),at(u+.2,10.35),0xffd883);
      }
      const axle=point(s*.67,9.19,0);
      dp.add(amber,cylY(.38,.38,1.12,10).rotateX(Math.PI*.5).translate(...axle.toArray()));
      for(const k of [-1,1])dp.add(MAT.steel(),cylY(.18,.18,.13,8).rotateX(Math.PI*.5)
        .translate(...point(s*.67,9.19,k*.59).toArray()));
      dp.add(MAT.steel(),rod(point(s*.57,4.24,0),point(s*.57,9.18,0),.064,5));
      plate(s*.57,4.37,t,.29,.33,.49,MAT.dark(),true);
    }
    plate(0,10,t,8.6,1.1,1.2,amber);
    plate(0,9.35,t,2.8,.43,.99,MAT.dark());
    dp.add(dockTrimMetal,detail.geometry());
  } else if (def.id==='sh_petrel') {
    // Twin swept sails. Each side has its own look-out pod.
    for (const side of [-1,1]) {
      const a=side*beam*.6;
      shell(a,0,t,3.6,3.6,10,camo,.1);
      gallery(a,3.6,t+1.55,3.45,5.2);
      const sail=block(1.9,6,11,.64,.42,.06);
      sail.rotateX(-.33).rotateZ(-.12*side);
      p.add(camo,sail.translate(a,top+2.9,z+t-1.1));
      plate(a+1.24*side,13.27,t-4.72,1.06,.31,3.95,amber);
      for(let j=0;j<6;j++) plate(a,1+j*.26,t+4.83-j*.02,2.06,.13,.14,MAT.dark(),true);
    }
  } else if (def.id==='sh_solace') {
    shell(0,0,t,11,2.8,9,camo,.15);
    gallery(0,2.8,t,10.4,8.8);
    gallery(0,5.26,t+.42,8,6.6);
    p.add(MAT.dark(),cylY(3.04,3.42,.47,22).translate(0,top+7.94,z+t+.42));
    p.add(MAT.white(),sphere(2.94,20,16).scale(1,1.27,1).translate(0,top+8.16,z+t+.42));
    dp.add(amber,cylY(2.98,2.98,.19,24).translate(0,top+8.58,z+t+.42));
  } else {
    for(const side of [-1,1]) {
      const x=side*5;
      shell(x,0,t,5.4,12,8,camo,.077);
      gallery(x,12,t,5.4,6.75);
      shell(x,14.46,t,3,2.55,3.4,MAT.dark(),.12);
      shell(x,17.01,t,2.4,.52,2.8,MAT.glow());
      shell(x,17.53,t,2.8,.72,3.45,camo,.21);
      for(let j=0;j<10;j++) plate(x+side*(2.68-j*.077),j+1,t,.12,.26,4.6,MAT.dark(),true);
    }
    shell(0,8,t,9,2.7,3.5,MAT.lens());
    for(const y of [8.05,10.65]) plate(0,y,t,8.35,.34,4.4,MAT.white());
    for(let i=-3;i<=3;i++) plate(i,9.35,t,.12,2.65,3.77,camo,true);
  }
}
