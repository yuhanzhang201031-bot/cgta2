import * as T from 'three';

export const tau=Math.PI*2;
export function rng(seed) {
  let x=seed>>>0;
  return () => ((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
}

// One mipmapped cutout sheet. Motifs have a gutter, are anchored at bottom centre,
// and use local axes so the same motifs also fit sloping, folded leaf surfaces.
export function makeSheet(){
  const side=384, w=4*side, r=rng(5936);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=w;
  const g=canvas.getContext('2d');
  function tile(i,paint){
    g.save();
    g.translate((i%4)*side,Math.floor(i/4)*side);
    g.beginPath();g.rect(0,0,side,side);g.clip();
    g.translate(12,12);g.scale(360/400,360/400);
    paint();g.restore();
  }
  function line(x,y,u,v,s,c){
    g.beginPath();g.strokeStyle=c;g.lineWidth=s;g.moveTo(x,y);g.lineTo(u,v);g.stroke();
  }
  function oval(x,y,rx,ry,angle,c){
    g.fillStyle=c;g.beginPath();g.ellipse(x,y,rx,ry,angle,0,tau);g.fill();
  }
  function blade(x,y,X,Y,width,c,crease=0) {
    const dx=X-x,dy=Y-y,m=Math.hypot(dx,dy)||1;
    g.save();g.translate(x,y);g.rotate(Math.atan2(dy,dx));
    g.beginPath();g.moveTo(0,0);
    g.bezierCurveTo(.17*m,-width*.6,.6*m,-width*.45,m,0);
    g.bezierCurveTo(.65*m,width*.26,.27*m,width*.63,0,0);
    g.fillStyle=c;g.fill();
    if(crease)line(0,0,.9*m,0,crease,'rgba(236,242,146,.57)');
    g.restore();
  }
  tile(0,()=>{g.fillStyle='#fff';g.fillRect(-14,-14,428,428)});
  tile(1,()=>{
    g.fillStyle='#ddcbb6';g.fillRect(-14,-14,428,428);
    for(let i=0;i<3500;i++){
      const x=r()*410,y=r()*500-100,s=1+r()*6;
      line(x,y,x+Math.sin(y*.03+x*.018)*s,y+2+r()*s*9,s,
        r()<.52?'rgba(65,50,39,.23)':'rgba(255,255,224,.22)');
    }
    for(let i=0;i<85;i++){
      const x=r()*400,y=r()*400;
      oval(x,y,1+r()*6,1+r()*14,.1,'#897c6a');
      oval(x+3,y,1+r()*4,1+r()*10,.3,'#c0bda3');
    }
  });
  tile(2,()=>{
    function sprig(x,y,a,b,len) {
      line(x,y,a,b,4,'#574524');
      for(let j=0;j<23;j++){
        const t=j/23, X=x+(a-x)*t, Y=y+(b-y)*t, u=Math.atan2(b-y,a-x);
        for(const s of [-1,1]){
          const h=u+s*(.3+r()*.93),ll=len*(1.3-.66*t)*(.55+.45*r());
          blade(X,Y,X+ll*Math.cos(h),Y+ll*Math.sin(h),9+r()*6,
            ['#355339','#617b32','#829639','#445c2f','#91a54a','#afbd5e'][Math.floor(r()*4+2*t)],1);
        }
      }
    }
    for(let i=0;i<9;i++){
      const t=i/9,y=370-275*t;
      for(const s of [-1,1])sprig(200,y,200+s*(145-84*t+r()*20),y-60-r()*59,30);
    }
    sprig(200,401,193,29,47);
  });
  tile(3,()=>{
    line(200,406,200,212,6,'#b1bb74');
    for(let j=-4;j<=4;j++){
      const a=j*.604, h=194-6*Math.abs(j)-r()*21;
      const x=200+Math.sin(a)*h,y=217-Math.cos(a)*h;
      blade(200,217,x,y,84,['#66924d','#82aa58','#82a34e','#4c8249'][Math.floor(4*r())],4);
      for(let i=1;i<8;i++){
        const t=i/9, v=23*Math.sin(t*3.14);
        for(const s of [-1,1]){
          const X=200+(x-200)*t,Y=217+(y-217)*t;
          line(X,Y,X+Math.sin(a+s*1.18)*v,Y-Math.cos(a+s*1.18)*v,1.5,'#c4d585');
        }
      }
    }
    oval(200,217,13,12,0,'#bfd679');
  });
  tile(4,()=>{
    const grad=g.createLinearGradient(0,180,400,180);
    ['#718632','#99ad4c','#889d38','#607c2e','#91a43f'].forEach((c,i)=>grad.addColorStop(i*.25,c));
    g.fillStyle=grad;g.beginPath();g.moveTo(200,397);
    g.bezierCurveTo(125,430,-68,230,66,144);
    g.quadraticCurveTo(161,77,200,3);
    g.quadraticCurveTo(233,66,332,140);
    g.bezierCurveTo(493,256,251,411,200,397);g.fill();
    g.save();g.clip();line(200,401,200,10,6,'#c3bf6f');
    for(let j=0;j<17;j++) for(const s of [-1,1]){
      const y=400-j*21;
      line(200,y,200+s*192,y-(j<2?38:109),3.2,'#b0b862');
      for(let k=0;k<7;k++) line(200+s*k*26,y-k*15,200+s*(k*26+11),y-k*15-26,1,'#b8b97a');
    }
    for(let j=0;j<1700;j++)oval(r()*400,r()*400,1+r()*3,1+r()*2,0,r()<.5?'#ffffff19':'#20300027');
    g.restore();
  });
  function seeds(radius){
    oval(200,200,radius,radius,0,'#623111');
    for(let j=0;j<1500;j++){
      const u=Math.sqrt(j/1500),a=j*2.3999632,h=radius*u;
      const x=200+h*Math.cos(a),y=200+h*Math.sin(a);
      oval(x,y,radius*.026,radius*.036,a,u>.92?'#e89913':u>.74?'#9c5113':u>.4?'#472112':'#331f17');
      oval(x-1,y-1,radius*.012,radius*.016,a,u>.75?'#ffd04b':r()<.5?'#92582f':'#c17c27');
    }
  }
  tile(5,()=>{
    for(let j=0;j<34;j++){
      const a=j*2.3999632,h=163+r()*36;
      blade(200+Math.sin(a)*67,200-Math.cos(a)*67,200+h*Math.sin(a),200-h*Math.cos(a),
        60,j<16?'#ef9205':j<28?'#ffca12':'#ffe14a',3);
    }
    seeds(96);
  });
  tile(6,()=>seeds(197));
  tile(7,()=>{
    line(200,400,203,11,12,'#b8893f');
    for(let i=0;i<920;i++){
      const y=65+r()*330,w=(105+83*r())*Math.pow(Math.sin(Math.PI*(y-30)/375),.47);
      const x=200+(r()-.5)*w;
      const c=['#c07932','#eda457','#ecd181','#fff1b0','#bb8748'][Math.floor(r()*5)];
      line(x,y,x+(x-200)*.95+r()*29-15,y-r()*77,1.6,c);
      oval(x,y,5,8,(x-200)*.007,c);
    }
  });
  tile(8,()=>{
    for(let i=0;i<58;i++){
      const y=55+r()*313,x=200+(r()-.5)*(45+y*.71);
      line(200,400,x,y,5,'#9b6633');
      for(let k=0;k<25;k++){
        const u=x+(r()-.5)*40,v=y-r()*47;
        oval(u,v,7,10,-.2,['#772d19','#8c3721','#be622a','#a34923','#cc6f35'][Math.floor(r()*5)]);
        oval(u-2,v-4,2.7,3,-.5,'#f4aa54');
      }
    }
  });
  tile(9,()=>{
    for(let j=0;j<115;j++){
      const x=130+r()*140;
      blade(x,412,18+r()*364,20+r()*230+Math.abs(x-200),7+r()*12,
        ['#91a740','#bdc353','#84942a','#6f863a','#daa850'][Math.floor(r()*5)]);
    }
    for(let i=0;i<9;i++){
      const x=30+r()*335,y=r()*148;
      line(180+i*4,405,x,y+20,2.2,'#b5b659');
      oval(x,y+23,5,24,(x-200)*.003,'#efd078');
    }
  });
  for(const i of [10,11])tile(i,()=>{
    line(200,405,200,9,15,'#79902f');
    for(let j=0;j<9;j++){
      const y=99+31*j;
      blade(200,y,200+(j%2?1:-1)*(80+r()*94),y+(i===11?-72:28),i===11?72:114,
        ['#598033','#839832','#527431','#8da742'][j%4],3);
    }
  });
  tile(12,()=>{
    g.fillStyle='#eff5df';g.fillRect(-14,-14,428,428);
    for(let i=0;i<97;i++){
      const x=r()*400;
      line(x,-5,x+7,402,1+r()*8,r()<.6?'#76593224':'#f2ca4930');
    }
    line(200,0,200,405,14,'#fff4ae');
  });
  const texture=new T.CanvasTexture(canvas);
  texture.name='F36 • botanical cutouts';
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}
