import {both,pi,cos,sin,black,tire,hub,silver,brass,bone,red,wood,ply,pane,tint} from './geometry.js';

export function wheels(g,x,z,r,w,paint,old=false,y=r){
 const n=g.count(32,16,8), half=w/2;
 for(const s of both){
  const pos=s*x;
  const outer=x+half;
  const disk=(dx,Radius,d,c,m=n)=>g.disc(0,s*(outer+dx),y,z,Radius*r,d,c,m);
  g.spin(0,pos,y,z,g.near?[[-half,.84*r],[-half*.81,.976*r],[-half*.44,r],[half*.44,r],[half*.81,.976*r],[half,.84*r]]:
   g.mid?[[-half,r*.83],[-half*.75,r],[half*.75,r],[half,r*.83]]:[[-half,r],[half,r]],tire,n);
  disk(.002,.55,.025,old?bone:paint,g.count(26,12,6));
  if(!g.mid)continue;
  disk(.014,.492,.024,black);disk(.029,.437,.032,paint);
  disk(.052,.22,.066,old?silver:hub,16);
  if(!g.near)continue;
  disk(.015,.66,.008,old?bone:0x34383a);disk(.022,.561,.009,silver);disk(.034,.50,.013,black);
  disk(.044,.416,.016,paint);disk(.081,.148,.033,old?bone:paint,16);
  for(let i=0;i<6;i++){
   const t=i*pi/3;
   g.disc(0,s*(outer+.069),y+r*.315*cos(t),z+r*.315*sin(t),r*.045,.04,silver,6);
  }
  for(let i=0;i<(r>.6?22:16);i++){
   const a=2*pi*i/(r>.6?22:16);
   const p=(f,t)=>[pos+s*w*f,y+r*(cos(t)<-.95?.973:.992)*cos(t),z+r*.992*sin(t)];
   for(const k of [-1,1])g.rod(p(0,a),p(k*.35,a+.094),r*.021,0x343739,4,r*.018);
  }
 }
}
export function fenders(g,x,z,r,w,c,y=r,span=1.54){
 const n=g.count(20,10,5);
 for(const s of both){
  for(let j=0;j<(g.near?2:1);j++){
   const xx=s*(x+(j?w*.505:0)),hw=j?.014:w/2;
   const arc=[];
   for(let i=0;i<=n;i++){
    const t=span*(i*2/n-1);
    arc.push([[-hw,r+.058],[hw,r+.058],[hw,r+.139],[-hw,r+.139]].map(([o,k])=>
     [xx+o,y+k*cos(t),z+k*sin(t)]));
   }
   g.loft(arc,j?tint(c,1.24):c);
  }
 }
}
export function lamps(g,x,y,z,r,back=false){
 const s=back?-1:1;
 for(const k of both){
  if(g.mid)g.disc(2,k*x,y,z,r*1.2,r*.93,hub,g.count(16,10,6));
  g.disc(2,k*x,y,z+s*r*.53,r,r*.25,back?red:bone,g.count(16,10,6));
  if(g.near){
   g.disc(2,k*x,y,z+s*r*.72,r*.72,r*.19,back?0xe05d36:0xfff2cf,14);
   g.disc(2,k*x+r*.24,y+r*.21,z+s*r*.84,r*.24,r*.08,back?0xffbf77:0xfffef2,8);
  }
 }
}
export function grille(g,y,z,w,h,paint,vertical=true){
 g.box(0,y,z,w,h,.095,paint,.115,3);
 g.box(0,y,z+.059,w*.89,h*.88,.045,black,.085,3);
 if(!g.mid)return;
 const n=g.near?11:5;
 for(let i=0;i<n;i++){
  const t=(i-(n-1)/2)/n;
  g.box(vertical?(.78*w*t):0,y+(vertical?0:h*.78*t),z+.09,vertical?w*.32/n:w*.793,vertical?h*.795:h*.21/n,.025,silver);
 }
 if(g.near)g.box(0,y+h*.37,z+.12,.11,.106,.048,brass,.035);
}
export function bed(g,z,w,l,bottom,c){
 g.box(0,bottom-.09,z,w,.18,l,c,.045);
 if(g.mid){
  for(const s of both){
   g.box(s*(w/2-.01),bottom-.158,z,.07,.074,l,black);
   g.box(s*(w/2-.01),bottom-.041,z,.07,.036,l,tint(c,1.35));
  }
 }
}
export function chassis(g,z,l,w=.64,y=.67){
 g.box(0,y,z,w*2,.34,l,black,.052);
 if(g.mid)for(const s of both)g.box(w*s,y-.024,z,.074,.19,l,hub);
}
export function bumper(g,z,y,w,col=silver){
 g.box(0,y,z,w,.164,.19,col,.055);
 if(g.near){
  for(const s of both)g.box(s*w*.34,y,z,.058,.211,.24,black);
  g.box(0,y,z,.384,.142,.24,black);
  for(let j=-2;j<=2;j++)g.box(.064*j,y,z,.029,.074,.247,bone);
 }
}
export function stack(g,x,y,z,h,colour=hub){
 g.disc(1,x,y+h*.5,z,.053,h,black,10);
 g.disc(1,x,y+h*.46,z,.104,h*.47,colour,12);
 g.disc(1,x,y+h,z,.084,.036,hub,10);
 if(g.near)g.disc(1,x,y+h+.02,z,.05,.012,black,10);
}
export function seat(g,x,y,z){
 g.box(x,y,z,.54,.145,.44,0x613c27,.06);
 g.box(x,y+.16,z-.213,.51,.4,.103,0x754e33,.07);
 g.disc(1,x,y-.22,z,.091,.433,hub,8)
}
export function canopy(g,x,y,z,w,d,c,base){
 for(const s of both)for(const t of both)g.box(x+s*(w/2-.08),(base+y)/2,z+t*(d/2-.105),.052,y-base,.052,hub);
 g.box(x,y,z,w,.114,d,c,.052);
 if(g.mid)g.box(x,y+.079,z,w-.1,.068,d-.12,tint(c,1.12),.028)
}
export function windows(g,s,x,y,z,h,d,trim){
 g.box(s*x,y,z,.048,h,d,trim);
 g.box(s*(x+.025),y,z,.035,h-.065,d-.074,pane,0,0,2);
 if(g.near){
  g.box(s*(x+.045),y-h*.39,z,.009,h*.091,d-.075,0x668081,0,0,2);
  const edge=(u,v)=>[s*(x+.047),y+v*h,z+u*d];
  const p=[edge(-.325,-.28),edge(.005,-.28),edge(.323,.4),edge(-.007,.4)];
  g.cap(p,0x547588,s>0,2);
 }
}
export function windshield(g,y,z,w,h,trim,x=0){
 g.box(x,y,z,w,h,.08,trim,.082,3);
 g.box(x,y,z+.038,w-.092,h-.076,.05,pane,.055,3,2);
 if(g.mid){
  for(const s of both){
   g.box(x+s*w*.232,y-.045,z+.064,w*.442,.079,.006,0x4e7181,0,0,2);
   if(g.near){
    const p=x+s*w*.23;
    g.rod([p-.142,y-h*.4,z+.077],[p+.14,y-.06,z+.077],.013,black,4);
    g.rod([p-.048,y-.109,z+.079],[p+.236,y-.109,z+.079],.012,black,4);
   }
  }
  g.box(x,y,z+.06,.042,h,.043,trim);
 }
}
export function cabin(g,z,d,w,c,roof,base=.76,top=2.5,step=true){
 const y=(base+top)/2,front=z+d/2,back=z-d/2;
 g.body([[back,y,w-.19,top-base-.13,.15],[back+.133,y,w,top-base,.18],
  [front-.118,y,w,top-base,.18],[front,y,w-.158,top-base-.1,.15]],c);
 g.box(0,top-.005,z,w+.072,.153,d+.1,roof,.074,3);
 if(g.mid)g.box(0,top+.078,z-.015,w-.132,.074,d-.06,roof,.035);
 if(g.near){
  for(const k of [-2,-1,1,2])g.box(k*w*.168,top+.116,z-.015,.026,.016,d-.265,tint(roof,1.1),.006);
  g.box(0,top-.091,front+.088,w-.205,.051,.233,tint(roof,.91),.021);
  for(const s of both)g.box(s*w*.394,top-.059,front+.012,.031,.082,.161,hub);
 }
 windshield(g,top-.414,front,w-.227,.598,black);
 if(g.mid)g.box(0,top-.438,back,w*.58,.39,.022,pane,.057);
 for(const s of both){
  windows(g,s,w/2,top-.41,z,.606,d-.274,black);
  if(!g.mid)continue;
  const side=(yy,zz,h,l,col,b=.042,off=0)=>g.box(s*(w/2+off),yy,zz,b,h,l,col);
  side(top-.855,z,.045,d-.04,roof);
  side(y-.31,z+.021,.763,d-.31,tint(c,.55),.023);
  side(y-.31,z+.021,.728,d-.345,c,.025,.008);
  side(y-.091,z-d*.23,.041,.155,silver,.046,.027);
  if(step)side(base+.005,z-.081,.066,d-.16,hub,.38,.007);
  side(top-.51,front-.04,.211,.08,hub,.12,.205);
  g.rod([s*w/2,top-.667,front-.181],[s*(w/2+.209),top-.565,front-.04],.019,hub,6);
  if(g.near){
   if(step)side(base+.049,z-.081,.032,d-.19,black,.282,.072);
   side(top-.51,front-.08,.167,.023,0x90aeb1,.094,.206);
   side(top-.398,front-d*.285,.54,.034,c,.037,.048);
   // Simple diamond crest.
   const p=[[-.115,0],[0,-.14],[.115,0],[0,.14]].map(([u,v])=>[s*(w/2+.032),y-.362+u,z+v]);
   g.cap(p,bone,s<0);side(y-.36,z,.064,.082,brass,.019,.042);
  }
 }
}
export function bonnet(g,z0,z1,h,w,paint){
 const y=h-.398;
 g.body([[z0,y,w+.2,.87,.19],[z0+.32,y+.014,w,.835,.154],
  [z1-.12,y,w*.91,.79,.19],[z1,y,w*.77,.717,.133]],paint);
 grille(g,y,z1,w*.75,.735,silver);
 if(!g.mid)return;
 g.box(0,h+.041,(z1+z0)/2,.045,.044,z1-z0-.08,silver);
 for(const s of both){
  for(let j=0;j<(g.near?8:3);j++){
   const f=j/(g.near?8:3);
   g.box(s*(w*(.492-f*.026)),y+.015,z0+(z1-z0)*(.35+.407*f),.042,.32,.029,tint(paint,.48));
  }
  g.box(s*w*.523,y-.255,z0+.252,.054,.18,.05,hub);
 }
}
