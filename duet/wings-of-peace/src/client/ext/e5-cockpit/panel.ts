import {Gauges} from './gauges';
import {tau} from './workshop';

type Scene='ocean'|'alpine'|'dusk'|'dawn'|'sound'|'prism'|'stars';
export class Panel extends Gauges {
  strips(x:number,y:number,w:number,h:number,label:string,n:number){
    const {p,mesh}=this;
    this.fill(x,y,w,h,'#0b1115',2);
    this.fill(x+1,y+1,w-2,h-2,this.grad(x,y,x,y+h,'#253035','#121a1d'),1);
    this.text(label,x+w/2,y+6,5.9,p.ink,w-11);
    mesh.pad(x,y,w,h,1.5,4.5,2,1);
    const step=(w-8)/n,N=Math.floor((h-17)/3.4);
    for(let i=0;i<n;i++){
      const X=x+4+step*i,lit=N*(.35+this.rand()*.55);
      this.fill(X+1.4,y+11,step-2.8,h-15,'#030809',.65);
      for(let j=0;j<N;j++){
        const Y=y+h-8-3.4*j;
        this.fill(X+3.8,Y,step-7.6,2.24,j<lit?(j>N*.67?p.accent:p.light):'#283333',.25);
        this.fill(X+1.7,Y,1,.57,'#d4dccb');
      }
    }
  }
  screen(x:number,y:number,w:number,h:number,scene:Scene,title:string){
    const {mesh,c,p}=this;
    const colour=scene==='dusk'?'#ffc26f':scene==='ocean'?'#8ff5b6':p.light;
    const frame=(pad:number,z:number)=>mesh.rect(x+pad,y+pad,w-pad*2,h-pad*2,z,Math.max(2,8-pad*.54));
    const rim=scene==='ocean'?16:12;
    mesh.band(frame(0,1.5),frame(2,6));
    mesh.band(frame(2,6),frame(10,6));
    mesh.band(frame(10,6),frame(13,rim));
    mesh.band(frame(13,rim),frame(16,5));
    mesh.cap(frame(16,5),'lit');
    if(!mesh.low)mesh.cap(frame(14,rim-2),'lens');
    this.fill(x+1,y+2.4,w+1,h+1,'#03080bb8',7);
    this.fill(x,y,w,h,'#0a0e11',7);
    this.fill(x+1.6,y+1.6,w-3.2,h-3.2,this.grad(x,y,x+w*.2,y+h,'#454d51','#1c2328','#353b3e'),6);
    this.fill(x+9,y+9,w-18,h-18,'#0b0e0f',4);
    this.fill(x+10.6,y+10.6,w-21.2,h-21.2,this.grad(x,y,x,y+h,'#545b5d','#161d20','#343b3e'),4);
    this.fill(x+13,y+13,w-26,h-26,'#060a0c',3);
    for(let u=0;u<2;u++){
      for(let j=0;j<2;j++)this.screw(x+5.6+(w-11.2)*u,y+5.6+(h-11.2)*j,2.08,6);
      for(const side of [false,true]){
        const n=Math.max(3,Math.floor(((side?h:w)-22)/23));
        for(let i=0;i<n;i++){
          const k=(i+.5)/n-.5;
          const X=side?x+5.5+(w-11)*u:x+w*.5+k*(w-24);
          const Y=side?y+h*.5+k*(h-24):y+5.5+(h-11)*u;
          const W=side?6.1:12.5,H=side?12.5:6.1;
          this.fill(X-W/2-.65,Y-H/2-.65,W+1.3,H+1.6,'#04090c',1.2);
          this.fill(X-W/2,Y-H/2,W,H,this.grad(X,Y-H/2,X,Y+H/2,'#646a69','#2b3336','#131b1d'),1);
          this.fill(X-(side?.45:1.65),Y-(side?1.65:.45),side?.9:3.3,side?3.3:.9,(i+u)%5===1?colour:'#cccfc4');
          if(!mesh.low)mesh.pad(X-W/2,Y-H/2,W,H,5.95,8.6,1,.7);
        }
      }
    }
    c.save();
    c.translate(x+16,y+16);
    const W=w-32,H=h-32;
    c.beginPath();c.roundRect(0,0,W,H,2);c.clip();
    const warm=scene==='dusk'||scene==='dawn';
    const green=scene==='ocean';
    const sound=scene==='sound'||scene==='prism';
    this.fill(0,0,W,H,this.grad(0,0,0,H,...(green?['#041d1a','#135446','#071516']:
      (warm||this.id==='f117')?['#100f19','#793826','#171015']:['#091828','#173a49','#071416'])));
    c.save();c.beginPath();c.rect(0,15,W,H-29);c.clip();
    if(scene==='stars'){
      this.fill(0,0,W,H,this.grad(0,0,0,H,'#08101b','#211b27','#62311b'));
      for(let i=0;i<72;i++){
        this.dot(this.rand()*W,this.rand()*H,.22+this.rand()*.55,'#ffe6bbac');
      }
      const motif=[[.12,.58],[.23,.43],[.33,.53],[.45,.36],[.57,.57],[.74,.4],[.87,.48]];
      for(let i=0;i<motif.length;i++){
        const [a,b]=motif[i],prev=motif[i-1];
        if(prev)this.line(prev[0]*W,prev[1]*H,a*W,b*H,'#ffb65f91',.75);
        this.dot(a*W,b*H,2.7,'#ffc76d40');this.dot(a*W,b*H,1.15,'#fff2b3');
      }
      this.text('V E S P E R',W*.5,H*.727,7.4,'#ffc16c',W*.6,true);
    }else if(!sound){
      const ay=H*.58,night=scene==='dusk',sx=W*(green?.33:night?.69:.62);
      const sky=night?['#151220','#612f2a','#e69546']:green?['#051f19','#125344','#48c18f']:
        scene==='alpine'?['#142e50','#367c9a','#f1d5ad']:['#234160','#d07d5b','#f6c689'];
      this.fill(0,12,W,ay,this.grad(0,12,0,ay,...sky));
      for(let i=0;i<48;i++)this.dot(this.rand()*W,15+this.rand()*(ay-18),this.rand()*.64,'#ffffdfad');
      this.dot(sx,H*.397,H*.115,night?'#ffca70':green?'#b4ffd7':'#fff2cf');
      if(night)this.dot(sx-H*.042,H*.351,H*.092,'#592c2d');
      for(let j=0;j<4;j++){
        const points=[-1,H+1],ridge=green?H*.18:H*.27;
        const key=j+1+sx*.03;
        for(let i=0;i<=80;i++){
          const t=i/80,v=Math.sin(t*9+key)*.28+Math.cos(t*14+key*3)*.24+Math.sin(t*22+key*2)*.11;
          const Y=ay+j*H*.071-(.36+v+this.rand()*.078)*ridge;
          points.push(t*W,Y);
        }
        points.push(W+1,H+1);
        this.polygon(points,(green?['#2c9977','#1d795e','#104637','#082b26']:
          warm?['#b4633e','#77392c','#40242a','#231921']:['#608e9c','#3c7086','#225067','#102e43'])[j]);
        if(!green&&j===0){
          c.strokeStyle=night?'#ffa46799':'#eefffdc2';c.lineWidth=1.08;c.stroke();
        }
      }
      this.fill(0,H*.71,W,H*.29,this.grad(0,H*.71,0,H,green?'#225e4d':warm?'#64332c':'#28617a','#05121b'));
      for(let j=0;j<64;j++){
        const u=this.rand(),v=this.rand();
        this.fill(j%2?sx+(u-.5)*v*W*.38:u*W,H*(.71+v*.22),this.rand()*W*.09,.62,
          j%2?(green?'#8defbfac':'#ffdcab9a'):'#e6faff39');
      }
      for(let i=0;i<8;i++){
        const X=W*.03,Y=H*(.22+i*.057);
        this.line(X,Y,X+(i%2?3.5:6),Y,'#ecf5e6b3',.65);
      }
    }else{
      const bars=scene==='sound'?16:24;
      for(let i=0;i<5;i++)this.line(10,H*(.28+i*.12),W-10,H*(.28+i*.12),'#a5edef36',.55);
      for(let j=0;j<bars;j++){
        const b=(W-22)/bars,X=11+b*j;
        const value=Math.floor(4+3.4*Math.sin(.51*j-.64)+this.rand()*3.1);
        for(let k=0;k<=value;k++)
          this.fill(X,H*(.78-k*.042),b*.71,H*.031,k>7?p.accent:k>4?colour:this.id==='f117'?'#9e5127':'#367d87',.46);
        this.fill(X,H*(.78-(value+1.55)*.042),b*.71,1.12,'#f6e7b9');
      }
      this.text(scene==='sound'?'07':'03',W*.16,H*.27,Math.min(W*.13,H*.19),colour,W*.25,true);
      for(let k=0;k<3;k++){
        const X=W*(.46+k*.19),r=Math.min(W*.065,H*.108);
        this.arc(X,H*.253,r,0,tau,'#344d59',2.2);
        this.arc(X,H*.253,r,-1.5,2+k*.94,k===1?p.accent:colour,2.2);
        this.text(''+(16+k*13),X,H*.253,r*.84,'#cbe5e4',r*1.6,true);
      }
    }
    c.restore();
    this.fill(0,0,W,14,'#030b10cd');
    this.text(title,W*.32,7.3,7.2,colour,W*.56,true);
    this.text('08:42',W*.84,7.3,6.65,colour,W*.26,true);
    this.fill(0,H-13,W,13,'#060e13cf');
    for(let j=0;j<6;j++){
      const X=(j+.5)*W/6;
      this.text('0'+(j+1),X,H-6.5,6.5,j===1?colour:'#b8cbcb',12,true);
      if(j===1)this.line(X-7,H-1.7,X+7,H-1.7,colour,.9);
    }
    for(let j=0;j<H;j+=1.86)this.fill(0,j,W,.56,'#00000029');
    this.polygon([0,0,W*.72,0,W*.14,H,0,H],this.grad(0,0,W*.4,H,'#deeeff16','#e4ffff00'));
    const vignette=c.createRadialGradient(W/2,H/2,0,W/2,H/2,Math.hypot(W,H)/2);
    vignette.addColorStop(.67,'#02070600');vignette.addColorStop(1,'#0008107d');
    this.fill(0,0,W,H,vignette);c.restore();
  }
}
