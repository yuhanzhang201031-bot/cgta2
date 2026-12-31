import * as T from 'three';
import type { Study } from './catalog';

type Brush = CanvasRenderingContext2D;
type XY = [number,number];
type Sheet = 'fuselage' | 'wing' | 'tail' | 'fin' | 'upper';
const tau=Math.PI*2;
function path(c:Brush, points:XY[], ink:string, width=0) {
  c.beginPath();
  for (const [x,y] of points) c.lineTo(x,y);
  if(width) { c.lineWidth=width; c.strokeStyle=ink; c.stroke(); }
  else { c.closePath(); c.fillStyle=ink; c.fill(); }
}
function spot(c:Brush,x:number,y:number,w:number,h:number,col:string) {
  c.fillStyle=col; c.beginPath(); c.ellipse(x,y,w,h,0,0,tau); c.fill();
}
function star(c:Brush,x:number,y:number,w:number,h:number,edge:boolean) {
  c.save(); c.translate(x,y); c.scale(w,h);
  for(const [r,col] of [[1,'#862b26'],[.955,'#f9ebd1'],[.825,'#bb3024']] as const){
    if(!edge && r!==1) continue;
    const outline:XY[]=[];
    for(let j=0;j<10;j++){
      const a=j*Math.PI/5, b=r*(j%2?.398:1);
      outline.push([Math.sin(a)*b,-Math.cos(a)*b]);
    }
    path(c,outline,edge?col:'#bb3228');
  }
  c.restore();
}
// Numerals are drawn from strokes so the livery never depends on platform fonts.
const type:Record<string,XY[]> = {
  0:[[.22,0],[.78,0],[1,.15],[1,.85],[.78,1],[.22,1],[0,.85],[0,.15],[.22,0],[.46,0]],
  1:[[0,.22],[.6,0],[.6,1]], 2:[[0,.19],[.2,0],[.81,0],[1,.13],[1,.365],[0,.926],[0,1],[1,1]],
  4:[[.8,1],[.8,0],[.68,0],[0,.67],[0,.71],[1.1,.71]],
  5:[[1,0],[0,0],[0,.44],[.78,.44],[1,.58],[1,.85],[.81,1],[.2,1],[0,.85]],
  7:[[0,0],[1,0],[.34,1]], 8:[[.25,.48],[.02,.36],[.02,.125],[.24,0],[.76,0],[.98,.125],[.98,.36],[.75,.48],[.25,.48],[0,.62],[0,.85],[.23,1],[.77,1],[1,.85],[1,.62],[.75,.48]]
};
function serial(c:Brush,text:string,x:number,y:number,w:number,h:number,colour:string) {
  c.save(); c.translate(x-w/2,y-h/2); c.scale(w/2.52,h);
  c.lineJoin='round'; c.lineCap='square';
  for(const n of text) {
    path(c,type[n],'#27333280',.217); path(c,type[n],colour,.162); c.translate(1.52,0);
  }
  c.restore();
}
function seam(c:Brush,x:number,y:number,X:number,Y:number,rivets=0,width=1.48) {
  const dx=X-x, dy=Y-y, l=Math.hypot(dx,dy), a=-dy/l, b=dx/l;
  path(c,[[x+a*1.42,y+b*1.42],[X+a*1.42,Y+b*1.42]],'#ffffe341',width);
  path(c,[[x,y],[X,Y]],'#1b262a8a',width);
  if(!rivets) return;
  for(let k=5;k<l-2;k+=rivets) {
    const px=x+dx*k/l+a*5, py=y+dy*k/l+b*5;
    spot(c,px,py+.96,1.05,1.09,'#ffffda78');
    spot(c,px,py,1.09,1.1,'#192228ab');
  }
}
function hatch(c:Brush,x:number,y:number,w:number,h:number){
  c.save(); c.translate(x,y); c.beginPath(); c.roundRect(-w/2,-h/2,w,h,Math.min(8,h*.35));
  c.fillStyle='#c3c8ab14'; c.fill(); c.strokeStyle='#1b242794'; c.lineWidth=1.65; c.stroke();
  for(const s of [-1,1])for(const t of [-1,1])spot(c,s*(w/2-5),t*(h/2-5),1.4,1.46,'#14181dcc');
  c.restore();
}
function camo(c:Brush,s:Study,w:number,h:number,sub:number){
  const [base,shadow]=s.palette;
  c.fillStyle=base; c.fillRect(0,0,w,h);
  if(s.id==='i16'||s.id==='po2')return;
  c.save();
  if(s.id==='mig3')c.globalAlpha=.27;
  for(let i=0;i<3;i++){
    const u=(i*.421+.035+sub*.056)*w;
    c.beginPath(); c.moveTo(u-w*.1,0);
    c.bezierCurveTo(u+w*.12,h*.28,u-w*.196,h*.63,u+w*.043,h);
    c.lineTo(u+w*.26,h);
    c.bezierCurveTo(u+w*.04,h*.689,u+w*.343,h*.395,u+w*.118,0);
    c.closePath(); c.fillStyle=shadow; c.fill();
  }
  c.restore();
}
function body(c:Brush,s:Study,w:number,h:number) {
  const [,,blue,red,cream]=s.palette, id=s.id;
  // U runs the full fuselage. V wraps from the lower seam over the back.
  camo(c,s,w,h,0);
  const mid=id==='po2'?.816:.807;
  for(const side of [-1,1]) {
    c.save(); if(side<0){c.translate(0,h);c.scale(1,-1);}
    c.beginPath(); c.moveTo(0,h*mid);
    for(let x=0;x<=w;x+=8) c.lineTo(x,h*mid+3.4*Math.sin(x*.013)+1.25*Math.cos(x*.03));
    c.lineTo(w,h);c.lineTo(0,h);c.fillStyle=blue;c.fill();
    const stripe=(x:number,y:number,len:number,rise:number,col:string)=>{
      c.fillStyle=col; c.fillRect(x*w,y*h,len*w,rise*h);
    };
    if(id==='la7'){
      stripe(.069,.5,.034,.5,red); stripe(.106,.5,.004,.5,cream);
      stripe(.275,.702,.275,.008,cream);
    }
    if(id==='po2'){stripe(.105,.5,.056,.5,'#474b3c');stripe(.16,.5,.006,.5,cream);stripe(.21,.668,.58,.007,cream);}
    if(id==='i16'){stripe(.079,.5,.04,.5,red);stripe(.118,.5,.005,.5,'#d9c189');}
    if(id==='mig3'){
      path(c,[[245,781],[557,716],[1246,754],[1246,775],[578,741]],red);
      path(c,[[245,781],[340,752],[366,769]],red);
      stripe(.083,.5,.018,.5,red);
    }
    if(id==='yak3'){
      path(c,[[489,725],[560,719],[625,754],[1143,761],[1143,777],[611,769]],cream);
      stripe(.083,.5,.009,.5,'#ece1c0');
    }
    for(const p of [.164,.224,.287,.34,.425,.52,.567,.802,.875,.938]){
      const x=Math.round(w*p);seam(c,x,512,x,h,p<.36?11:16,p<.34?1.95:1.25);
    }
    for(const v of [.574,.652,.794,.898])seam(c,w*s.shell[0][0],v*h,w*(v===.794?.948:.52),v*h,13);
    if(id==='po2') {
      for(const v of [.611,.874])seam(c,302,v*h,1962,v*h,14,2.2);
    } else {
      for(let i=0;i<11;i++)seam(c,1156,576+i*34,1922,576+i*34,0,.57);
      for(const x of [394,528,639]) hatch(c,x,614,58,46);
      hatch(c,1033,879,84,51); hatch(c,1693,739,51,67);
    }
    for(const x of [464,794,919]){
      stripe(x/w,.682,.018,.005,cream);
      for(let i=0;i<4;i++)stripe(x/w,.691+i*.004,.014-(i%3)*.002,.0016,'#192125bd');
    }
    c.restore();
    // Same reading direction when looking at either side.
    const numberAt=id==='la7'?.731:id==='mig3'?.775:id==='i16'?.562:.618;
    const badgeAt=id==='la7'?.615:id==='mig3'?.677:id==='i16'?.738:.752;
    const scale=id==='i16'?1.22:1;
    c.save();
    c.translate(numberAt*w,(side===1?.744:.256)*h);c.scale(side,side);
    serial(c,s.serial,0,0,(id==='mig3'?88:117)*scale,id==='i16'?103:121,id==='mig3'?red:'#f1e9cd');c.restore();
    c.save();
    c.translate(badgeAt*w,(side===1?.741:.259)*h); c.scale(side,side);
    star(c,0,0,(id==='la7'?103:id==='mig3'?91:95)*scale,id==='la7'?162:id==='mig3'?115:id==='po2'?155:164,id!=='po2'&&id!=='i16');
    c.restore();
  }
  // Faint grime and a discontinuous hand-worn streak on the crown.
  for(const v of [.344,.656]){
    const stain=c.createLinearGradient(w*.28,0,w*.56,0);
    stain.addColorStop(0,'#1c201b44');stain.addColorStop(1,'#1c201b00');
    spot(c,w*.427,h*v,w*.153,16,'#302f2213');
    c.fillStyle=stain; c.fillRect(w*.28,h*v-5,w*.32,9);
  }
}
function horizontal(c:Brush,s:Study,w:number,h:number,kind:Sheet) {
  const tail=kind==='tail', upper=kind==='upper', po=s.id==='po2';
  for (let k=0;k<2;k++){
    c.save(); c.translate(0,k*h/2); c.scale(1,h/1024);
    c.beginPath();c.rect(0,0,w,512);c.clip();
    if(k===0&&tail) {
      c.fillStyle=s.palette[0];c.fillRect(0,0,w,512);
      if(s.id==='la7'||s.id==='yak3')path(c,[[0,0],[w*.495,0],[w*.589,196],[w*.451,365],[w*.47,512],[0,512]],s.palette[1]);
    } else if(k===0)camo(c,s,w,512,1);
    else {c.fillStyle=s.palette[2]; c.fillRect(0,0,w,512);}
    if (s.id==='mig3'&&!tail&&k===0) {
      path(c,[[.77*w,0],[w,0],[w,512],[.917*w,512]],s.palette[3]);
      path(c,[[.748*w,0],[.755*w,0],[.902*w,512],[.895*w,512]],'#a63228');
    }
    if(!po&&!tail) {
      const sh=c.createLinearGradient(0,0,w*.26,0);
      sh.addColorStop(0,'#101b2385'); sh.addColorStop(1,'#101b2300');
      c.fillStyle=sh;c.fillRect(0,0,w*.26,512);
      for(const p of [.129,.207,.344,.519,.7,.878])seam(c,w*p,0,w*p,390,12);
      for (const v of [62,149,321])seam(c,0,v,w,v,14);
      for (const [x,y] of [[.237,194],[.372,255],[.694,89],[.819,204]]) {
        spot(c,x*w,y,18,17,'#18262280'); spot(c,x*w,y,16,15,s.palette[k?2:0]);
        for(let a=0;a<tau;a+=tau/8)spot(c,x*w+Math.sin(a)*12,y+Math.cos(a)*12,1.36,1.36,'#212b2cbe');
      }
      hatch(c,w*.289,306,101,48); hatch(c,w*.537,244,65,94);
      if(!k) {
        path(c,[[.108*w,320],[.162*w,320],[.172*w,508],[.12*w,508]],'#29302eac');
        for(let j=0;j<19;j++)seam(c,w*.114+j,330+9*j,w*.156+j,330+9*j,0,2);
      }
    }
    const count=tail?14:po?29:32;
    for(let i=1;i<count;i++){
      const x=w*i/count;
      const g=c.createLinearGradient(x-14,0,x+10,0);
      g.addColorStop(0,'#07091100');g.addColorStop(.55,'#151c2433');g.addColorStop(.65,'#fffede30');g.addColorStop(1,'#fffede00');
      c.fillStyle=g;c.fillRect(x-14,po?0:377,24,po?512:135);
    }
    const start=tail?0:po?.465:.49;
    seam(c,start*w,378,w*.975,378,10,4);seam(c,start*w,378,start*w,512,0,3);
    for(let i=0;i<4;i++)hatch(c,w*(start+.025+i*(.907-start)/3),379,tail?19:31,14);
    if (!tail && (po?(upper?!k:!!k):true)){
      const x=(s.id==='mig3'?.666:po?.77:.747)*w;
      star(c,x,223,po?194:201,po?185:212,s.id!=='i16'&&!po);
    }
    if(!tail&&!po) {
      for(const u of [.169,.441,.555,.822]) {
        const x=Math.round(w*u);
        for(let i=0;i<6;i++) {
          const y=82+i*4;
          path(c,[[x,y],[x+25-(i%3)*4,y]],i===0?'#f3e3a7a6':'#29302e8a',i===0?3:1.8);
        }
      }
      // Worn paint along the walk strip, deliberately asymmetric wear lengths.
      if(!k)for(let i=0;i<145;i++){
        const x=w*(.092+.115*Math.abs(Math.sin(53*i)));
        const y=336+145*Math.abs(Math.sin(2.791*i));
        path(c,[[x,y],[x+1+(i%13),y-1],[x+1,y+1+(i%3)]],i%3?'#c7bd9e52':'#3c3a3388');
      }
      for(let i=0;i<32;i++){
        const x=w*(.127+i*.026);
        seam(c,x,13,x+14+(i%4)*4,13,0,.8);
        spot(c,x-3,13,1.6,1.45,'#322e2580');
      }
    }
    const grad=c.createLinearGradient(0,0,0,512);
    grad.addColorStop(0,'#fff4d949');grad.addColorStop(.07,'#fffacc05');grad.addColorStop(.702,'#10192800');grad.addColorStop(1,'#1722292d');
    c.fillStyle=grad;c.fillRect(0,0,w,512);
    c.restore();
  }
}
function vertical(c:Brush,s:Study,w:number,h:number){
  c.fillStyle=s.palette[0];c.fillRect(0,0,w,h);
  if(s.id==='la7'||s.id==='yak3'){
    path(c,[[0,h*.29],[w*.46,h*.25],[w*.59,h*.465],[w,h*.352],[w,h],[0,h]],s.palette[1]);
  }
  for(let i=1;i<13;i++) {const y=i*h/13;seam(c,w*.579,y,w,y,0,1.6);}
  seam(c,w*.572,0,w*.572,h,12,4);
  for(const v of [.221,.582,.815])hatch(c,w*.572,v*h,30,19);
  if(s.id==='la7'||s.id==='po2'||s.id==='i16'){
    c.fillStyle=s.palette[3]; c.fillRect(0,0,w,h*.141);
    c.fillStyle=s.palette[4]; c.fillRect(0,h*.141,w,h*.024);
  }
  star(c,w*.518,h*.465,w*.326,h*.263,s.id!=='po2'&&s.id!=='i16');
}
export function paint(s:Study,sheet:Sheet,scale:number) {
  const canvas=document.createElement('canvas');
  const w=sheet==='fin'?768:sheet==='tail'?1024:2048;
  const h=sheet==='fin'?768:sheet==='tail'?512:1024;
  canvas.width=w*scale; canvas.height=h*scale;
  const c=canvas.getContext('2d',{alpha:false})!;c.scale(scale,scale);
  if(sheet==='fuselage')body(c,s,w,h);
  else if(sheet==='fin')vertical(c,s,w,h);
  else horizontal(c,s,w,h,sheet);
  let seed=s.serial.charCodeAt(1)*97+sheet.length;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  for(let i=0;i<w*h/52;i++){
    const x=rand()*w, y=rand()*h;
    c.fillStyle=rand()>.43?'#f9f5d816':'#1a1c251e';
    c.fillRect(x,y,rand()*3.6+.4,rand()*1.9+.24);
  }
  for(let i=0;i<580;i++){
    const x=rand()*w,y=sheet==='fuselage'?h*(.239+rand()*.52):rand()*h;
    path(c,[[x,y],[x+rand()*16,y+rand()*3]],'#fcf7d94a',.74);
  }
  const map=new T.CanvasTexture(canvas);
  map.name='E7/'+s.id+'/'+sheet;map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=scale===1?4:2; map.flipY=false;
  const m=new T.MeshStandardMaterial({map,roughness:s.id==='po2'?.78:.589,metalness:.103,side:T.DoubleSide});
  m.name=map.name;return m;
}

