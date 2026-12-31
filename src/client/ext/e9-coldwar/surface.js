import * as T from 'three';

// Roughness, metalness, panel tint and finish strength. All colours are
// original game art, with vertex colours inherited from the stock livery.
const finishes={
  alloy:    [.52,.42,0xe4eaf0,.94],
  silver:   [.47,.47,0xdce4ed,.90],
  brushed:  [.49,.44,0xe2e4e0,.99],
  ice:      [.58,.26,0xdde8ee,.86],
  satin:    [.57,.28,0xd9e2e5,.86],
  steel:    [.59,.33,0xc5d1db,.93],
  field:    [.72,.13,0xd7d1b9,.77],
  earth:    [.70,.16,0xe1d3bb,.83],
  naval:    [.61,.23,0xdde6ed,.96],
  blue:     [.57,.28,0xc1d4e2,.94],
  graphite: [.45,.38,0xd3d9ea,.95],
  slate:    [.66,.18,0xb8c8d8,.68]
};

// Stencil glyphs drawn from short line segments, independent of fonts.
const strokes=[
  [[1,1,7,1,9,3,9,14,7,16,1,16,0,14,0,3,1,1]],
  [[1,4,5,1,5,16],[1,16,9,16]],
  [[0,4,2,1,7,1,9,3,9,7,0,14,0,16,9,16]],
  [[0,1,9,1,5,8,8,8,9,10,9,14,7,16,0,16]],
  [[7,16,7,1,0,10,0,11,10,11]],
  [[9,1,0,1,0,8,7,8,9,10,9,14,7,16,0,16]],
  [[8,1,4,1,0,6,0,14,2,16,7,16,9,14,9,10,7,8,0,8]],
  [[0,4,0,1,9,1,3,16]],
  [[2,8,0,6,0,3,2,1,7,1,9,3,9,6,7,8,2,8,0,10,0,14,2,16,7,16,9,14,9,10,7,8]],
  [[1,16,5,16,9,11,9,3,7,1,2,1,0,3,0,7,2,9,9,9]]
];

function path(c,a,weight,colour) {
  c.beginPath();
  c.moveTo(a[0],a[1]);
  for(let i=2;i<a.length;i+=2)c.lineTo(a[i],a[i+1]);
  c.strokeStyle=colour;
  c.lineWidth=weight;
  c.stroke();
}

function mark(c,s,x,y,size,colour,sign) {
  c.save();
  c.translate(x,y);
  c.scale(size*sign,size);
  c.translate(-11,-8);
  c.lineJoin='bevel';
  for(const weight of [3.9,2.3]) {
    for(let i=0;i<s.length;i++)
      for(const a of strokes[Number(s[i])])
        path(c,a.map((v,j)=>v+(j%2===0?13*i:0)),weight,weight>3?'#ffffff':colour);
  }
  c.restore();
}

function roundPlate(c,x,y,w,h,dark) {
  const r=Math.min(5,h/3,w/3);
  const loop=[x+r,y,x+w-r,y,x+w,y+r,x+w,y+h-r,x+w-r,y+h,x+r,y+h,x,y+h-r,x,y+r,x+r,y];
  path(c,loop,2.4,'#ffffff');
  path(c,loop,1.04,dark);
  c.fillStyle='#3641498a';
  for(const xx of [x+3.8,x+w-4])for(const yy of [y+3.7,y+h-4]) {
    c.fillRect(xx-.8,yy-.8,1.6,1.6);
  }
  c.fillStyle='#435156bb';
  c.fillRect(x+w*.34,y+3,w*.32,1.75);
}

function drawSide(c,plan,polarity,W,H,seed,canopy,spec) {
  let state=seed;
  const rnd=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296);
  const [number,spot,trim,accent,motif]=plan.print;
  const [, , ,strength]=finishes[plan.finish];
  const aluminium=['brushed','silver','alloy'].includes(plan.finish);
  const m=W/100, x=trim*m;
  const fine='#30425674', deep='#21303fa0';
  c.save();
  c.translate(0,H);
  c.scale(1,polarity);
  c.beginPath(); c.rect(0,0,W,H); c.clip();
  c.globalAlpha=strength;
  const alts=plan.joints.map(f=>f*m);
  const seam=(pts,w=1.05)=> {
    path(c,pts.map((v,i)=>v+(i%2===0?1:1.2)),w+.65,'#ffffffda');
    path(c,pts,w,fine);
  };
  const dot=(x,y)=>{
    c.fillStyle='#27394c80'; c.fillRect(x-.72,y-.72,1.44,1.44);
    c.fillStyle='#ffffffcf'; c.fillRect(x-.72,y+.72,1.44,.85);
  };
  // Break up the sheen with staggered sheets and soft feathered streaks.
  for(let j=0; j<alts.length; ++j) {
    const a=alts[j], b=alts[j+1]??W, mid=91+Math.round(24*rnd());
    const y1=28+Math.round(20*rnd()), y2=157+Math.round(31*rnd());
    const run=(b-a)*.12;
    const lines=[0,y1,mid,y2,H];
    for(let h=0;h<4;h++) {
      const y=lines[h], height=lines[h+1]-y;
      const step=(aluminium?32:24)*(rnd()-.43);
      const tint=Math.min(255,246+Math.floor(step));
      c.fillStyle='rgb('+tint+','+Math.min(255,tint+1)+','+Math.min(255,tint+2)+')';
      c.fillRect(a,y,b-a,height);
      if(h>0)seam([a,y,a+run,y,b-run,y,b,y],.82);
      if(h===1 || h===3)for(let xx=a+6;xx<b-2;xx+=6.5) dot(xx,y+3);
    }
    const y=54+Math.floor(23*rnd());
    if(b-a>70 && (a>canopy[1] || b<canopy[0])) {
      roundPlate(c,a+10,y,(b-a)*.33,17+7*rnd(),fine);
      if(b-a>99) {
        const xx=a+(b-a)*.71;
        c.beginPath(); c.arc(xx,mid+20,7.5,0,2*Math.PI);
        c.strokeStyle=fine; c.lineWidth=1.2; c.stroke();
        path(c,[xx-3.5,mid+20,xx+3.5,mid+20],1.2,deep);
      }
    }
    if(j%3!==0)roundPlate(c,a+8,y2-29,Math.min(36,(b-a)*.51),17,fine);
    const shadow=c.createLinearGradient(a,0,a+10,0);
    shadow.addColorStop(0,'#1d334418');shadow.addColorStop(1,'#1d334400');
    c.fillStyle=shadow;c.fillRect(a,0,10,H);
    seam([a,0,a,H],j%3===0?1.5:1.05);
    for(let yy=3;yy<H;yy+=6.5) {
      dot(a+3,yy);
      if(j%3===0)dot(a-4,yy);
    }
  }
  // Spine inlay, thin sill trim and a segmented, curved flank ribbon.
  const [start,peak,end]=plan.ridge.map(f=>f*m);
  const q=9+seed%13;
  c.fillStyle='#4c647920';
  c.beginPath();c.moveTo(start,0);c.lineTo(peak,q);c.lineTo(end,0);c.fill();
  seam([start,0,peak,q,end,0],1.38);
  for(let u=start+15;u<end-10;u+=8)dot(u,3.6+q*Math.min((u-start)/(peak-start),(end-u)/(end-peak)));
  const [a,b]=canopy;
  path(c,[a-12,47,a+7,55,b-17,55,b+18,38],5,'#ffffffaa');
  path(c,[a-12,47,a+7,55,b-17,55,b+18,38],2.1,'#24323e99');
  c.fillStyle='#374b544b'; c.fillRect(a-4,56,b-a-12,3);
  // Small graphic motifs are drawn flat on the skin, never floating parts.
  if(motif==='band' || motif==='double') {
    const w=motif==='band'?30:9;
    c.fillStyle='#2e404dad'; c.fillRect(x-w/2-3,0,w+6,H);
    c.fillStyle='#ffffff'; c.fillRect(x-w/2-1.4,0,w+2.8,H);
    c.fillStyle=accent; c.fillRect(x-w/2,0,w,H);
    if(motif==='double')c.fillRect(x+10,0,4,H);
  } else if(motif==='flash') {
    const v=[x-95,79,x-30,79,x-45,94,x+43,68];
    path(c,v,9,'#ffffff');path(c,v,5.2,accent);
  } else if(motif==='edge') {
    path(c,[x-72,46,x-52,52,x+35,52,x+70,39],5.6,accent);
    path(c,[x-60,59,x+46,59],2.0,accent);
  } else {
    path(c,[x-107,60,x+35,60,x+60,49],2.6,accent);
  }
  // Local patches of finish and delicate, deterministic surface wear.
  for(let i=0;i<290;i++) {
    const xx=rnd()*W, yy=rnd()*H;
    c.fillStyle=i%4===0?'#ffffff4a':'#3949580c';
    c.fillRect(xx,yy,rnd()*(aluminium?49:23),rnd()+.32);
  }
  // Narrow multi-layer joint around a differently finished rear section.
  const aft=alts[alts.length-1];
  const brush=c.createLinearGradient(aft,0,W,0);
  brush.addColorStop(0,'#18233244');
  brush.addColorStop(.14,'#65564228');
  brush.addColorStop(.7,'#2c425323');
  brush.addColorStop(1,'#172f422e');
  c.fillStyle=brush;c.fillRect(aft,0,W-aft,H);
  for(const edge of [aft+4,aft+11])seam([edge,0,edge,H],1.2);
  const xx=m*spot, yy=86+seed%6;
  const ink=spec.insignia==='rus' && !['field','earth'].includes(plan.finish)
    ?'#a42022':plan.finish==='graphite'?'#d9deeb':'#14263c';
  mark(c,number,xx,yy,1.75,ink,polarity);
  // Small abstract stencils, no labels copied from real aircraft.
  const tx=xx+37;
  c.fillStyle=accent; c.fillRect(tx,yy-6,12,4);
  c.fillStyle='#202c37af';
  for(let i=0;i<3;i++)c.fillRect(tx,yy+1+i*3,11-i*2,1.4);
  c.fillStyle='#344252a6'; c.fillRect(a-6,65,21,6);
  c.fillStyle='#e0b24b'; c.fillRect(a-4,66,10,4);
  const patch=alts[alts.length-2];
  for(let i=0;i<3;i++)roundPlate(c,patch+6+i*15,83,12,24,fine);
  c.restore();
}

function makeSheet(plan,spec,near) {
  const W=1536,H=224, scale=near ? .875 : .125;
  const canvas=typeof document!=='undefined'?document.createElement('canvas'):
    typeof OffscreenCanvas!=='undefined'?new OffscreenCanvas(W,2*H):null;
  if(!canvas)return null; // Headless modelling still gets vertex paint.
  canvas.width=W*scale;canvas.height=2*H*scale;
  const c=canvas.getContext('2d');
  if(!c)return null;
  c.scale(scale,scale);
  const canopy=[spec.canopy.zf0,spec.canopy.zf1].map(f=>W*f/spec.L);
  c.fillStyle='#fafbfc';c.fillRect(0,0,W,H*2);
  const seed=Array.from(spec.id).reduce((n,ch)=>(31*n+ch.charCodeAt(0))>>>0,37);
  for(const sign of [1,-1])drawSide(c,plan,sign,W,H,seed,canopy,spec);
  const map=new T.CanvasTexture(canvas);
  map.name='e9 / '+spec.id;
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}

export function coating(mat,geo,plan,near,spec) {
  const [roughness,metalness,tone]=finishes[plan.finish];
  mat.roughness=roughness;
  mat.metalness=metalness;
  const {position:p,color:c,normal:n}=geo.attributes;
  const tint=new T.Color(tone), v=new T.Color(), tmp=new T.Color();
  // Low-frequency tones read from both distances; all micro-detail is near only.
  for(let i=0;i<p.count;++i) {
    const u=.5-p.getZ(i)/spec.L;
    const up=Math.max(0,n.getY(i));
    const side=1-Math.abs(n.getY(i));
    const shade=.99+.061*up-.057*side*side;
    const spine=.18+.15*Math.cos(5.1*u)**2;
    v.fromBufferAttribute(c,i).lerp(tmp.copy(tint).multiply(v),spine);
    if(plan.finish==='graphite') {
      // Keep the near-black shoulders readable under the factory livery.
      v.multiplyScalar(1.45+.27*side);
      v.addScalar(.009+.010*up);
    }
    v.multiplyScalar(shade*(near?1.07:1.04));
    c.setXYZ(i,v.r,v.g,v.b);
  }
  const map=makeSheet(plan,spec,near);
  if(map) {
    mat.map=map;
    if(near) {
      mat.bumpMap=mat.roughnessMap=map;
      mat.bumpScale=.002;
    }
  }
}
