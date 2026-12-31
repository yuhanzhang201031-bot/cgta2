// E5 series 2. Local edition of the original E5 art primitives, with no aircraft presets.
import {Relief} from './relief';

export interface Palette {
  top:string; base:string; ink:string; accent:string; light:string; language:'en'|'ru'|'sv'|'fr'|'zh';
}
type Colour=string|CanvasGradient;
export const tau=Math.PI*2;

export class Workshop {
  readonly mesh:Relief;
  readonly c:CanvasRenderingContext2D;
  private seed=7321;
  constructor(readonly id:string,readonly p:Palette,readonly cv:HTMLCanvasElement,low:boolean){
    const scale=low?1.5:3;
    cv.width=864*scale;cv.height=288*scale;
    this.c=cv.getContext('2d')!;
    this.c.scale(scale,scale);
    this.c.lineJoin='round';this.c.lineCap='round';
    this.mesh=new Relief(low);
    this.fill(0,0,864,288,this.grad(0,0,0,288,p.base,'#13191d'));
    const edge=(z:number)=>this.mesh.rect(0,0,864,288,z,1);
    for(const ch of id)this.seed=Math.imul(this.seed^ch.charCodeAt(0),16777619)>>>0;
    this.mesh.band(edge(-19.1),edge(-.6));
    this.mesh.cap(edge(-.6));
  }
  rand(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }
  grad(x:number,y:number,X:number,Y:number,...stops:string[]){
    const g=this.c.createLinearGradient(x,y,X,Y);
    stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
    return g;
  }
  fill(x:number,y:number,w:number,h:number,col:Colour,r=0){
    const c=this.c;c.fillStyle=col;
    if(r){c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
    else c.fillRect(x,y,w,h);
  }
  dot(x:number,y:number,r:number,col:Colour){
    const c=this.c;c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  line(x:number,y:number,X:number,Y:number,col:Colour,thick=1){
    const c=this.c;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=thick;c.strokeStyle=col;c.stroke();
  }
  arc(x:number,y:number,r:number,a:number,b:number,col:Colour,w:number){
    const c=this.c;c.beginPath();c.arc(x,y,r,a,b);c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  text(s:string,x:number,y:number,px:number,col:Colour,max=864,mono=false){
    const c=this.c;
    c.textAlign='center';c.textBaseline='middle';
    if(this.p.language==='zh'&&/[一-龥]/u.test(s))px=Math.max(6.2,px*1.14);
    c.font='bold '+px+'px '+(mono?'"DejaVu Sans Mono", monospace':'Arial, "Liberation Sans", "Noto Sans CJK SC", sans-serif');
    c.fillStyle=col;c.fillText(s,x,y,max);
  }
  polygon(coords:number[],colour:Colour){
    const c=this.c;c.beginPath();c.moveTo(coords[0],coords[1]);
    for(let i=2;i<coords.length;i+=2)c.lineTo(coords[i],coords[i+1]);
    c.closePath();c.fillStyle=colour;c.fill();
  }
  screw(x:number,y:number,r=2.35,z=1.6){
    const a=this.rand()*Math.PI,u=.67*r*Math.cos(a),v=.67*r*Math.sin(a);
    this.dot(x,y+.48,r+.55,'#000a');
    this.dot(x,y,r,this.grad(x-r,y-r,x+r,y+r,'#deddd2','#7d8482','#272d2f'));
    this.line(x-u,y-v,x+u,y+v,'#0c1216',.86);
    if(!this.mesh.low&&r>1.95){
      const a=this.mesh.round(x,y,r,z-.1,10),b=this.mesh.round(x,y,r*.79,z+.75,10);
      this.mesh.band(a,b);this.mesh.cap(b);
    }
  }
  slab(x:number,y:number,w:number,h:number,cut=4){
    const {p,c}=this;
    this.mesh.pad(x,y,w,h,-.65,1.6,cut,1.15);
    const k=cut;
    const coords=[x+k,y,x+w-k,y,x+w,y+k,x+w,y+h-k,x+w-k,y+h,x+k,y+h,x,y+h-k,x,y+k];
    this.polygon(coords,this.grad(x,y,x+w*.35,y+h,p.top,p.base));
    c.strokeStyle='#070d1199';c.lineWidth=1.5;c.stroke();
    this.line(x+k,y+1.4,x+w-k,y+1.4,'#e5ece937',.7);
    this.line(x+1.4,y+k,x+1.4,y+h-k,'#dfe7e429',.7);
    this.line(x+k,y+h-1.2,x+w-k,y+h-1.2,'#080b0d7d',1.5);
    c.save();c.clip();
    for(let i=0;i<w*h*.003;i++){
      const a=x+this.rand()*w,b=y+this.rand()*h;
      this.line(a,b,a+this.rand()*4,b+1,this.rand()>.5?'#fff1':'#0002',.35);
    }
    c.restore();
    const m=Math.max(5,k*.62);
    for(const X of [x+m,x+w-m])for(const Y of [y+m,y+h-m])this.screw(X,Y);
  }
  // The grain is baked once, independent of refresh rate and simulation state.
  finish(){
    const {c,cv}=this;
    const im=c.getImageData(0,0,cv.width,cv.height),d=im.data;
    for(let i=0;i<d.length;i+=4){
      const grain=(this.rand()-.5)*Math.min(17,d[i]*.26);
      d[i]+=grain;d[i+1]+=grain;d[i+2]+=grain;
    }
    c.putImageData(im,0,0);
    const panel=this.mesh.finish(this.id,cv);
    panel.group.userData.lang=this.p.language;
    return panel;
  }
  badge(x:number,y:number,w:number,title:string,serial:string){
    const {mesh,p}=this;
    this.fill(x-1,y-1,w+2,22,'#11161ae8',2);
    this.fill(x,y,w,20,this.grad(x,y,x,y+20,'#40484a','#101618'),1.4);
    mesh.pad(x,y,w,20,1.5,3.1,1.6);
    this.line(x+6,y+2,x+w-6,y+2,'#d2daca60',.55);
    for(const u of [x+4,x+w-4])this.screw(u,y+10,1.45,3.1);
    this.text(title,x+w*.5,y+8,9.2,p.ink,w-14);
    this.text(serial,x+w*.5,y+15.5,4.6,p.accent,w-16,true);
  }
  vent(x:number,y:number,w:number,h:number,n=5){
    this.fill(x,y,w,h,'#090f11c0',2);
    this.fill(x+1,y+1,w-2,h-2,'#202728',1);
    for(let j=0;j<n;j++){
      const Y=y+2+(h-4)*(j+.5)/n;
      this.line(x+4,Y+1,x+w-4,Y+1,'#65716d',1.7);
      this.line(x+4,Y,x+w-4,Y,'#070c0f',2.1);
      if(!this.mesh.low)this.mesh.pad(x+4,Y+.6,w-8,1.55,1.59,2.6,.4,.32);
    }
  }
  rack(x:number,y:number,w:number,label:string,count:number,lit:number,colour=this.p.light){
    this.fill(x,y,w,24,'#101518',2);
    this.fill(x+1,y+1,w-2,22,'#22282b',1);
    this.mesh.pad(x,y,w,24,1.5,3,2,.65);
    this.text(label,x+w/2,y+5,5.5,this.p.ink,w-10);
    const step=(w-6)/count;
    for(let j=0;j<count;j++){
      const X=x+4+j*step,b=step-2,on=!!(lit & (1<<j));
      this.fill(X-.4,y+8,b+1,13,'#080e11',1.2);
      this.fill(X,y+9,b,11,this.grad(X,y+9,X,y+20,'#555f61','#202729'),1.1);
      this.fill(X+1.75,y+10.5,b-3.5,2.65,on?colour:'#0d1214',.55);
      this.line(X+b*.31,y+16.6,X+b*.69,y+16.6,on?'#eeead8':'#b5bcb6',.82);
      if(!this.mesh.low)this.mesh.pad(X,y+9,b,11,3,5.8,1.2,.7,'lit');
    }
  }
  knob(x:number,y:number,r:number,turn:number,label='',pale=false){
    const {c,mesh,p}=this;
    const q=(k:number,z:number)=>mesh.round(x,y,r*k,z,mesh.low?12:24);
    mesh.band(q(.97,1.56),q(.9,5.4));
    mesh.band(q(.9,5.4),q(.76,14));
    mesh.cap(q(.76,14));
    this.dot(x+1.6,y+2.6,r*1.13,'#050b0ea6');
    this.dot(x,y,r*1.06,'#0c1215');
    this.dot(x,y,r*.94,this.grad(x-r,y-r,x+r,y+r,'#aeb3ad','#20292d','#070b10'));
    for(let j=0;j<24;j++){
      const a=tau*j/24,u=Math.cos(a)*r,v=Math.sin(a)*r;
      this.line(x+u*.75,y+v*.75,x+u*.94,y+v*.94,'#05090cbf',.8);
    }
    this.dot(x,y,r*.75,this.grad(x,y-r,x,y+r,...(pale?['#f1e3c2','#908979']:['#50595d','#161b20'])));
    c.save();c.translate(x,y);c.rotate(turn);
    this.fill(-1,-r*.76,2,r*.69,pale?'#231e19':p.ink,.5);c.restore();
    for(let j=0;j<=10;j++){
      const a=.75*Math.PI+j*Math.PI*.15,u=Math.cos(a),v=Math.sin(a);
      this.line(x+u*(r+1.7),y+v*(r+1.7),x+u*(r+3.3),y+v*(r+3.3),p.ink,.68);
    }
    if(label)this.text(label,x,y+r+5,5.75,p.ink,r*3.2);
  }
}
