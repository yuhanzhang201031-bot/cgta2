/** Canvas scene for the rescue routes. Distant cliffs, backscatter and kelp
 * are layered by depth. No network textures or WebGL context required. */
import {clamp} from './mission';
export type C=CanvasRenderingContext2D;
const {sin,cos,PI,floor}=Math;
export const TAU=PI*2;
export function noise(i:number){
 const x=Math.sin(800.628*i+8.8)*31372.6;return x-floor(x);
}
export function solid(c:C,x:number,y:number,r:number,color:string) {
 c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=color;c.fill();
}
export function ring(c:C,x:number,y:number,r:number,color:string,stroke=1,arc=TAU) {
 c.beginPath();c.arc(x,y,r,-PI/2,arc-PI/2);c.strokeStyle=color;c.lineWidth=stroke;c.stroke();
}
export function glow(c:C,x:number,y:number,r:number,col:string){
 const h=c.createRadialGradient(x,y,0,x,y,r);
 h.addColorStop(0,col);h.addColorStop(1,col.slice(0,7)+'00');
 c.fillStyle=h;c.fillRect(x-r,y-r,2*r,2*r);
}
export function text(c:C,s:string,x:number,y:number,h:number,col:string,align:CanvasTextAlign='center'){
 c.font='700 '+Math.round(h)+'px system-ui,"Noto Sans CJK SC",sans-serif';c.textBaseline='middle';
 c.textAlign=align;c.fillStyle=col;c.shadowColor='#011621';c.shadowBlur=3;c.fillText(s,x,y);c.shadowBlur=0;
}
export function fill(c:C,col:string|CanvasGradient){
 c.closePath();c.fillStyle=col;c.fill();
}
export function stroke(c:C,col:string,w:number){
 c.lineWidth=w;c.strokeStyle=col;c.stroke();
}
export function sprite(w:number,h:number) {
 const b=document.createElement('canvas');b.width=w;b.height=h;return b;
}
export function poly(c:C,col:string|CanvasGradient,...v:number[]){
 c.beginPath();c.moveTo(v[0],v[1]);
 for(let i=2;i<v.length;i+=2)c.lineTo(v[i],v[i+1]);fill(c,col);
}
export function palette(i:number){
 return [
   ['#3dbdc8','#136f91','#0b3f66','#071a38','#021123','#77e4e6','#062a45','#052036','#071624'],
   ['#39b8ad','#0e7380','#0c4a61','#082a45','#041729','#63f3c9','#073549','#052731','#03141f'],
   ['#4977ae','#21467d','#212c5a','#0c1532','#080e1d','#8c9ceb','#191e48','#0b1530','#060d1f']
 ][i];
}
/** Ribbons projected through the surface. The gradients end before the bed. */
export function water(c:C,w:number,h:number,t:number,tone:number,yTop=0,colDepth=h,scroll=0){
 const p=palette(tone);
 const g=c.createLinearGradient(0,yTop,0,yTop+colDepth*1.15);
 [0,.16,.44,.87,1].forEach((v,i)=>g.addColorStop(v,p[i]));
 c.fillStyle=g;c.fillRect(0,0,w,h);
 const s=Math.max(1,Math.sqrt(w*h/450000));
 const sky=c.createRadialGradient(w*.39,yTop,0,w*.39,yTop,Math.max(w*.59,colDepth*.88));
 sky.addColorStop(0,tone===2?'#dec4ff54':'#b4fff186');sky.addColorStop(.51,'#83e6f217');sky.addColorStop(1,'#75d0e200');
 c.fillStyle=sky;c.fillRect(0,0,w,h);
 c.save();c.globalCompositeOperation='lighter';
 for(let i=0;i<30;i++) {
   const u=noise(i+7),x=w*((noise(i*4+.7)+.9+scroll*.00016+.024*sin(t*.25+i))%1.4-.29);
   const spread=(u*u+.055)*w*.093;
   const dx=(.28-x/w)*colDepth*.55+colDepth*.31;
   const l=c.createLinearGradient(0,yTop,0,yTop+colDepth*(.47+.64*noise(i*42.7)));
   l.addColorStop(0,i%4?'#b1faec19':'#dbefff33');l.addColorStop(1,'#c0f4ff00');
   poly(c,l,x,yTop,x+spread,yTop,x+dx+spread*2.2,yTop+colDepth,x+dx,yTop+colDepth);
 }
 c.restore();
 // Sun ripples and their faint shadow beneath the water line.
 if(yTop+colDepth*.115>0) for(let i=0;i<126;i++){
   const f=noise(i+11)**2,cy=yTop+colDepth*(.003+f*.103);
   const x=w*((2+noise(i*3.7)-.0025*t+sin(i+t*.4)*.018+scroll*.00009)%1.15-.11);
   c.beginPath();c.ellipse(x,cy,w*(.007+.047*noise(i*17)),(.7+1.25*noise(.27*i))*s,.04*sin(i+t*.4),0,TAU);
   c.fillStyle=i%3?'#e0ffff2c':'#1e6f942e';c.fill();
 }
}
export function dust(c:C,w:number,h:number,t:number,n:number,scroll=0,dy=0,scale=1){
 for(let i=0;i<n;i++){
   const k=noise(i*9+1);
   const u=noise(i*.73+3)-(t*(1+k*1.7)+scroll*(.34+.43*k))/w;
   const v=noise(i*2.73+28)-(t*(1+k*1.8)+dy*(.34+.43*k))/h;
   const x=w*(u-floor(u))+sin(i+t*.7)*2,y=h*(v-floor(v));
   const r=(.3+1.75*k*k*k*k)*scale;
   if(i%16===0){ring(c,x,y,r*1.9,'#dbfbff49',scale*.74);solid(c,x-.6*r,y-.66*r,r*.45,'#dafffc98');}
   else solid(c,x,y,r, i%3===0?'#8cecf16c':'#d4fafe36');
 }
}
export function fish(c:C,x:number,y:number,r:number,t:number,color:string){
 const fl=r*(.28+.14*sin(t*5));
 c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x+r*.17,y-r*.73,x+r,y);
 c.quadraticCurveTo(x+r*.12,y+r*.56,x-r,y);fill(c,color);
 poly(c,color,x-r*.74,y,x-r-fl,y-r*.38,x-r*.98,y,x-r-fl,y+r*.38);
}
export function shoal(c:C,x:number,y:number,s:number,t:number,col:string,n:number){
 c.save();c.translate(x,y);c.scale(s,Math.abs(s));
 for(let i=0;i<n;i++){
   const u=noise(i+9.17),v=noise(i*25.7),d=2.1+.6*noise(i);
   fish(c,-u*62+sin(t*.8+i)*3,(v-.52)*(13+20*u)+4*sin(t*1.5+i*.6),d+v*1.2,t+i*.37,col);
 }c.restore();
}
export function jelly(c:C,x:number,y:number,r:number,t:number,color:string){
 const v=r*(.93+.09*sin(t*2.1));
 glow(c,x,y,r*2.1,color+'2a');
 c.beginPath();c.moveTo(x-v,y);c.bezierCurveTo(x-v,y-r*1.34,x+v,y-r*1.34,x+v,y);
 c.quadraticCurveTo(x,y+v*.24,x-v,y);fill(c,color+'68');
 c.beginPath();c.moveTo(x-.96*v,y);c.quadraticCurveTo(x,y-.18*r,x+.96*v,y);stroke(c,color+'b8',.088*r);
 for(let j=0;j<6;j++){
  const u=x+(j-2.5)*v*.31;
  c.beginPath();c.moveTo(u,y);
  c.bezierCurveTo(u+r*.24*sin(t*2+j),y+.67*r,u-r*.34*cos(t*2+j),y+r,u-r*(.4+.46*sin(t*2+j*.4)),y+r*(.93+noise(j)*1.47));
  stroke(c,color+'80',r*.078);
 }
}
export function reef(c:C,x:number,y:number,h:number,r:number,t:number,col:string){
 for(let j=0;j<5;j++){
   const s=h*(.52+.55*noise(r+j*7)),a=h*((j-2)*.21+.13*sin(t*.95+r*53+j*.05));const b=s*.26;
   c.beginPath();c.moveTo(x,y+2);
   c.bezierCurveTo(x+a+b,y-s*.19,x+a-.78*b,y-s*.6,x+a*1.33,y-s);
   c.bezierCurveTo(x+a-b*1.3,y-s*.64,x+a+.56*b,y-s*.26,x-2,y+2);fill(c,col);
 }
}
export function cliff(c:C,x0:number,w:number,y:number,h:number,col:string,seed:number){
 c.beginPath();c.moveTo(-20,y+h);
 for(let i=-2;i<w/9+3;i++){
   const u=floor(x0/9)+i;
   const q=(1+sin(u*.19+seed*5)+.31*sin(.83*u+seed*12))*.37;
   const v=y-h*(.16+.88*q*q)+noise(seed*97+u)*h*.18;
   c.lineTo(u*9-x0,v);c.lineTo(u*9-x0+6,v+sin(u*3.14)*1.4);
 }
 c.lineTo(w+20,y+h);fill(c,col);
}
export function studio(c:C,w:number,h:number,tone:number,t=0) {
 c.save();c.globalCompositeOperation='source-over';water(c,w,h,t,tone,-h*.12,h*1.23);
 const p=palette(tone);c.scale(w/640,h/380);
 c.globalAlpha=.42;cliff(c,120,640,399,183,p[6],tone);
 c.globalAlpha=.8;cliff(c,54,640,405,121,p[7],2);
 c.globalAlpha=.56;shoal(c,540,86,1.23,t,'#082944',15);shoal(c,145,251,.86,t,'#71c7d7',8);
 c.globalAlpha=.85;jelly(c,65,120,9,t,'#b0f4f5');jelly(c,103,134,5.4,t+.8,'#b0f4f5');
 c.globalAlpha=1;dust(c,640,380,t,172,0,0,.87);
 c.restore();
}
