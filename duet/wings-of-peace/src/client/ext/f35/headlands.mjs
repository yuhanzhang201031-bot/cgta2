import { TAU, seed, tint, mix } from './forms.mjs';

// Dry stone strata with independent fracture patterns at the foot and crown.
function stack(ctx,x,z,rad,h,n,tilt,rng) {
  const {earth:g,far,k}=ctx;
  const cold=k===1;
  const side=cold ? mix(0x34404e,0x696a70,rng()) : mix(0xb65332,0xd7814b,rng());
  const cap=cold ? mix(0x647345,0xa8a663,rng()) : mix(0xffc479,0xe89a56,rng());
  const layers=far ? [[-.7,1],[h,.91]] : [
    [-.6,1.03],[h*.19,1.07],[h*.22,.987],[h*.61,.95],[h*.68,.99],[h-.2,.978],[h,.89]
  ];
  const seam=cold ? 0x414b51:0xffb26a;
  const swatches=far ? [side] : [tint(side,.62),tint(side,.4),side,seam,tint(side,1.07),tint(side,1.4)];
  const profile=Array.from({length:n},(_,i)=> {
    const a=TAU*i/n+.17*tilt, r=rad*(.86+.21*rng());
    return [Math.sin(a)*r,Math.cos(a)*r];
  });
  g.loft(layers.map(([y,w])=>profile.map(([u,v])=>[x+u*w+tilt*y*.057,y,z+v*w])),swatches,cap,false);
}

export function columns(ctx) {
  // A broken organ-pipe coast. Preserve the skyline in both detail levels.
  const r=seed(718);
  for(let i=0;i<73;i++) {
    const x=-59+i*1.67;
    let z=25;
    while(z>5 && ctx.area.shape(x,z)[0]<.5) z-=.48;
    const h=3.7+3.95*r();
    stack(ctx,x,z,1.42+r()*.44,h,6,r()-.5,r);
    if(i%2===1) stack(ctx,x,z+1.68,1.26,1+r()*2.61,6,r()-.5,r);
  }
  for(const [x,z,h,n] of [[-51,34,12,8],[20,29,8,5],[-68,-24,14,6],[62,-3,13,7]]) {
    for(let i=0;i<n;i++) {
      const a=i*TAU/n;
      stack(ctx,x+Math.sin(a)*3,z+Math.cos(a)*2.12,1.7,h*(.45+r()*.64),6,r(),r);
    }
    stack(ctx,x,z,2.38,h+1.6,7,.5,r);
  }
  // Sea spray at the column bases.
  if(!ctx.far) for(let i=0;i<155;i++) {
    const x=r()*123-62,z=r()*24+11;
    const [d]=ctx.area.shape(x,z);
    if(d<-6||d>-.75) continue;
    const s=.23+r()*.94;
    ctx.earth.sprig('rock_large',x,-.09,z,s,r()*TAU,0x8a927b,0x43515b,.77);
  }
}

export function sandstone(ctx) {
  const {earth:g,far}=ctx;
  const r=seed(571);
  for(const [x,z,h,s] of [[-9,-21,15,7],[-18,-21,19,4],[44,-22,19,7],
    [34,-28,16,5],[49,-24,24,4.1],[-55,-16,15,5],[59,40,7,2.9]]) {
    stack(ctx,x,z,s,h,9,-1,r);
    stack(ctx,x+2.51,z-2.25,s*.71,h+2.1,7,.23,r);
    stack(ctx,x-s*.69,z+1.84,s*.72,h*.8,8,-.2,r);
  }
  // Annular segments leave a real opening under the weathered bridge.
  const count=far ? 9 : 24;
  const edges=[];
  for(let i=0;i<=count;i++) {
    const t=Math.PI*i/count, x=Math.cos(t), y=Math.sin(t);
    const rough=(r()-.5)*.84;
    const p=(v,s,h)=>[-52.6+x*(v+rough),h+rough,31+s*2.29+x*.87];
    edges.push([p(7.07,-1,1+y*7.8),p(7.07,1,1+y*7.8),
      p(11.84,1,1+y*11.37),p(11.84,-1,1+y*11.37)]);
    if(i===0) continue;
    const a=edges[i-1], b=edges[i];
    const c=tint(0xd97944,.89+r()*.18);
    g.quad(a[0],a[1],b[1],b[0],0x93432b);
    g.quad(a[1],a[2],b[2],b[1],c);
    g.quad(a[2],a[3],b[3],b[2],0xf5b469);
    g.quad(a[3],a[0],b[0],b[3],c);
    if(!far) {
      const line=(edge,t)=>edge[1].map((v,j)=>v+(edge[2][j]-v)*t+(j===2?.027:0));
      g.quad(line(a,.63),line(a,.71),line(b,.71),line(b,.63),0xf4a961);
    }
  }
  for(const x of [-63,-42]) {
    stack(ctx,x,31,3.21,6.19,7,1,r);
    stack(ctx,x+1,33,2.17,5.39,7,-1,r);
  }
  for(let i=0;i<45;i++) {
    const x=r()*140-70,z=r()*67-28;
    const [d]=ctx.area.shape(x,z);
    if(d>1||d<-6) continue;
    stack(ctx,x,z,1+r()*2,1+r()*2.53,7,.34,r);
  }
}

export function scatter(ctx) {
  const {k,area,hard:g,far}=ctx;
  const rng=seed(5731+k), tree=['tree_palm','tree_pine','tree_oak'][k];
  const bark=[0x84603f,0x66442c,0x7f4939][k];
  const palettes=[
    [0x15765b,0x368341,0x759d39,0x339654],
    [0x123d38,0x285242,0x346446,0x25524e],
    [0x677632,0x84963b,0x70804b,0x495d2b]
  ];
  const count=[124,264,119][k], positions=[];
  for(let i=0;i<2400 && positions.length<count;i++) {
    const x=rng()*140-70,z=rng()*(k===0?78:74)-(k===0?20:36);
    if(Math.abs(x)<54 && Math.abs(z)<5.35) continue;
    if(k===0 && x>-25 && x<13 && z>0) continue;
    if(k===1 && (z<0 && x>-6 && x<30 || z<0 && z>-14 && x>-41 && x<-21)) continue;
    if(k===2 && z>0 && x>-12 && x<25) continue;
    if(k===2 && x>28 && x<55 && z>10 && z<26) continue;
    const [d,y]=area.shape(x,z);
    if(d<[2.66,3.98,4.96][k]||y>[3.2,13.4,10][k]) continue;
    if(k===1 && z>0 && x>-35 && x<40 && rng()<.87) continue;
    if(k===1 && z>0 && Math.abs(x)<51 && z<7) continue;
    if(positions.some(([u,v])=>(u-x)**2+(v-z)**2 < (k===1?2.23:4.84))) continue;
    positions.push([x,z]);
    const h=[2.7,2.02,1.68][k]+rng()*[2.45,3.81,1.96][k];
    const palette=palettes[k];
    const leaves=palette[Math.floor(rng()*palette.length)],turn=rng()*TAU;
    const w=k===0?1.27:1.08;
    if(far) {
      if(k!==1) g.drum(x,y-.44,z,.12,.086,h*.84,bark,4);
      if(k===0) {
        for(let i=0;i<6;i++) {
          const a=turn+i*TAU/6;
          const tip=[x+Math.sin(a)*h*.44,y+h*.66,z+Math.cos(a)*h*.44];
          const crown=[x,y+h*.77,z];
          const shoulder=[x+Math.sin(a+.5)*h*.23,y+h*.94,z+Math.cos(a+.5)*h*.23];
          const other=[x+Math.sin(a-.36)*h*.23,y+h*.91,z+Math.cos(a-.36)*h*.23];
          g.quad(crown,shoulder,tip,other,leaves);
        }
      } else {
        const r=h*(k===1?.22:.32);
        g.drum(x,y+h*(k===1?.07:.22),z,r,k===1?.028:r*.57,h*(k===1?.85:.65),leaves,5);
      }
    } else {
      g.sprig(tree,x,y-.28,z,h,turn,leaves,bark,w);
    }
  }
  ctx.root.userData.treeCount=positions.length;
  if(far) return;
  // Small groups of leaves and brush provide a transition to the ground.
  const patch=seed(239+k);
  for(const [x,z] of positions) {
    if(patch()<.42) continue;
    const [d,y]=area.shape(x,z);
    if(d<4 || y>area.level+1.4 || Math.abs(z)<5.8) continue;
    for(let i=0;i<5;i++) {
      const u=x+(patch()-.5)*1.6, v=z+(patch()-.5)*1.6;
      const light=patch(), r=.17+patch()*.47;
      const col=mix([0x267049,0x1a483e,0x657336][k],[0xaac152,0x939438,0xb7a849][k],light);
      g.drum(u,y-.15,v,r,r*.48,r*1.2,col,5,tint(col,1.2));
      for(let j=0;j<3;j++) {
        const a=j*TAU/3+v;
        const foot=[u,y-.1,v];
        const tip=[u+Math.sin(a)*r,y+.35+r*.71,v+Math.cos(a)*r];
        const edge=[u+Math.sin(a+.54)*r*.71,y+r*.73,v+Math.cos(a+.54)*r*.66];
        g.tri(foot,edge,tip,tint(col,.64),col,tint(col,1.27));
      }
    }
  }
  for(let i=0;i<1200;i++) {
    const x=rng()*146-73,z=rng()*95-36;
    if(Math.abs(x)<54 && Math.abs(z)<4.32) continue;
    if(k===0 && x>-21 && x<13 && z>0) continue;
    if(k===1 && z<0 && x>-6 && x<30) continue;
    if(k===2 && z>0 && x>-12 && x<25) continue;
    const [d,y]=area.shape(x,z);
    if(d<-.57 || d>3.12 || y<-.52) continue;
    if(k!==0&&y>1) continue;
    const s=.15+rng()**2*.72;
    g.sprig('rock_large',x,Math.max(-.27,y-.24),z,s,rng()*TAU,
      [0xcac689,0x737c6d,0xcf9b68][k],[0xc8ab82,0x4e5461,0xb66639][k],.79);
  }
}
