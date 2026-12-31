import {Gauges} from './gauges';
import {tau} from './workshop';

// Decorative compositions. All faces are baked once from their artwork seed.
export type Picture='frost'|'copper'|'tide'|'aurora'|'coast'|'mist'|'hours'|'glass'|'pulse'|'lanterns'|'lattice';
export class Studio extends Gauges {
  // A row of embossed piano keys with ivory or charcoal tops.
  keys(x:number,y:number,w:number,label:string,n=5){
    const {mesh,p}=this;
    this.fill(x,y,w,34,'#080c10',3);
    this.fill(x+1.2,y+1.2,w-2.4,31.6,this.grad(x,y,x,y+34,'#454b4d','#21262a'),2);
    mesh.pad(x,y,w,34,1.51,3,2.1);
    this.text(label,x+w*.5,y+6,6.1,p.ink,w-12);
    const step=(w-8)/n;
    for(let i=0;i<n;i++){
      const X=x+5+i*step,b=step-2,down=(i+2)%3===0;
      this.fill(X-.45,y+11,b+.9,19.5,'#07090b',1);
      this.fill(X+.4,y+11.65,b-.8,16.8,this.grad(X,y+12,X,y+30,...(down?
        ['#929491','#e4dfca','#555953']:['#606569','#282d2f','#727673'])),1);
      this.line(X+2,y+17,X+b-2,y+17,down?'#5c615b':'#0f1114',1);
      this.fill(X+b*.33,y+23,b*.34,1.7,down?'#232932':p.light,.4);
      if(!mesh.low)mesh.pad(X,y+11,b,18,3,down?6:9,1,.8);
    }
  }
  // Twin rolls, mechanical counter windows and edge numerals.
  rolls(x:number,y:number,w:number,h:number,title:string,offset:number){
    const {mesh,p}=this;
    this.fill(x,y,w,h,'#0d1215',3);
    mesh.pad(x,y,w,h,1.55,4.45,2.4,.86);
    this.fill(x+1.6,y+1.6,w-3.2,h-3.2,this.grad(x,y,x+w,y+h,'#40494b','#141a1e'),2);
    this.screw(x+5,y+5,1.5,4.45);this.screw(x+w-5,y+5,1.5,4.45);
    this.text(title,x+w/2,y+7.5,6.6,p.ink,w-15);
    const n=w>82?3:2,step=(w-10)/n,d=h-21;
    for(let j=0;j<n;j++){
      const X=x+5+step*j,b=step-2;
      this.fill(X,y+14,b,d,'#070d0e',1.2);
      this.fill(X+2,y+15,b-4,d-2,this.grad(X,y+15,X,y+13+d,'#03090b','#223034','#0f1618','#020708'),1.4);
      for(let i=-3;i<=3;i++){
        const Y=y+14+d*(.5+.13*i);
        this.text(''+((i+offset+j*3+10)%10),X+b*.5,Y,Math.min(d*.115,b*.52),i?'#8a9c99':p.ink,b*.55,true);
        this.line(X+1,Y,X+3,Y,i?'#8ca5a0':p.accent,.7);
        this.line(X+b-3,Y,X+b-1,Y,i?'#8ca5a0':p.accent,.7);
      }
      for(const u of [-1,1])this.line(X+1,y+14+d*(.5+u*.071),X+b-1,y+14+d*(.5+u*.071),p.accent,.62);
      if(!mesh.low)mesh.pad(X+1,y+14,b-2,d,4.42,5.3,1,.55,'lit');
    }
  }
  // A recessed backlit panel with a chamfered seal and separate cover.
  window(x:number,y:number,w:number,h:number,style:Picture,title:string,number:number){
    const {mesh,c,p}=this;
    const edge=(a:number,z:number)=>mesh.rect(x+a,y+a,w-2*a,h-2*a,z,Math.max(2,7-.44*a));
    const high=style==='tide'||style==='hours'?14:11.5;
    mesh.band(edge(0,1.52),edge(1.6,5.1));
    mesh.band(edge(1.6,5.1),edge(8.3,5.1));
    mesh.band(edge(8.3,5.1),edge(10.1,high));
    mesh.band(edge(10.1,high),edge(13.2,4.68));
    mesh.cap(edge(13.2,4.68),'lit');
    if(!mesh.low)mesh.cap(edge(11.5,high-2),'lens');
    this.fill(x+.8,y+2,w+.8,h+.6,'#02050a9e',6);
    this.fill(x,y,w,h,'#05090b',6);
    this.fill(x+1.2,y+1.3,w-2.4,h-2.6,this.grad(x,y,x+w*.1,y+h,'#41494e','#151d20','#343a3c'),5);
    this.fill(x+7.6,y+7.6,w-15.2,h-15.2,'#0a0f13',4);
    this.fill(x+8.7,y+8.7,w-17.4,h-17.4,this.grad(x,y,x,y+h,'#49555b','#212727','#525c60'),3);
    this.fill(x+10.2,y+10.2,w-20.4,h-20.4,'#06090b',3);
    for(const side of [0,1]){
      this.screw(x+4.9+side*(w-9.8),y+5,1.88,5.1);
      this.screw(x+4.9+side*(w-9.8),y+h-5,1.88,5.1);
      for(const vertical of [false,true]){
        const length=vertical?h:w;
        const n=Math.max(3,Math.min(16,Math.round((length-28)/24)));
        for(let i=0;i<n;i++){
          const pos=14+(length-28)*(i+.5)/n;
          const X=x+(vertical?4.6+(w-9.2)*side:pos),Y=y+(vertical?pos:4.6+(h-9.2)*side);
          const A=vertical?5:12,B=vertical?11:5;
          this.fill(X-A*.5-.7,Y-B*.5-.4,A+1.4,B+1.1,'#06090b',1);
          this.fill(X-A*.5,Y-B*.5,A,B,this.grad(X,Y-B/2,X,Y+B/2,'#686e6f','#31383c','#171c1f'),.94);
          this.fill(X-1.3,Y-.5,2.6,1,(i+side+number)%4===0?p.light:'#d6d4cc',.5);
          if(!mesh.low)mesh.pad(X-A/2,Y-B/2,A,B,5.05,7.7,1,.57);
        }
      }
    }
    c.save();c.translate(x+13,y+13);
    const W=w-26,H=h-26,wide=W>H*2.35;
    c.beginPath();c.roundRect(0,0,W,H,2);c.clip();
    this.fill(0,0,W,H,'#061119');
    const chart=['hours','glass','pulse','lanterns','lattice'].includes(style);
    const ink=p.light;
    c.save();c.translate(0,14);
    const d=H-27;
    c.beginPath();c.rect(0,0,W,d);c.clip();
    if(chart)this.instrument(W,d,style,number);
    else{
      this.landscape(W,d,style,number);
      if(wide){
        const sw=Math.min(W*.246,164);
        for(const side of [0,1]){
          c.save();c.translate(side*(W-sw),0);
          c.beginPath();c.rect(0,0,sw,d);c.clip();
          this.instrument(sw,d,side?(number%2?'pulse':'lanterns'):(number%2?'glass':'hours'),number+side);
          this.line(side?.6:sw-.6,0,side?.6:sw-.6,d,ink,.72);c.restore();
        }
      }
    }
    c.restore();
    for(let i=0;i<8;i++)this.fill(W*(.385+i*.029),5.3,W*.018,2.5,i<number%5+2?ink:'#27434a',.6);
    this.text(title,W*.19,7.35,8.1,ink,W*.34);
    this.text('0'+(number%9+1)+' : '+(12+number%40),W*.834,7.24,7.65,'#c6ddd8',W*.265,true);
    this.line(0,13.5,W,13.5,'#b7f2ec45',.65);
    const n=wide?10:5;
    for(let j=0;j<n;j++){
      const X=(j+.5)*W/n,active=j===number%n;
      if(active)this.fill(X-W/n*.44,H-12,W/n*.88,11,'#234247',1);
      this.text(('0'+(j+1)).slice(-2),X,H-6.3,7,active?ink:'#a8bfbd',15,true);
      if(active)this.line(X-6,H-1.2,X+6,H-1.2,p.accent,1);
    }
    for(let Y=0;Y<H;Y+=1.78)this.fill(0,Y,W,.43,'#01070c2f');
    this.polygon([0,0,W*.71,0,W*.24,H,0,H],this.grad(0,0,W*.34,H,'#cbefff1d','#ccf4ff00'));
    c.restore();
  }
  private landscape(w:number,h:number,s:Picture,n:number){
    const sets:Partial<Record<Picture,string[]>>={
      frost:['#152f4c','#6babb9','#f2dfaf','#38667f','#142d42'],
      copper:['#281d32','#ae5450','#ffbb6d','#854032','#301e2b'],
      tide:['#0a292e','#20625a','#93fbd7','#287166','#06231f'],
      aurora:['#0b172d','#195268','#88f3bb','#1c515a','#0c2235'],
      coast:['#142a52','#5189be','#ffcea2','#235179','#132943'],
      mist:['#21303c','#718c94','#f6dfbf','#4b606d','#172832']
    };
    const [a,b,d,e,f]=sets[s]!;
    this.fill(0,0,w,h,this.grad(0,0,0,h*.65,a,b,d));
    for(let i=0;i<w*.41;i++)this.dot(w*this.rand(),h*.49*this.rand(),this.rand()*.53,'#ffefdc94');
    const sun=w*(.44+(n%4)*.05);
    if(s==='aurora'){
      for(let i=0;i<120;i++){
        const u=i/120,X=u*w,H=h*(.35+.08*Math.sin(u*11)+.05*Math.cos(u*21));
        this.fill(X,0,w/118,H,this.grad(X,0,X,H,'#b7efd200','#a6ffe82b','#bef98a92'));
      }
    }else{
      this.dot(sun,h*.383,h*.166,'#f8f5c734');this.dot(sun,h*.383,h*.129,s==='tide'?'#d3ffdb':'#fff1c7');
    }
    for(let i=0;i<10;i++){
      const X=this.rand()*w,Y=(.1+.36*this.rand())*h;
      this.line(X,Y,X+w*(.02+this.rand()*.16),Y,'#feeccc40',.84);
    }
    for(let layer=0;layer<4;layer++){
      const v=n*3.17+layer*7.6;
      const points=[-1,h+2];
      for(let j=0;j<=128;j++){
        const u=j/128;
        const shape=.065*Math.cos(u*19+v)+.043*Math.sin(u*37-v)+.058*Math.sin(u*8+v*.7);
        points.push(u*w,h*(.42+layer*.079+shape+this.rand()*.03));
      }
      points.push(w+1,h+2);this.polygon(points,[b,e,f,a][layer]);
      if(layer<2){
        this.c.strokeStyle=layer?'#eff5dc47':'#ffe9c19d';
        this.c.lineWidth=.84;this.c.stroke();
      }
    }
    this.fill(0,h*.731,w,h*.27,this.grad(0,h*.73,0,h,e,f));
    for(let j=0;j<91;j++){
      const t=this.rand(),y=h*(.743+.25*t);
      const X=j%2?sun+(this.rand()-.5)*t*w*.18:this.rand()*w;
      this.fill(X,y,w*(.006+.048*this.rand()),.71,j%2?'#ffdda1ad':'#c3ffed49');
    }
    // Printed edge ruler, intentionally unitless.
    for(let i=0;i<17;i++){
      const Y=h*(.1+i*.05);
      this.line(4,Y,i%4?6:10,Y,'#e2ffedad',.74);
      this.line(w-4,Y,w-(i%4?6:10),Y,'#e2ffedad',.74);
    }
  }
  private instrument(w:number,h:number,s:Picture,n:number){
    const {p}=this;
    this.fill(0,0,w,h,this.grad(0,0,0,h,'#102730','#09131d','#0e2227'));
    for(let i=1;i<9;i++)this.line(w*i/9,0,w*i/9,h,'#b8f1e810',.5);
    for(let i=1;i<7;i++)this.line(0,h*i/7,w,h*i/7,'#b8f1e815',.5);
    if(s==='pulse'||s==='lattice'){
      for(let j=0;j<3;j++){
        const base=h*(.23+j*.269),phase=n*.34+j*2;
        this.text('0'+(j+1),w*.105,base,8,j===1?p.accent:p.light,18,true);
        this.line(w*.2,base,w*.948,base,'#ededc721',.53);
        for(let i=0;i<49;i++){
          const u=i/48,X=w*(.206+.73*u);
          const y=h*.095*(.18+.82*Math.abs(Math.cos(4*u+phase)*Math.sin((j+3)*4*u+phase)));
          if(s==='pulse')this.line(X,base-y,X,base+y,j===1?p.accent:p.light,Math.max(.68,w*.008));
          else{
            for(let k=0;k<6;k++)this.fill(X,base+.07*h-k*.029*h,.01*w,.018*h,k<y/h*63?(j===2?p.accent:p.light):'#294348',.32);
          }
        }
      }
      return;
    }
    if(s==='lanterns'){
      for(let i=0;i<3;i++)for(let j=0;j<2;j++){
        const X=w*(.2+i*.3),Y=h*(.282+j*.44),r=Math.min(w*.114,h*.18);
        this.arc(X,Y,r,0,tau,'#28434d',2.9);
        this.arc(X,Y,r,-1.545,1+((n+i*j+i+j)%5)*.78,(i+j)%3?p.light:p.accent,2.36);
        this.text(''+(12+(n+i*13+j*21)%84),X,Y,r*.78,'#e5f6e6',r*1.55,true);
      }
      return;
    }
    const r=Math.min(w*.33,h*.415),x=w*.5,y=h*.498;
    const clock=s==='hours';
    this.dot(x,y,r*1.07,'#05121b');
    this.arc(x,y,r*1.03,0,tau,'#638b8e',.63);
    for(let i=0;i<60;i++){
      const u=Math.cos(i*tau/60),v=Math.sin(i*tau/60);
      const k=i%5?.916:.812;
      this.line(x+u*k*r,y+v*k*r,x+u*r,y+v*r,i%5?'#62888d':p.light,i%5?.66:1.45);
    }
    if(clock){
      for(let i=0;i<12;i++){
        const a=i*tau/12-tau/4;
        this.text(''+(i||12),x+Math.cos(a)*r*.65,y+Math.sin(a)*r*.65,r*.155,'#ebeed7');
      }
      for(const [angle,length,col,thick] of [[-2.6,.42,p.light,2.2],[-.84,.76,'#e0eed8',1.3],[n,.8,p.accent,.7]] as const)
        this.line(x,y,x+Math.cos(angle)*r*length,y+Math.sin(angle)*r*length,col,thick);
      this.dot(x,y,2.2,p.accent);
    }else{
      for(let i=0;i<3;i++){
        const R=r*(.74-i*.133),a=2.42;
        this.arc(x,y,R,a,a+4.57,'#1a3b43',r*.074);
        this.arc(x,y,R,a,a+1.6+((n+i*3)%7)*.43,i===1?p.accent:p.light,r*.069);
      }
      this.text(''+(12+n*3%81),x,y,r*.427,'#efffe7',r*.72,true);
      this.text('0'+(n%9+1),x,y+r*.59,r*.182,p.accent,r*.56,true);
    }
    for(const side of [-1,1])for(let i=0;i<16;i++){
      const X=x+side*w*.434,Y=h*(.13+.048*i);
      this.fill(X-2.5,Y,5,h*.032,i<(n%8+5)?'#2b4749':side<0?p.light:p.accent,.36);
    }
  }
}
