/** Fine art for the three v0 civilian IDs. No registration, update loop or new game state. */
import type { BufferGeometry, Material } from 'three';
import { Paint, type Surface, pt, sideWall, endWall, edge, brass, ink, ivory, slate, vermilion } from './paint';
import { door, hatch, moor, pane, port, raft, ring, vent } from './fittings';

interface Bucket { add(material:Material,geometry:BufferGeometry):unknown }
interface Workboat {
  id:string; L:number; B:number; dy:(z:number)=>number; hb:(z:number,y:number)=>number;
  p:Bucket; dp:Bucket; trim:Material;
  by:number; bz:number; bw:number; bl:number;
}
const colors={
  sh_ternlight:{title:'TERNLIGHT',number:'17',color:0xe56232,deep:0x913626},
  sh_lanternreef:{title:'LANTERN REEF',number:'26',color:0x279899,deep:0x145661},
  sh_borealis:{title:'BOREALIS',number:'48',color:0x49749c,deep:0x20394e}
};
type Livery=typeof colors[keyof typeof colors];

function flanks(c:Workboat,p:Paint,q:Paint,a:Livery,s:number) {
  const {L,B,dy,hb}=c;
  const f:Surface=(u,y,d)=>pt(s*(hb(-u*s,y)+d),y,-u*s);
  const deck:Surface=(u,y,d)=>f(u,dy(-u*s)+y,d);
  // A narrow highlight follows the existing sheer line. Do not cover selectable hull skins.
  const start=-.452*L,end=(c.id==='sh_ternlight'?.291:.417)*L;
  for(let i=0;i<62;i++){
    const z=start+(end-start)*i/62,t=start+(end-start)*(i+1)/62;
    const l=Math.min(-s*z,-s*t),w=t-z;
    p.patch(deck,l,-.456,w,.296,.082,a.deep,slate);
    p.patch(deck,l,-.17,w,.105,.095,edge,ivory);
    if(i%4===1){
      p.patch(deck,l,-.454,.055,.296,.114,brass);
      p.patch(deck,l+.147,-.454,.024,.296,.114,ink);
    }
  }
  // Sloped identity ribbons and a reverse colour key on the two broad faces.
  const split=c.id==='sh_borealis', z=.168*L, h=dy(z)-2.20;
  for(const [offset,w,col] of [[0,split?3.1:2.56,ivory],[-1.32,1.01,split?0x69bcc7:0xefae48],[-2.13,.48,ivory]]){
    const ribbon:Surface=(u,v,d)=>{
      const zz=z+offset-u*s+v*.74;
      return f(-s*zz,1.07+v,d);
    };
    for(let j=0;j<4;j++){
      q.patch(ribbon,s>0?-w:0,h*j/4,w,h/4,.082,col,col,2);
    }
  }
  const height=Math.min(1.63,L*.014);
  p.text(f,a.title,-s*L*.012,dy(0)*.47,height,.077,ivory);
  const aft=-L*.329;
  for(let i=-4;i<=4;i++)port(p,f,-s*(aft+i*1.38),dy(aft)-1.61,.24,.067);
  for(const t of [-.429,.256]){
    const z=t*L;
    for(let j=0;j<8;j++){
      const w=j%2?.39:.72;
      p.patch(f,-s*z-w/2,1.17+j*.227,w,.072,.08,ivory);
    }
  }
  // Small amber and ivory gate markers; their feet sit on the sampled deck.
  for(const z of [-.398*L,-.094*L,.237*L]){
    const x=s*(hb(z,dy(z))-.48);
    p.block(x,dy(z),z,.18,.99,.18,edge);
    p.block(x,dy(z)+.89,z,.19,.19,.19,brass);
  }
  // A raised edge and small painted margin finish the open ends of the original rail.
  for(const [z1,z2,count] of [[.4*L,.49*L,7],[-.495*L,-.46*L,4]]){
    const rail=(z:number,h:number)=>pt(s*(hb(z,dy(z))-.27),dy(z)+h,z);
    for(let i=0;i<count;i++){
      const z=z1+(z2-z1)*i/count,t=z+(z2-z1)/count;
      for(const h of [.6,1.05])p.tube(rail(z,h),rail(t,h),h===.6?.045:.056,slate,5);
      if(i>0||z1<0)p.tube(rail(z,0),rail(z,1.05),.06,slate,5);
    }
    const z=z1<0?z1:z2,t=rail(z,1.05);
    if(z1>0)p.tube(rail(z,0),t,.068,slate,5);
    for(const y of [.6,1.05])p.tube(rail(z,y),pt(0,dy(z)+y,z),.05,slate,5);
  }
  for(let i=0;i<40;i++){
    const z=L*(-.427+i*.0201),t=z+.0116*L;
    const flat:Surface=(u,v,d)=>pt(s*(hb(v,dy(v))-u*s),dy(v)+d,v);
    p.patch(flat,.776*s-.046,z,.092,t-z,.027,i%4===0?brass:ivory);
  }
  const z0=.321*L;
  const x=Math.min(B*.265,hb(z0,dy(z0))-1.64);
  if(x>2.66)moor(p,s*x,dy(z0)-.04,z0);
  const aftZ=-.43*L;
  moor(p,s*(hb(aftZ,dy(aftZ))-1.74),dy(aftZ)-.01,aftZ);
}

function bridge(c:Workboat,p:Paint,q:Paint,a:Livery) {
  const {id,by,bz,bw,bl}=c,polar=id==='sh_borealis';
  const w=.88*bw,l=.54*bl,mid=bz+3.2;
  const cf=Math.min(w,l)*.18,cb=Math.min(w,l)*.104;
  // Each face has the same inset as the host's tapered glass block.
  const perimeter=(v:number)=>{
    const x=w/2-.1*v,z=l/2-.1*v;
    return [[-x+cf,z],[x-cf,z],[x,z-cf],[x,-z+cb],[x-cb,-z],[-x+cb,-z],[-x,-z+cb],[-x,z-cf]];
  };
  const foot=perimeter(0);
  for(let i=0;i<8;i++){
    const j=(i+1)%8, dx=foot[j][0]-foot[i][0],dz=foot[j][1]-foot[i][1],span=Math.hypot(dx,dz);
    const f:Surface=(u,v,d)=>{
      const r=perimeter(v);
      return pt(r[i][0]+(r[j][0]-r[i][0])*u/span-dz*d/span,by+6.25+v,
        mid+r[i][1]+(r[j][1]-r[i][1])*u/span+dx*d/span);
    };
    if(!polar){
      // The v0 rescue/survey side pillars stay in place behind the glazing.
      const count=i%2===1?1:i===0?5:i===4?4:Math.max(4,Math.round(span/1.67));
      const bay=(span-.22)/count;
      const depth=i===2||i===6?.174:.036;
      p.patch(f,0,.035,span,.108,depth,slate,ivory);
      p.patch(f,0,1.207,span,.106,depth,edge,ivory);
      for(let k=0;k<count;k++)pane(p,f,.18+k*bay,.189,bay-.14,.96,depth+.014,i+k,i===0);
    }
  }
  const apron=(y:number,w:number,l:number,z:number,col:number)=>{
    const h=.143;
    q.block(0,y,z,w,h,l,col,.163*Math.min(w,l),edge,ink);
  };
  apron(by+3.56,bw-.11,bl-.135,bz,a.deep);
  apron(by+6.112,bw*.83+.35,bl*.75+.33,bz+2,a.color);
  apron(by+7.919,bw*.96+.13,bl*.56+.11,mid,a.deep);
  const w2=bw*.83,l2=bl*.75;
  for(const s of [-1,1]){
    const low:Surface=(u,v,d)=>pt(s*(bw*.5-v*.05+d),by+v,bz-s*u);
    const n=polar?11:8;
    const half=.5*bl,cut=Math.min(bw,bl);
    const front=half-.18*cut-.38, aft=-half+.104*cut+.38;
    const step=(front-aft)/n;
    for(let i=0;i<n;i++){
      const u=-s*(aft+(i+.5)*step),r=step*.342;
      pane(p,low,u-r,1.55,2*r,.96,.036,i);
      p.patch(low,u-r-.078,1.406,2*r+.156,.096,.085,slate,edge);
      for(const v of [.41,3.01])p.patch(low,u-step*.49,v,step*.98,.073,.031,edge,ivory);
    }
    const high:Surface=(u,v,d)=>pt(s*(w2*.5-v*.05+d),by+3.7+v,bz+2-s*u);
    const lim=l2*.5-.18*Math.min(w2,l2)-.35;
    door(p,high,-s*(lim-.72),.06,.026);
    const count=polar?8:id==='sh_lanternreef'?5:3;
    for(let j=0;j<count;j++)port(p,high,s*(lim-.55-j*(2*lim-3.85)/(count-1)),1.46,.363,.045);
    const u0=-lim-.15,u1=lim+.15;
    for(let j=0;j<=count+2;j++){
      const u=u0+(u1-u0)*j/(count+2);
      p.tube(high(u,-.02,.669),high(u,.973,.669),.04,slate,5);
    }
    for(const h of [.45,.955])p.tube(high(u0,h,.669),high(u1,h,.669),.046,h>.5?brass:slate,5);
    if(polar){
      const top:Surface=(u,v,d)=>pt(s*(bw*.3-v*.05+d),by+8.03+v,bz+1.2-s*u);
      for(let j=-1;j<=1;j++)pane(p,top,j*1.89-.788,.63,1.576,.916,.042,j+1);
      const crown:Surface=(u,v,d)=>pt(s*u,by+8.03+v,bz+1.2+s*(bl*.14-v*.05+d));
      for(let j=-1;j<=1;j++)pane(p,crown,j*2.17-.921,.63,1.842,.916,.042,j+1);
    }
    ring(p,high,-s*(lim-2.2),1.38,.056);
    p.patch(high,-lim,.195,2*lim,.165,.036,a.deep,a.color);
    const below:Surface=(u,v,d)=>pt(u*s,by+v,bz+s*(bl*.5-.05*v+d));
    const wall:Surface=(u,v,d)=>pt(u*s,by+3.7+v,bz+2+s*(l2*.5-.05*v+d));
    door(p,below,0,.315,.054,ivory);
    for(const t of [-1,1]){
      pane(p,below,t*2.22-.605,1.49,1.21,1.04,.062,t+1);
      port(p,wall,t*1.78,1.35,.35,.062);
    }
    p.patch(wall,-.86,.48,1.72,1.51,.063,a.deep,a.color);
    p.text(wall,a.number,0,.72,1.02,.084,ivory);
    // Paired gallery steps, stanchions and handrails beside the aft corners.
    const z=bz-.5*bl, x=s*(bw*.5-1.29);
    if(!polar){
      p.block(x,by+3.412,z+.807,1.28,.214,2.11,slate,.08,edge);
      for(let k=0;k<9;k++)p.block(x,by+.32+.374*k,z-3.27+.368*k,.98,.11,.46,slate,0,edge);
      for(const t of [-1,1]){
        const a=x+t*.476;
        for(const h of [.28,1.28])p.tube(pt(a,by+h,z-3.37),pt(a,by+h+3.2,z-.12),.058,slate,5);
        for(let j=0;j<3;j++)p.tube(pt(a,by+.28+1.57*j,z-3.37+1.596*j),pt(a,by+1.29+1.57*j,z-3.37+1.596*j),.05,slate,5);
      }
    }
    // Roof ventilators with dark louvres, seated away from the viewing anchor.
    const roof=by+8.05,rx=s*(polar?.376:.302)*bw,rz=mid-.114*bl;
    q.block(rx,roof-.04,rz,1.26,.72,1.72,ivory,.18,edge,slate);
    p.block(rx,roof+.67,rz,1.37,.106,1.79,a.deep,.145);
    vent(p,sideWall(rx+s*.63,roof,rz,s),-.61,.12,1.22,.45,.03,4);
  }
  if(polar)q.block(0,by+10.02,bz+1.2,bw*.602,.135,bl*.28,a.deep,1.59,edge);
  // Two halyards and a folded pennant. A fixed colour accent only.
  const mast=by+(polar?9.8:8.1);
  for(const s of [-1,1]){
    const x=s*(polar?bw*.24:bw*.286);
    p.tube(pt(x,by+(polar?10.02:8.06),mid+.66),pt(0,mast+4.72,bz+2.11),.029,slate,4);
  }
  for(let k=0;k<4;k++){
    const v=(i:number,h:number)=>pt(Math.sin(i*1.4)*.24,mast+4.68-h-i*.11,bz+2-i*.645);
    const col=k===1?ivory:a.color;
    const b=v(k,0),e=v(k,1-k/4);
    if(k===3){p.tri(b,e,v(4,0),col);p.tri(e,b,v(4,0),col);}
    else{
      const t=v(k+1,0),r=v(k+1,1-(k+1)/4);
      p.quad(b,e,r,t,col);p.quad(t,r,e,b,col);
    }
  }
}

function outfit(c:Workboat,p:Paint,q:Paint,a:Livery) {
  const {id,L,B,dy,by,bz,bl}=c;
  const polar=id==='sh_borealis',survey=id==='sh_lanternreef';
  if(polar){
    // Ice-blue foredeck hatch covers and louvred cheeks on both original stacks.
    for(const z of [.258*L,.342*L]){
      const y=dy(z+3.72);
      q.block(0,dy(z-3.72)-.084,z,B*.29,y-dy(z-3.72)+.16,7.44,a.deep,.482,slate);
      hatch(p,0,y+.068,z,B*.26,6.904,edge);
    }
    for(const s of [-1,1]){
      const x=s*.26*B,z=bz-bl*.53;
      const wall:Surface=(u,v,d)=>pt(x+s*(1.925-v*.05+d),by+v,z-s*u);
      vent(p,wall,-1.54,2.32,3.08,1.87,.048);
      for(const [y,h,col] of [[4.74,1.51,ivory],[6.25,.418,vermilion]])
        p.patch(wall,-1.64,y,3.28,h,.039,col);
      p.text(wall,'48',0,4.94,1.1,.062,a.deep);
      for(const t of [-1,1]){
        const v=pt(x,by+7.86,z+t*1.1);
        q.tube(v,v.clone().add(pt(0,.49,0)),.787,slate,10,.748,true);
        p.tube(v.clone().add(pt(0,.477,0)),v.clone().add(pt(0,.52,0)),.591,ink,10,.598,true);
      }
      raft(p,s*B*.316,dy(-.165*L),-.165*L);
    }
  }else if(survey){
    const z=-L*.093,y=dy(z);
    q.block(0,y-.076,z,8.7,3.12,6.7,ivory,.35,edge,0x879a9b);
    q.block(0,y+3.035,z,8.87,.196,6.84,a.deep,.37,a.color);
    for(const s of [-1,1]){
      const wall=sideWall(s*4.35,y,z,s);
      door(p,wall,-1.96,.076,.032);
      vent(p,wall,.46,.65,2.13,1.72,.041,9);
      p.patch(wall,-2.81,2.58,5.62,.24,.033,brass);
      raft(p,s*6.78,y,z+1.67);
      hatch(p,s*2.253,y+3.227,z,2.45,3.89,edge);
    }
    // An observation room on the deck-facing side of the laboratory.
    const aft=endWall(0,y,z-3.35,-1);
    for(let i=-2;i<=2;i++)pane(p,aft,i*1.49-.64,1.22,1.28,1.16,.046,i+2);
    hatch(p,0,dy(.346*L)+.19,.346*L,B*.22,4.3,edge);
  }else{
    // Twin orange rescue stores with roller shutters and contrasting awnings.
    const z=-L*.078,y=dy(z);
    for(const s of [-1,1]){
      const x=s*B*.237;
      q.block(x,y-.07,z,3.78,2.594,6.84,vermilion,.26,ivory,a.deep);
      q.block(x,y+2.52,z,3.96,.204,7.04,ivory,.345,edge);
      const wall=sideWall(x+s*1.89,y,z,s);
      vent(p,wall,-2.647,.281,3.38,1.93,.028,11);
      door(p,wall,1.94,.045,.029);
      const aft=endWall(x,y,z-3.42,-1);
      ring(p,aft,.64,1.53,.081);
      p.text(aft,'17',-.73,.984,.94,.031,ivory);
      for(let i=-1;i<=1;i++)p.block(x+1.52*i,y+2.721,z,.061,.058,6.42,slate);
      for(const i of [-1,1])raft(p,x,y+2.725,z+i*1.425);
      raft(p,s*B*.281,dy(.017*L),.017*L);
    }
  }
}

export function hasCivilFinish(id:string):id is keyof typeof colors {
  return Object.prototype.hasOwnProperty.call(colors,id);
}
export function addCivilFinish(c:Workboat) {
  if(!hasCivilFinish(c.id))return;
  const a=colors[c.id];
  const fine=new Paint(),body=new Paint();
  for(const s of [-1,1])flanks(c,fine,body,a,s);
  bridge(c,fine,body,a);
  outfit(c,fine,body,a);
  c.p.add(c.trim,body.mesh());
  c.dp.add(c.trim,fine.mesh());
}
