// Original fictional fjord. This is a preview fixture, never an imported map.
(function(root) {
'use strict';
const W=1440, H=810, waterline=575;
const n=F37Weather.makeNoise(307), clamp=k=>Math.max(0,Math.min(1,k));
let seed=1049;
const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
function surface(h=H) {
  const cv=document.createElement('canvas');
  cv.width=W; cv.height=h;
  return cv.getContext('2d');
}
function ramp(c,y,h,colors) {
  const g=c.createLinearGradient(0,y,0,y+h);
  for(const [k,co] of colors) g.addColorStop(k,co);
  c.fillStyle=g; c.fillRect(0,y,W,h);
}
function glow(c,x,y,r,color) {
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color); g.addColorStop(1,'rgba(255,213,157,0)');
  c.fillStyle=g; c.fillRect(x-r,y-r,r*2,r*2);
}
function sky() {
  const c=surface();
  ramp(c,0,H,[[0,'#184571'],[.24,'#4c88b2'],[.42,'#a6c9d6'],[.62,'#ffe3b7'],[.82,'#87a9b7'],[1,'#265175']]);
  glow(c,1030,395,536,'#ffe5b5ea');
  glow(c,1030,395,207,'#ffcf8a92');
  glow(c,1030,395,80,'#fff0bfb8');
  c.fillStyle='#fffbe6';
  c.beginPath(); c.arc(1030,395,23,0,2*Math.PI); c.fill();
  return c.canvas;
}
function profile(points,x) {
  x=Math.min(W,Math.max(0,x));
  let i=1;
  while (points[i][0]<x) ++i;
  const [x1,y1]=points[i-1], [x2,y2]=points[i];
  return y1+(x-x1)*(y2-y1)/(x2-x1);
}
// Paint displaced cross-sections from back to front. Directional lighting
// is sampled along the projected ridges. Small cuts expose blue rock.
function mountains(points,layer,foot) {
  const c=surface(foot+1), image=c.createImageData(W,foot+1), data=image.data;
  const heights=new Float32Array(W), prev=new Float32Array(W);
  prev.fill(0);
  const tone=[[120,150,174],[52,92,121],[30,68,91],[17,52,65]][layer];
  const lit=[[255,232,211],[195,173,144],[109,135,129],[61,99,94]][layer];
  const snowLine=[448,367,240,0][layer];
  const jag=[24,18,9,4][layer];
  for(let z=0;z<=255;z++) {
    const d=z/255;
    for(let x=0;x<W;x++) {
      const u=x+.22*z+63*d*n(x/300,layer+11);
      const y=profile(points,u);
      const cut=n(u*.013,layer*5+z*.009)*.62+n(.039*u,7+z*.016)*.4+
         n(u*.082,z*.031)*.17+n(.213*u,7+z*.061)*.105+n(.45*u,7+z*.149)*.042;
      heights[x]=Math.round(foot+(y-foot+jag*cut*(1+d))*Math.pow(1-d,1.24));
    }
    for(let x=0;x<W;x++) {
      const y=heights[x], slope=(heights[Math.min(W-1,x+2)]-heights[Math.max(0,x-2)])*.25;
      const coarse=n(x*.016, 44+z*.022);
      const light=clamp(.33+.47*slope+.24*coarse+.07*(y-prev[x]-1));
      const hash=rand()-.5;
      const sun=light*.84;
      const bright=clamp((snowLine-y + 27*coarse+hash*17 +5*(y-prev[x]) - 28*Math.abs(slope))*.081);
      const haze=clamp(Math.pow(d,1.56)*(.69-.17*layer)+Math.exp(-Math.pow((1030-x)/263,2))*(.34-.09*layer));
      const fog=[226,213,192];
      const snow=[126+129*light,159+73*light,185+27*light];
      const values=[];
      for(let k=0;k<3;k++) {
        const rock=tone[k]+(lit[k]-tone[k])*sun+hash*(18-4*layer);
        values.push((rock+(snow[k]-rock)*bright)*(1-haze)+haze*fog[k]);
      }
      const last=z ? Math.min(y,prev[x]+1) : y;
      for(let row=last;row<=y;row++) {
        const i=(row*W+x)*4;
        data[i]=values[0]; data[i+1]=values[1]; data[i+2]=values[2]; data[i+3]=255;
      }
      prev[x]=y;
    }
  }
  c.putImageData(image,0,0);
  if(layer>=2) {
    // Edge texture only. No game vegetation or geometry.
    for(let j=0;j<3800;j++) {
      const x=W*rand(), y=profile(points,x);
      const h=(.6+rand()**3)*(layer===2?5:12);
      if (y>foot-3) continue;
      c.fillStyle=layer===2?'#284f62ac':'#153945d4';
      c.beginPath(); c.moveTo(x,y-h);
      c.lineTo(x-h*.26,y+5); c.lineTo(x+h*.26,y+5); c.fill();
    }
  }
  return c.canvas;
}
function lake() {
  const c=surface(H-waterline);
  ramp(c,0,H-waterline,[[0,'#bcd2d27f'],[.25,'#43778b90'],[1,'#0b2f47e7']]);
  for(let j=0;j<11600;j++) {
    const x=rand()*W, z=rand(), y=z*(H-waterline);
    const flare=clamp(1-Math.abs(x-1030+(rand()-.5)*110*z)/(11+150*z));
    const width=(1+rand()**3*36)*(.17+z);
    c.fillStyle=flare>.3 && rand()<.53 ? '#ffe5b0' : (rand()>.47?'#a7cacc':'#052942');
    c.globalAlpha=rand()*(.14+flare*.76);
    c.fillRect(x,y,width,.35+rand()*.91);
  }
  return c.canvas;
}
function fixture() {
  seed=1049;
  const a=sky();
  const b=mountains([[0,385],[95,346],[123,364],[198,309],[267,363],[400,330],[531,369],[628,314],[650,323],[699,292],[768,374],[825,358],[936,428],[1036,470],[1145,394],[1172,409],[1233,341],[1330,387],[1440,303]],0,waterline);
  const c=mountains([[0,359],[116,423],[208,361],[261,302],[282,323],[356,227],[367,232],[423,311],[454,302],[517,373],[570,411],[636,420],[672,402],[787,475],[874,473],[1018,514],[1113,493],[1284,386],[1321,382],[1440,319]],1,waterline);
  const d=mountains([[0,337],[93,397],[263,442],[357,476],[413,471],[516,496],[642,552],[765,560],[893,575],[997,575],[1070,564],[1125,547],[1280,485],[1361,411],[1440,386]],2,waterline);
  const e=mountains([[0,432],[131,495],[196,517],[246,507],[324,526],[466,565],[522,581],[595,587],[642,599],[815,599],[1086,599],[1192,580],[1318,565],[1440,504]],3,599);
  const water=lake(), mirror=surface(H-waterline);
  const waterFront=surface();
  // Mask the last cutout to form two low promontories.
  waterFront.beginPath();
  waterFront.moveTo(0,360); waterFront.lineTo(W,360); waterFront.lineTo(W,592);
  waterFront.lineTo(1212,592);waterFront.lineTo(1110,587);waterFront.lineTo(1057,576);
  waterFront.lineTo(688,576);waterFront.lineTo(620,588);waterFront.lineTo(365,595);
  waterFront.lineTo(0,582);waterFront.closePath();waterFront.clip();
  waterFront.drawImage(e,0,0);
  return function paint(ctx, art, reference=false) {
    const layer=key=>{ if(!reference) art.draw(ctx,key,W,H); };
    ctx.drawImage(a,0,0);
    layer('sky');
    ctx.drawImage(b,0,0); ctx.drawImage(c,0,0);
    layer('valley');
    ctx.drawImage(d,0,0);
    layer('shore');
    mirror.save();
    mirror.translate(0,waterline*.72);
    mirror.scale(1,-.72);
    mirror.drawImage(ctx.canvas,0,0);
    mirror.restore();
    for(let y=0; y<H-waterline; y+=2) {
      const j=Math.max(0,y+Math.floor(n(.1*y,1)*(.5+y*.05)));
      const off=n(y*.37,8)*(.6+.045*y);
      ctx.drawImage(mirror.canvas,0,Math.min(H-waterline-3,j),W,2,off-14,y+waterline,W+28,2);
    }
    ctx.drawImage(water,0,waterline);
    ctx.drawImage(waterFront.canvas,0,0);
    layer('front');
  };
}
root.F37Fixture=fixture;
})(globalThis);
