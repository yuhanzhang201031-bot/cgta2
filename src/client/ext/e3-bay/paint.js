import * as T from 'three';

// All artwork is generated locally, with a repeatable grain and no image inputs.
const W=600,H=1200;
function surface(draw,metalness,roughness,seed,width=640) {
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=width*2;
  const c=canvas.getContext('2d');
  c.scale(width/W,width*2/H);draw(c);
  const image=c.getImageData(0,0,canvas.width,canvas.height), d=image.data;
  let state=seed;
  for(let i=0;i<d.length;i+=4) {
    state=(Math.imul(1664525,state)+1013904223)>>>0;
    const n=(state/4294967296-.5)*10;
    d[i]+=n;d[i+1]+=n;d[i+2]+=n;
  }
  c.putImageData(image,0,0);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
  return new T.MeshStandardMaterial({map:tex,metalness,roughness});
}
function trace(c,points,closed=false) {
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(closed)c.closePath();
}
function ink(c,p,color,w,closed=false) {
  trace(c,p,closed);c.strokeStyle=color;c.lineWidth=w;c.stroke();
}
function fill(c,p,color) {
  trace(c,p,true);c.fillStyle=color;c.fill();
}
function rivet(c,x,y,r=3.8) {
  function blob(dx,dy,s,col) {
    c.fillStyle=col;c.beginPath();c.arc(x+dx,y+dy,s,0,Math.PI*2);c.fill();
  }
  blob(0,1.2,r+1,'#e0eced78');blob(0,0,r,'#101b27d1');blob(0,.4,r*.67,'#75818c');
  blob(-.5,-.25,r*.34,'#d0d6d9');
}
function dots(c,p,r,dist) {
  for(let i=0;i<p.length;i++) {
    const [x,y]=p[i], [u,v]=p[(i+1)%p.length], n=Math.max(1,Math.round(Math.hypot(x-u,y-v)/dist));
    for(let j=0;j<n;j++)rivet(c,x+(u-x)*(j+.5)/n,y+(v-y)*(j+.5)/n,r);
  }
}
function leaf(style,side,inset=0) {
  const edge=style.rows.map(([t,w])=>[300+side*(w*300-inset),t*(H-2*inset)+inset]);
  const split=style.rows.map(([t,,s])=>[300+s*300+side*(inset+3),t*(H-2*inset)+inset]);
  return edge.concat(split.reverse());
}
function scroll(c,x,y,w,h,r,col) {
  c.beginPath(); c.roundRect(x,y,w,h,r);c.fillStyle=col;c.fill();
}
function type(c,s,x,y,size,col) {
  c.font='bold '+size+'px monospace';c.fillStyle=col;c.fillText(s,x,y);
}
function badge(c,x,y,s,col) {
  c.save();c.translate(x,y);c.scale(s,s);
  for(const sign of [-1,1]) {
    fill(c,[[0,4],[sign*14,-8],[sign*47,-17],[sign*30,-3],[sign*13,0],[0,15]],col);
    fill(c,[[sign*11,7],[sign*32,1],[sign*15,10],[0,20]],col);
  }
  c.restore();
}
function graphic(c,id,style) {
  const color=style.accent;
  if(id==='f14d') {
    for(const y of [290,786]){
      ink(c,[[5,y],[174,y],[237,y-47],[395,y-47],[460,y],[596,y]],color,17);
      ink(c,[[5,y+19],[178,y+19],[241,y-28],[391,y-28],[455,y+19],[596,y+19]],'#f0efe5',6);
    }
    for(const x of [76,488])scroll(c,x,560,36,86,5,'#4d5a67');
  } else if(id==='su35') {
    for(const side of [-1,1]) {
      const x=side===1?577:23;
      fill(c,[[x,130],[x-side*24,137],[x-side*68,385],[x-side*64,804],[x,941]],color);
      ink(c,[[x-side*13,228],[x-side*50,436],[x-side*46,777],[x-side*19,830]],'#b8d7e4',5);
    }
    ink(c,[[44,832],[232,891],[300,956],[370,891],[557,832]],'#2942548a',4);
  } else if(id==='av8b') {
    for(let i=0;i<5;i++)fill(c,[[52+i*34,593],[75+i*34,593],[104+i*34,529],[81+i*34,529]],color);
    fill(c,[[369,536],[571,536],[571,590],[385,590]],'#35464e');
    for(let i=0;i<6;i++)scroll(c,394+i*26,545,12,36,1,color);
    for(const y of [271,935])ink(c,[[31,y],[257,y],[354,y+56],[577,y+56]],'#2437449a',5);
  } else if(id==='f117') {
    for(let i=0;i<3;i++) {
      const y=222+i*310;
      fill(c,[[2,y],[174,y+71],[125,y+211],[2,y+165]],'#6c778539');
      fill(c,[[598,y],[410,y+90],[489,y+226],[598,y+164]],'#00000040');
      ink(c,[[64,y+54],[174,y+95],[134,y+192]],'#718393',3);
    }
  } else {
    for(const y of [360,798]){
      ink(c,[[5,y],[597,y]],color,12);
      ink(c,[[5,y+14],[597,y+14]],'#f1efdc',5);
    }
    c.beginPath();c.arc(437,557,65,0,Math.PI*2); c.lineWidth=10;c.strokeStyle=color;c.stroke();
    badge(c,437,555,1,color);
  }
}
export function enamel(id,style) {
  return surface(c=>{
    const dark=id==='f117', inkColor=dark?'#afbcc4':'#304250';
    c.fillStyle=style.color;c.fillRect(0,0,W,H);
    const wash=c.createLinearGradient(0,0,W,H);
    ['#70849940','#f8f9f616','#10283813','#f7efda25','#112b403d'].forEach((col,i)=>wash.addColorStop(i/4,col));
    c.fillStyle=wash;c.fillRect(0,0,W,H);
    graphic(c,id,style);
    for(const side of [-1,1]){
      c.save();
      const outer=leaf(style,side,4);
      trace(c,outer,true);c.clip();
      c.lineJoin='round';
      ink(c,outer,'#101e2ab3',13,true);
      ink(c,leaf(style,side,12),'#e0eef47a',4,true);
      ink(c,leaf(style,side,34),dark?'#788d9b72':'#26394955',2.1,true);
      dots(c,leaf(style,side,23),3.65,45);
      const x=side<0?148:447;
      for(const y of [160,1029]){
        scroll(c,x-33,y-21,66,44,9,'#ffffff70');
        scroll(c,x-33,y-23,66,43,9,'#1d2e39bf');
        scroll(c,x-28,y-16,56,33,7,dark?'#46515e':'#909ba1');
        rivet(c,x-18,y,5);rivet(c,x+18,y,5);
        scroll(c,x-8,y-7,16,14,3,'#24303a');
      }
      c.restore();
    }
    if(id!=='mig21') badge(c,449,406,.95,inkColor);
    type(c,'WP',119,449,26,inkColor);
    type(c,style.no,109,514,67,inkColor);
    for(let j=0;j<7;j++)scroll(c,381,695+j*8,[80,63,94,57,79,46,67][j],3,1,inkColor);
    for(const [x,y] of [[144,693],[439,857]]){
      c.strokeStyle=inkColor;c.lineWidth=4;
      c.beginPath();c.arc(x,y,17,0,Math.PI*2);c.stroke();
      ink(c,[[x-9,y-5],[x+9,y+5]],inkColor,3);
    }
    for(let i=0;i<138;i++){
      const x=(i*171.46)%598,y=(i*37.37)%1194;
      ink(c,[[x,y],[x+(i%4)-1,y+(i%17)+.5]],i%2?'#ffffff42':'#16253129',1);
    }
  },id==='mig21'?.38:.18,id==='f117'?.8:.58,Number(style.no));
}

// Dark painted relief. Decals and gradients supply all visible depth.
export function shade(id,style,reverse) {
  const material=surface(c=>{
    const color=style.accent;
    if(reverse){c.fillStyle='#465661';c.fillRect(0,0,W,H);}
    const rim=style.rows.map(([t,w])=>[300-w*300,t*H])
      .concat(style.rows.map(([t,w])=>[300+w*300,t*H]).reverse());
    if(!reverse){
      // A painted contact shadow, broken lacquer lines and an outer row of dots.
      c.scale(1/1.32,1/1.21);c.translate(.16*W,.105*H);
      c.lineJoin='round';
      for(const [w,tone] of [[124,'#1426360d'],[84,'#10233317'],[54,'#0c1a2626'],[22,'#111b2980']])
        ink(c,rim,tone,w,true);
      c.save();c.translate(W/2,H/2);c.scale(1.16,1.09);c.translate(-W/2,-H/2);
      ink(c,rim,'#eaf7ff80',5,true);c.translate(0,-1.6);ink(c,rim,'#1020309e',3,true);
      c.restore();
      c.save();c.translate(W/2,H/2);c.scale(1.09,1.052);c.translate(-W/2,-H/2);
      dots(c,rim,3.7,52);c.restore();
    }
    const outlines=reverse?[-1,1].map(s=>leaf(style,s,0)):[rim];
    for(const p of outlines){
      trace(c,p,true);c.save();c.clip();c.lineJoin='round';
      const sky=c.createRadialGradient(330,482,38,310,560,658);
      sky.addColorStop(0,reverse?'#5a6974':'#364554');sky.addColorStop(1,'#091019');
      c.fillStyle=sky;c.fillRect(0,0,W,H);
      const n=(id==='mig21'||id==='f117')?3:4;
      for(let i=0;i<n;i++){
        const y=112+i*972/n, h=972/n-32;
        const x=68+((i%2)?15:0), w=W-2*x;
        const q=id==='f117'?56:21;
        const shape=[[x+q,y],[x+w-q,y],[x+w,y+q],[x+w,y+h-q],[x+w-q,y+h],[x+q,y+h],[x,y+h-q],[x,y+q]];
        ink(c,shape,'#677885',10,true);
        ink(c,shape,'#0b151f',7,true);
        const g=c.createLinearGradient(0,y,0,y+h);
        g.addColorStop(0,'#090f17');g.addColorStop(.19,reverse?'#354654':'#202c38');g.addColorStop(1,'#121f2a');
        fill(c,shape,g);
        for(let k=0;k<4;k++){
          const a=x+42+21*k;
          ink(c,[[a,y+h*.68],[a+19,y+h*.32]],'#738aa138',6);
          ink(c,[[W-a,y+h*.68],[W-a-19,y+h*.32]],'#738aa138',6);
        }
        if(!reverse) {
          if(i===1)badge(c,300,y+h*.51,1.5,'#9aadbf95');
          else for(const s of [-1,0,1])scroll(c,285+s*42,y+h*.5,30,8,3,s?'#7990a5':color);
        }
      }
      for(const [sz,col] of [[138,'#00050c50'],[96,'#02081290'],[74,'#8a99a4'],[66,'#394957'],[19,'#0c141d'],[10,'#95a6ae']])
        ink(c,p,col,sz,true);
      c.restore();
    }
    for(const s of [-1,1]){
      const a=leaf(style,s,24);
      if(reverse)dots(c,a,4,52);
      else {
        for(const [x,y] of a.slice(0,style.rows.length))rivet(c,x,y,6);
        for(let i=1;i<5;i++)scroll(c,s<0?96:450,128+i*176,52,8,3,color);
      }
    }
  },.25,.65,Number(style.no)+101,reverse?384:576);
  if(!reverse){material.transparent=true;material.depthWrite=false;}
  return material;
}
