/** Two original, fictional harbour props. No vehicle data, entity IDs or simulation hooks. */
import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { Paint, type Surface, pt, sideWall, endWall, edge, brass, ink, ivory, slate } from './paint';
import { door, hatch, moor, pane, port, ring, vent } from './fittings';

export const displays={
  saffron:{name:'SAFFRON',length:96,beam:15.8,deck:5.1,hull:0x273844,accent:0xe2a551,rail:0xeadac0},
  juniper:{name:'JUNIPER',length:64,beam:12.8,deck:4.1,hull:0x156868,accent:0xd6482a,rail:0x76503c}
};
export type DisplayKey=keyof typeof displays;
type Style=typeof displays[DisplayKey];
export type DisplayLOD='detail'|'near'|'distant';
const timber=0x946445, teak=0xc39264, canvas=0xcfc6a7, coal=0x263239;
const sides=[-1,1];

function guard(p:Paint,from:Vector3,to:Vector3,n:number,c:number) {
  const v=(k:number,h:number)=>from.clone().lerp(to,k/n).add(pt(0,h,0));
  for(const h of [.48,.98])p.tube(v(0,h),v(n,h),.048,h>.5?c:slate,5);
  for(let i=0;i<n;i++)p.tube(v(i,0),v(i,.98),.051,slate,5);
}

/** Vertex-coloured swept shell with rounded counter, raised ends, stem cap and painted belt. */
function hull(q:Paint,p:Paint,a:Style,coaster:boolean,far:boolean) {
  const {length:L,beam:B,deck:H}=a;
  const rows=far?18:56;
  const width=(t:number)=>{
    const aft=Math.min(1,(t+.5)/.222),bow=Math.max(0,(t-.164)/.336);
    return B*.5*(.36+.64*Math.sqrt(1-(aft-1)**2))*(1-.976*(1.58*bow**2-.58*bow**3));
  };
  const level=(t:number)=>H+Math.max(0,Math.abs(t)-.265)**2*(t>0?31:14);
  const v=(s:number,t:number,h:number,w=1)=>{
    const y=h<0?h:h*level(t);
    const r=Math.max(0,t-.32)/.18;
    return pt(s*width(t)*w,y,t*L-r*r*Math.max(0,level(t)-y)*.32);
  };
  const bands=far?[[1,1,a.hull],[0,.965,coal],[-2,.48,0x94322c]]:
    [[1,1,a.rail],[.958,1.009,a.hull],[.842,1,a.accent],[.8,1,a.hull],[.126,.977,coal],
     [0,.971,0x9e4031],[-1.66,.903,0x852f24],[-2.86,.43,0x6b3227]];
  const last=bands.at(-1)!;
  for(let j=0;j<rows;j++){
    const b=j/rows-.5,e=(j+1)/rows-.5;
    q.quad(v(-1,b,1),v(-1,e,1),v(1,e,1),v(1,b,1),timber,teak);
    const keel=(s:number,t:number)=>v(s,t,last[0],last[1]);
    q.quad(keel(-1,b),keel(1,b),keel(1,e),keel(-1,e),0x732b24);
    for(const s of sides){
      const t=s>0?b:e,u=s>0?e:b;
      for(let i=1;i<bands.length;i++){
        const [high,w0,col]=bands[i-1],[low,w1]=bands[i];
        q.quad(v(s,u,low,w1),v(s,t,low,w1),v(s,t,high,w0),v(s,u,high,w0),
          !far&&i===4?(coaster?0x182830:0x16474a):col,col);
      }
      if(far)continue;
      const st=(t:number,h:number)=>pt(s*Math.max(.05,width(t)-.17),level(t)+h,t*L);
      for(const h of [.41,.87])p.tube(st(b,h),st(e,h),.044,h>.8?a.rail:slate,4);
      if(j%2===0)p.tube(st(b,0),st(b,.87),.054,edge,5);
      for(let k=1;k<=7;k++){
        const plank=(t:number,x:number)=>pt(s*width(t)*x,level(t)+.019,t*L);
        const x=k/8;
        const f=(t:number)=>plank(t,x-s*.004);
        const g=(t:number)=>plank(t,x+s*.004);
        p.quad(f(b),f(e),g(e),g(b),0x896342);
      }
    }
  }
  for(const s of sides){
    const t=s*.5;
    for(let i=1;i<bands.length;i++){
      const [high,w0,col]=bands[i-1],[low,w1]=bands[i];
      q.quad(v(-s,t,low,w1),v(s,t,low,w1),v(s,t,high,w0),v(-s,t,high,w0),col);
    }
    if(far)continue;
    const face:Surface=(u,y,d)=>{
      const w=.977+.023*(y/H-.126)/.674;
      return pt(s*(width(-s*u/L)*w+d),y,-s*u);
    };
    p.text(face,a.name,0,H*.353,coaster?1.08:.96,.058,ivory);
    for(const t of [-.251,.105]){
      const n=coaster?5:6;
      for(let i=0;i<n;i++){
        const z=(t+.016*i)*L;
        port(p,face,-s*z,H*.635,.185,.075);
      }
    }
    const bowT=coaster?.265:.391,x=s*B*(coaster?.325:.11),z=L*bowT;
    moor(p,x,level(bowT)-.041,z);
    for(const k of [-.317,.291]){
      const mark=-s*L*k;
      for(let i=0;i<6;i++){
        const w=i%2?.299:.49;
        p.patch(face,mark-w/2,.68+i*.19,w,.055,.13,ivory);
      }
    }
    for(let i=0;i<18;i++){
      const u=L*(i-8.5)*.029;
      p.patch(face,u,H*.19,.019,H*.568,.058,coaster?0x27373a:0x215257);
      for(const y of [.235,.741])p.disk(face,u,H*y,.051,.072,slate,0,6,edge);
    }
    const back=s*.5*B*.36;
    guard(p,pt(back,level(-.5),-L/2),pt(0,level(-.5),-L/2),2,a.rail);
    // Rounded corner stanchions meet at the cap of the narrow bow.
    p.tube(pt(s*.05,level(.5),L/2),pt(s*.05,level(.5)+.87,L/2),.062,brass,6);
  }
}

function boat(p:Paint,x:number,y:number,z:number) {
  const forms=[[-3.03,.24],[-2.33,.79],[-1.22,1],[1.15,.99],[2.43,.59],[3.14,.047]];
  const v=(i:number,s:number,k:number)=>pt(x+s*forms[i][1]*(.39+.61*k),y+.83*k+.023*forms[i][0]**2,z+forms[i][0]);
  for(let j=1;j<forms.length;j++){
    for(const s of sides){
      const a=s>0?j-1:j,b=s>0?j:j-1;
      p.quad(v(a,s,0),v(a,s,1),v(b,s,1),v(b,s,0),timber,ivory);
      p.tube(v(a,s,1),v(b,s,1),.062,timber,5);
    }
    p.quad(v(j-1,-1,1),v(j,-1,1),v(j,1,1),v(j-1,1,1),canvas,edge);
    p.quad(v(j-1,-1,0),v(j-1,1,0),v(j,1,0),v(j,-1,0),timber);
  }
  for(const s of sides){
    const i=s<0?0:forms.length-1;
    p.quad(v(i,-s,0),v(i,s,0),v(i,s,1),v(i,-s,1),ivory);
    p.block(x,y-.39,z+s*1.51,1.76,.56,.18,slate);
    p.block(x,y+.891,z+s*1.51,1.72,.061,.127,0x916742);
  }
}
function stack(q:Paint,p:Paint,z:number,y:number,coaster:boolean,a:Style,far:boolean){
  const h=coaster?7.9:5.35, r=coaster?1.44:1.09;
  const v=(t:number)=>pt(0,y+t*h,z-.89*t);
  q.tube(v(0),v(.75),r,a.accent,far?7:18,r*.89);
  q.tube(v(.75),v(1),r*.89,coal,far?7:18,r*.865,true);
  if(far)return;
  const lip=v(1);
  p.tube(lip,v(1.006),r*.729,ink,18,r*.729,true);
  for(const [t,c] of [[.08,slate],[.458,ivory],[.704,ink],[.953,slate]]){
    const radius=r*(1-.109*t)+.046;
    p.tube(v(t),v(t+(t===.458?.119:.028)),radius,c,18,radius);
  }
  for(const s of sides){
    const x=s*r;
    for(let k=0;k<2;k++){
      const sx=x+s*(.68+1.04*k), g=z-.77*k;
      const bottom=pt(sx,y,g),bend=pt(sx,y+2.85-.55*k,g);
      p.tube(bottom,bend,.299,ivory,10);
      p.tube(bend,bend.clone().add(pt(0,.23,.38)),.302,ivory,10,.395,true);
      p.tube(bend.clone().add(pt(0,.23,.38)),bend.clone().add(pt(0,.23,.76)),.395,ivory,10,.54,true);
      p.disk(endWall(sx,bend.y+.23,g+.79,1),0,0,.426,0,0x85352b);
    }
  }
}

function quarters(q:Paint,p:Paint,a:Style,coaster:boolean,far:boolean){
  const {deck:y,beam:B}=a;
  const w=B*(coaster?.624:.68),len=coaster?21:25,z=coaster?-1:-4;
  const bridgeZ=z+len/2-3.81;
  q.block(0,y-.048,z,w,3.19,len,ivory,.85,teak,0xb0aaa0);
  q.block(0,y+3.11,z,w+1.93,.278,len+.64,a.hull,.93,teak);
  q.block(0,y+3.367,bridgeZ,w-.33,2.76,7.12,coaster?timber:ivory,.87,teak);
  q.block(0,y+6.123,bridgeZ,w+.78,.254,7.96,a.hull,.99,canvas);
  if(!coaster){
    // Canvas awning and open aft promenade.
    q.block(0,y+5.79,-11.82,w+.6,.199,8.95,canvas,.601,ivory);
    for(const s of sides)for(let i=0;i<6;i++){
      const x=s*(w*.5-.13),t=-15.83+i*1.608;
      q.tube(pt(x,y+3.37,t),pt(x,y+5.85,t),.078,timber,5);
    }
  }
  stack(q,p,coaster?-3.11:-3.41,y+3.37,coaster,a,far);
  if(far)return;
  for(const s of sides){
    const f=sideWall(s*w*.5,y,z,s),top=sideWall(s*(w*.5-.165),y+3.367,bridgeZ,s);
    const span=len-3.27;
    for(let j=0;j<10;j++){
      const u=span*(j/9-.5);
      if(j===1||j===8)door(p,f,u,.08,.038,canvas);
      else pane(p,f,u-.541,1.31,1.082,1.27,.036,j);
      if(j!==1&&j!==8)p.patch(f,u-.675,1.11,1.35,.112,.082,timber);
    }
    for(let i=-1;i<=1;i++)pane(p,top,i*1.75-.719,1.04,1.438,1.362,.052,i+1);
    p.patch(top,-2.556,.795,5.112,.135,.043,brass);
    guard(p,pt(s*(w/2+.805),y+3.39,z-len/2+.633),pt(s*(w/2+.805),y+3.39,z+len/2-.62),14,timber);
    const fwd=endWall(0,y+3.367,bridgeZ+s*3.56,s);
    const bw=(w-2.61)/5;
    for(let j=-2;j<=2;j++)pane(p,fwd,j*bw-bw*.44,1.11,bw*.88,1.33,.032,j+2,s>0);
    p.text(fwd,a.name,0,.261,.48,.045,coaster?ivory:a.hull);
    const lower=endWall(0,y,z+s*len/2,s);
    door(p,lower,0,.19,.05);
    for(const t of sides)vent(p,lower,t*2.18-.743,1.11,1.486,1.293,.062);
    ring(p,f,0,.648,.09);
    for(let i=0;i<6;i++){
      const t=z+(.5-i/5)*(len-2.55);
      p.tube(pt(s*(w/2+.68),y,t),pt(s*(w/2+.68),y+3.15,t),.07,ivory,6);
      p.tube(pt(s*(w/2+.68),y+2.29,t),pt(s*w/2,y+3.12,t),.066,timber,5);
    }
    const stepZ=z-len/2-3.69;
    const stepX=s*(coaster?w/2-.006:w/2-.435);
    for(let i=0;i<9;i++)p.block(stepX,y+.18+i*.373,stepZ+i*.387,1.13,.108,.485,timber,0,teak);
    for(const t of sides){
      const x=stepX+t*.54;
      for(const h of [.112,1.046])p.tube(pt(x,y+h,stepZ),pt(x,y+h+3.21,stepZ+3.43),.05,a.hull,5);
      for(let i=0;i<3;i++)p.tube(pt(x,y+.112+i*1.605,stepZ+i*1.715),pt(x,y+1.046+i*1.605,stepZ+i*1.715),.046,a.hull,5);
    }
    if(coaster)boat(p,s*(w/2-.67),y+3.67,-6.445);
    else{
      for(let i=0;i<3;i++)p.block(s*2.29,y+3.388,-9.56-i*2.51,.84,.57,1.87,timber,.13,teak);
      for(let i=0;i<3;i++){
        const z=-13.46+i*9.75;
        const f=sideWall(s*(B/2+.112),y-1.57,z,s);
        p.tube(f(0,.2,0),f(0,1.34,0),.291,coal,9,.291,true);
        p.tube(f(0,1.34,0),f(0,2.01,-.32),.054,canvas,5);
        p.tube(f(0,.54,0),f(0,.67,0),.303,edge,9);
      }
    }
  }
  hatch(p,0,y+6.38,bridgeZ,2.56,2.99,a.hull);
}

function stores(q:Paint,p:Paint,a:Style,coaster:boolean,far:boolean) {
  const {deck:y,beam:B,length:L}=a;
  for(const s of sides){
    const z=s*(coaster?25.8:15.17);
    if(!coaster&&s<0){
      if(!far)for(const t of sides)boat(p,t*2.046,y+.365,-21.33);
      continue;
    }
    const h=coaster?17.45:12.13;
    q.tube(pt(0,y,z),pt(0,y+h,z-.646),.269,brass,far?5:9,.144,true);
    q.tube(pt(-3.2,y+h*.79,z-.51),pt(3.2,y+h*.79,z-.51),.109,timber,6);
    if(!far){
      for(const t of sides){
        p.tube(pt(0,y+h-.33,z-.61),pt(t*B*.37,y+.09,z-2.56),.038,ink,4);
        p.tube(pt(t*3.13,y+h*.79,z-.51),pt(0,y+h-.36,z-.64),.035,ink,4);
      }
      p.tube(pt(0,y+h-.51,z-.63),pt(0,y+1.64,L*s*.434),.047,ink,4);
    }
    if(coaster){
      for(const t of sides){
        const top=pt(t*1.38,y+7.51,z+t*9.24);
        q.tube(pt(0,y+2.28,z-.12),top,.177,brass,7,.127,true);
        if(!far)p.tube(pt(0,y+h*.72,z-.43),top,.051,slate,5);
        const outer=s===1&&t===1;
        const u=z+t*(outer?6.97:7.71),w=B*(outer?.324:.5);
        q.block(0,y-.07,u,w,1.18,9.96,0x624536,.43,slate);
        q.block(0,y+1.04,u,w+.33,.34,10.21,a.hull,.423,0x748885);
        if(far)continue;
        for(let k=0;k<11;k++){
          const z=u-4.568+k*.909;
          p.block(0,y+1.38,z,w-.121,.083,.859,k%2?0x717c71:0x68756c);
        }
        for(const sign of sides){
          p.block(sign*w*.366,y+1.463,u,.151,.085,10.02,brass);
          for(let i=-2;i<=2;i++)p.block(sign*w*.501,y+.116,u+1.834*i,.18,1.03,.209,slate);
        }
      }
    }else{
      for(const t of sides){
        const x=t*2.23;
        const u=18.806;
        q.block(x,y-.02,u,3.23,1.768,6.038,timber,.226,teak);
        if(far)continue;
        for(let i=0;i<3;i++){
          const z=u+(i-1)*1.961;
          const f=sideWall(x+t*1.621,y,z,t);
          p.patch(f,-.83,.21,1.66,1.321,.043,timber,teak);
          for(const sign of sides)p.line(f,sign*.786,.231,-sign*.786,1.532,.14,.079,canvas);
          p.patch(f,-.929,.08,.119,1.614,.088,slate);
          p.block(x,y+1.735,z,3.118,.106,.181,canvas);
          if(i===2){
            const end=endWall(x,y,u+3.029,1);
            for(const hand of sides)p.line(end,hand*1.21,.21,-hand*1.21,1.554,.128,.041,canvas);
            p.patch(end,-.67,.62,1.34,.542,.063,ivory);
            p.text(end,'J7',0,.69,.397,.082,a.hull);
          }
        }
      }
    }
  }
}

/** Set LOD explicitly in the viewer. Each object owns all three geometries and a single material. */
export function buildHarbourDisplay(key:DisplayKey){
  const style=displays[key],coaster=key==='saffron';
  const root=new Group();
  root.name='E12 / '+style.name;
  const finish=new MeshStandardMaterial({vertexColors:true,roughness:.636,metalness:.162});
  const near=new Paint(),fine=new Paint(),far=new Paint();
  for(const q of [near,far]){
    hull(q,fine,style,coaster,q===far);
    quarters(q,fine,style,coaster,q===far);
    stores(q,fine,style,coaster,q===far);
  }
  function piece(batch:Paint,name:string){
    const o=new Mesh(batch.mesh(),finish);
    o.name=name;o.castShadow=o.receiveShadow=true;
    root.add(o);
    return o;
  }
  const body=piece(near,'body'),detail=piece(fine,'trim'),silhouette=piece(far,'silhouette');
  const setLOD=(level:DisplayLOD)=>{
    body.visible=level!=='distant';
    detail.visible=level==='detail';
    silhouette.visible=level==='distant';
  };
  setLOD('detail');
  const dispose=()=>{
    root.removeFromParent();
    for(const o of [body,detail,silhouette])o.geometry.dispose();
    finish.dispose();
  };
  return {root,setLOD,dispose};
}
