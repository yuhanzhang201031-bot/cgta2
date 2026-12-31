/** Five exterior art studies. All artwork is generated, in game coordinates.
 * The camera-facing trim is deliberately exaggerated for readability, not a
 * technical surface reconstruction or a source of physical parameters. */
import * as T from 'three';
import type { Ctx } from './models_air';
import { finishF22 } from './f22Exterior';
import { loftBody, sampleStation, ringPoint, pfPoint, type Station, type Planform } from './airkit';
import { Part, MAT } from './kit';
import { flatten } from './standins';
import { Brushwork, dot, type Brush, finish } from './studioBrush';

const styles:Record<string,{no:string;light:number;line:number;edge:number;cap:number}> = {
  f22:       {no:'22',light:0xb2bfc9,line:0x495769,edge:0x909eaa,cap:0x354151},
  f35:       {no:'35',light:0x93a0ac,line:0x373f48,edge:0x7c8b97,cap:0x374452},
  j20:       {no:'20',light:0x8d9fac,line:0x354451,edge:0x73838b,cap:0x3d4f59},
  carrier35: {no:'35',light:0xc5ccd1,line:0x556b76,edge:0x8e9ca9,cap:0x313e48},
  su35:      {no:'35',light:0xd0dadd,line:0x41596e,edge:0x9aafbd,cap:0xc6ced0},
};
const black=0x171f27;
const tau=Math.PI*2;

export function groupFixedPaint(root:T.Group,paint:T.Material){
  // Only the opaque, immutable painted surfaces and their trim. The animated
  // hierarchy and all role-tagged groups are kept exactly as received.
  const keep=new Set([paint,finish(),MAT.dark(),MAT.steel()]);
  const nodes:T.Mesh[]=[];
  const walk=(o:T.Object3D)=>{
    if(!o.visible||o.userData.role||o.name)return;
    if(o instanceof T.Mesh && !(o instanceof T.InstancedMesh) && keep.has(o.material))nodes.push(o);
    else o.children.forEach(walk);
  };
  root.children.forEach(walk);
  if(nodes.length<2)return;
  const batch=flatten(nodes,root);
  if(batch.children.length>=nodes.length)return;
  for(const n of nodes)n.removeFromParent();
  batch.name='fixed-exterior';
  root.add(batch);
}

/** A single decorative foil shell with alternating tones, a worn inner edge
 * and a soft black recess instead of the former row of overlapping beige boxes. */
export function ringTrim(part:Part,id:string,r:number,l:number){
  // Lettering-like profiles for the different paint families. Values are
  // graphic choices on a unit disc, not vehicle or component parameters.
  const portrait: Record<string, [number,number,number]> = {
    f35:[13,.213,0], carrier35:[16,.143,1], j20:[16,.081,2],
    su35:[19,.048,3], su57:[15,.155,2], f16:[14,.088,3], f15:[17,.066,1],
    j16:[17,.091,3], su34:[15,.067,3], mig31:[14,.051,2], f18:[15,.054,1],
    f14:[16,.033,3], gripen:[13,.097,0], m2000:[16,.045,2],
    rafale:[14,.055,3], j10c:[14,.110,1], typhoon:[13,.066,2], f4e:[12,.074,3],
  };
  const [nd,peak,family]=portrait[id]??[16,.055,0];
  const b=new Brushwork(),warm=family===3;
  const a=[[0x465267,0x696d73,0x526074,0x626468],
    [0x6f787b,0x545767,0x636973,0x7e7669],
    [0x414754,0x465665,0x535163,0x515d6e],
    [0x536374,0x62564d,0x555156,0x555865]][family];
  const point=(i:number,rr:number,d:number)=>dot(Math.cos(tau*i/nd)*rr*r,Math.sin(tau*i/nd)*rr*r,-d*l);
  for(let i=0;i<nd;i++){

    const band=(u:number,v:number,rad:number,rad2:number,start:number,end:number,c:number,t=c)=>{
      b.quad(point(i+u,rad,start),point(i+v,rad,start),point(i+v,rad2,end),point(i+u,rad2,end),c,t);
    };
    // Painted rim facets and cold / warm heat tint in staggered strips.
    band(0,1,1.046,1.072,-.08,.024,0x282f37,0x767779);
    band(0,1,1.072,1.062,.024,.108,0x8a8b88,0x444650);
    band(0,1,1.062,1.035,.108,.270,warm?0x817764:0x53575f,0x414952);
    band(0,1,1.035,.963,.270,1-peak,black,0x373c43);
    band(.06,.94,1.049,.977,.262,.924-peak,a[i%4],warm?0x897c69:0x767477);
    // Folded ridge, split enamel and a narrow anodised end highlight.
    const ridge=family===1?.5:.24;
    const tip=.916-peak;
    b.quad(point(i+.07,1.05,.27),point(i+ridge,1.078,.298),point(i+ridge,.994,tip),point(i+.13,.981,tip),0x9da7ad,0x958975);
    b.quad(point(i+ridge,1.078,.298),point(i+.83,1.05,.27),point(i+.825,.978,tip),point(i+ridge,.994,tip),a[(i+1)%4],0x45485b);
    band(.18,.75,1.083,1.080,.302,.329,0x323b41);
    band(.06,.94,.977,.971,.924-peak,1-peak,0x403d39,0x9e9a8c);
    b.tri(point(i,.971,1-peak),point(i+1,.971,1-peak),point(i+.5,.956,1),0x8f897d,0x635d56,0xb1a899);
    for(let k=0;k<2;k++){
      const u=i+.5*k,v=u+.5;
      b.quad(point(u,.956,k===0?1-peak:1),point(v,.956,k===0?1:1-peak),
        point(v,.904,.886-peak),point(u,.904,.886-peak),0x88796a,0x302d2d);
    }
    band(0,1,.904,.893,.886-peak,.77-peak,0x66594a,0x24252b);
    band(0,1,.893,.827,.77-peak,.239,0x645b59,0x141925);
    band(.09,.18,.878,.818,.722-peak,.244,0xa5977f,0x433b48);
    band(.18,.8,.843,.839,.448,.413,warm?0x726455:0x5e6074,0x292936);
    band(0,1,.827,.808,.239,.176,0x4e4850,0x22212a);
    band(0,1,.808,.56,.176,.161,0x23212a,i%4===0?0x28232a:0x181821);
    band(0,1,.56,.526,.161,.156,0x433b37,0x0d1019);
    band(0,1,.526,.408,.156,.152,0x10121c,0x151720);
    band(.06,.94,.408,.371,.152,.149,0x55423f,warm?0x987859:0x6f6264);
    b.tri(point(i,.408,.148),point(i+1,.408,.148),dot(0,0,-.115*l),0x0c1019,0x151720,0x292122);
  }
  b.bake(part,true);
}

export function darkCard(p:Part,w:number,h:number){
  const ink=new Brushwork();
  const q=(u:number,v:number)=>dot(w*u,h*v,.022);
  ink.patch(q,-.844,-.741,.844,.741,0x191d24,1,1,0x303039);
  for(let j=0;j<5;j++){
    const v=-.696+j*.296;
    const seam=(u:number,v:number)=>dot(u*w,v*h,-.012);
    for (let k=0;k<4;k++){
      const u=-.821+k*.41;
      ink.patch(seam,u,v+.055,u+.38,v+.164,0x44424a,1,1,0x20212a);
      ink.patch(seam,u,v+.164,u+.38,v+.186,0x726358);
    }
  }
  ink.bake(p,true);
}

export function flatTrim(p:Part,side:number,w:number,l:number,a:number,z:number){
  const stripe=new Brushwork();
  const at:Brush=(u,v)=>dot((u*2-1)*w,side*(a+(z-a)*v+.008),-v*l);
  for(let i=0;i<6;i++){
    const a=i/6+.009,b=(i+1)/6-.009;
    stripe.patch(at,a,.015,b,.115,0x8a9297,1,1,0x3a4146);
    stripe.patch(at,a,.119,b,.717,i%2?0x515c67:0x5d6870,1,1,0x69696a);
    stripe.patch(at,a,.727,b,.855,0x665950,1,1,0x4e4c50);
    stripe.patch(at,a,.863,b,.909,0xa99c84,1,1,0x6a6c71);
    stripe.patch(at,a+.009,.14,a+.026,.71,0x97968e);
    stripe.patch(at,a+.04,.157,b-.04,.179,black);
    // Continue the articulated feather pattern on the reverse side.
    const under:Brush=(u,v)=>dot((u*2-1)*w,-side*(.026-.007*v),-v*l);
    stripe.patch(under,a,.028,b,.755,i%2?0x242431:0x33313b,1,1,0x645d56);
    stripe.patch(under,a,.755,b,i===0||i===5?.845:.924,0x625655,1,1,0x948c7c);
    stripe.patch(under,a,.068,a+.026,.743,0x4a494f,1,1,0x9b958f);
  }
  stripe.patch(at,.033,.909,.967,.941,0x3a3e45);
  stripe.patch(at,.044,.943,.942,.971,0x9d9182);
  stripe.bake(p,true);
}

/** The graphics follow the tail surface, including the moving J-20 fin. */
export function finArtwork(parent:T.Object3D,id:string,side:number,p:Planform,pivot=new T.Vector3()){
  const s=styles[id],b=new Brushwork(),pt=new Part(.2);
  const at=(lift:number):Brush=>(u,v)=>{
    const q=pfPoint(p,v,side>0?u:1-u,side>0?-1:1);
    q.y-=side*lift;
    return q.sub(pivot);
  };
  const q=at(.012),a=at(.019);
  b.patch(q,.012,.912,.987,.995,s.cap,6);
  b.patch(q,.014,.889,.979,.912,s.light,6);
  b.patch(q,.035,.84,.295,.859,s.line,3);
  b.patch(q,.48,.84,.865,.859,s.line,3);
  b.patch(q,side>0?.015:.94,.026,side>0?.06:.985,.885,s.edge,2,5);
  const fin=(x:number,y:number)=>a(side>0?x*.693:.297+x*.693,y);
  if(id==='su35'){
    b.badge(fin,.54,.53,.265,.162,0xe2e6e7);
    b.badge((u,v)=>at(.024)(side>0?u*.693:.297+u*.693,v),.54,.53,.203,.128,0xac2929);
    b.label(fin,s.no,.35,.198,.34,.10,0xfaf2d8);
  }else{
    if(id==='carrier35'||id==='j20'){
      b.badge(fin,.53,.618,.157,.104,s.line);
      b.patch(fin,.167,.593,.406,.636,s.line);
      b.patch(fin,.665,.593,.904,.636,s.line);
      b.label(fin,id==='carrier35'?'035':'020',.198,.323,.651,.136,s.line);
    }else{
      b.label(fin,id==='f22'?'FF':'HL',.191,.515,.612,.195,s.line);
      b.label(fin,id==='f22'?'022':'035',.338,.301,.456,.123,s.line);
      b.patch(fin,.22,.374,.313,.39,s.edge);
      b.patch(fin,.22,.339,.313,.355,s.edge);
    }
    b.patch(fin,.15,.18,.835,.201,s.line);
    b.patch(fin,.159,.185,.74,.198,s.light);
  }
  b.bake(pt);pt.build(parent,false);
}

function blendedShoulders(c:Ctx,pt:Part,far:Part){
  const id=c.art!;
  // Front-to-back contour strokes. The shoulders now flow into the fins
  // and wing roots; the former background-coloured slots are closed.
  const paths:Record<string,number[][]>={
    f22:[[.165,.63,.04,.028,.083],[.263,.99,.078,.18,.143],[.34,1.49,.064,.493,.247],[.43,1.76,.04,.68,.334],[.59,1.7,.041,.84,.372],[.715,1.63,.012,.78,.415],[.81,1.49,.005,.65,.376],[.901,1.46,-.005,.325,.266],[.932,1.454,-.016,.185,.195],[.96,1.41,-.034,.145,.153],[.987,1.301,-.049,.053,.065]],
    f35:[[.14,.53,.016,.062,.053],[.22,.794,.012,.137,.108],[.327,1.09,.043,.426,.36],[.41,1.24,.08,.68,.401],[.60,1.27,.065,.8,.443],[.74,1.12,.059,.665,.446],[.848,1.029,.033,.521,.334],[.93,.946,.019,.354,.208],[.992,.764,.014,.088,.096]],
    carrier35:[[.126,.53,.008,.036,.046],[.24,.94,.045,.22,.176],[.319,1.33,.064,.53,.314],[.479,1.46,.08,.76,.379],[.6,1.69,.044,.782,.412],[.74,1.62,.026,.675,.449],[.84,1.486,.04,.638,.351],[.93,1.365,.049,.376,.244],[.986,1.266,.042,.143,.094]],
    j20:[[.153,.68,.06,.02,.04],[.273,1.01,.067,.252,.147],[.32,1.43,.061,.526,.24],[.442,1.695,.044,.644,.329],[.557,1.65,.058,.69,.372],[.77,1.518,.023,.65,.394],[.887,1.365,.014,.543,.319],[.962,1.25,-.02,.401,.25],[.996,1.2,-.025,.139,.095]],
    su35:[[.262,.653,.033,.063,.06],[.35,.964,.001,.4,.164],[.467,1.19,-.022,1.091,.214],[.644,1.28,-.074,1.142,.288],[.734,1.41,-.124,.981,.322],[.835,1.541,-.20,.72,.309],[.90,1.52,-.256,.578,.269],[.929,1.45,-.389,.148,.141]],
  };
  for(const side of [1,-1]){
    const pr:Station[]=paths[id].map(([f,x,y,w,t])=>({f,x:x*side,y,w,t,b:t*(id==='su35'?1.13:.92),n:id==='su35'?2.65:1.61,nb:1.76}));
    pt.add(c.paint,loftBody(pr,c.Lb,c.zN,14,21),0xf8fafb);
    far.add(c.paint,loftBody(pr,c.Lb,c.zN,4,4),0xf8fafb);
    if(id!=='su35'){
      // A pair of low sculpted ridges along the aft back breaks up the
      // flat rear box. Silver collar highlights remain on the moving trim.
      const q=(id==='f35'?0:.718)*side;
      if(id==='f35'&&side<0)continue;
      const pr:Station[]=[[.44,q*.57,.42,.085,.078],[.59,q,.313,.66,.406],[.74,q,.295,.681,.42],[.893,q,.163,.615,.47],[.982,q,.052,.567,.494],[.997,q,.019,.541,.472]]
        .map(([f,x,y,w,t])=>({f,x,y,w,t,b:t*.66,n:2.16}));
      if(id==='f22'){
        pr.splice(4);
        pr.push({f:.925,x:q,y:.232,w:.53,t:.178,b:.148,n:2.6});
      }
      pt.add(c.paint,loftBody(pr,c.Lb,c.zN,14,13),0xf3f4f5);
    }
  }
}

export function airFinish(c:Ctx,p:Planform){
  const id=c.art!,s=styles[id],b=new Brushwork(),pt=new Part(.2),far=new Part(.2);
  blendedShoulders(c,pt,far);
  const silhouette=new Brushwork();
  const carrier=id==='carrier35',flanker=id==='su35';
  for(const sd of [1,-1]){
    // Artwork tracks the actual curved upper surface; no projector or texture
    // UVs to smear into large black blocks. Avoid moving panel boundaries.
    const wing=(u:number,v:number,off=.011,side:1|-1=1)=>{
      const q=pfPoint(p,u,v,side);
      q.y+=side*off;q.x*=sd;
      return q;
    };
    const q:Brush=(u,v)=>wing(u,v);
    // Keep only broad colour breaks in the distant, batched silhouette.
    const qLo:Brush=(u,v)=>wing(u,v,.023);
    silhouette.patch(qLo,.022,.012,.993,.061,s.edge,6,1,s.light);
    silhouette.patch(qLo,.15,.662,.968,.688,s.line,6);
    silhouette.patch(qLo,.953,.065,.998,.681,s.edge,1,3);
    b.patch(q,.019,.005,.994,.049,s.edge,9,3,s.light);
    b.patch(q,.021,.051,.994,.0605,s.line,9,1);
    b.patch(q,.973,.066,.996,.695,s.edge,1,6);
    b.patch(q,.134,.133,.961,.144,s.line,9);
    b.patch(q,.167,.657,.971,.673,s.line,10);
    b.patch(q,.164,.678,.967,.689,s.edge,10);
    for(const v of [carrier?.681:.536,.856,.327]){
      b.patch(q,v,.055,v+.005,.655,s.line,1,7);
      if(carrier&&v===.681){
        b.patch(q,v-.01,.056,v+.014,.673,s.line,1,7);
        for(let j=0;j<6;j++)b.patch((u,v)=>wing(u,v,.02),.661,.141+j*.083,.708,.16+j*.083,s.light);
      }
    }
    const seam=(u:number,v:number)=>wing(u,v,.015);
    if(id==='f35'||carrier){
      b.edge(seam,[[.217,.212],[.333,.212],[.374,.27],[.42,.21],[.486,.281],[.536,.21],[.584,.27],[.7,.265]],.011,s.edge,2);
      b.edge(seam,[[.296,.296],[.304,.552],[.457,.552],[.532,.47],[.592,.545],[.805,.545]],.009,s.edge,3);
    }else{
      b.edge(seam,[[.213,.235],[.317,.236],[.338,.289],[.334,.579],[.214,.578],[.213,.235]],.006,s.line,4);
      b.edge(seam,[[.344,.294],[.473,.295],[.492,.36],[.486,.581],[.358,.58]],.006,s.line,3);
    }
    for(let j=0;j<4;j++)b.patch(seam,.363+j*.023,.41,.372+j*.023,.426,s.light);
    const markU=carrier?.794:.704,markV=.394;
    const centre=pfPoint(p,markU,markV,0);
    const symbol=(x:number,y:number,off=.026)=>{
      const u=markU+x*.117;
      const start=pfPoint(p,u,0,0).z,finish=pfPoint(p,u,1,0).z;
      const v=(start-centre.z-y*(p.tipX-p.rootX)*.107)/(start-finish);
      return wing(u,v,off,sd>0||flanker?1:-1);
    };
    const insignia:Brush=(x,y)=>symbol(x,y);
    if(flanker){
      b.badge(insignia,0,0,1.13,1.16,0xede6de);
      b.badge((x,y)=>symbol(x,y,.034),0,0,.94,.96,0xb02e32);
    }else if(carrier||id==='j20'){
      b.badge(insignia,0,0,.646,.773,s.line);
      b.patch(insignia,-1,-.133,-.51,.132,s.line);
      b.patch(insignia,.51,-.133,1,.132,s.line);
    }else{
      for(let i=0;i<20;i++){
        const ang=i*tau/20,angB=(i+1)*tau/20;
        b.quad(insignia(Math.cos(ang)*.546,Math.sin(ang)*.631),insignia(Math.cos(angB)*.546,Math.sin(angB)*.631),
          insignia(Math.cos(angB)*.472,Math.sin(angB)*.559),insignia(Math.cos(ang)*.472,Math.sin(ang)*.559),s.line);
      }
      b.badge(insignia,0,0,.467,.525,s.line);
      for(const v of [1,-1])b.edge(insignia,[[v*.534,.158],[v*.97,.158],[v*.97,-.158],[v*.534,-.158]],.067,s.line);
    }
    // Forebody and sill graphics are independent of the canopy animation.
    const at=(u:number,v:number)=>{
      const st=sampleStation(c.s.body,u);
      const a=ringPoint(st,v);
      a.x=sd*(a.x+.009*Math.cos(v));a.y+=.009*Math.sin(v);a.z=c.zN-u*c.Lb;return a;
    };
    b.patch(at,.075,-1.55,.078,1.57,s.line,1,15);
    b.patch(at,.079,-1.56,.081,1.57,s.edge,1,14);
    b.patch(at,.109,.055,.284,.095,s.edge,6);
    b.patch(at,.109,.095,.284,.124,s.line,6);
    const n=(u:number,v:number)=>at(.222+sd*(u-.5)*.042,.308+v*.372);
    b.label(n,id==='su35'?'35':id==='carrier35'?'035':id==='j20'?'020':s.no,0,0,1,1,
      flanker?0xac3635:id==='j20'?0xc7c5aa:s.line);
    b.tri(at(.181,.341),at(.188,.546),at(.195,.341),id==='carrier35'?0xcf7946:0xb99049);
    b.patch(at,.242,-.18,.275,-.128,black,4);
    b.patch(at,.244,-.12,.268,-.087,s.light,3);
    b.patch(at,.249,.64,.295,.667,s.line,4);
    const spine:Brush=(u,v)=>at(u,Math.PI/2-v);
    b.patch(spine,.385,.112,.708,.122,s.line,15);
    for(const f of [.447,.503,.6,.665,.717,.765]){
      b.patch(spine,f,.112,f+.0015,.718,s.line,1,8);
    }
    b.patch(spine,.45,.666,.739,.696,s.edge,12);
    for(let i=0;i<6;i++)b.patch(spine,.481+.0052*i,.164,.483+.0052*i,.374,s.line,1,3);
    if(flanker) {
      const cowl=sampleStation(c.s.body,.179);
      const curve=c.s.body.filter(t=>t.f<.179).concat(cowl);
      if(sd===1)pt.add(MAT.radome(),loftBody(curve.map(st=>({...st,w:st.w*1.019,t:st.t*1.019,b:st.b*1.019})),c.Lb,c.zN,18,12,{openTail:true}));
    }
  }
  b.bake(pt);
  silhouette.bake(far);pt.build(c.near);far.build(c.far,false);
  if (id === 'f22') finishF22(c, p);
}
