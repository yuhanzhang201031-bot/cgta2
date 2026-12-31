// E5 series 2. Local edition of the original E5 art primitives, with no aircraft presets.
import {Workshop,tau} from './workshop';

type Face='scale'|'split'|'time'|'sky'|'wheel'|'drum'|'lunar'|'roller';
const ivory='#efece0';

export class Gauges extends Workshop {
  dial(x:number,y:number,r:number,label:string,value:number,face:Face='scale',square=false){
    const {mesh,p,c}=this;
    const R=(k:number,z:number)=>mesh.round(x,y,r*k,z);
    if(square){
      this.fill(x-r-1,y-r-1,2*r+2,2*r+2,'#0a1113',3);
      this.fill(x-r,y-r,2*r,2*r,this.grad(x-r,y-r,x+r,y+r,'#485053','#252a2c','#101415'),3);
      mesh.pad(x-r,y-r,2*r,2*r,1.5,3.05,3.4,1);
      for(const u of [-1,1])for(const v of [-1,1])
        this.screw(x+u*r*.843,y+v*r*.843,Math.min(r*.07,2.55),3.05);
    }
    const z=square?3:1.56;
    mesh.band(R(1,z),R(.956,7));
    if(!mesh.low){
      mesh.band(R(.956,7),R(.905,9.65));
      mesh.band(R(.905,9.65),R(.84,9));
    }else mesh.band(R(.956,7),R(.84,9));
    mesh.band(R(.84,9),R(.803,z+1.5));
    mesh.cap(R(.803,z+1.5),'lit');
    if(!mesh.low){
      mesh.band(R(.836,8.97),R(.62,10.05),'lens');mesh.cap(R(.62,10.05),'lens');
    }
    this.dot(x+1.3,y+2.2,r*1.023,'#050a0cc2');
    this.dot(x,y,r,'#070a0c');
    this.dot(x,y,r*.965,this.grad(x-r,y-r,x+r,y+r,'#afb3ab','#424847','#151b20','#323738'));
    this.dot(x,y,r*.926,this.grad(x,y-r,x,y+r,'#161b1f','#373d3f','#0a1114'));
    this.arc(x,y,r*.896,0,tau,'#060b10',r*.026);
    this.arc(x,y,r*.855,0,tau,'#677072',r*.023);
    this.dot(x,y,r*.838,'#050a0e');
    const g=c.createRadialGradient(x-.2*r,y-.28*r,.05*r,x,y,.83*r);
    g.addColorStop(0,'#212a2f');g.addColorStop(.87,'#090f12');g.addColorStop(1,'#030507');
    this.dot(x,y,r*.806,g);
    c.save();c.translate(x,y);c.scale(r/40,r/40);
    c.beginPath();c.arc(0,0,32.16,0,tau);c.clip();
    const tick=(a:number,inset:number,end:number,colour:string,w:number)=>{
      this.line(inset*Math.cos(a),inset*Math.sin(a),end*Math.cos(a),end*Math.sin(a),colour,w);
    };
    const tab=(s:string,a:number,r:number,sz:number)=>this.text(s,r*Math.cos(a),r*Math.sin(a),sz,ivory);
    let handZ=z+2;
    const needle=(a:number,length:number,col:string,b:number)=>{
      if(!mesh.low){
        const pt=(u:number,v:number):[number,number,number]=>[
          x+(u*Math.cos(a)-v*Math.sin(a))*r/40,
          y+(u*Math.sin(a)+v*Math.cos(a))*r/40,handZ];
        const hand=[pt(-6,-b*.85),pt(length-2,-.5),pt(length,0),pt(length-2,.5),pt(-6,b*.85)];
        mesh.cap(hand,'lit');
        mesh.band(hand.map(([u,v,h])=>[u,v,h-.36]),hand);
        handZ+=.5;
      }
      c.save();c.rotate(a);
      this.polygon([-6,b+1, length+1,1.25, -6,-b+.92],'#000b');
      this.polygon([-7,b,-1,b*.89, length-2,.56,length,0,length-2,-.56,-1,-b*.89,-7,-b],col);
      this.fill(-5.6,-.6,3.2,1.2,'#131a1c');c.restore();
    };
    if(face==='sky'){
      c.save();c.rotate(value);
      this.fill(-33,-33,66,66,this.grad(0,-32,0,5,'#195573','#3994b7','#a7d6d7'));
      this.dot(16,-11,5,'#fff5c9');
      this.fill(-33,3,66,31,this.grad(0,3,0,33,'#cf9361','#75412f','#412c29'));
      this.line(-33,3,33,3,ivory,1.3);
      for(const a of [-14,-7,10,17]){
        this.line(-6,a,6,a,'#fffdeb',.72);
        this.line(-2,a+3,2,a+3,'#fffdeb',.55);
      }
      this.arc(0,0,29.7,0,tau,'#081018',5.7);
      for(let i=0;i<19;i++)tick(Math.PI+i*tau/36,i%3?28:26,31,ivory,i%3?.72:1.4);
      c.restore();
      this.polygon([-3,-25,0,-29,3,-25],p.accent);
      for(const u of [-1,1]){
        this.line(u*23,0,u*8,0,'#101617',3.7);this.line(u*23,0,u*8,0,'#ffcf69',1.86);
        this.line(u*8,0,u*5,3,'#ffcf69',1.86);
      }
      this.dot(0,1,1.7,ivory);this.text(label,0,22,4.45,ivory,28);
    }else if(face==='lunar'){
      for(let i=0;i<60;i++){
        const a=i*tau/60-tau/4;
        tick(a,i%5?29:25.3,31,ivory,i%5?.57:1.45);
        if(i%5===0)tab(''+(i/5||12),a,21.6,5.4);
      }
      this.arc(0,0,17.1,0,tau,'#c4b18f',.53);
      this.dot(0,0,16.4,this.grad(0,-17,0,17,'#102d43','#294b56','#0a151e'));
      this.dot(0,-5,7.5,'#f2d9a2');this.dot(-3,-7,6.55,'#16364c');
      for(const [u,v] of [[-11,-6],[-8,0],[9,-8],[12,-2],[-3,-12],[1,4]])this.dot(u,v,.57,ivory);
      this.text(label,0,9,4.1,ivory,22);
      this.polygon([-1.9,-24,0,-28.5,1.9,-24],p.accent);
      needle(1.95+value,29,ivory,.96);
    }else if(face==='roller'){
      for(let i=0;i<48;i++){
        const a=i*tau/48;
        tick(a,i%4?28.3:25.15,31,i%4?'#a2b6ba':ivory,i%4?.7:1.69);
      }
      this.arc(0,0,22,0,tau,'#b9bfc4',.54);
      for(let j=0;j<3;j++){
        const u=(j-1)*10;
        this.fill(u-4.8,-15,9.6,30,this.grad(u,-15,u,15,'#141d20','#dacbaa','#f6f5df','#948c72','#0c1114'),1.1);
        for(const k of [-1,0,1])this.text(''+(2+j*2+k),u,k*9,8.6,'#111a1e',8.2,true);
      }
      this.line(-15,-4.7,15,-4.7,'#f19643',.74);this.line(-15,4.7,15,4.7,'#f19643',.74);
      this.text(label,0,18.7,4.1,ivory,22);
    }else if(face==='time'||face==='wheel'){
      if(face==='wheel')c.rotate(value);
      for(let i=0;i<60;i++){
        const a=i*tau/60-tau/4,maj=i%5===0;
        tick(a,maj?26.65:29,31,maj?ivory:'#b8c5c6',maj?1.42:.62);
        if(maj)tab(''+(i/5||12),a,22.3,6.2);
      }
      if(face==='time'){
        this.text(label,0,-10,4.45,ivory,26);
        this.dot(0,10,7,'#303a3c');this.dot(0,10,6.15,'#091115');
        for(let i=0;i<12;i++)this.dot(Math.cos(i*tau/12)*5,10+Math.sin(i*tau/12)*5,.43,ivory);
        this.line(0,10,3,8,p.accent,.8);
        needle(-2.58,16,ivory,1.95);needle(-.62,25,ivory,1.35);needle(value,27,p.accent,.68);
      }else{
        c.rotate(-value);
        this.arc(0,0,15,0,tau,'#9ca7a2',.55);
        this.text(label,9,3.8,3.75,ivory,10.9);
        needle(-tau/4,26,p.accent,2.95);needle(tau/4,19,ivory,2);
      }
    }else{
      const start=2.32,span=4.8;
      this.arc(0,0,30,start,start+span,'#728183',.75);
      this.arc(0,0,29.8,start+2.75,start+3.67,p.light,2.25);
      this.arc(0,0,29.8,start+4.26,start+4.76,p.accent,2.25);
      for(let i=0;i<=45;i++){
        const a=start+i*span/45;
        tick(a,i%5?28:25.15,30.55,i%5?'#c1cbc4':ivory,i%5?.65:1.53);
        if(i%5===0)tab(''+(i/5),a,20.4,6.55);
      }
      this.text(label,0,11.5,5,ivory,28);
      if(face==='drum'){
        this.fill(-12,-12,24,7.3,'#050909',1);
        this.text('0 3 7',0,-8,6.7,ivory,21,true);
      }else if(face==='split'){
        this.arc(0,0,15,start,start+span,'#94a7a9',.7);
        for(let j=0;j<=12;j++)tick(start+j*.4,13,15,ivory,.65);
        needle(3.73+value*.32,16,p.accent,1.8);
      }else this.text('•  •  •',0,-9,4.3,'#93aaa8');
      this.text('−   +',0,20,4.3,p.accent,20);
      needle(start+span*value,27,ivory,1.65);
    }
    if(face!=='sky'&&face!=='roller'){
      if(!mesh.low){
        const ring=mesh.round(x,y,r*.078,7.32,14);
        mesh.band(mesh.round(x,y,r*.092,z+1.52,14),ring);
        mesh.cap(ring,'lit');
      }
      this.dot(0,0,3.7,'#040a0d');
      this.dot(0,0,2.9,this.grad(-2,-3,3,2,'#e0cc99','#857660','#242829'));
      this.dot(0,0,1.25,'#161c1d');
    }
    this.arc(0,0,31.1,3.44,4.86,'#edfaff59',.76);
    this.polygon([-34,-34,34,-34,-29,9,-34,9],this.grad(-20,-32,-4,4,'#b1cee52d','#c0e2ff00'));
    c.restore();
  }
}
