import * as T from 'three';
import {Batch,point,sides} from './batch.js';

const iron=0x434f58, steel=0x87949d, white=0xe1e7e9, seal=0x242d34;
const vertical=(b,y0,y1,r,c,p,r1=r)=>b.line(point(0,y0),point(0,y1),r,c,p,r1);

// Two rigid, overlapping display pieces. Moving the lower one leaves the tyre
// silhouette untouched. The decorative tube terminates on its own upper piece.
export function upper(b,f,s){
  const {gap:g,r,tip,nose,id}=f;
  const u=Math.min(r*.21,tip?.041:nose?.065:f.id==='av8b'?.064:.084);
  const top=id==='su35'&&nose?.426:.113;
  vertical(b,top,-.48*g,u*1.34,s.coat,'enamel',u);
  vertical(b,.037,-.06*g,u*1.8,iron);
  if(b.far)return;
  vertical(b,-.06*g,-.11*g,u*1.52,steel);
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
  if(tip){
    // Twin painted ribs outlining the collar of the small wing wheel.
    for(const sign of sides){
      const shoulder=point(0,-.29*g);
      const edge=point(0,.026,.245*g*sign);
      b.line(shoulder,edge,u*.36,s.coat);
      b.line(shoulder.clone().lerp(edge,.47),shoulder.clone().lerp(edge,.57),u*.42,steel);
    }
    b.disk([0,-.297*g,0],u*.49,2.79*u,iron,10);
    b.disk([0,-.297*g,0],u*.29,2.91*u,white,8);
    return;
  }
  const branch=id==='f117'?.57:id==='f14d'?.89:.68;
  const end=point(0,top,(nose?-1:1)*g*branch);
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
  const {gap:g,wx,r,nose,twin,tip,dz}=f;
  const u=Math.min(r*.21,tip?.041:nose?.065:f.id==='av8b'?.064:.084);
  // At full size the lower piece overlaps the upper sleeve even at the limits.
  vertical(b,.647*g,.28*g,u*.81,0xc6d0d4,'alloy');
  vertical(b,.32*g,.23*g,u*1.08,iron);
  vertical(b,.286*g,.305*g,u*1.17,white);
  if(!twin&&wx[0]===0){
    // Side-mounted silhouette leaves the outer face clear.
    const offset=f.side*.615*r;
    b.line(point(0,.265*g),point(0,0,dz),u*.833,s.coat);
    b.disk([offset*.5,0,dz],u*.79,r*.72,s.coat,12);
    b.disk([0,0,dz],u*1.02,u*1.91,iron,10);
    if(!b.far)b.disk([0,0,dz],u*.61,u*2.01,white,8);
  }else{
    b.line(point(0,.26*g),point(0,0,dz),u*.98,s.coat);
    for(const x of wx)b.line(point(0,0,dz),point(x,0,dz),u*.85,iron);
    b.disk([0,0,dz],u*1.06,u*2.25,steel,12);
  }
  if(b.far||tip)return;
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

// Shallow, tapered external trim. The Su-35 keeps its cut skin leaves on
// the preview clone, so it needs only a short outboard trim on each main.
export function covers(station,materials,far,f,s){
  const {id,tip,side,twin,r,gap:g,nose}=f;
  if(tip||id==='su35'&&nose)return [];
  const doors=[];
  for(const sign of id==='su35'?[side]:sides){
    const b=new Batch(materials,far), door=new T.Group();
    const behind=sign!==side;
    const d=twin?(nose?.337:.41):nose?(behind?.309:.214):
      id==='f14d'?.223:id==='su35'?.335:behind?.398:.246;
    const length=(nose?2.78:id==='f117'?2.19:2.56)*r;
    const height=Math.min((id==='f117'?.415:.51)*g,(nose?.81:id==='su35'?.67:.9)*r);
    const rise=id==='su35'?.038:nose&&behind?.067:id==='f14d'?.069:.044;
    door.position.set(sign*d,rise,nose?-.047:.022);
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
      b.box([.009,height*.06,length*.62],[sign*.015,-height*.802,-length*.026],s.stripe);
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
