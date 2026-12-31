import { TAU, section, mix, at, tint, tone, random } from './atelier.mjs';

const rubber=0x293b46, rust=0x883f31, cord=0x5b635e, cream=0xf5e5bd;
export function deckHeight(s,z){return section(s.sheer,z/s.L);}
export function beam(s,z){return section(s.beam,z/s.L)*s.B;}
function sample(s,t,v,side) {
  const round=Math.pow(Math.max(0,-v),1.95);
  const x=section(s.beam,t)*s.B*(1-(1-v)*s.flare-.14*round);
  return [side*x, v<0?v:section(s.sheer,t)*v, s.L*t-(1-v)*(t>0?s.rake:-s.stern)*Math.pow(Math.abs(t),4)];
}
function circle(y,z,r,n,point) {
  return Array.from({length:n},(_,i)=>point(y+Math.sin(TAU*i/n)*r,z+Math.cos(TAU*i/n)*r));
}
function weather(m,s,side,rng) {
  const pt=(v,t,lift=.008)=>{
    const p=sample(s,t,v,side); p[0]+=side*lift;return p;
  };
  // The rings, dark glass and patina follow the actual curvature of the paint.
  for(let j=0;j<2;j++)for(let k=0;k<67;k++){
    if(j===1&&(k<9||k>52||k%6===0)||k%16===11)continue;
    const t=(k-33)*.0277+.006*j;
    if(s.sheer.some(([u])=>Math.abs(t-u)<.012))continue;
    const h=section(s.sheer,t), y=(j?.49:.762)*h, r=j?.033:.045;
    const ring=(size,lift)=>circle(y,t*s.L,size,9,(b,a)=>pt(b/h,a/s.L,lift));
    m.use('trim');
    const edge=ring(r,.008), glass=ring(r*.705,.018);
    m.belt(edge,glass,tint(s.shade,.55),rng()>.72?s.trim:0xa8b5b0);
    m.use('glass'); m.cap(glass,0x152e3d);
    m.use();
    if(rng()<.44){
      const lo=y/h-.07-rng()*.23;
      m.face(pt(lo,t-.0006,.005),pt(lo+.02,t+.0007,.005),pt(y/h,t+.003,.005),pt(y/h,t-.002,.005),
        tint(s.hull,.89),tone(s.hull,0x7c442e,.4));
    }
  }
  m.use('trim');
  // A short, broken line of fasteners on the upper seam.
  for(let i=0;i<134;i++){
    const u=(i-67)*.01386;
    if(s.sheer.some(([t])=>Math.abs(t-u)<.017))continue;
    const edge=circle(.891,u*s.L,.012,5,(v,z)=>pt(v,z/s.L,.007));
    m.cap(edge,i%3?0x54636b:0x92a1a6);
  }
  m.use();
  // Vertical feathered scuffs along the waterline.
  for(let i=0;i<245;i++) {
    const t=rng()*1.86-.93, v=.18+rng()*.18, w=.0006+rng()*.006;
    if(s.sheer.some(([u])=>Math.abs(t-u)<.019))continue;
    m.face(pt(.152,t,.004),pt(.159,t+w,.004),pt(v,t+w*.65,.004),null,
           tone(s.hull,0x436661,.53),tint(s.hull,.87));
  }
}
// Horizontal boards are clipped to each section. The board spacing never fans out.
function decking(m,s,A,B,rng) {
  const [z,w,h]=A,[zz,ww,hh]=B;
  m.use('timber');
  if(!m.near) {
    m.face([-w,h,z],[w,h,z],[ww,hh,zz],[-ww,hh,zz],s.deck);
    return;
  }
  const stride=.082,n=Math.ceil(Math.max(w,ww)/stride);
  for(let i=-n;i<n;i++){
    const x=i*stride;
    const p=(d,v,b,c)=>[Math.min(b,Math.max(-b,x+d)),c,v];
    const grain=.93+.092*Math.sin((i+s.seed)*49.47)+rng()*.05;
    const c=tint(s.deck,grain);
    const rect=(dl,dr,col)=>{
      const a=p(dl,z,w,h),b=p(dr,z,w,h),d=p(dl,zz,ww,hh),e=p(dr,zz,ww,hh);
      if(b[0]-a[0]<1e-6) {
        if(e[0]-d[0]>1e-6)m.face(a,d,e,null,col);
      } else if(e[0]-d[0]<1e-6)m.face(a,e,b,null,col);
      else m.face(b,a,d,e,col);
    };
    rect(0,.004,tint(c,.45));
    rect(.004,stride,c);
  }
  m.use();
}
export function drawHull(m,s) {
  const rng=random(s.seed);
  const stations=new Set([...s.beam,...s.sheer].map(p=>p[0]));
  if(m.near)for(let i=0;i<=66;i++) {
    const u=i/33-1;
    if(![...stations].some(t=>Math.abs(t-u)<.007))stations.add(u);
  }
  const keys=[...stations].sort((a,b)=>a-b);
  const bands=m.near?
    [[-.82,.014,0x592e2a,0x9a4732],[.014,.082,0xa94730,0xb2563f],[.082,.15,0x172931,0x2f4146],
     [.15,.39,tint(s.hull,.55),tint(s.hull,.85)],[.39,.405,s.shade,tint(s.hull,.86)],
     [.405,.63,tint(s.hull,.84),s.hull],[.63,.642,tint(s.hull,.65),s.hull],[.642,.916,s.hull,tint(s.hull,1.1)],
     [.916,.949,tint(s.shade,.76),s.shade],[.949,.985,tint(s.house,.88),s.house],[.985,1,s.shade,s.shade]]:
    [[-.82,.11,rust,rust],[.11,.92,tint(s.hull,.61),s.hull],[.92,1,s.shade,s.house]];
  for(let i=1;i<keys.length;i++){
    const a=keys[i-1],b=keys[i], first=sample(s,a,1,1),last=sample(s,b,1,1);
    decking(m,s,[first[2],first[0],first[1]],[last[2],last[0],last[1]],rng);
    m.use();
    for(const side of [-1,1])for(const [v,u,c,d] of bands){
      const light=m.near?.945+rng()*.095:1;
      m.face(sample(s,a,v,side),sample(s,b,v,side),sample(s,b,u,side),sample(s,a,u,side),
        tint(c,light),tint(d,light));
    }
    m.face(sample(s,a,-.82,-1),sample(s,b,-.82,-1),sample(s,b,-.82,1),sample(s,a,-.82,1),0x54302d);
  }
  for (const t of [-1,1])for(const [v,u,c,d] of bands)
    m.face(sample(s,t,v,-1),sample(s,t,v,1),sample(s,t,u,1),sample(s,t,u,-1),c,d);
  if(!m.near)return;
  for(const side of [-1,1]){
    weather(m,s,side,rng);
    m.use('trim');
    const rail=(t,h)=>{
      const p=sample(s,t,1,side);p[0]*=.97;p[1]+=h;return p;
    };
    for(const [h,r,c] of [[.012,.023,s.shade],[.075,.006,cord],[.155,.009,cream]]) {
      const pts=keys.map(t=>rail(t,h));
      m.line(pts,r,c);
    }
    for(const t of keys)m.stick(rail(t,-.008),rail(t,.16),.009,s.house,4);
  }
  for(const side of [-1,1])for(const t of [-.835,-.785,.799,.851]){
    const z=t*s.L,x=beam(s,z)*side*.55,y=deckHeight(s,z);
    m.block(x,y,z,.21,.035,.34,s.shade,.21);
    for(const dz of [-.088,.088]){
      m.drum(x,y+.033,z+dz,.076,.1,.076,rubber,8);
      m.drum(x,y+.128,z+dz,.099,.019,.099,0x80918e,8);
    }
  }
  for(const t of [-.91,.916]){
    const z=t*s.L,y=deckHeight(s,z);
    m.drum(0,y,z,.24,.09,.24,rubber,12);
    m.drum(0,y+.084,z,.19,.08,.19,s.trim,12);
    m.drum(0,y+.16,z,.23,.02,.23,s.house,12);
    for(let j=0;j<3;j++) {
      const p=[];for(let k=0;k<22;k++)p.push([(.14+j*.017)*Math.cos(k*TAU/22),y+.04-(t<0?1:-1)*.016*Math.sin(k*TAU/22),z+(.19+j*.024)*Math.sin(k*TAU/22)]);
      m.line(p,.009,0xa88053,4,true);
    }
  }
  m.use();
}
