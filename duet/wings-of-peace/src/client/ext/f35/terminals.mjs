import { TAU, mix, seed, tint } from './forms.mjs';

// Fixed, unnumbered paint and a striped cloth sculpture. No functional objects.
export function airside(ctx) {
  const {k, far, hard:g, earth, lamps, area:{level:y}}=ctx;
  const paint=0xf7f0d5, deck=0x62686a;
  const sand=[0xceb483,0x808383,0xb67e57][k];
  const axis=[-5,12,8][k], face=k===1 ? -1 : 1;
  const f=y+.16;
  earth.box(0,y-.03,0,105,.24,6.9,sand);
  earth.box(0,f-.08,0,103,.16,5.9,[0x565c60,0x454c54,0x665f58][k]);
  // A single low plinth under each concourse.
  earth.box(axis,y-.21,face*6,30,.64,6.28,[0xbcb6a0,0x999d9c,0xcca67d][k]);
  g.box(0,f+.015,-2.58,101,.022,.106,paint);
  g.box(0,f+.015, 2.58,101,.022,.106,paint);
  for(let i=-10;i<=10;i++) g.box(i*4,f+.017,0,2.33,.027,.164,paint);
  for(const sign of [-1,1]) {
    for(const side of [-1,1]) {
      for(let i=0;i<4;i++)
        g.box(sign*48.6,f+.024,side*(.49+i*.48),3.25,.03,.233,paint);
      g.box(sign*42.35,f+.022,side*1.62,1.65,.03,.38,paint);
      if(!far) {
        g.beam([sign*46.1,f+.031,side*1.32],[sign*44.8,f+.031,0],.15,paint,.022);
        g.box(sign*50.82,f+.027,side*1.29,.21,.024,2.51,paint);
      }
    }
  }
  if(far) return;
  const rng=seed(3184);
  for(let i=-11;i<=11;i++) {
    for(const side of [-1,1]) {
      const x=i*4.55, z=side*3.12;
      g.drum(x,y+.09,z,.083,.059,.101,0x474442,6);
      lamps.box(x,y+.22,z,.117,.059,.1,0xffcf84);
    }
  }
  for(let i=0;i<190;i++) {
    const x=rng()*80-40, z=(rng()>.5?1:-1)*(.29+rng()*.58);
    g.box(x,f+.006,z,.17+rng()*1.71,.009,.023+rng()*.044,
      mix([0x565c60,0x454c54,0x665f58][k],0x272629,rng()*.39));
  }
  for(let i=-6;i<=6;i++) {
    g.box(axis+i*2.32,y+.116,face*6.01,.028,.01,5.86,0x817b71);
  }
  for(let i=-1;i<=1;i++) {
    const x=axis+i*8.4;
    g.box(x,y+.132,face*5.87,5,.014,.092,0xf2bd59);
    for(let s of [-1,1]) g.box(x+2.5*s,y+.132,face*5.25,.1,.013,1.33,0xf2bd59);
  }
  const x=[-24,-17,-16][k], z=face*6, pole=y+3.32;
  g.drum(x,y-.7,z,.075,.051,4.05,deck,7);
  g.drum(x,y-.24,z,.25,.22,.41,0xf7f2d8);
  for(let i=0;i<6;i++) {
    const ring=t=> Array.from({length:8},(_,j)=>{
      const a=j*TAU/8,r=.26-t*.024;
      return [x+t*.312,pole-.03*t-.006*t*t+r*Math.sin(a),z+r*Math.cos(a)];
    });
    const c=i%2 ? paint : 0xf15626;
    g.loft([ring(i),ring(i+1)],[c],c);
  }
}

function beacon(ctx,x,z,c,base) {
  const {hard:g,glass,lamps,far,area:{level:y}}=ctx;
  const n=ctx.k===1 ? 8 : far?6:10;
  g.drum(x,y-1,z,1.53,.96,6.65,base,n);
  g.drum(x,y+4.67,z,1.125,1.15,.47,c,n);
  g.drum(x,y+5.24,z,1.2,1.89,.45,0x364954,n);
  g.drum(x,y+5.69,z,1.91,1.91,.16,base,n);
  glass.drum(x,y+5.85,z,1.39,1.59,1.24,0x326079,n);
  g.drum(x,y+7.09,z,1.84,1.79,.2,c,n);
  if(ctx.k===2) dome(ctx,x,y+7.29,z,1.2,c);
  else g.drum(x,y+7.29,z,1.71,.36,.54,base,n);
  if(far) return;
  g.drum(x,y+7.81,z,.064,.039,.84,0x5f6e70);
  lamps.drum(x,y+8.64,z,.11,.1,.16,0xff6e46);
  for(let j=0;j<3;j++) {
    const h=1+j*1.22, r=(1.53-(h+1)*.57/6.65);
    g.drum(x,y+h,z,r+.036,r+.009,.077,c,n);
    for(const s of [-1,1]) {
      glass.box(x,y+h+.44,z+s*(r-.018),.48,.41,.067,0x375c68);
      g.box(x,y+h+.21,z+s*(r-.018),.57,.064,.153,c);
    }
  }
  for(let i=0;i<n;i++) {
    const a=TAU*i/n;
    const p=(r,h)=>[x+Math.cos(a)*r,y+h,z+Math.sin(a)*r];
    g.beam(p(1.4,5.85),p(1.6,7.1),.081,base);
    g.beam(p(1.8,5.85),p(1.8,6.28),.043,0x495764);
    g.beam(p(1.8,6.28),[x+Math.cos(a+TAU/n)*1.8,y+6.28,z+Math.sin(a+TAU/n)*1.8],.045,base);
  }
}

function hut(ctx,x,z,y,r) {
  const {hard:g,glass,far}=ctx;
  g.drum(x,y-.1,z,r*1.1,r*1.1,.24,0xad7045);
  for(let i=0;i<4;i++) {
    const a=i*TAU/4+.78;
    g.drum(x+r*.78*Math.cos(a),-.4,z+r*.78*Math.sin(a),.11,.1,y+.4,0x825039,5);
  }
  glass.drum(x,y+.14,z,r*.77,r*.77,1.41,0x296475);
  g.drum(x,y+1.55,z,r*1.15,.13,1.26,0xc58338);
  if(far) return;
  for(let j=0;j<8;j++) {
    const a=TAU*j/8;
    g.beam([x+r*1.1*Math.cos(a),y+1.61,z+r*1.1*Math.sin(a)],[x,y+2.87,z],.066,0xeeba67);
  }
  g.drum(x,y+1.51,z,r*1.2,r*1.18,.11,0xf6d593);
  g.drum(x,y+2.68,z,.21,.08,.37,0xf7e5bc);
  for(let i=0;i<8;i++) {
    const a=i*TAU/8;
    g.drum(x+Math.cos(a)*r*.81,y+.13,z+Math.sin(a)*r*.81,.073,.073,1.5,0xffe7bc,5);
  }
}

export function shell(ctx) {
  const {hard:g,glass,lamps,far,area:{level:y}}=ctx;
  const ivory=0xfff8dc, oak=0xb86e39, teal=0x276b72;
  g.box(-5,y-.1,11.65,24,.56,5.55,0xb59467);
  glass.box(-5,y+1.42,11.6,20,2.49,3.35,0x1c6977);
  const h=y+2.65;
  for(let i=0;i<3;i++) {
    // Three unequal pearl vaults bending toward the water.
    const center=-5+7*i-7, rise=i===1 ? 2.9 : 1.98;
    const curve=(a,s)=>[center+3.58*Math.cos(a),h+Math.sin(a)*rise*(.94+.2*s)+.25*s,11.72+s*2.75];
    const n=far?6:16;
    for(let j=0;j<n;j++) {
      const a=Math.PI*j/n,b=Math.PI*(j+1)/n;
      g.quad(curve(a,-1),curve(a,1),curve(b,1),curve(b,-1),tint(ivory,.98+.014*(j%2)));
      glass.tri([center,h+.24,13.38],curve(a,.613),curve(b,.613),teal);
      glass.tri([center,h-.24,9.95],curve(a,-.64),curve(b,-.64),teal);
      if(!far) {
        for(const side of [-1,1]) g.beam(curve(a,side),curve(b,side),.125,oak);
        if(j%2===0) g.beam(curve(a,-1),curve(a,1),.049,0xd0b384);
      }
    }
    for(const e of [-1,1]) {
      const x=center+e*3.26;
      g.beam([x,y+.1,13.89],[x+.42*e,h+1.06,14.03],.25,oak);
      g.beam([x,y+.1,9.45],[x+.42*e,h+.55,9.39],.22,oak);
    }
    if(!far) {
      for(let j=-3;j<=3;j++) {
        const x=center+j*.96;
        g.box(x,y+1.45,13.34,.074,2.64,.13,ivory);
        g.box(x,y+1.45,9.87,.074,2.64,.13,ivory);
      }
      g.box(center,y+2.32,13.45,6.87,.085,.12,ivory);
      for(let p=1;p<=5;p++) {
        const a=p*Math.PI/6;
        g.beam([center,h+.22,13.44],[center+Math.cos(a)*3.45,h+.2+Math.sin(a)*rise*1.062,13.44],.062,ivory);
      }
      g.box(center,h+.17,13.47,6.83,.12,.135,ivory);
      for(let s of [-1,1]) {
        g.box(center+s*.66,y+1.11,13.46,.061,1.88,.16,oak);
        g.box(center+s*.19,y+1.11,13.53,.045,.49,.092,0xebc160);
      }
      g.box(center,y+2.07,13.74,1.77,.094,.7,oak);
      lamps.box(center,h+.09,13.48,1.54,.107,.08,0xffd177);
    }
  }
  beacon(ctx,8,10,0xe56e43,ivory);
  const path=[[-5,14],[-5,21],[.8,25.6],[10,25.6],[16,21.8]];
  for(let i=1;i<path.length;i++) {
    const [x,z]=path[i-1],[a,b]=path[i];
    g.beam([x,y+.044,z],[a,y+.044,b],1.35,oak,.26);
    for(let j=0;j<4;j++) {
      const px=x+(a-x)*j/4,pz=z+(b-z)*j/4;
      g.drum(px,-.35,pz,.11,.09,y+.37,0x73412e,5);
      if(!far) {
        const t=Math.atan2(b-z,a-x), u=Math.sin(t)*.59,v=-Math.cos(t)*.59;
        for(const s of [-1,1]) g.drum(px+s*u,y+.15,pz+s*v,.07,.062,.55,ivory,5);
      }
    }
  }
  if(!far) {
    for(let i=1;i<path.length;i++) {
      const [x,z]=path[i-1],[a,b]=path[i];
      const t=Math.atan2(b-z,a-x), u=Math.sin(t)*.58,v=-Math.cos(t)*.58;
      for(let j=0;j<18;j++) {
        const px=x+(a-x)*j/18,pz=z+(b-z)*j/18;
        g.beam([px+u,y+.181,pz+v],[px-u,y+.181,pz-v],.016,0x743b27);
      }
    }
  }
  for(const [x,z] of [[-6.4,21.8],[.3,26.9],[10.3,26.9],[16.8,21]]) hut(ctx,x,z,y,2.36);
}

function gable(ctx,x,y,z,w,d,h,peak,wall,roof) {
  const {hard:g,glass,lamps,far}=ctx;
  const rim=0xf8eccb;
  g.box(x,y+h*.5-.26,z,w,h+.52,d,wall);
  for(const s of [-1,1]) {
    const edge=z+s*(d/2);
    const e=w*.5+.17, m=(d*.5+.26)*s;
    g.tri([x-w*.5,y+h,edge],[x,y+h+peak,edge],[x+w*.5,y+h,edge],wall);
    g.quad([x,y+h+peak,z-m],[x,y+h+peak,z+m],[x+e*s,y+h-.17,z+m],[x+e*s,y+h-.17,z-m],roof);
    if(far) glass.box(x,y+h*.55,edge+.029*s,w*.79,h*.71,.06,0x263b42);
    if(!far) {
      for(const side of [-1,1])
        g.beam([x,y+h+peak,z+m],[x+e*side,y+h-.17,z+m],.1,rim);
      const door=0x263b42;
      glass.box(x,y+h*.55,edge+.029*s,w*.81,h*.76,.06,door);
      for(let j=-2;j<=2;j++)
        g.box(x+j*w*.198,y+h*.55,edge+.08*s,.062,h*.8,.08,rim);
      lamps.box(x,y+h*.77,edge+.08*s,w*.67,.053,.052,0xffc067);
      g.box(x,y+h*.16,edge+.08*s,w*.85,.09,.11,rim);
    }
  }
}

export function fjell(ctx) {
  const {hard:g,glass,far,area:{level:y}}=ctx;
  const red=0xb0372c, zinc=0x43515d, rim=0xf8ebcc;
  g.box(12,y-2,-11.7,31,4.29,6.31,0x646562);
  for(let i=0;i<4;i++) {
    const x=8+i*5.47;
    const high=i===1||i===2;
    gable(ctx,x,y+.16,-11.8,5.2,5,2.18,high?3.21:2.02,
      i%2 ? 0xcb452b : red, i%2 ? 0x414753 : 0x344657);
    if(!far) {
      glass.tri([x-1.79,y+2.41,-9.27],[x,y+(high?4.75:3.8),-9.27],[x+1.79,y+2.41,-9.27],0x507583);
      for(let s of [-1,1]) {
        g.box(x+s*2.44,y+1.3,-9.19,.13,2.35,.17,rim);
        g.box(x+s*2.6,y+2.33,-11.79,.071,.13,5.39,rim);
      }
      for(let j=-3;j<=3;j++) {
        const h=high?3.21:2.02;
        for(let s of [-1,1]) g.beam([x,y+2.34+h,-11.8+j*.73],
          [x+s*2.77,y+2.17,-11.8+j*.73],.056,0x76838a);
      }
      g.box(x+1.25,y+4.08,-12.4,.48,1.88,.6,zinc);
      g.box(x+1.25,y+5.06,-12.4,.62,.17,.74,0x778899);
      for(let s of [-1,1]) {
        g.beam([x+s*2.39,y+.5,-9.14],[x+s*1.88,y+2.19,-9.14],.076,rim);
        g.box(x+s*1.67,y+.61,-9.04,.86,.13,.33,red);
        g.box(x+s*.67,y+1.21,-9.12,.083,1.9,.09,rim);
        g.box(x+s*1.67,y+.73,-9.04,.74,.17,.27,0x487145);
      }
      g.box(x,y+2.27,-8.98,1.74,.085,.68,zinc);
      g.beam([x,y+2.41,-9.2],[x,y+(high?4.75:3.8),-9.2],.063,rim);
    }
  }
  beacon(ctx,1,-11,red,rim);
  for(const [i,x] of [-37,-31,-25].entries()) {
    const z=-9.8;
    const height=ctx.area.shape(x,z)[1];
    g.box(x,height-.74,z,4.33,1.69,3.67,0x6d6660);
    gable(ctx,x,height+.07,z,3.64,3.02,1.78,1.68,[0xcb9c41,red,0xd6743d][i],zinc);
  }
}

function dome(ctx,x,y,z,r,c) {
  const {hard:g,far}=ctx;
  const rings=[], shades=[];
  const n=far ? 8 : 18, m=far?3:7;
  for(let j=0;j<=m;j++) {
    const v=j*1.5/m;
    rings.push(Array.from({length:n},(_,i)=>{
      const a=i*TAU/n;
      return [x+r*Math.cos(v)*Math.cos(a),y+r*.83*Math.sin(v),z+r*Math.cos(v)*Math.sin(a)];
    }));
    shades.push(tint(c,.78+.25*j/m));
  }
  g.loft(rings,shades,c);
  g.drum(x,y+r*.804,z,.124,.057,.44,0xdca948,7);
  if(!far) {
    for(let i=0;i<n;i+=2)
      for(let j=0;j<m;j++) g.beam(rings[j][i],rings[j+1][i],.049,0x5fbbba);
  }
}
function arcades(ctx,x,y,z,n,w) {
  const {hard:g,glass,far}=ctx;
  const white=0xfdecd4, stone=0xc77b58;
  const span=w*n;
  g.box(x,y+1.28,z,span+.42,2.59,3.72,white);
  g.box(x,y+2.66,z,span+.71,.21,4.9,stone);
  g.box(x,y+2.83,z,span+.81,.19,5.12,white);
  g.box(x,y+2.952,z,span+.42,.072,4.96,0xefd0aa);
  for(const s of [-1,1]) {
    const edge=z+2.31*s;
    glass.box(x,y+1.18,z+1.88*s,span,2.31,.09,0x195465);
    for(let j=0;j<=n;j++) {
      const a=x-span*.5+j*w;
      g.box(a,y+1.13,edge,.32,2.34,.44,white);
      if(far) {
        if(j<n) for(let side of [-1,1]) {
          const base=a+w*.5;
          const p=base+side*w*.447;
          g.tri([p,y+1.48,edge],[p,y+2.6,edge],[base,y+2.6,edge],white);
        }
        continue;
      }
      g.box(a,y+.21,edge,.48,.4,.58,stone);
      g.box(a,y+1.41,edge,.49,.18,.53,white);
      if(j<n) {
        for(const side of [-1,1]) {
          g.box(a+w*.5+side*.474,y+.99,z+1.966*s,.066,1.99,.078,stone);
          g.box(a+w*.5+side*.11,y+.95,z+1.977*s,.042,.37,.1,0xb5873d);
        }
        g.box(a+w*.5,y+1.68,z+1.986*s,w-.36,.072,.087,stone);
        g.box(a+w*.5,y+2.53,edge+.194*s,.204,.28,.1,stone);
        const fn=t=>[a+w*.5-.5*(w-.29)*Math.cos(t),y+1.48+.9*Math.sin(t),edge+.17*s];
        for(let k=0;k<10;k++) {
          const b=fn(k*Math.PI/10), c=fn((k+1)*Math.PI/10);
          g.quad(b,c,[c[0],y+2.59,c[2]],[b[0],y+2.59,b[2]],white);
          g.beam(b,c,.083,0xffd3a0);
        }
      }
    }
  }
}

export function bazaar(ctx) {
  const {hard:g,far,area:{level:y}}=ctx;
  const plaster=0xffebcb;
  g.box(8,y-1.56,12,31,3.51,6.87,0xb97649);
  arcades(ctx,8,y+.19,11.6,10,2.21);
  for(const [x,r] of [[1.38,1.19],[8,2.17],[14.62,1.19]]) {
    g.drum(x,y+3.06,11.6,r*1.04,r*1.04,.54,plaster,far?8:18);
    dome(ctx,x,y+3.59,11.6,r,0x178692);
  }
  beacon(ctx,21,11.37,0x359a9b,plaster);
  for(let i=0;i<5;i++) {
    const x=33+i*4.68,z=18+Math.sin(i)*4;
    const t=ctx.area.shape(x,z)[1], h=2.43+(i%3)*.89;
    const roof=i%2?0xbe593b:0xffe6bc;
    g.box(x,t+h*.5-1,z,3.81,h+2,4.13,plaster);
    g.box(x,t+h,z,4.02,.35,4.32,roof);
    if(i%2===0) dome(ctx,x,t+h+.13,z,1.38,0x318995);
    if(!far) {
      for(let j=-1;j<=1;j++) {
        g.box(x+j*1.17,t+h-1.29,z+2.095,.69,1.16,.078,0x2e6169);
        g.box(x+j*1.17,t+h-.65,z+2.17,.86,.089,.27,roof);
      }
    }
  }
  if(far) return;
  for(let j=0;j<8;j++) {
    const x=-2.18+j*2.91,z=14.81;
    const c=[0xbd315d,0xed833c,0xd62e4d][j%3];
    g.drum(x,y+.2,z,.23,.38,.58,0xb85936);
    for(let i=-1;i<=1;i++) g.drum(x+i*.23,y+.67,z+.06*i,.24,.15,.36+.09*i,c,6);
  }
}

