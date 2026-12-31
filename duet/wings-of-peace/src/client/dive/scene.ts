import {createModel,disposeModel} from '../render/models';
import {OrthoStudy} from '../render/ortho';
import {exploreStudy} from './craft';
import type {Explorer,Point} from './fleet';
import {clamp,Expedition} from './mission';
import {TAU,palette,sprite,jelly,noise,poly,ring,solid,stroke,glow,text,water,cliff,dust,shoal,reef,fill,type C} from './water';

const {sin,cos,PI,atan2,max,min,floor,round}=Math;
const CYAN='#85fff3',GOLD='#ffd67b';
const mother=new Map<string,HTMLCanvasElement>();
const boats=new Map<string,HTMLCanvasElement>();
function viewOfMother(id:string){
 const found=mother.get(id);if(found)return found;
 const m=createModel(id);
 try{
    const v=new OrthoStudy(m.root,m.root.userData.shell.length),b=sprite(896,368);
    v.draw(b,{az:0,elev:.085,frame:[.036,.964,.97],afloat:true});
    mother.set(id,b);return b;
 }finally{disposeModel(m);}
}
export function viewOfBoat(sub:Explorer){
 const found=boats.get(sub.id);if(found)return found;
 const b=sprite(496,280);
 exploreStudy(sub).draw(b,{az:PI-.25,elev:.121});
 boats.set(sub.id,b);return b;
}
function capsule(c:C,x:number,y:number,t:number,n:number,lit:boolean,phase:number){
 const col=lit?GOLD:'#8de4dc';
 glow(c,x,y,31,lit?'#ffbc5559':'#48e4ca3a');
 if(lit){
   const wave=(t*.8)%1;
   c.save();c.globalAlpha=1-wave;ring(c,x,y,12+wave*15,GOLD,.7);c.restore();
 }
 c.save();c.translate(x,y);c.rotate(sin(t+n)*.1);c.scale(1-phase*.68,1-phase*.68);
 c.fillStyle='#183c53';c.beginPath();c.roundRect(-5.6,-7.3,11.2,14.6,4);c.fill();
 c.beginPath();c.roundRect(-4.9,-6.9,9.8,13.7,3.4);fill(c,'#f7924c');
 c.fillStyle='#fff5d4';c.fillRect(-5.4,-3,10.8,6);c.fillRect(-4,-7.5,8,1.28);c.fillRect(-4,6.15,8,1.2);
 solid(c,0,-.3,2.44,'#103d53');solid(c,-.37,-.8,1.3,'#80ffff');
 c.fillStyle='#21435d';c.fillRect(-.62,-10,1.24,3);solid(c,0,-10,1.12,col);
 c.restore();ring(c,x,y,13,col,lit?.66:.38);
 if(phase>0)ring(c,x,y,15,'#e6ffdc',1.7,phase*TAU);
}
function star(c:C,x:number,y:number,r:number){
 poly(c,'#dcfff5',x,y-r,x+r*.3,y-r*.3,x+r,y,x+r*.3,y+r*.3,x,y+r,x-r*.28,y+r*.28,x-r,y,x-r*.31,y-r*.32);
}
function cell(c:C,x:number,y:number,t:number){
 y+=1.4*sin(t*2+x);
 glow(c,x,y,17,'#45fbd077');ring(c,x,y,7,CYAN,.97);
 ring(c,x,y,9,'#63fbe5ac',.54,TAU*(.5+.33*sin(t*2.4)));
 poly(c,'#9ffff2',x+.5,y-4.3,x-2.9,y+.4,x-.3,y+.4,x-.9,y+4,x+3,y-.8,x+.5,y-.8);
}
function sky(c:C,w:number,base:number,t:number,tone:number,scroll:number) {
 const night=tone===2;
 const g=c.createLinearGradient(0,0,0,base);
 g.addColorStop(0,night?'#071943':'#367ea6');g.addColorStop(.58,night?'#235683':'#93daeb');
 g.addColorStop(1,night?'#d0adc6':'#ffe7b1');c.fillStyle=g;c.fillRect(0,0,w,base);
 const sx=w*(.76-scroll*.00017),sy=base*.58;
 glow(c,sx,sy,base*.67,night?'#e6e2ff55':'#ffe4b88a');solid(c,sx,sy,min(base*.112,w*.063),'#fff4d4');
 if(night){
   solid(c,sx+base*.044,sy-base*.035,min(base*.096,w*.048),'#445c88');
   for(let i=0;i<80;i++)solid(c,noise(i)*w,noise(i*37)*base*.7,.51+noise(i*4)*.77,'#d7f7ffae');
   for(let j=0;j<4;j++){
     const band=c.createLinearGradient(0,0,0,base*.72);
     band.addColorStop(0,'#72ffd600');band.addColorStop(.34,'#7affd533');band.addColorStop(1,'#a9eaff00');
     const line=(i:number)=>base*(.21+.29*sin(i*.094+j*.61+t*.276)+.22*cos(i*.06+t*.41));
     c.beginPath();c.moveTo(0,0);
     for(let i=0;i<=90;i++)c.lineTo(w*i/90,line(i)+base*(.135+.047*j));
     for(let i=90;i>=0;i--)c.lineTo(w*i/90+base*.32,line(i)-base*.14);
     fill(c,band);
   }
 }else{
   for(let i=0;i<12;i++){
     const x=(noise(i*11)*1.32*w+t*1.5-scroll*.05+w*4)%(w*1.32)-w*.2,y=.19*base+.57*base*noise(i*13.8);
     for(let j=0;j<5;j++){
       c.beginPath();c.ellipse(x+j*base*.13,y+3*cos(i*j),(.07+noise(i+j)*.26)*base,(.02+.016*sin(i+j))*base,0,0,TAU);fill(c,'#fff9ed3b');
     }
   }
 }
 c.save();c.beginPath();c.rect(0,0,w,base);c.clip();
 cliff(c,scroll*.032,w,base*1.023,base*.38,night?'#172d52be':'#4c7b91a5',1);
 cliff(c,scroll*.13,w,base*1.04,base*.179,night?'#102344':'#39627d',2);
 c.restore();
}
function boat(c:C,b:HTMLCanvasElement,width:number){
 const h=width*b.height/b.width;c.drawImage(b,-width/2,-h*.973,width,h);
 c.save();c.scale(1,-.36);c.globalAlpha=.14;c.drawImage(b,-width/2,-h*.973,width,h);c.restore();
 c.beginPath();c.moveTo(-width*.51,.24);c.lineTo(width*.47,.24);stroke(c,'#cdffefa6',1.26);
}
/** Paint in CSS pixels regardless of the retina backing resolution. */
export class DeepSea {
 private craft:HTMLCanvasElement;
 private tender:HTMLCanvasElement;
 left=0;top=0;s=1;width=1;height=1;
 constructor(readonly sim:Expedition){
  this.craft=viewOfBoat(sim.sub);this.tender=viewOfMother(sim.route.ship);
 }
 world(x:number,y:number){return{x:x/this.s+this.left,y:y/this.s+this.top}}
 screen(p:Point){return{x:(p.x-this.left)*this.s,y:(p.y-this.top)*this.s}}
 paint(c:C,w:number,h:number){
   const ts=this.sim,{t,x,y,route}=ts,{tone}=route;this.width=w;this.height=h;
   // No camera animation when paused. Vessels keep a stable visual size.
   const s=this.s=clamp(max(w/535,h/318),1.07,4.2);
   const W=w/s,H=h/s;
   const X=this.left=x-W*.369,Y=this.top=max(-H*.246,y-H*.478);
   const p=palette(tone);
   c.save();c.lineJoin='round';c.lineCap='round';
   water(c,w,h,t,tone,-Y*s,route.water*s,-X);
   c.save();c.scale(s,s);c.translate(-X,-Y);
   c.beginPath();c.rect(X,max(Y,0),W,H);c.clip();
   c.save();c.translate(X,0);
   c.globalAlpha=.37;cliff(c,X*.26,W,route.water*1.02,route.water*.87,p[6],tone+.765);
   c.globalAlpha=.73;cliff(c,X*.58,W,route.water*1.07,route.water*.65,p[6],tone+2);
   c.globalAlpha=.97;cliff(c,X*.79,W,route.water*1.15,route.water*.57,p[7],tone+3.6);
   c.restore();
   const d=t*.94;
   for(let i=0;i<12;i++){
    const u=((i*154+52+d*(i%2?3:-4)+3500)%1900+1900)%1900-65;
    if(u<X-88||u>X+W+88)continue;
    const v=route.water*(.14+noise(i+3)*.72)+6*sin(i+t*.38);
    if(i%3===1){jelly(c,u,v,7+3*noise(i),d+i,tone===2?'#eeacff':'#8cf8f5');jelly(c,u+13,v-5,4,d+i+.7,'#9cf6ff');}
    else shoal(c,u,v,(i%2===1?.85:-.6),t,i%4===2?'#a7e7ef62':'#041e388c',8+i%7);
   }
   const first=floor(X/4)*4-4;
   // Reef silhouette follows the collision floor used by the route simulation.
   const btm=c.createLinearGradient(0,route.water-42,0,route.water+66);
   btm.addColorStop(0,p[7]);btm.addColorStop(1,p[8]);
   c.beginPath();c.moveTo(first,route.water+450);
   for(let u=first;u<X+W+9;u+=4)c.lineTo(u,ts.floor(u));
   c.lineTo(X+W+12,route.water+450);fill(c,btm);stroke(c,p[5]+'6b',.96);
   for(let j=floor(X/14)-1;j<(X+W)/14+2;j++){
    const u=j*14+noise(j*7)*4,v=ts.floor(u);
    if(j%3!==0)reef(c,u,v+1,6+noise(j)*21,j,t,j%4===1?'#0f7879ae':p[7]);
    const r=4+noise(j)*14;
    poly(c,j%2===0?'#0b3144':'#0a263b',u-r,v+r,u-r*.5,v+4,u+r*.12,v+3,u+r,v+10,u+r,v+r*2);
    if(j%6===0||tone===2){
      for(let f=0;f<3;f++){
       const tx=u+f*3+1,ty=v-3-noise(j+f)*5;
       const col=tone===2?'#efbfff':'#97f0c1';
       glow(c,tx,ty,6,col+'52');solid(c,tx,ty,.8,col+'d7');
      }
    }
   }
   for(const f of route.flow){
      if(f.x+f.r<X||f.x-f.r>X+W)continue;
      const a=atan2(f.dy,f.dx);
      c.save();c.translate(f.x,f.y);c.rotate(a);
      for(let i=0;i<23;i++){
        const r=f.r,u=((t*.43+noise(i*2.59))%1-.5)*1.83,v=(noise(i*3.98)-.5)*1.72;
        if(u*u+v*v>.75)continue;
        c.beginPath();c.moveTo(r*u-12,r*v);c.lineTo(r*u,r*v);c.moveTo(r*u-3,r*v-2);c.lineTo(r*u,r*v);c.lineTo(r*u-3,r*v+2);stroke(c,'#b4f9f450',.73);
      }
      c.restore();
   }
   c.restore();
   if(Y<0){
     sky(c,w,-Y*s,t,tone,x);
     c.save();c.scale(s,s);c.translate(-X,-Y);
     // A striped lighthouse and both route vessels mark the way home.
     if(X<19){
       poly(c,'#102c42',-51,0,-33,-9,-15,-7,-6,0);poly(c,'#ffeacb',-30,-6,-28,-26,-24,-26,-22,-6);
       poly(c,'#bf5643',-30,-12,-29,-16,-23,-16,-22,-12);poly(c,'#0d3446',-30,-26,-26,-29,-22,-26);
       c.fillStyle='#ffdaa6';c.fillRect(-28.8,-25.3,5.5,3.1);glow(c,-26,-24,11,'#ffdd8cad');
     }
     c.save();c.translate(route.length,.02+sin(t*1.13)*.48);boat(c,this.tender,min(159,W*.62));c.restore();
     c.beginPath();c.moveTo(X,0);
     for(let a=X;a<X+W+4;a+=4)c.lineTo(a,sin(a*.29+t*2.1)*.33+sin(a*.07+t)*.58);
     stroke(c,'#dcfff9b7',1.08);
     c.restore();
   }
   dust(c,w,h,t,max(86,min(242,floor(w*h/3949))),X*s,Y*s,clamp(s*.68,.75,1.35));
   c.save();c.scale(s,s);c.translate(-X,-Y);
   const v=ts.goal;
   for(let i=route.rings.length-1;i>=0;i--){
     if(ts.rings.has(i))continue;
     const a=route.rings[i];cell(c,a.x,a.y,t);
   }
   if(ts.phase==='guide'||ts.phase==='point'){
     const u=ts.phase==='guide'?v:ts.wp;
     c.setLineDash([1.7,4]);c.lineDashOffset=-t*8;
     c.beginPath();c.moveTo(x,y);c.lineTo(u.x,u.y);stroke(c,ts.phase==='guide'?'#ffdf98a5':'#9cffef9b',.91);
     c.setLineDash([]);if(ts.phase==='point'){ring(c,u.x,u.y,4,CYAN,.9);solid(c,u.x,u.y,.85,CYAN);}
   }
   for(let i=ts.next;i<route.pods.length;i++){
      const pod=ts.pod(i);if(pod.x<X-50||pod.x>X+W+50)continue;
      const f=i===ts.next?ts.recovery/1.05:0;
      capsule(c,pod.x*(1-f)+x*f,pod.y*(1-f)+y*f,t,i,i===ts.next,f);
   }
   if(ts.final){glow(c,v.x,5,24,'#eddb8c6a');ring(c,v.x,2,14,GOLD,1.25);}
   const bw=clamp(96/s,39,67);
   const pitch=clamp(ts.vy*.009,-.315,.315),dir=ts.facing;
   c.save();c.translate(x,y+.89*sin(t*1.97));c.scale(dir,1);c.rotate(pitch);
   for(let i=0;i<15;i++){
     const v=(t*(.39+noise(i)*.37)+noise(4*i))%1;
     const xx=-bw*.41-(12+Math.abs(ts.vx)*.64)*v,yy=sin(t*3+i*3)*3.1-v*v*17;
     if(y+yy<0)continue;
     c.globalAlpha=1-v;ring(c,xx,yy,.48+noise(i)*1.76,'#d6fbffb9',.39);
   }
   c.globalAlpha=1;
   const ax=bw*.37;
   const cone=c.createLinearGradient(ax,0,ax+89,0);
   cone.addColorStop(0,'#d5fefa6c');cone.addColorStop(1,'#c9ffef00');
   poly(c,cone,ax,0,ax+93,-17,ax+93,32,ax,4);
   glow(c,ax,2,16,'#84edee8a');
   const bh=bw*this.craft.height/this.craft.width;
   c.drawImage(this.craft,-bw/2,-bh/2,bw,bh);
   star(c,ax+1.5,bh*.091,1.33);
   c.restore();
   const h1=ts.helper;
   glow(c,h1.x,h1.y,8,'#6cf7dbbb');solid(c,h1.x,h1.y,2.4,'#032834');ring(c,h1.x,h1.y,2.1,CYAN,.7);
   solid(c,h1.x+.61*sin(t*3),h1.y,1,CYAN);
   if(ts.phase==='lift'||ts.ready){
    const f=ts.recovery/1.05;
    ring(c,x,y,max(21,bw*.54),ts.ready?CYAN:GOLD,1.02);
    if(f>0)ring(c,x,y,max(21,bw*.54),GOLD,2.2,TAU*f);
   }
   c.restore();
   if(ts.scope)this.observation(c,w,h);
   else if(ts.phase!=='lift'&&!ts.ready){
     const q=this.screen(v);const label=ts.final?'⚓':String(ts.next+1).padStart(2,'0');
     const xx=clamp(q.x,32,w-34),yy=clamp(q.y-24*s,24,h-43);
     const side=q.x<17||q.y<9||q.x>w-17||q.y>h-25;
     c.save();c.translate(xx,yy);solid(c,0,0,13,'#071922c7');ring(c,0,0,13,GOLD,1.25);
     if(side){
       c.save();c.rotate(atan2(q.y-yy,q.x-xx));poly(c,GOLD,23,0,16,-4.5,16,4.5);c.restore();
     }
     text(c,label,0,.7,11,GOLD);c.restore();
   }
   c.restore();
 }
 private observation(c:C,w:number,h:number){
   const {route,x,t}=this.sim;
   const u=.61*h;sky(c,w,u,t,route.tone,x);
   const g=c.createLinearGradient(0,u,0,h);
   g.addColorStop(0,route.tone===2?'#405e8d':'#5ba9b9');g.addColorStop(1,'#062238');c.fillStyle=g;c.fillRect(0,u,w,h-u);
   const sz=min(w*.63,h*1.31);
   const dx=clamp((route.length-x)/route.length,0,1);
   c.save();c.translate(w*(.49+dx*.15),u+sin(t)*.94);boat(c,this.tender,sz*(1-dx*.53));c.restore();
   for(let i=0;i<118;i++){
    const y=noise(i*8.9),sx=(noise(i+.25)*1.3*w+sin(t*.79+i*4)*29)+w*-.15,sy=u+y*(h-u);
    c.beginPath();c.moveTo(sx,sy);c.lineTo(sx+3+w*.087*noise(i+2),sy);stroke(c,i%2?'#c8ffff47':'#08294454',.69+y*1.84);
   }
   const cx=w/2,cy=h*.51,rx=min(w*.444,h*.89),ry=min(h*.448,w*.44);
   c.beginPath();c.rect(0,0,w,h);c.ellipse(cx,cy,rx,ry,0,0,TAU);c.fillStyle='#03121de0';c.fill('evenodd');
   c.beginPath();c.ellipse(cx,cy,rx,ry,0,0,TAU);stroke(c,'#b7ebf480',1.43);
   for(let i=-4;i<=4;i++){
    c.beginPath();c.moveTo(cx+i*17,cy-ry+10);c.lineTo(cx+i*17,cy-ry+(i?14:20));stroke(c,'#defbff96',1.23);
   }
   text(c,'P  /  '+round(x/route.length*100)+' %',cx,cy+ry-17,12,'#d4ffff');
 }
 /** An unrotated strip chart usable with keyboard, mouse and touch. */
 chart(c:C,w:number,h:number){
   const m=this.sim,r=m.route;
   const px=(x:number)=>12+(w-24)*x/r.length,py=(y:number)=>10+(h-17)*y/r.water;
   c.clearRect(0,0,w,h);c.lineCap='round';
   c.strokeStyle='#87dcd2aa';c.lineWidth=1.15;c.beginPath();c.moveTo(7,10);c.lineTo(w-7,10);c.stroke();
   c.beginPath();c.moveTo(0,h);for(let i=0;i<w;i+=4)c.lineTo(i,py(m.floor((i-12)/(w-24)*r.length)));c.lineTo(w,h);fill(c,'#376684');
   for(const f of r.flow){
    c.beginPath();c.ellipse(px(f.x),py(f.y),f.r*(w-24)/r.length,f.r*(h-17)/r.water,0,0,TAU);fill(c,'#82a2e71d');
   }
   for(let i=0;i<r.pods.length;i++){
     const a=m.pod(i),col=i<m.next?'#468186':i===m.next?GOLD:'#faf8dd';
     solid(c,px(a.x),py(a.y),2.72,col);
     if(i===m.next)ring(c,px(a.x),py(a.y),6.21,GOLD,1.5);
   }
   for(let j=0;j<r.rings.length;j++)if(!m.rings.has(j))star(c,px(r.rings[j].x),py(r.rings[j].y),3.57);
   poly(c,m.final?GOLD:'#92c6d0',w-17,4,w-6,4,w-9,9,w-15,9);
   const x=px(m.x),y=py(m.y);
   solid(c,x,y,6.1,'#0f2135');solid(c,x,y,4.22,CYAN);ring(c,x,y,6.6,CYAN,.84);
 }
}
