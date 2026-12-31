import * as T from 'three';
import {araucaria,cecropia} from './trees.mjs';
import {rng,tau} from './pigment.mjs';

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), Y=V(0,1), X=V(1);
const move=(v,d,s=1)=>v.clone().addScaledVector(d,s);
const polar=(a,h=1,y=0)=>V(h*Math.cos(a),y,h*Math.sin(a));
const white=new T.Color(1,1,1);
const tint=(color,scale)=>new T.Color(color).multiplyScalar(scale);
const around=(a,b,f)=>a.clone().lerp(b,f);
const diamond=[[.12,.1],[.89,.2],[.45,.92]];

class Batch {
  p=[]; c=[]; uv=[]; idx=[];
  vertex(p,c,texture,x,y){
    this.p.push(p.x,p.y,p.z);
    this.c.push(c.r,c.g,c.b);
    // 12px safe border inside each 384px motif.
    this.uv.push((texture%4+.03125+.9375*x)*.25,1-(Math.floor(texture/4)+.03125+.9375*(1-y))*.25);
    return this.p.length/3-1;
  }
  triangle(a,b,c,col,t=0,uv=diamond){
    const i=this.p.length/3;
    [a,b,c].forEach((v,k)=>this.vertex(v,col,t,...uv[k]));
    this.idx.push(i,i+1,i+2);
  }
  strip(centers,widths,col,t=0,bottom=.78) {
    let prev;
    centers.forEach((p,i)=>{
      const v=i/(centers.length-1),c=col.clone().multiplyScalar(bottom+(1-bottom)*v);
      const k=this.vertex(move(p,widths[i],-1),c,t,0,v);
      this.vertex(move(p,widths[i]),c,t,1,v);
      if(i)this.idx.push(prev,prev+1,k,k,prev+1,k+1);
      prev=k;
    });
  }
  card(a,b,halfWidth,col,t,bottom){
    this.strip([a,b],[halfWidth,halfWidth],col,t,bottom);
  }
  pole(a,b,r,s,col,n=5,t=0){
    const v=b.clone().sub(a).normalize();
    const u=V().crossVectors(v,Math.abs(v.y)<.93?Y:X).normalize();
    const w=V().crossVectors(v,u);
    const ring=i=>u.clone().multiplyScalar(Math.cos(tau*i/n)).addScaledVector(w,Math.sin(tau*i/n));
    for(let j=0;j<n;j++){
      const A=ring(j),B=ring(j+1);
      const k=this.vertex(move(a,A,r),col,t,0,0);
      this.vertex(move(a,B,r),col,t,1,0);
      this.vertex(move(b,A,s),col,t,0,1);
      this.vertex(move(b,B,s),col,t,1,1);
      this.idx.push(k,k+1,k+2,k+2,k+1,k+3);
    }
  }
  finish(name){
    const geo=new T.BufferGeometry();
    for(const [key,values,n] of [['position',this.p,3],['color',this.c,3],['uv',this.uv,2]])
      geo.setAttribute(key,new T.Float32BufferAttribute(values,n));
    geo.setIndex(this.idx);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();geo.computeBoundingBox();
    geo.name=name;return geo;
  }
}

function shape(g,spec,band,source){
  const pine=spec===araucaria, r=rng(pine?176:321);
  const vertices=[];
  for(let i=0;i<spec.p.length;i+=3)vertices.push(V().fromArray(spec.p,i));
  const original=(a,i,wood)=>{
    const col=new T.Color().fromArray(a,i+3);
    const pts=[0,1,2].map(j=>vertices[a[i+j]]);
    if(!source && wood){
      col.multiplyScalar(pine?1.48:.92);
      const uv=pts.map(p=>[.5+p.x*.67+p.z*.47,p.y/(pine?17.5:10)]);
      if(pts.every(p=>Math.hypot(p.x,p.z)<.47)){
        // Match an entire strip of bark to each side of a vertical trunk.
        const angles=pts.map(v=>Math.atan2(v.z,v.x));
        const q=angles.map(a=>Math.cos(a)*.5+.5);
        for(let j=0;j<3;j++)uv[j][0]=q[j];
        return g.triangle(...pts,col,1,uv);
      }
    }
    g.triangle(...pts,col);
  };
  if(source || band<2){
    for(let i=0;i<spec.wood.length;i+=6)original(spec.wood,i,true);
  }else g.pole(V(),V(0,pine?17.38:9.68),pine?.43:.2,pine?.21:.114,new T.Color(pine?0x67492c:0xc5bbaa),5);
  if(source){
    for(let i=0;i<spec.crown.length;i+=6)original(spec.crown,i,false);
    return;
  }
  const bark=new T.Color(pine?0x70543c:0xaba695);
  if(band===0){
    const R=pine?.42:.2;
    for(let i=0;i<9;i++){
      const a=tau*i/9,foot=polar(a,R*(1.6+r()),-.07);
      g.pole(foot,polar(a,R*.56,.32+r()*.59),R*.27,R*.55,bark,6,1);
    }
    if(!pine)for(let i=0;i<37;i++){
      const y=.33+i*.23+r()*.06, radius=.205-y*.0083;
      g.pole(V(0,y),V(0,y+.03),radius,radius*.99,bark,8);
    }
  }
  const span=spec.cluster*6;
  for(let i=0;i<spec.crown.length;i+=span){
    const p=V();let size=0;
    for(let k=i;k<i+span;k+=6)for(let j=0;j<3;j++)p.add(vertices[spec.crown[k+j]]);
    p.divideScalar(3*spec.cluster);
    for(let k=i;k<i+span;k+=6)for(let j=0;j<3;j++)size=Math.max(size,p.distanceTo(vertices[spec.crown[k+j]]));
    if(band===2 && Math.hypot(p.x,p.z)>.1)
      g.pole(V(0,p.y-(pine?1.65:.95),0),p,pine?.127:.084,.047,bark,3);
    const tone=(pine?.7+(p.y-12)*.084:.98)*(1+r()*.18);
    if(pine){
      // Only the distant crown uses a faceted envelope.
      const n=band===2?4:0, top=move(p,Y,.29*size),bot=move(p,Y,-.25*size);
      for(let j=0;j<n;j++){
        const rim=k=>move(p,polar(tau*k/n+i*.015,size*.98));
        const a=rim(j),b=rim(j+1);
        g.triangle(top,b,a,tint(0x567535,tone*(.76+r()*.32)));
        g.triangle(bot,a,b,tint(0x395d30,tone*(.84+r()*.45)));
      }
      if(band===2)continue;
      // Cross the centre with overlapping sprays, leaving small sky gaps.
      for(let j=0;j<(band===0?8:4);j++){
        const a=j*2.39996323+i*.012;
        const axis=polar(a,size*.65),w=polar(a+1.57,size*.47,size*(j%2?.18:-.15));
        const root=move(p,axis,-.88),apex=move(move(p,axis),Y,.24*size);
        g.card(root,apex,w,tint(0xffffff,.75*tone),2);
      }
      const count=band===0?29:10;
      for(let j=0;j<count;j++){
        const a=j*2.39996323+i*.03,rad=size*(.73+.45*r());
        const root=move(p,polar(a,.12*size,-size*.12));
        const end=move(p,polar(a,rad,size*(r()*.51-.21)));
        const u=polar(a+Math.PI*.5,size*(band===0?.37:.58),size*(r()-.5)*.47);
        const c=tint(0xffffff,(.83+r()*.36)*tone);
        if(band===0){
          const mid=move(around(root,end,.59),Y,size*.13);
          g.strip([root,mid,end],[u,u,move(u,Y,size*.11)],c,2,.64);
          if(j%3===0)g.card(mid,move(end,Y,.29*size),polar(a+.7,.27*size),c,2);
          if(j%2===0)g.card(root,move(end,Y,-.31*size),move(u,Y,-.16*size),c,2);
        }else g.card(root,end,u,c,2);
      }
    }else{
      const count=[15,9,6][band];
      for(let j=0;j<count;j++){
        const a=j*2.3999632+i*.05, h=size*(.64+r()*.48),side=polar(a+Math.PI/2,h*(band===2?.61:.43));
        const base=move(p,Y,-.2), mid=move(p,polar(a,h*.38,.25+r()*.2));
        const tip=move(p,polar(a,h,-.43+r()*.44));
        const c=tint(0xffffff,tone*(.7+r()*.52));
        if(band===0){
          g.pole(base,mid,.02,.012,tint(0x7f963f,.9),3);
          g.strip([base,mid,tip],[side,side,move(side,Y,h*(r()-.5)*.32)],c,3);
        }else if(band===1)g.strip([base,mid,tip],[side,side,side],c,3);
        else g.card(move(base,Y,.37),tip,move(side,Y,.17),c,3);
      }
    }
  }
}

function sunflower(g,b,r) {
  const h=1.66+r()*.24,stem=tint(0x7d942f,1);
  const base=V(0,-.028),bend=V(.05,h*.83,.012);
  const hub=V(.03,h,.137),f=V((r()-.5)*.36,.34+r()*.26,1).normalize();
  const u=V().crossVectors(Y,f).normalize(),v=V().crossVectors(f,u);
  if(b===2){
    g.card(base,hub,V(.48),white,10);
    g.card(base,hub,V(0,0,.44),white,10);
  }else{
    g.pole(base,bend,.025,.016,stem,b===0?7:3);
    g.pole(bend,hub,.016,.024,stem,b===0?6:3);
    for(let j=0;j<(b===0?11:7);j++){
      const a=j*2.4+.13, t=j/(b===0?11:7);
      const start=around(base,bend,.13+t*.87),len=.39+.09*r()-.12*t;
      const center=move(start,polar(a,.37*len,.072)),end=move(start,polar(a,len,-.16+r()*.13));
      const side=polar(a+Math.PI*.5,len*.42,(r()-.5)*.083);
      if(!b){
        const plant=new T.QuadraticBezierCurve3(start,move(center,Y,.09),end);
        g.strip(plant.getPoints(5),[side,side,side,move(side,Y,.012),move(side,Y,.026),move(side,Y,.033)],tint(0xffffff,.65+.4*t),4);
      }
      else g.card(start,end,side,tint(0xffffff,.87),4);
    }
  }
  const radius=b===2?.245:.214;
  if(b){
    g.card(move(hub,v,-radius),move(hub,v,radius),u.clone().multiplyScalar(radius),white,5,1);
    return;
  }
  const d=(a,t,y)=>move(move(move(hub,u,Math.cos(a)*t),v,Math.sin(a)*t),f,y);
  for(let j=0;j<36;j++){
    const a=2.3999632*j,l=.17+.058*r(),w=.017+.014*r();
    const z=V().addScaledVector(u,-Math.sin(a)*w).addScaledVector(v,Math.cos(a)*w);
    const c=tint(j<14?0xffad00:j<24?0xffc408:0xffda21,.88+r()*.4);
    g.strip([d(a,.08,-.001),d(a,.153,.025),d(a,l,r()*.078-.04)],
      [z.clone().multiplyScalar(.4),z,z.clone().multiplyScalar(.09)],c,0,.62);
    if(j%2===0)g.triangle(d(a,-.01,-.057),d(a-.36,.085,0),d(a+.06,.13,-.012),stem);
  }
  for(let j=0;j<30;j++){
    const a=j*tau/30,k=(j+1)*tau/30;
    const uv=A=>[.5+.49*Math.cos(A),.5+.49*Math.sin(A)];
    g.triangle(d(0,0,.037),d(a,.109,.01),d(k,.109,.01),white,6,[[.5,.5],uv(a),uv(k)]);
    g.triangle(d(0,0,-.05),d(k,.11,.01),d(a,.11,.01),tint(0x849935,.87));
  }
}

function sorghum(g,b,r){
  const h=1.11+r()*.21,base=V(0,-.035),top=V(.036,h,-.027);
  if(b===2){
    g.card(base,top,V(.49),white,11);
    g.card(base,top,V(0,0,.45),white,11);
  }else{
    g.pole(base,top,.019,.009,tint(0x98a03e,.85),b?3:5);
    for(let j=0;j<(b?6:10);j++){
      const a=j*2.54,t=j/(b?6:10);
      const p=around(base,top,.11+.72*t),mid=move(p,polar(a,.24,.18));
      const end=move(p,polar(a,.43-.16*t,-.25+.41*t));
      const u=polar(a+1.57,.046,.013);
      const c=tint(j<2?0xb6a550:0x7d9b42,.78+.39*r());
      if(b)g.strip([p,mid,end],[u,u,u.clone().multiplyScalar(.07)],c);
      else {
        const blade=new T.QuadraticBezierCurve3(p,move(mid,Y,.23),end);
        g.strip(blade.getPoints(6),[u,u,u,move(u,Y,-.021),u,u.clone().multiplyScalar(.62),u.clone().multiplyScalar(.025)],c,12);
      }
    }
  }
  const end=move(top,polar(.45,.052,.34));
  if(b===2)g.card(move(top,Y,-.16),move(end,Y,.03),V(.167,.014,.096),white,8);
  for(let j=0;j<(b===2?2:b===1?3:5);j++)
    g.card(move(top,Y,-.065),end,polar(j*1.41,.103-.008*j),tint(0xffffff,.87+.37*r()),8);
  if(!b)for(let j=0;j<19;j++){
    const a=j*2.4,t=j/19;
    const p=move(around(top,end,t*.72),polar(a,.063*(1-t*.6)));
    g.card(p,move(p,polar(a,.017,.092)),polar(a+.92,.032),tint(0xffe8bf,1.2),8);
  }
}

function foxtail(g,b,r){
  if(b===2){
    for(let i=0;i<3;i++)g.card(polar(i*2.1,.04,-.035),polar(i*2.1,.164,.49+i*.059),polar(i*2.1+1.57,.32),white,9);
    return;
  }
  for(let i=0;i<(b?11:34);i++){
    const a=i*2.3999632,h=.21+r()*.27;
    const root=polar(a,r()*.105,-.025),tip=move(root,polar(a,.08+r()*.25,h*.74));
    const arc=move(around(root,tip,.6),Y,.15);
    const side=polar(a+1.57,.007+r()*.013);
    const col=tint(i%5?0xa9b649:0xe2b85b,.6+.52*r());
    if(b)g.strip([root,arc,tip],[side,side,side.clone().multiplyScalar(.04)],col,0,.46);
    else {
      const blade=new T.QuadraticBezierCurve3(root,move(arc,Y,.12),tip);
      g.strip(blade.getPoints(4),[side,side,side,side.clone().multiplyScalar(.68),side.clone().multiplyScalar(.066)],col,12,.39);
    }
  }
  for(let j=0;j<(b?4:8);j++){
    const a=j*2.39996,end=move(polar(a,.13+r()*.15,.49+r()*.19),X,.065);
    const tip=move(end,polar(a,.071,.156));
    g.card(V(0,-.02),end,polar(a+1.57,.0047),tint(0xc09937,1));
    for(let k=0;k<(b?1:2);k++)g.card(end,tip,polar(a+1.57*k,.036),white,7);
  }
}

export const species=['araucaria','cecropia','foxtail','sunflower','sorghum'];
export function geometry(id,band,variant=0){
  if(!species.includes(id)||![0,1,2,'source'].includes(band))throw new RangeError('F36 species or band');
  const g=new Batch();
  if(id===species[0]||id===species[1])shape(g,id===species[0]?araucaria:cecropia,band,band==='source');
  else {
    if(band==='source')throw new RangeError('Only the two CC0 trees have incoming meshes');
    ({sunflower,sorghum,foxtail})[id](g,band,rng(36+variant*718));
  }
  return g.finish('F36/'+id+'/'+band+'/'+variant);
}
