const PI=Math.PI,TAU=2*PI;
export function paint(t,low,shape){
const {L,W,code,trim,paint:skin,under,radial,id}=t, jp=t.jp;
let c=document.createElement('canvas'); c.width=c.height=2048;
const a=c.getContext('2d',{willReadFrequently:true});
let seed=(L*1000)|0;
const rand=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
const night='#102435', milk='#fcf6df', sun='#bc2732', gold='#f9b72b',ink='rgba(7,18,26,0.46)',shine='rgba(255,255,240,.21)';
function rect(x,y,w,h,k){a.fillStyle=k;a.fillRect(x,y,w,h)}
function circ(x,y,r,k){a.beginPath();a.arc(x,y,r,0,TAU);a.fillStyle=k;a.fill()}
function poly(pts,k){a.beginPath();pts.forEach(([x,y])=>a.lineTo(x,y));a.closePath();a.fillStyle=k;a.fill()}
function line(x,y,v,w,k=ink,d=1.35){a.strokeStyle=k;a.lineWidth=d;a.beginPath();a.moveTo(x,y);a.lineTo(v,w);a.stroke()}
function seam(x,y,v,w,d=1.36,rv=true){
 line(x+1.3,y+1.4,v+1.3,w+1.4,shine,.85);line(x,y,v,w,ink,d);
 if(rv){let n=Math.ceil(Math.hypot(v-x,w-y)/9);for(let j=1;j<n;j++){let s=j/n;circ(x+4+(v-x)*s,y+3+(w-y)*s,1,'#0d161d62')}}
}
function word(str,x,y,size,k,sx=1,sy=1){a.save();a.translate(x,y);a.scale(sx,sy);a.fillStyle=k;a.font='900 '+size+'px Arial';a.textAlign='center';a.textBaseline='middle';a.fillText(str,0,0);a.restore()}
function hatch(x,y,w,h,k=ink){a.save();a.beginPath();a.roundRect(x,y,w,h,5);a.lineWidth=1.7;a.strokeStyle=k;a.stroke();for(let dx of [6,w-6])for(let dy of [6,h-6])circ(x+dx,y+dy,1.7,k);a.restore()}
function badge(x,y,r,sy=1,inv=false){
 a.save();a.translate(x,y);a.scale(r,r*sy);
 if(jp){circ(0,0,1,milk);circ(0,0,.94,inv? '#b23332':sun)}
 else{
  rect(-1.738,-.331,3.476,.662,'#10274a');circ(0,0,1,'#10274a');
  rect(-1.63,-.222,3.26,.444,milk);circ(0,0,.882,'#10274a');
  poly(Array.from({length:10},(_,j)=>{let th=j*PI/5,r=j%2?.329:.855;return [Math.sin(th)*r,-Math.cos(th)*r]}),milk)
 }
 a.restore();
}
function fade(x,y,w,h,col){a.save();a.translate(x,y);a.scale(w,h);let g=a.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(1,'rgba(0,0,0,0)');rect(-1,-1,2,2,g);a.restore()}
function clip(x,y,w,h,draw){a.save();a.beginPath();a.rect(x,y,w,h);a.clip();draw();a.restore()}
rect(0,0,2048,2048,skin);
const x0=16,sc=2016/L,X=s=>x0+sc*s;
const y0=16,Y=f=>16+f*704;
const band=jp?.272:.313;
clip(0,0,2048,740,()=>{
 if(t.mid)rect(0,Y(.163),2048,704*.674,t.mid);
 rect(0,Y(band),2048,704*(1-band*2),under);
 if(t.metal){for(let y of [0,1])rect(X(.84),y?Y(.874):0,sc*2.828,108,'#4c503e');rect(X(7.573),0,38,740,trim);rect(X(7.806),0,15,740,night)}
 if(id==='d4y2')for(let y of [0,1])rect(X(.72),y?Y(.861):0,sc*2.491,115,'#1b2b30');
 if(jp&&radial&&!t.twin)rect(0,0,X(radial[1]),740,'#1a2830');
 if(jp){let bx=X(t.mark[0]+t.mark[1]*1.43);rect(bx,0,35,740,id==='b6n2'?'#e3ddcb':trim);if(id==='a6m5'||id==='g4m2')rect(bx+49,0,12,740,trim)}
 if(id==='f4u1d')rect(X(.48),0,24,740,'#ebdebf');
 if(id==='f6f5'){rect(X(7.786),0,51,740,milk);rect(X(8.12),0,13,740,milk)}
 if(id==='tbm3')rect(X(9.498),0,29,740,milk);
 for(let i=0;i<19;i++){
  let x=X((.052+i*.0498)*L);rect(x,0,101,740,rand()<.52?'#f6f3ce08':'#030b1308'); seam(x,0,x,735,1.56);
 }
 for(let f of [.12,.204,.305,.4,.51,.60,.695,.796,.88])seam(0,Y(f),2048,Y(f),1.15);
 for(let side of [-1,1]){
  const mid=side>0?Y(.25):Y(.75),rr=t.mark[1];
  let mx=X(t.mark[0]), cy=mid-side*8;
  let hy=shape(t.mark[0]);
  let ry=Math.asin(Math.min(.95,rr/((hy[2]-hy[3])*.5)))/TAU*704;
  badge(mx,cy,rr*sc,side*ry/(rr*sc));
  const fg=t.metal?night:milk;
  if(!jp)word(code,X(t.mark[0]-rr*2.65),mid-25*side,55,fg,-side*.901,side);
  else word('ア  '+code,X(t.canopy[1][0]),mid-36*side,14,milk,-side,side);
  if(radial&&!t.twin){
   const tip=X(radial[1]);for(let j=-5;j<=5;j++){let y=mid+j*27;seam(tip-62,y,tip,y,2,false)}
   line(tip-4,mid-140,tip-4,mid+140,night,9);
   fade(tip+82,mid+18*side,184,35,'#120f0cd1');
  }else{fade(X(L*.258),mid-12*side,241,34,'#201810a6')}
  for(let j=0;j<5;j++)hatch(X(L*(.205+j*.056)),mid-66*side,53,32);
  let access=X(L*.465);
  hatch(access,mid-14,58,66);rect(access+14,mid-9,24,6,ink);
  if(t.twin||id==='tbm3'||id==='b6n2')for(let i=0;i<(t.twin?6:2);i++){
    let x=X(L*(t.twin?.27:.49))+i*94,y=mid+(t.twin?-64:46)*side;
    rect(x-3,y-3,44,45,night);rect(x,y,38,39,'#527b91');rect(x,y,38,8,'#89afba');rect(x+17,y,4,39,night)
  }
  let box=X(L*(t.twin?.21:.31));rect(box,mid-94*side,40,7,gold);for(let i=0;i<3;i++)rect(box,mid-77*side+i*6,18+rand()*22,2,fg);
 }
 if(radial&&!t.twin){seam(X(radial[0]+.128),0,X(radial[0]+.128),736,3);seam(X(radial[1]-.301),0,X(radial[1]-.301),736,3)}
 if(id==='g4m2'){
  for(let [p,q] of [[0,1.91],[18.92,L]]){
   rect(X(p)-3,0,X(q)-X(p)+10,740,'#385c70');for(let j=0;j<=3;j++)line(X(p+(q-p)*j/3),0,X(p+(q-p)*j/3),738,skin,8);
   for(let j=0;j<=10;j++)line(X(p),Y(j/10),X(q),Y(j/10),night,5);
  }
 }
});
const lo=Math.min(...t.wing.map(k=>k[1]))-.06,hi=Math.max(...t.wing.map(k=>k[2]))+.06;
const wingUV=(x,s,top)=>[(top?1024:512)+x/(W*.5)*(top?1004:494),(top?774:1480)+(s-lo)/(hi-lo)*(top?636:504)];
for(let top of [true,false]){
 let [cx,yy]=wingUV(0,lo,top),mx=top?1004:494,my=top?636:504;
 clip(0,yy-18,2*cx,my+45,()=>{
 rect(0,yy-18,2*cx,my+45,top?skin:under);
 for(let side of [-1,1]){
  a.save();a.translate(cx,yy);a.scale(side,1);
  const V=(s)=>my*(s-lo)/(hi-lo);
  const [n,rad]=t.ins,dc=t.span(n);let markY=V(dc[1]+(dc[2]-dc[1])*.445);
  if(jp|| (top?side===-1:side===1))badge(mx*n,markY,rad*mx*2/W,my*W/(mx*2*(hi-lo)),!top);
  if(!jp&&(top?side===1:side===-1)){
    a.save();a.translate(mx*(t.metal?.791:.72),markY);a.scale(side*(top?1:-1),1);word(code,0,0,mx*.095,t.metal?night:milk,.92,1);a.restore()
  }
  if(t.metal){rect(mx*.34,0,34,my,trim);rect(mx*.381,0,12,my,night)}
  if(id==='f4u1d'){poly([[mx*.855,0],[mx*.905,0],[mx*.964,my],[mx*.908,my]],milk)}
  if(id==='f6f5')rect(mx*.875,0,mx*.055,my,milk);
  if(id==='tbm3'){rect(mx*.85,0,mx*.04,my,milk);rect(mx*.909,0,mx*.015,my,milk)}
  function strip(from,to,r,u,k){
   let ar=[];for(let j=0;j<=32;j++){let f=from+(to-from)*j/32,w=t.span(f);ar.push([f*mx,V(w[1]+r*(w[2]-w[1]))])}
   for(let j=32;j>=0;j--){let f=from+(to-from)*j/32,w=t.span(f);ar.push([f*mx,V(w[1]+u*(w[2]-w[1]))])}poly(ar,k)
  }
  if(jp)strip(.09,t.twin?.80:.655,-.08,top?.071:.042,gold);
  if(top){
    strip(.071,.177,.19,.78,'#101b2280');strip(.175,.179,.19,.794,t.metal?night:'#ebdaae');strip(.086,.174,.779,.787,'#d34a33');
    for(let j=.23;j<.7;j+=.041)line(mx*.117,V(lo+j*(hi-lo)),mx*.138,V(lo+j*(hi-lo)),'#faf6db72',2)
  }
  for(let f of [.134,.204,.279,.368,.45,.547,.617,.694,.763,.839,.921,.962]){
   let st=t.span(f);let dark=f===.368||f===.547;
   seam(f*mx,V(st[1])-10,f*mx,V(st[2])+7,dark?2.9:1.21,top)
  }
  for(let f of [.136,.377,.57,.749,.904])for(let j=0;j<18;j++){
    let b=t.span(j/18),e=t.span((j+1)/18);
    seam(mx*j/18,V(b[1]+(b[2]-b[1])*f),mx*(j+1)/18,V(e[1]+(e[2]-e[1])*f),f===.749?4:1.18,top&&f!==.904)
  }
  if(top){
   for(let j of [.271,.396,.472]){let w=t.span(j),y=V(w[1]+.263*(w[2]-w[1]));hatch(mx*j,y,61,77);rect(mx*j+8,y+13,13,7,'#edcd7a');for(let n=0;n<4;n++)rect(mx*j+9,y+27+n*5,14+rand()*25,2,'#edebdb97')}
   for(let x of t.guns||[]){let f=x*2/W;fade(f*mx,V(t.span(f)[1])+22,12,116,'#0d0e13d6')}
   if(t.twin)fade(t.twin*2/W*mx,V(9.25),72,255,'#100e12d1');
   fade(70,320,105,422,'#1118229f')
  }else{circ(mx*.174,my*.279,mx*.071,ink);circ(mx*.174,my*.279,mx*.065,under);rect(mx*.174,my*.24,mx*.19,1,night)}
  if(jp&&top){for(let j=0;j<120;j++){let v=rand()*.49+.085;rect(mx*v,V(t.span(v)[1])+(rand()**3)*77,2+rand()*7,1+rand()*3,'#d5d1b972')}}
  a.restore()
 }
 })
}
const fmin=t.fin[0][0], fmax=t.fin.at(-1)[0],fLE=L*.61;
const finUV=(s,h,side)=>[side>0?2022-464*(s-fLE)/(L-fLE):1054+464*(s-fLE)/(L-fLE),1816-329*(h-fmin)/(fmax-fmin)];
for(let side of [-1,1]){
 let U=(s,h)=>finUV(s,h,side);
 let [x0]=U(fLE,fmax),off=side>0?1542:1032;
 clip(off,1456,504,380,()=>{
 rect(off,1456,504,380,skin);
 if(id==='p51d'){rect(off,1456,504,70,trim);rect(off,1526,504,13,night)}
 if(id==='f4u1d'){let [x,y]=U(.905*L,fmax);poly([[x+side*93,1463],[x+side*47,1463],[x-side*113,1825],[x-side*67,1825]],milk)}
 if(id==='tbm3')rect(off,1456,504,74,milk);
 if(id==='f6f5')rect(off,1456,504,49,milk);
 if(jp)rect(off,1456,504,63,trim);
 for(let i=0;i<7;i++)seam(off,1500+i*47,off+495,1500+i*47,1,false);
 seam(...U(L*.949,fmin),...U(L*.946,fmax),3);
 let center={p51d:.937,g4m2:.895,b6n2:.902}[id]||.914;
 if(id!=='f4u1d')word(code,U(L*center,fmax)[0],1608,jp?31:44,t.metal?night:(jp?'#ece2b8':milk),.87);
 if(t.metal)word('A8',U(.902*L,fmax)[0],1671,26,night);
 })
}
rect(1038,1846,550,202,skin);for(let j=0;j<7;j++)seam(1060+76*j,1848,1060+76*j,2040,1.1);
seam(1046,1966,1560,1966,4);
if(t.metal)rect(1375,1849,38,198,trim);
let img=a.getImageData(0,0,2048,2048),d=img.data;
for(let i=0;i<d.length;i+=4){let noise=(rand()-.5)*11;for(let j=0;j<3;j++)d[i+j]+=noise}
a.putImageData(img,0,0);rect(1625,1841,423,207,'#ffffff');
if(low){let m=document.createElement('canvas');m.width=m.height=512;let b=m.getContext('2d');b.imageSmoothingQuality='high';b.drawImage(c,0,0,512,512);c=m}
return {jpg:c.toDataURL('image/jpeg',low?.83:.91),wingUV,finUV,bodyUV:(s,f)=>[X(s),Y(f)]}
}
