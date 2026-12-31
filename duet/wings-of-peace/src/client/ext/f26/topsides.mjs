import { TAU, tint, tone, at, plus, oval, corners } from './atelier.mjs';
import { deckHeight, beam } from './hulls.mjs';
const coal=0x202e37, line=0x3f4c52, ivory=0xe1e2cf, oak=0x966b44;

export function topsides(m,s) {
  const {house:h,shade:d,trim:g,deck:wood}=s;
  const sides=[-1,1], H=z=>deckHeight(s,z);
  function fence(points,height=.13) {
    if(!m.near)return;
    m.use('trim');
    const lift=v=>v.map(p=>plus(p,[0,height,0]));
    m.line(lift(points),.009,ivory,4,true);
    m.line(points.map(p=>plus(p,[0,height*.48,0])),.006,d,3,true);
    for(let i=0;i<points.length;i++) {
      const a=points[i],b=points[(i+1)%points.length];
      const count=Math.ceil(Math.hypot(a[0]-b[0],a[2]-b[2])/.29);
      for(let j=0;j<count;j++){
        const p=at(a,b,j/count);m.stick(p,plus(p,[0,height,0]),.009,d,4);
      }
    }
    m.use();
  }
  function panes(a,b,y,hh) {
    const width=Math.hypot(...a.map((v,k)=>v-b[k]));
    if(width<.08)return;
    const n=Math.max(1,Math.round(width/.175));
    const out=[(b[2]-a[2])*.006/width,0,(a[0]-b[0])*.006/width];
    const pt=(k,dy)=>plus(at(a,b,k/n),[out[0],y+dy,out[2]]);
    m.use('glass');
    for(let k=0;k<n;k++) {
      m.face(pt(k+.072,0),pt(k+.93,0),pt(k+.93,hh),pt(k+.072,hh),0x101f2a,0x447886);
      m.face(pt(k+.15,hh*.14),pt(k+.33,hh*.14),pt(k+.74,hh*.92),pt(k+.59,hh*.92),0x1d4653,0x80adad);
    }
    m.use('trim');
    m.stick(pt(0,-.012),pt(n,-.012),.011,g,4);
    m.use();
  }
  function cabin(z,y,w,e,k,options={}) {
    const {x=0,cut=.39,round=false,windows=true,rail=false,roof=wood,wall=h}=options;
    const ring=(v,p)=>round?oval(x,v,z,w+p,e+p,m.near?20:9):corners(x,v,z,w+p,e+p,cut);
    if(!m.near) {
      m.solid(ring(y,0),ring(y+k,0),windows?tone(wall,d,.25):wall,roof);
      if(windows)m.belt(ring(y+k*.63,.02),ring(y+k*.86,.02),coal);
      return;
    }
    m.belt(ring(y,0),ring(y+k-.037,0),tint(wall,.65),wall);
    m.cap(ring(y,0),d,false);
    m.belt(ring(y,.018),ring(y+.046,.018),d);
    const pts=ring(y,0);
    if(windows)for(let j=0;j<pts.length;j++)panes(pts[j],pts[(j+1)%pts.length],.5*k,Math.min(.18,k*.36));
    else for(const side of sides) {
      const sideX=x+side*(w/2+.007);
      const count=Math.max(1,Math.floor((round?.24:e-cut*Math.min(w,e))/.274));
      for(let j=0;j<count;j++){
        const u=z+(j-(count-1)*.5)*.257;
        if(j===0 && k>.33){
          m.block(sideX,y+.02,u,.022,.286,.154,d);
          m.block(sideX+side*.015,y+.03,u,.014,.256,.135,tint(h,.85));
          m.block(sideX+side*.026,y+.138,u+.043,.015,.018,.048,g);
        }else if(j%4===2){
          m.block(sideX,y+.107,u,.02,.146,.18,coal);
          for(let r=0;r<4;r++)m.block(sideX+side*.014,y+.118+r*.035,u,.014,.01,.179,h);
        }else{
          m.stick([sideX,y+k*.57,u],[sideX+side*.015,y+k*.57,u],.052,g,9);
          m.stick([sideX+side*.015,y+k*.57,u],[sideX+side*.021,y+k*.57,u],.039,coal,9);
        }
      }
    }
    m.solid(ring(y+k-.046,.103),ring(y+k-.018,.103),d);
    m.belt(ring(y+k-.018,.112),ring(y+k,.112),h);
    m.use('timber');
    m.cap(ring(y+k,.112),roof);
    m.use();
    if(rail)fence(ring(y+k,.073));
  }
  function gallery(z,y,w,e,round=false) {
    if(round)m.drum(0,y-.08,z,w,.08,e,d,m.near?22:9,wood);
    else m.block(0,y-.08,z,w,.08,e,d,.37,wood);
    if(!m.near)return;
    m.use('timber');
    m.cap(round?oval(0,y+.003,z,w-.03,e-.03,22):corners(0,y+.003,z,w-.03,e-.03,.37),wood);
    m.use();
    const points=round?oval(0,y,z,w-.025,e-.025,22):corners(0,y,z,w-.025,e-.025,.37);
    fence(points,.122);
    for(const side of sides)for(const k of [-.24,0,.24]){
      m.stick([side*w*.24,y-.287,z+e*k],[side*w*.458,y-.078,z+e*k],.023,h,4);
    }
  }
  // Closed, simplified masses only. No apertures, barrels, functional parts or joints.
  function shoulder(z,w,e,k,base=0,x=0) {
    const y=H(z)-.032, top=y+base+k;
    m.drum(x,y,z,w*.88,base+.16,e*.93,d,m.near?18:8,h);
    const a=corners(x,y+base+.103,z,w,e,.52);
    const b=corners(x,top-.075,z,w*.95,e*.92,.56);
    const c=corners(x,top,z,w*.77,e*.79,.55);
    m.solid(a,b,s.hull,d);
    m.solid(b,c,h,tint(h,.9));
    if(!m.near)return;
    m.line(a,.017,d,5,true);
    for(const side of sides){
      for(let j=-1;j<=1;j++){
        const v=z+j*e*.144;
        m.stick([x+side*w*.5,y+base+.13,v],[x+side*w*.476,top-.081,v],.011,h,4);
      }
      m.block(x+side*w*.2,top,z,.135,.024,e*.32,d,.32,h);
      m.block(x+side*w*.2,top+.023,z,.11,.013,e*.27,tint(h,.85),.2);
    }
    m.block(x,top,z,.035,.008,e*.768,d);
    m.block(x,top+.008,z,.63*w,.006,.017,d);
    m.use('trim');
    if(w>1){
      for(const sign of sides){
        for(let i=0;i<7;i++){
          const a=[x+sign*w*.227,top+.024,z+(i-3)*e*.032];
          m.stick(a,plus(a,[-sign*.075,.001,0]),.008,d,4);
        }
      }
      const a=.352*w, q=.234*e;
      for(const sign of sides) {
        m.line([[x+sign*a,top+.005,z-q],[x+sign*a,top+.005,z+q]],.007,d,4);
        for(let k=0;k<5;k++)m.drum(x+sign*a,top+.004,z+q*(k/2-1),.021,.009,.021,g,5);
      }
    }
    m.use();
  }
  function stack(z,y,w,e,k,rake=0,cap=.19) {
    const ring=(v,scale)=>oval(0,y+v*k,z+rake*v,w*scale,e*scale,m.near?24:9);
    const edge=1-cap;
    m.belt(ring(0,1.05),ring(edge,1),tint(s.pipe,.55),s.pipe);
    m.belt(ring(edge,1.012),ring(1,1.01),coal,0x35434b);
    m.belt(ring(1,1.01),ring(1,.846),0x879092);
    m.belt(ring(1,.846),ring(.855,.846),0x242c2e,0x11191f);
    m.cap(ring(.855,.846),0x121b21);
    if(!m.near)return;
    m.use('trim');
    for(const v of [.13,.42,.66,edge,1])m.line(ring(v,1.06-.044*v),.015,v===edge?g:d,5,true);
    for(const side of sides){
      const a=[side*w*.55,y+.024,z],b=[side*w*.55,y+k*.94,z+rake*.94];
      m.stick(a,b,.031,tint(s.pipe,.83),8);
      for(const c of [.14,.45,.71,.897])m.stick(at(a,b,c),plus(at(a,b,c),[-side*.06,0,0]),.017,d,5);
    }
    for(const side of sides){
      const path=v=>[side*(w*.5*(1.05-.05*v)+.022),y+v*k,z+rake*v+.069];
      for(const off of [0,.106])m.stick(plus(path(.054),[0,0,off]),plus(path(.925),[0,0,off]),.009,d,4);
      for(let v=.077;v<.92;v+=.094/k)m.stick(path(v),plus(path(v),[0,0,.106]),.006,ivory,4);
    }
    for(let j=0;j<6;j++)m.stick(ring(.984,.892)[j+3],ring(.984,.892)[21-j],.01,d,4);
    m.use();
  }
  function pennant(x,y,z,scale=1){
    const p=(i,v)=>[x+scale*(i*.038+.052*Math.sin(i*1.2)),y+scale*(.029*Math.sin(i*.96)-i*.011-v*.191*(1-.061*i)),z-i*.085*scale];
    for(let i=0;i<7;i++)for(let j=0;j<2;j++)
      m.face(p(i,j/2),p(i+1,j/2),p(i+1,(j+1)/2),p(i,(j+1)/2),j===0?s.flag:ivory);
  }
  function mast(z,y,k,kind='pole',flag=false) {
    const top=y+k,thick=kind==='tripod', cage=kind==='cage';
    if(cage) {
      const waist=t=>.188+.226*Math.pow((t-.58)/.58,2);
      const p=(j,t,side=1)=>[waist(t)*Math.cos(TAU*j/12+side*t*1.31),y+k*t,z+waist(t)*Math.sin(TAU*j/12+side*t*1.31)];
      const count=m.near?9:3;
      for(let j=0;j<12;j+=m.near?1:3)for(const side of sides){
        const path=[];
        for(let i=0;i<=count;i++)path.push(p(j,.867*i/count,side));
        m.line(path,m.near?.013:.028,s.hull,4);
      }
      for(let i=0;i<=count;i++){
        const t=.867*i/count;
        m.line(oval(0,y+k*t,z,waist(t)*2,waist(t)*2,12),m.near?.016:.027,d,4,true);
      }
      m.drum(0,top-k*.153,z,.598,.185,.598,h,12,d);
    }
    if(thick)for(const side of sides)
      m.stick([side*.7,y,z-.63],[0,y+k*.784,z],.064,s.hull,7,.051);
    const mid=y+k*(cage?.878:.695);
    m.stick([0,y,z],[0,top,z],m.near?(thick?.083:.049):.074,d,m.near?8:5,.021);
    const arm=thick?1.04:cage?.619:.73;
    if(!cage&&k>1.73){
      m.drum(0,mid-.053,z,thick?.91:.48,.075,thick?.8:.48,d,12,wood);
      if(m.near)fence(oval(0,mid+.022,z,thick?.878:.46,thick?.767:.46,12));
    }
    const cross=(height,a)=>{
      m.stick([-a,height,z],[a,height,z],m.near?.021:.031,d,5);
      if(m.near)for(const side of sides){
        m.thread([0,height+.336,z],[a*side,height,z],.006,line,.018);
        m.thread([a*side,height,z],[0,mid-.52,z],.005,line,.02);
      }
    };
    cross(mid+.22,arm);
    if(m.near){
      if(k>2.35&&!cage)cross(top-.274,arm*.7);
      m.drum(0,top,z,.067,.063,.067,g,8);
      for(const side of sides)m.thread([0,mid+.14,z],[side*.93,H(z+(z>0?1:-1)*.83)-.012,z+(z>0?1:-1)*.83],.007,line,.025);
      if(flag)pennant(0,top-.035,z,.9);
    }
    return [0,top-.037,z];
  }
  function launch(x,y,z,scale=1) {
    const shape=(v,a)=>[[-.135,-.68],[-.196,-.41],[-.198,.27],[-.141,.525],[0,.773],[.141,.525],[.198,.27],[.196,-.41],[.135,-.68]].reverse()
      .map(([u,t])=>[x+u*a*scale,y+(v+.066*t*t)*scale,z+t*a*scale]);
    m.solid(shape(0,.74),shape(.134,1),ivory,oak);
    if(!m.near)return;
    m.belt(shape(.134,1),shape(.164,1.02),s.shade);
    m.belt(shape(.164,1.02),shape(.164,.84),g);
    m.belt(shape(.164,.84),shape(.129,.84),d);
    for(let j=-2;j<=2;j++)m.block(x,y+.156*scale,z+j*.185*scale,.329*scale,.019,.069,wood);
    for(const dz of [-.439,.4]){
      m.block(x,y-.078,z+dz*scale,.418*scale,.099,.045,d,.09);
      const a=[x+Math.sign(x)*.197*scale,y-.103,z+dz*scale];
      const b=plus(a,[0,.48,0]),c=plus(b,[-Math.sign(x)*.23,.052,0]);
      m.line([a,b,c],.019,h,6);
      m.stick(c,plus(c,[0,-.203,0]),.007,d,4);
    }
  }
  function boats(z,y,x,scale=1) {for(const side of sides)launch(side*x,y,z,scale);}
  function wheel(x,y,z,side){
    const path=Array.from({length:21},(_,i)=>[x,y+.092*Math.sin(TAU*i/20),z+.092*Math.cos(TAU*i/20)]);
    for(let j=0;j<20;j++)m.stick(path[j],path[j+1],.025,j%5===0?ivory:0xc25337,6);
    m.stick([x-side*.079,y+.089,z],[x,y+.089,z],.015,coal,5);
    m.stick([x-side*.079,y-.069,z],[x,y-.069,z],.015,coal,5);
  }
  function fittings(){
    m.use('trim');
    for(const sign of sides) {
      const ladder=[-.39,-.105,.061,.193,-.081,-.289][s.ordinal];
      const center=ladder*s.L;
      // Short boarding ladder and rings on the outer painted band.
      const sidePoint=(z,height,off=.048)=>[sign*(beam(s,z)*(1-s.flare*(1-height/H(z)))+off),height,z];
      for(const dz of [-.114,.114]){
        const z=center+dz;
        m.line([sidePoint(z,.253),sidePoint(z,H(z)+.2),sidePoint(z,H(z)+.2,-.047),sidePoint(z,H(z),-.074)],.016,ivory,6);
        for(const y of [.352,H(z)-.132])m.stick(sidePoint(z,y),sidePoint(z,y,-.044),.013,d);
      }
      for(let y=.29;y<H(center)+.14;y+=.089)m.stick(sidePoint(center-.11,y),sidePoint(center+.11,y),.014,g,5);
      for(let i=0;i<3;i++){
        const z=s.L*[-.466,.037,.433][i];
        if(Math.abs(z-center)<.34)continue;
        wheel(sign*(beam(s,z)+.012),H(z)+.046,z,sign);
      }
      // Deck edge cable coils and small bracing under the overhanging walkways.
      for(const t of [-.757,.708]){
        const z=t*s.L,x=sign*beam(s,z)*.786;
        for(let n=0;n<4;n++)m.line(oval(x,H(z)+.037+n*.008,z,.147+n*.024,.238+n*.018,16),.012,0x9f7651,4,true);
      }
    }
    const z=[-5.29,-4.364,-5.44,-5.406,-5.607,-8.16][s.ordinal];
    const bend=s.ordinal===5;
    // Low timber vent on the broad afterdeck. Cross slats mark the different yards.
    const x=bend?.543:.923;
    for(const sign of sides) {
      const y=H(z);
      m.block(x*sign,y-.013,z,.313,.078,.619,d,.15,oak);
      for(let k=0;k<4;k++) {
        m.block(x*sign,y+.066,z+(k-1.5)*.132,.246,.035,.098,coal,.12);
        m.block(x*sign,y+.097,z+(k-1.5)*.132,.224,.014,.079,0x769295,.1);
      }
      for(const dx of [-.071,.071])m.stick([x*sign+dx,y+.117,z-.276],[x*sign+dx,y+.117,z+.276],.01,g,4);
    }
    m.use();
  }
  function finish(a,b) {
    if(!m.near)return;
    m.use('trim');
    fittings();
    m.use('trim');
    if(a&&b)for(const offset of [0,-.141])m.thread(plus(a,[0,offset,0]),plus(b,[0,offset,0]),.007,line,.139);
    for(const side of sides){
      const z=side*s.L*.981,y=H(z);
      m.stick([0,y,z],[0,y+.693,z+side*.084],.019,d,6,.011);
      if(side<0)pennant(0,y+.63,z-.072);
      if(side>0&&a)m.thread(a,[0,y+.662,z+.08],.006,line,.15);
      if(side<0&&b)m.thread(b,[0,y+.662,z-.08],.006,line,.155);
    }
    for(const sign of sides) {
      for(const t of [-.68,.733,-.588,.615]){
        const z=s.L*t,x=sign*beam(s,z)*.779,y=H(z);
        m.block(x,y,z,.184,.093,.418,d,.14,h);
        for(let j=0;j<6;j++)m.block(x,y+.094,z+(j-2.5)*.057,.148,.018,.025,s.hull);
      }
    }
    m.use();
  }
  return {cabin,gallery,shoulder,stack,mast,boats,finish,H};
}
