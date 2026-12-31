import * as T from 'three';
import {Batch, V, lerp, sample, edge, seq, shell, sides, turn, z} from './surface';
import type {Study} from './catalog';
const steel=0x8c9291, graphite=0x25292c, dark=0x151d20, warm=0xc9ae7c;
export interface Finish {s:Study; hi:boolean; paint:Batch; alloy:Batch; glass:Batch}
function collar(f:Finish,from:number,to:number,colour:string|number,depth=.008){
  const {s,hi,alloy}=f;
  alloy.grid(3,hi?72:28,(u,v)=>shell(s,lerp(from,to,u),v*turn,depth*(.62+.38*Math.sin(u*Math.PI))),colour,undefined,true);
}
function canopy(f:Finish,hood:Study['hood'][number]) {
  const {s,hi,paint,alloy,glass}=f;
  const [a,b,sill,peak,width]=hood;
  const open=s.id==='po2'||s.id==='i16';
  const profile=open?[[0,.61,.012],[.21,.91,.823],[.329,1,1]]:
    s.id==='mig3'?[[0,.64,.055],[.22,.949,.942],[.36,1,1],[.68,.942,.932],[.86,.738,.65],[1,.443,.336]]:
    s.id==='la7'?[[0,.644,.035],[.24,1,.895],[.374,1,1],[.65,.97,.902],[.88,.692,.423],[1,.23,.065]]:
    [[0,.55,.044],[.235,.931,.875],[.43,1,1],[.653,.936,.929],[.862,.688,.623],[1,.134,.056]];
  const end=open?.329:1;
  const pane=(u:number,v:number,d=0)=>{
    const [,x,y]=sample(profile,u), t=(v-.5)*Math.PI;
    const lean=Math.pow(Math.sin(t),2)*(open?.061:.047);
    return new V((width*x+d)*Math.sin(t),sill+((peak-sill)*y+d)*Math.cos(t),z(s,lerp(a,b,u+lean*(u-.53)))); 
  };
  glass.grid(hi?32:10,hi?28:12,(u,v)=>pane(end*u,v),(u,v)=>{
    const rise=Math.sin(v*Math.PI);
    const streak=Math.exp(-Math.pow((Math.abs(v-.5)-.195)*16,2)-Math.pow((u-.41)*2,2));
    return new T.Color(0x496573).lerp(new T.Color(0xd4eef1),.48*rise+.485*streak);
  },undefined,true);
  function bow(pos:number){
    const w=hi?.009:.017;
    const layers=hi?[[1.65,dark,.005],[1.18,0xa4aaa4,.011],[.91,0x455152,.015]]:[[1.65,0x414e52,.012]];
    for(const [band,color,d] of layers){
      alloy.grid(2,hi?30:12,(u,v)=>pane(Math.min(end,pos+w*band*(u*2-1)),v,d),color,undefined,true);
    }
  }
  const frames=open?[end-.015]:s.id==='mig3'?[.207,.292,.66,.869]:s.id==='la7'?[.233,.318,.632,.811]:[.226,.302,.728];
  for(const u of frames)bow(u);
  for(const k of [0,1]){
    alloy.line(seq(hi?26:9,u=>pane(u*end,k,.004)),hi?.022:.027,graphite);
    if(hi) {
      alloy.line(seq(21,u=>pane(u*end,k,.018)),.009,steel);
      alloy.line(seq(9,u=>pane(u*frames[0],.255+.49*k,.006)),.014,graphite);
      for(let i=0;i<10;i++)alloy.oval(pane(end*(i+.5)/10,k,.025),.007,.009,.01,0xd6d5c2,6);
    }
  }
  if(!open){
    // Thin lit edge over the darker lower seal and small glints on the curved panes.
    for(const k of [0,1]){
      const inside=k===0?1:-1;
      if(hi) {
        alloy.line(seq(27,u=>pane(.216+u*.541,k+inside*.02,.022)),.006,0x9ca9a1);
        glass.grid(15,3,(u,v)=>pane(.342+.264*u,k+inside*(.298+.043*u+.014*v*Math.sin(Math.PI*u)),.005),0xe7f5ff,undefined,true);
      }
    }
    const len=(b-a)*s.length;
    paint.oval(new V(0,sill+.056,z(s,lerp(a,b,.492))),width*.95,.123,len*.43,0x1c282c,hi?24:10);
    paint.oval(new V(0,sill+.216,z(s,lerp(a,b,.646))),width*.53,.191,.093,0x35302c,hi?20:9);
    if(hi) {
      paint.oval(new V(0,sill+.249,z(s,lerp(a,b,.64))),width*.39,.106,.1,0x5b4233);
      for(const side of sides)alloy.line(seq(16,u=>pane(.339+u*.416,.5+side*.452,.018)),.008,warm);
    }
    return;
  }
  // A recessed-looking opaque inset on the crown, bounded by a padded rim.
  const rim=(r:number,t:number,y:number)=>{
    const d=lerp(a,b,.597+Math.cos(t)*.391*r);
    const w=sample(s.shell,d)[1];
    const angle=Math.asin(Math.pow(Math.min(.973,width*.935*r/w),s.id==='po2'?1/.632:1))*Math.sin(t);
    return shell(s,d,angle,y);
  };
  paint.grid(hi?9:3,hi?40:14,(u,v)=>rim(u,v*turn,.015),0x141c1c);
  paint.line(seq(hi?40:16,u=>rim(1,u*turn,.031)),.037,0x4c2f21,8);
  if(hi)paint.line(seq(40,u=>rim(.957,u*turn,.057)),.009,0xb48354);
  paint.oval(new V(0,sill+.043,z(s,lerp(a,b,.881))),width*.644,.143,.089,0x503828,hi?18:8);
  if(s.id==='i16') {
    paint.oval(new V(0,.616,z(s,.58)),.208,.208,.474,s.palette[0],hi?28:12,new T.Euler(-.345,0,0));
    paint.oval(new V(0,.764,z(s,.524)),.144,.107,.064,0x2d2a26);
  }
}
function nose(f:Finish){
  const {s,hi,alloy,paint}=f, [radius,stop,hub]=s.prop;
  const po=s.id==='po2', round=s.id==='la7'||s.id==='i16';
  const [,, ,accent,trim]=s.palette;
  const propZ=z(s,stop), bodyZ=z(s,s.shell[0][0]);
  const n=hi?48:18;
  const hubInk=po?0x513e2c:accent;
  const depth=po?.066:round?.083:s.shell[0][0]+.001;
  alloy.grid(hi?21:8,n,(u,v)=>{
    const r=hub*Math.pow(Math.sin(u*Math.PI*.5),.77);
    return new V(Math.sin(v*turn)*r,Math.cos(v*turn)*r,z(s,depth*u));
  },(u)=>po?(u<.25?steel:0x574233):s.id==='yak3'?(u<.31?0x375980:u<.645?trim:accent):
    s.id==='la7'?(u<.233?trim:accent):hubInk,undefined,true);
  alloy.rod(new V(0,0,z(s,depth)),new V(0,0,bodyZ-.06),hub*.996,dark,n,hub*.83);
  if(hi){
    for(let j=0;j<12;j++){
      const t=turn*j/12;
      alloy.oval(new V(hub*.991*Math.sin(t),hub*.991*Math.cos(t),z(s,depth*.84)),.009,.009,.009,steel,6);
    }
    alloy.rod(new V(0,0,z(s,depth*.954)),new V(0,0,z(s,depth*.979)),hub*1.004,0x363335,n);
  }
  const count=po||s.id==='i16'?2:3;
  const phase=po?.893:s.id==='i16'?1.265:s.id==='la7'?.26:-.34;
  for(let i=0;i<count;i++){
    const spin=phase+turn*i/count;
    const blade=(u:number,v:number)=>{
      const [,w,t]=sample([[0,.042,0],[.219,.092,-.013],[.541,.104,.009],[.841,.076,.028],[.954,.059,.032],[1,0,.033]],u);
      const angle=v*turn,side=w*Math.cos(angle), thick=.187*w*Math.sin(angle);
      const along=lerp(hub*.683,radius,u), offset=side+t;
      return new V(along*Math.sin(spin)+offset*Math.cos(spin),along*Math.cos(spin)-offset*Math.sin(spin),propZ+thick+side*(.64-.47*u));
    };
    paint.grid(hi?25:12,hi?14:7,blade,(u,v)=>{
      if(u>.919)return po?0xbb955b:0xe2bc60;
      if(u<.086)return 0x575651;
      if(!hi)return po?0x8a512d:graphite;
      return po?new T.Color(0x804120).lerp(new T.Color(0xb77945),.5+.5*Math.cos(v*39+u*4)):v<.08?0x59594d:0x23272a;
    });
    if(hi)for(const t of [.285,.305])paint.grid(1,9,(u,v)=>{
      const p=blade(t+.009*u,.085+v*.214);p.z+=.003;return p;
    },trim);
  }
  if(po){
    alloy.oval(new V(0,0,bodyZ+.117),.354,.354,.188,0x444443,n);
    for(let j=0;j<5;j++){
      const point=(r:number,d:number)=>new V(r*Math.sin(turn*j/5),r*Math.cos(turn*j/5),bodyZ+d);
      alloy.rod(point(.231,.043),point(.542,.043),.134,graphite,hi?16:8,.114);
      alloy.oval(point(.535,.043),.126,.112,.126,0x444443,hi?14:8);
      if(hi)for(let k=0;k<9;k++)alloy.rod(point(.297+.028*k,.043),point(.311+.028*k,.043),.14-.002*k,0x767876,14);
    }
    return;
  }
  if(round){
    const r=s.shell[0][1];
    alloy.grid(1,n,(u,v)=>new V(Math.sin(v*turn)*u*r,Math.cos(v*turn)*u*r,bodyZ+.009),0x212629);
    if(s.id==='i16'){
      alloy.grid(1,n,(u,v)=>new V(Math.sin(v*turn)*u*r,Math.cos(v*turn)*u*r,bodyZ+.014),s.palette[0]);
      for(let i=0;i<9;i++){
        const t=turn*i/9;
        const p=new V(.411*Math.sin(t),.411*Math.cos(t),bodyZ+.022);
        paint.oval(p,.071,.107,.01,0x182020,hi?16:7,new T.Euler(0,0,-t));
        if(hi)alloy.oval(p.clone().multiplyScalar(.996),.054,.088,.016,0x222627,10,new T.Euler(0,0,-t));
      }
    }
    collar(f,.125,.134,steel); collar(f,.222,.23,steel);
    if(hi)for(const d of [.124,.133,.221,.23]){
      collar(f,d,d+.0019,graphite,.0108);
      for(let j=0;j<38;j++)alloy.oval(shell(s,d+.0038,j*turn/38,.013),.008,.008,.008,0xd8d5bc,6);
    }
  } else {
    collar(f,.084,.09,graphite);collar(f,.09,.093,steel);
  }
}
// Static decorative flourishes only. No interactive parts, sockets or moving joints.
function dressing(f:Finish) {
  const {s,paint,alloy,hi}=f;
  for(const side of sides) {
    const tip=edge(s,s.wings[0],side,1,false,.989,.36);
    paint.oval(tip,.044,.037,.087,side===1?0xb22522:0x218161,hi?14:7);
    if(!hi)continue;
    const po=s.id==='po2',round=s.id==='i16'||s.id==='la7';
    if(!po){
      const start=s.id==='mig3'?.198:s.id==='yak3'?.144:.251;
      const finish=round?.304:start+.147;
      const t=round?1.63:1.267;
      const point=(u:number,v:number,d:number)=>shell(s,lerp(start,finish,u),side*(t+v*(round?.206:.093)),d);
      paint.grid(20,8,(u,v)=>point(u,v*2-1,.014),0x302f2c);
      alloy.line(seq(18,u=>point(u,-1,.023)),.014,0x858179);
      alloy.line(seq(18,u=>point(u,1,.023)),.013,0x565450);
      const count=round?3:6;
      for(let i=0;i<count;i++){
        const p=point((i+.54)/count,0,.025);
        const e=new T.Euler(0,side*.33,side*.13);
        alloy.oval(p,.049,round?.084:.055,round?.048:.075,0x75665b,12,e);
        p.x+=side*.018;p.z-=.014;
        alloy.oval(p,.041,round?.068:.041,round?.035:.058,0x222428,12,e);
      }
      const a=s.wings[0][0][1],b=s.wings[0][0][2];
      const row=s.wings[0], span=row[row.length-1][0];
      paint.grid(28,10,(u,v)=>{
        const x=lerp(.53,.791,v);
        const p=edge(s,row,side,1,false,(x-row[0][0])/(span-row[0][0]),u);
        const h=shell(s,lerp(a,b,u),side*1.753);
        const rise=Math.pow(.5-.5*Math.cos(u*turn),.76);
        p.lerp(h,(1-v)*(1-v)*rise);
        p.y+=.007-.02*Math.pow(v,3)-.024*(1-rise);
        return p;
      },(u,v)=>new T.Color(s.palette[0]).multiplyScalar(.69+.22*v+.08*Math.sin(Math.PI*u)));
    }
    if(!po) {
      // Shallow metal patches on the crown, with an inset centre and rim.
      const d0=s.id==='mig3'?.317:s.id==='i16'?.277:.292;
      for(const [pos,r] of [[d0,.044],[d0-.063,.03]]) {
        const disc=(u:number,v:number,depth:number)=>{
          const angle=turn*v;
          return shell(s,pos+u*r*Math.cos(angle)/s.length,side*(.434+u*r*Math.sin(angle)/.59),depth);
        };
        alloy.grid(1,20,(u,v)=>disc(.91+.09*u,v,.009),0x2f322f);
        alloy.grid(2,20,(u,v)=>disc(.904*u,v,.0085),0x898878);
        alloy.rod(disc(.52,0,.013),disc(.52,.5,.013),.006,0x464844);
      }
      const a=s.hood[0][0],b=s.hood[0][1];
      const h0=s.id==='i16'?.82:.76;
      const rail=(t:number,v:number)=>shell(s,lerp(a+.013,b-.012,t),side*(h0+v*.031),.009);
      alloy.grid(28,3,rail,0x434946);
      alloy.line(seq(27,u=>rail(u,.11)),.005,0xaeb2a3);
      for(let i=0;i<13;i++)alloy.oval(rail((i+.5)/13,.62),.0055,.006,.0055,0xd3ccb1,6);
    }
    // Painted inspection rim, fasteners and small flush mouldings.
    for(const d of po?[.194,.229]:[.138,.228,.318]){
      for(let i=0;i<12;i++){
        const a=side*(.18+i*.189);
        alloy.oval(shell(s,d,a,.006),.009,.009,.009,0x393e3e,7);
        alloy.oval(shell(s,d,a,.012),.0048,.0048,.0048,0xadae9b,6);
      }
    }
    if(!po)for(let i=0;i<4;i++) {
      const d=.117+.043*i;
      const p=shell(s,d,side*.721,.005),q=shell(s,d+.013,side*.721,.008);
      alloy.rod(p,q,.014,0x696c65,7);
    }
  }
}
function biplane(f:Finish){
  const {s,hi,alloy,paint}=f;
  const pt=(side:number,x:number,y:number,d:number)=>new V(side*x,y,z(s,d));
  for(const side of sides){
    const lo=(n:number)=>pt(side,3.735,-.207,.263+n*.108),
          up=(n:number)=>pt(side,3.783,1.164,.206+n*.112);
    for(const k of [0,1]){
      const a=lo(k),b=up(k),c=pt(side,.405,.179,.224+k*.127),d=pt(side,.832,1.093,.186+k*.103);
      paint.rod(a,b,.042,0x735233,10);
      paint.rod(c,d,.034,0x554538,9);
      if(hi){
        paint.rod(a.clone().lerp(b,.1),a.clone().lerp(b,.905),.044,0xa07045,9);
        alloy.rod(b,pt(side,.659,-.399,.256+k*.113),.008,0x424647,5);
        alloy.rod(a,d,.008,0x424647,5);
        alloy.rod(a,up(1-k),.006,0x313435,5);
        for(const p of [a,b,c,d])alloy.oval(p,.056,.058,.088,graphite,9);
      }
    }
    const wheel=pt(side,.847,-1.268,.239);
    for(const d of [.192,.355])alloy.rod(wheel,pt(side,.296,-.377,d),.039,0x4b513e,9);
    const tyre=(u:number,v:number)=>{
      const a=u*turn,b=v*turn,r=.266+.084*Math.cos(b);
      return new V(wheel.x+.084*Math.sin(b),wheel.y+r*Math.cos(a),wheel.z+r*Math.sin(a));
    };
    paint.grid(hi?40:15,hi?12:6,tyre,0x27282a);
    paint.oval(wheel,.066,.216,.216,s.palette[0],hi?20:8);
    alloy.oval(wheel.clone().add(new V(side*.063,0,0)),.027,.071,.071,steel,12);
  }
  alloy.rod(pt(1,.85,-1.268,.239),pt(-1,.85,-1.268,.239),.045,0x5d6156,10);
  paint.rod(pt(1,0,.024,.87),pt(1,0,-.315,.94),.031,0x614b32,8);
}
export function finish(f:Finish){
  nose(f); for(const h of f.s.hood)canopy(f,h);
  dressing(f);if(f.s.id==='po2')biplane(f);
}

