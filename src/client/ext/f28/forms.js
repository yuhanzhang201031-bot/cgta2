// Purely decorative forms. The numbers below are illustration coordinates.
export const dark='252d2e', shadow='171f20', rubber='323638', edge='adb19d', light='ede7ce', glaze='*478490';
const both=[-1,1];

function wheel(g,s,x,y,z,r,road){
  const n=g.far?10:road?28:20;
  const width=road ? .38 : .27;
  const layer=(a,b,radius,col,tip=radius,nn=n)=>g.rod([s*(x+a),y,z],[s*(x+b),y,z],r*radius,col,nn,tip*r);
  if(g.far){
    layer(-width,0,1,rubber);
    layer(0,.016,.67,'@deded9');
    return;
  }
  layer(-width,-.06,1,rubber);
  layer(-.06,0,1,'3e403c',.89);
  layer(-.01,.006,.78,shadow);
  layer(0,.023,.73,'858671',.70);
  layer(.018,.03,.655,'@');
  layer(.027,.035,.535,dark);
  layer(.03,.046,.49,'@dcdccd',.4);
  layer(.042,.078,.265,'@',.22);
  layer(.076,.084,.132,edge);
  for(let i=0;i<8;i++) {
    const a=i*Math.PI/4, dy=Math.cos(a),dz=Math.sin(a);
    g.box(s*(x+.054),y+r*.34*dy,z+r*.34*dz,.018,.036,.036,'bab79b',a);
    if(road)g.box(s*(x+.033),y+r*.592*dy,z+r*.592*dz,.014,.042,.081,dark,a);
  }
  if(road)for(let i=0;i<32;i++){
    const a=i*Math.PI/16;
    g.box(s*(x-width*.52),y+(r-.014)*Math.cos(a),z+(r-.014)*Math.sin(a),width*.93,.06,r*.14,'40433f',a);
  }
}

export function belt(g,x,rear,front,count,r,shift=0){
  const y=r+.075, top=y+r+.1;
  const profile=[[rear+.32,0],[front-.4,0],[front+.07,.38],[front,top-.09],[front-.17,top],[rear+.06,top],[rear-.09,top-.16],[rear-.07,.34]];
  for(const s of both){
    g.side(s,x-.44,x-.14,profile,shadow);
    const band=profile.map(([z,h])=>[z*.97,h*.81+.095]);
    profile.forEach(([z,h],i)=>{
      const j=(i+1)%profile.length,[zz,hh]=profile[j];
      const dx=zz-z,dy=hh-h;
      const out=[0,-dx,dy];
      g.face([[s*(x-.42),h,z],[s*x,h,z],[s*x,hh,zz],[s*(x-.42),hh,zz]],rubber,out);
      g.face([[s*x,h,z],[s*x,hh,zz],[s*x,band[j][1],band[j][0]],[s*x,band[i][1],band[i][0]]],'4a4940',[s,0,0]);
      if(g.far || i===4) return;
      const span=Math.hypot(dx,dy),steps=Math.max(1,Math.round(span/.157)),a=-Math.atan2(dy,dx);
      for(let k=0;k<steps;k++){
        const f=(k+.5)/steps;
        g.box(s*(x-.185),h+dy*f,z+dx*f,.445,.058,span/steps*.67,'56554b',a);
        g.box(s*(x+.024),h+dy*f+.025,z+dx*f,.046,.061,span/steps*.53,'767260',a);
      }
    });
    const start=rear+.4+r+shift, finish=front-.45-r;
    for(let i=0;i<count;i++)wheel(g,s,x-.023,y,start+(finish-start)*i/(count-1),r,false);
    if(!g.far) for(const [z,r0] of [[rear+.22,.205],[front-.18,.205]])wheel(g,s,x-.064,.57,z,r0,false);
  }
}
export function tyres(g,x,zs,r){
  for(const s of both) for(const z of zs) {
    wheel(g,s,x,r+.012,z,r,true);
    if(!g.far) {
      const h=2*r;
      g.side(s,x-.44,x+.03,[[z-.7,h-.16],[z-.49,h+.106],[z+.49,h+.106],[z+.7,h-.16]],dark);
      g.box(s*(x-.18),h+.098,z,.45,.066,.99,'@e3e3df');
      for(const d of both)g.box(s*(x-.18),h-.003,z+d*.585,.45,.066,.32,'@e3e3df',d*.82);
    }
  }
}
export function hatch(g,x,y,z,r= .28){
  if(g.far)return;
  g.rod([x,y-.016,z],[x,y+.029,z],r,dark,14);
  g.rod([x,y+.029,z],[x,y+.066,z],r*.93,'@',14,r*.86);
  g.box(x,y+.087,z-.05,r*.7,.024,.034,edge);
  for(const s of both)g.box(x+s*.13,y+.046,z-r*.86,.1,.068,.077,'@dbdbc0');
}
export function ribs(g,x,y,z,w,l,num=9){
  if(g.far)return;
  g.box(x,y+.012,z,w,.035,l,dark);
  for(let i=0;i<num;i++)
    g.box(x,y+.035,z+l*((i+.5)/num-.5),w*.93,.036,l/num*.47,'878b76',.28);
}
export function roll(g,x,y,z,r,l){
  if(g.far)return;
  const band=(p,q,r,c)=>g.rod([x+p,y,z],[x+q,y,z],r,c,12);
  band(-l/2,l/2,r,'837656');
  for(const s of both){
    band(s*l*.5,s*l*.518,r*.77,'514f40');
    band(s*l*.517,s*l*.523,r*.48,'a39470');
    band(s*l*.31-.036,s*l*.31+.036,r*1.07,'363c34');
    g.box(x+s*l*.31,y+r,z,.105,.035,.055,'c4b594');
  }
}
export function bag(g,x,y,z,w,h,l) {
  if(g.far)return;
  g.loft([[y,w*.42,z-l*.45,z+l*.45,.045,.04,x],[y+h*.23,w*.5,z-l*.5,z+l*.5,.055,.05,x],[y+h*.86,w*.49,z-l*.48,z+l*.48,.053,.05,x],[y+h,w*.40,z-l*.42,z+l*.42,.039,.04,x]],'756a4e');
  for(const s of both) g.box(x+w*s*.28,y+h*.55,z,.055,h*.97,l*1.01,'464838');
  g.box(x,y+.67*h,z,.99*w,h*.35,l*1.03,'9f916c');
}
export function ladder(g,x,y,z,l){
  if(g.far)return;
  g.rod([x,y+.13,z-l*.5],[x,y+.13,z+l*.5],.022,'949580',6);
  for(const a of [-.5,0,.5])g.rod([x,y-.02,z+l*a],[x,y+.13,z+l*a],.024,dark,6);
}

// The graphic crest is a solid, sealed accent. There are no joints or functional parts.
export function crest(g,x,y,z,l,tone){
  const a=y+.14;
  g.loft([[y,.14,z,z+l,.05,.065,x],[a,.115,z+.03,z+l-.06,.045,.05,x]],tone);
}
export function panels(g,x,lo,hi,zs,cut=.07,tilt=0){
  for (const s of both) {
    g.box(s*(x-.127),(hi+lo)/2,(zs.at(-1)+zs[0])/2,.23,hi-lo-.06,zs.at(-1)-zs[0]-.06,dark);
    for(let i=1;i<zs.length;i++){
      const b=zs[i-1]+.012, f=zs[i]-.012;
      const low=lo+(i===1?.055:0);
      g.side(s,x-.16,x,[[b,hi],[f,hi],[f+tilt,low+cut],[f+tilt-cut,low],[b+tilt+cut,low],[b+tilt,low+cut]],'@',g.far?0:.027);
      if(!g.far) {
        for(const nz of [b+.084,f-.084])
          g.box(s*(x+.003),hi-.076,nz,.024,.045,.047,'a6a690');
        g.box(s*(x+.006),low+.061,(b+f)/2+tilt,.014,.017,f-b-2*cut-.04,'545644');
      }
    }
  }
}

const digits=['abcdef','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
const strokes={a:[0,2,2,.36],b:[1,1,.36,2],c:[1,-1,.36,2],d:[0,-2,2,.36],e:[-1,-1,.36,2],f:[-1,1,.36,2],g:[0,0,2,.36]};
export function mark(g,x,y,z,num,k=.052){
  if(g.far)return;
  const color=g.style.accent;
  for(const s of both){
    for(const dz of [0,.14]){
      const p=z+s*(.42+dz);
      for(const t of both)
        g.box(s*(x+.017),y+.078*t,p,.028,.064,.22,color,s*t*.79);
    }
    for(const [j,d] of num.split('').entries()) for(const stroke of digits[Number(d)]) {
      const [dx,dy,w,h]=strokes[stroke];
      g.box(s*(x+.013),y+k*dy,z-s*((j-.5)*k*3.6+k*dx),.019,h*k,w*k,light);
    }
  }
}

export function ends(g,w,front,back,y,y2){
  for(const s of both){
    const x=w*s;
    g.box(x,y,front,.314,.17,.123,dark);
    g.box(x,y+.022,front+.069,.19,.084,.027,'*ffedbe');
    g.box(x+s*.12,y+.022,front+.07,.036,.086,.032,'*f59736');
    g.box(s*w,y2,back,.23,.139,.123,dark);
    g.box(s*w,y2+.01,back-.065,.153,.07,.031,'*d65239');
    if(g.far)continue;
    g.box(x,y+.114,front-.045,.38,.042,.25,'@');
    g.box(x,y-.092,front+.014,.32,.03,.137,'73765f');
    g.box(s*w,y2-.14,back-.015,.15,.061,.064,edge);
  }
  if(g.far)return;
  g.box(0,y2+.03,back+.028,1.06,.67,.095,'343c37');
  g.box(0,y2+.03,back-.028,.995,.602,.054,'@e0e0e0');
  g.box(0,y2+.12,back-.067,.19,.037,.042,edge);
  for(const s of both)g.box(s*.406,y2-.237,back-.07,.11,.071,.05,dark);
}
// Flat split-wing signature on the nose. Coordinates follow this illustration's facets only.
export function wing(g,y,z,slope,size=1){
  if(g.far)return;
  const pt=(s,x,d,h)=>[s*x*size,y-d*slope*size+h,z+d*size];
  for(const s of both){
    for(const [h,offset,color] of [[.012,.018,'38403a'],[.019,0,light]]){
      const paint=(points,ink)=>g.face(points.map(([x,d])=>pt(s,x,d+offset,h)),ink,[0,1,slope]);
      paint([[0,.035],[.058,-.051],[.338,-.142],[.246,-.012],[.07,.053],[0,.193]],color);
      paint([[.062,.109],[.185,.042],[.128,.127]],offset?color:g.style.accent);
    }
    for(let i=0;i<3;i++){
      const p=pt(s,.385,-.12+i*.123,.013);
      g.box(...p,.029,.017,.031,'b6b49a',Math.atan(slope));
    }
  }
}
