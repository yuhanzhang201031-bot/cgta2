import * as T from 'three';
import {Batch,point,sides} from './batch.js';

const iron=0x434f58, steel=0x87949d, white=0xe1e7e9, seal=0x242d34;
const vertical=(b,y0,y1,r,c,p,r1=r)=>b.line(point(0,y0),point(0,y1),r,c,p,r1);

// Two rigid, overlapping display pieces. Moving the lower one leaves the tyre
// silhouette untouched. The decorative tube terminates on its own upper piece.
export function upper(b,f,s){
  const {gap:g,r,nose,id}=f;
  const u=Math.min(r*.21,nose?.064:f.twin?.068:.084);
  const thin=id==='f5e'&&!nose;
  const closeCover=id==='mig25'&&!nose;
  const top=thin?.028:.094;
  vertical(b,top,-.48*g,u*(closeCover?1.06:1.34),s.coat,'enamel',u);
  vertical(b,thin?.021:.037,-.06*g,u*(closeCover?1.11:1.8),iron);
  for(const {sign,d,rise,zip} of f.panels){
    b.line(point(0,-.062*g),point(sign*d-f.shift,rise-Math.min(.06*g,.034),zip),
      Math.min(u*.3,.021),steel);
  }
  if(b.far)return;
  vertical(b,-.06*g,-.11*g,u*(closeCover?1.13:1.52),steel);
  vertical(b,-.46*g,-.508*g,u*1.085,seal);
  vertical(b,-.442*g,-.469*g,u*1.27,steel,'alloy');
  vertical(b,-.334*g,-.365*g,u*1.28,iron);
  vertical(b,-.365*g,-.386*g,u*1.24,s.accent);
  b.box([1.08*u,g*.165,.28*u],[0,-.222*g,u*1.17],iron);
  for(let i=0;i<3;i++)b.box([.74*u,.018*g,.08*u],[0,(-.184-i*.034)*g,1.324*u],i?white:s.accent);
  for(const side of sides){
    b.line(point(side*1.27*u,-.105*g),point(side*1.17*u,-.347*g),u*.128,
      side>0?white:0x66767f,'alloy');
  }
  const reach=Math.min(r*.96,g*.43);
  const end=point(0,-.015*g,(nose?-1:1)*reach);
  const yoke=point(0,-.026*g);
  b.line(yoke,end,u*.34,iron);
  b.disk(end.toArray(),u*.42,1.01*u,steel,10);
  const base=point(0,-.383*g);
  b.line(base,end,u*.49,s.coat);
  b.line(base.clone().lerp(end,.41),base.clone().lerp(end,.52),u*.59,iron);
  b.line(base.clone().lerp(end,.47),base.clone().lerp(end,.49),u*.6,white);
  b.disk([0,-.378*g,0],u*.54,2.87*u,steel,12);
  b.disk([0,-.378*g,0],u*.34,2.99*u,white,8);
  const curve=new T.CatmullRomCurve3([
    point(-u,-.095*g,.37*u),point(-1.34*u,-.14*g,1.5*u),
    point(-1.14*u,-.34*g,1.62*u),point(-.53*u,-.47*g,.96*u)]);
  b.add(new T.TubeGeometry(curve,10,u*.116,5,false),seal);
  if(nose){
    // Frosted ornament. No emitter, wiring, or light callback.
    const tag=(z,rad,col)=>b.add(new T.CylinderGeometry(rad,rad,u*.48,14)
      .rotateX(Math.PI/2).translate(0,-.195*g,z*u),col,'alloy');
    tag(1.47,u*1.15,iron);tag(1.75,u*.98,white);tag(1.82,u*.78,0xb8d1de);
    b.box([.47*u,.164*u,.093*u],[.17*u,-.195*g+.27*u,2.08*u],white);
  }
}

export function lower(b,f,s){
  const {gap:g,wx,r,nose,twin,dz}=f;
  const u=Math.min(r*.21,nose?.064:f.twin?.068:.084);
  // At full size the lower piece overlaps the upper sleeve even at the limits.
  vertical(b,.647*g,.28*g,u*.81,0xc6d0d4,'alloy');
  vertical(b,.32*g,.23*g,u*1.08,iron);
  vertical(b,.286*g,.305*g,u*1.17,white);
  if(!twin&&wx[0]===0){
    // Side-mounted silhouette leaves the outer face clear.
    const offset=-f.shift;
    b.line(point(0,.265*g),point(0,0,dz),u*.833,s.coat);
    if(f.tandem){
      b.line(point(0,0,f.rows[0]),point(0,0,f.rows[1]),u*.69,iron);
      for(const zz of f.rows){
        b.disk([offset*.5,0,zz],u*.79,Math.abs(offset)+r*.105,s.coat,12);
        if(!b.far)b.disk([0,0,zz],u*.87,u*1.57,steel,10);
      }
    }else b.disk([offset*.5,0,dz],u*.79,Math.abs(offset)+r*.105,s.coat,12);
    b.disk([0,0,dz],u*1.02,u*1.91,iron,10);
    if(!b.far)b.disk([0,0,dz],u*.61,u*2.01,white,8);
  }else{
    b.line(point(0,.26*g),point(0,0,dz),u*.98,s.coat);
    for(const x of wx)b.line(point(0,0,dz),point(x,0,dz),u*.85,iron);
    b.disk([0,0,dz],u*1.06,u*2.25,steel,12);
  }
  if(b.far)return;
  const knee=point(0,.195*g,-1.88*u);
  b.line(point(0,.29*g,-.72*u),knee,u*.26,steel);
  b.line(knee,point(0,.095*g,dz*.7),u*.27,s.coat);
  b.disk(knee.toArray(),u*.39,u*1.29,iron,10);
  b.disk(knee.toArray(),u*.25,u*1.41,white,8);
}

function plaque(length,height,notch,depth,bevel){
  const l=length*.5,h=height;
  const p=new T.Shape();
  p.moveTo(-l,0);p.lineTo(l,0);p.lineTo(l,-h*.52);
  p.lineTo(l*(1-notch*2),-h);p.lineTo(-l*.76,-h);
  p.lineTo(-l,-h*.78);p.closePath();
  return new T.ExtrudeGeometry(p,{depth,bevelEnabled:bevel,bevelThickness:.002,
    bevelSize:.004,bevelSegments:1}).translate(0,0,-depth*.5).rotateY(Math.PI/2);
}

// The flat folded edge is drawn on both faces. The four families differ
// in cut, insignia, enamel, rim and sidewall rather than only palette.
export function covers(station,materials,far,f,s){
  const {id,r,gap:g,nose}=f;
  const doors=[];
  for(const {sign,d,rise,zip} of f.panels){
    const b=new Batch(materials,far),door=new T.Group();
    const length=r*(f.tandem?3.7:nose?2.56:s.family==='facet'?2.08:2.44);
    const height=Math.min((s.family==='facet'?.43:.48)*g,(nose?.78:.83)*r);
    door.position.set(sign*d,rise,zip);
    door.name='e4/cover';
    b.add(plaque(length,height,s.notch,.024,!far),s.shell);
    if(!far){
      // Inside edge, bead, seam and two embossed ribs.
      const inset=plaque(.915*length,.82*height,s.notch,.008,false);
      b.add(inset.translate(-sign*.017,-.062*height,0),s.inset);
      for(const t of [-.31,-.13,.11,.265])
        b.box([.014,height*.643,.018],[-sign*.025,-.416*height,length*t],s.coat);
      for(const t of [.17,.685])
        b.box([.016,.016,length*.719],[-sign*.028,-t*height,0],steel);
      const front=sign*.017;
      if(s.family==='field'){
        for(const i of [-1,0,1])
          b.box([.009,.34*height,.032*length],[front,-.451*height,(-.19+i*.062)*length],s.accent,.29,'X');
      }else if(s.family==='petal'){
        b.disk([front,-.452*height,-length*.214],height*.172,.009,s.inset,16,'enamel');
        b.disk([front*1.21,-.452*height,-length*.214],height*.10,.011,s.accent,12,'enamel');
      }else if(s.family==='facet'){
        b.box([.009,.21*height,.19*length],[front,-.478*height,-length*.194],s.inset,.15,'X');
      }
      b.box([.009,height*.06,length*.55],[sign*.015,-height*.802,-length*.023],s.stripe);
      b.box([.009,height*.026,length*.68],[sign*.015,-height*.18,0],s.inset);
      for(const t of [-.34,.34]){
        b.box([.044,.039,length*.123],[0,-.036,length*t],iron);
        b.box([.046,.023,length*.089],[0,-.043,length*t],steel);
      }
      const tag=sign*.016;
      b.box([.009,.31*height,.136*length],[tag,-.451*height,length*.195],seal);
      for(let i=0;i<3;i++)b.box([.011,.026*height,.096*length],
        [tag*1.25,-(.38+i*.065)*height,length*.195],i?white:s.accent);
      for(let i=0;i<8;i++){
        b.disk([sign*.017,-height*.728,length*(i-3.5)*.088],.006,.009,steel,6);
      }
    }
    b.bake(door,'hatch');
    station.add(door);
    doors.push({door,sign});
  }
  return doors;
}
