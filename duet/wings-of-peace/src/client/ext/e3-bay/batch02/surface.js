import * as T from 'three';

// A separate contour, pigment and graphic for each selected v0 ID.
// Contour rows give height fraction, left edge and right edge in image space.
function plate(name,serial,title,base,accent,w,l,angle,edge){
  return {name,serial,title,base,accent,w,l,angle,edge};
}
export const editions={
 mig29:plate('MiG-29','29','雾白 · 双弧','#c9d3d8','#347786',.246,1.008,110,
  [[0,-.60,.60],[.043,-.83,.83],[.12,-1,1],[.32,-1,1],[.42,-.87,1],[.77,-.87,1],[.94,-.76,.80],[1,-.51,.45]]),
 tornado:plate('Tornado IDS','TD','岩灰 · 斜织','#5a6066','#eebf77',.268,1.12,116,
  [[0,-.78,.57],[.074,-1,1],[.26,-1,1],[.32,-.90,.92],[.78,-.90,.92],[.84,-1,1],[.93,-1,1],[1,-.67,.82]]),
 f5e:plate('F-5E','05','银灰 · 细羽','#c1c9cf','#4467a0',.201,.865,113,
  [[0,-.31,.41],[.018,-.52,.66],[.069,-.78,.95],[.17,-.94,1],[.45,-1,1],[.8,-.98,.91],[.95,-.71,.65],[1,-.49,.4]]),
 viggen:plate('Saab AJ 37 Viggen','37','青岩 · 林格','#8c9aa0','#d3c878',.268,1.055,113,
  [[0,-.61,.36],[.10,-1,.93],[.30,-1,.93],[.37,-.82,1],[.58,-.82,1],[.67,-1,.78],[.85,-1,.78],[1,-.33,.62]]),
 kf21:plate('KF-21','21','云灰 · 菱面','#9aa2a8','#38627c',.26,1.06,109,
  [[0,-.54,.54],[.095,-1,1],[.39,-1,1],[.49,-.88,.91],[.58,-1,1],[.90,-1,1],[1,-.42,.42]]),
 mig25:plate('MiG-25PD','25','铝灰 · 双阶','#b4babd','#305974',.278,1.204,115,
  [[0,-.8,.8],[.038,-1,1],[.68,-1,1],[.72,-.79,1],[.86,-.79,1],[.90,-.57,.82],[1,-.57,.66]]),
 su15:plate('Su-15TM','15','瓷白 · 朱环','#b9c3c8','#a44339',.238,1.006,107,
  [[0,-.42,.42],[.021,-.66,.66],[.069,-.9,.9],[.16,-1,1],[.73,-1,1],[.93,-.85,.85],[1,-.62,.62]]),
 su24:plate('Su-24M','24','霜白 · 蓝脊','#c3ccd0','#357895',.307,1.256,112,
  [[0,-.66,.72],[.055,-.98,.72],[.115,-1,1],[.77,-1,1],[.86,-.75,1],[.962,-.75,.73],[1,-.52,.56]]),
 yak38:plate('Yak-38','38','海蓝 · 涟漪','#c9d1d4','#226390',.221,.925,114,
  [[0,-.47,.47],[.039,-.79,.79],[.107,-.96,.96],[.19,-1,1],[.77,-1,.97],[.91,-.85,.85],[.968,-.6,.64],[1,-.31,.34]]),
 su47:plate('Su-47','47','蓝墨 · 反折','#8090a0','#17384d',.268,1.108,109,
  [[0,-.46,.3],[.09,-.99,.64],[.21,-1,1],[.52,-1,1],[.64,-.91,.84],[.76,-1,1],[.86,-1,1],[1,-.35,.44]]),
 f101:plate('F-101B','101','珠灰 · 琥珀横带','#c9cfd1','#bb682e',.254,1.103,116,
  [[0,-.65,.68],[.045,-.93,.95],[.10,-1,1],[.56,-1,1],[.76,-.78,1],[.955,-.75,.78],[1,-.56,.44]]),
 yf23:plate('YF-23','23','铅灰 · 切角','#7d8387','#282f42',.248,1.035,119,
  [[0,-.42,.45],[.11,-.98,.98],[.28,-.89,.87],[.46,-1,1],[.75,-1,1],[.86,-.72,.72],[1,-.30,.22]])
};
const W=500,H=1000;
const path=(c,p,closed=true)=>{c.beginPath();p.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));if(closed)c.closePath();};
function line(c,p,color,w=3,closed=false){path(c,p,closed);c.strokeStyle=color;c.lineWidth=w;c.stroke();}
function polygon(c,p,color){path(c,p);c.fillStyle=color;c.fill();}
function rect(c,x,y,w,h,r,color){c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();}
function dot(c,x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
function rim(c,points){
  points.forEach(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length],n=Math.max(1,Math.round(Math.hypot(x-u,y-v)/44));
    for(let j=0;j<n;j++){
      const t=(j+.5)/n,a=x+(u-x)*t,b=y+(v-y)*t;
      dot(c,a,b+1,4.9,'#ffffffa8');dot(c,a,b,4.2,'#1c2a35');dot(c,a,b,2.7,'#8796a3');dot(c,a-1,b-1,1.25,'#ddecf5');
    }
  });
}
function outline(s,k=0){
  const side=(i)=>s.edge.map(r=>[250+(250-k)*r[i],k+r[0]*(H-2*k)]);
  return side(1).concat(side(2).reverse());
}
function plumage(c,id,col){
  const ink=(p,w=12,color=col)=>line(c,p,color,w);
  switch(id){
    case 'mig29':
      for(const sign of [-1,1])for(const k of [0,19]){
        c.beginPath();c.moveTo(250+sign*240,220+k);c.quadraticCurveTo(250+sign*45,240+k,250+sign*105,506+k);
        c.strokeStyle=col;c.lineWidth=k?5:14;c.stroke();
      }break;
    case 'tornado':
      for(let i=-2;i<3;i++)polygon(c,[[0,430+i*48],[500,250+i*48],[500,269+i*48],[0,449+i*48]],i===0?col:'#c8d1d951');
      break;
    case 'f5e':
      for(const s of [-1,1])for(let i=0;i<4;i++)ink([[250+s*64,462-i*41],[250+s*(197-i*14),327-i*41]],i===3?6:15);
      break;
    case 'viggen':
      polygon(c,[[0,194],[188,249],[154,378],[0,441]],'#495c52');
      polygon(c,[[500,180],[373,251],[290,385],[500,350]],'#344a3c');
      polygon(c,[[0,398],[157,365],[266,435],[203,522],[0,520]],'#6f714d');
      ink([[42,507],[172,475],[246,385],[329,382],[418,293]],8);break;
    case 'kf21':
      for(const r of [84,108,177])line(c,[[250-r,346],[250,346-r*.83],[250+r,346],[250,346+r*.83]],col,r===108?12:4,true);break;
    case 'mig25':
      for(const j of [0,36])ink([[37,284+j],[142,284+j],[142,356+j],[337,356+j],[337,448+j],[457,448+j]],j?4:17);break;
    case 'su15':
      for(const r of [86,105,135]){c.beginPath();c.arc(250,336,r,0,Math.PI*2);c.strokeStyle=col;c.lineWidth=r===105?17:4;c.stroke();}break;
    case 'su24':
      polygon(c,[[50,190],[250,270],[449,190],[448,244],[250,324],[50,244]],col);
      ink([[37,270],[250,355],[462,270]],6);ink([[250,355],[250,458]],9);break;
    case 'yak38':
      for(let j=0;j<4;j++){
        const y=266+j*45;c.beginPath();c.moveTo(39,y);
        c.bezierCurveTo(148,y-84,318,y+87,464,y);c.strokeStyle=col;c.lineWidth=j===2?13:5;c.stroke();
      }break;
    case 'su47':
      for(const s of [-1,1])polygon(c,[[250+s*8,225],[250+s*187,414],[250+s*180,482],[250+s*49,348]],col);break;
    case 'f101':
      rect(c,0,246,500,142,0,col);
      for(const y of [261,358])rect(c,0,y,500,11,0,'#ece6d8');break;
    case 'yf23':
      for(const s of [-1,1]){
        polygon(c,[[250+s*8,420],[250+s*99,208],[250+s*195,385],[250+s*121,349]],col);
        ink([[250+s*70,420],[250+s*111,391],[250+s*199,435]],4);
      }break;
  }
}
function face(c,id,s){
  const p=outline(s),ink=id==='tornado'||id==='yf23'?'#f0f3ed':'#203648';
  c.fillStyle=s.base;c.fillRect(0,0,W,H);
  const grad=c.createLinearGradient(0,0,W,H);
  ['#29374b33','#eef4ee2c','#16212e10','#f7e3cd38','#1d293731'].forEach((v,i)=>grad.addColorStop(i/4,v));
  c.fillStyle=grad;c.fillRect(0,0,W,H);
  path(c,outline(s,34));c.save();c.clip();plumage(c,id,s.accent);c.restore();
  line(c,p,'#101e2bd9',18,true);line(c,outline(s,12),'#f5fdff9a',3,true);
  line(c,outline(s,35),'#07192f8c',2,true);rim(c,outline(s,22));
  for(const y of [129,860]){
    rect(c,190,y-17,120,43,12,'#f1f9ff9f');rect(c,190,y-20,120,43,12,'#273643');
    rect(c,196,y-15,108,34,9,'#9ca8b0');rect(c,228,y-8,44,19,4,'#2d3d4c');
    for(const x of [211,289])dot(c,x,y+1,5,'#425361');
  }
  c.textAlign='center';c.fillStyle=ink;c.font='bold 72px monospace';c.fillText(s.serial,250,618);
  c.font='bold 20px monospace';c.fillText('W P   /   0 2',250,656);
  for(let j=0;j<7;j++)rect(c,185,698+j*7,[118,109,85,119,56,94,70][j],3,1,ink);
  for(let j=0;j<66;j++){
    const x=(j*139.43)%500,y=(j*92.76)%1000;
    line(c,[[x,y],[x+2,y+(j%16)]],j%2?'#233b5632':'#ffffff56',1.5);
  }
}
function shade(c,id,s,reverse){
  const p=outline(s);
  if(!reverse){
    c.scale(1/1.32,1/1.18);c.translate(80,90);
    for(const [width,color] of [[100,'#0a15271c'],[66,'#13213140'],[34,'#152836b0'],[21,'#adb7bf'],[12,'#07121f']])
      line(c,p,color,width,true);
    c.save();c.translate(250,500);c.scale(1.18,1.10);c.translate(-250,-500);
    line(c,p,'#0e213997',3,true);rim(c,p);c.restore();
  }
  const g=c.createRadialGradient(275,398,42,250,485,584);
  g.addColorStop(0,reverse?'#596b79':'#283b4e');g.addColorStop(1,'#0b141f');
  path(c,p);c.save();c.clip();c.fillStyle=g;c.fillRect(0,0,W,H);
  const count=reverse?3:2+Object.keys(editions).indexOf(id)%3;
  for(let i=0;i<count;i++){
    const y=84+842*i/count,h=842/count-19,t=13+(i%2)*18;
    const panel=[[64+t,y],[436-t,y],[436,y+t],[436,y+h-t],[436-t,y+h],[64+t,y+h],[64,y+h-t],[64,y+t]];
    line(c,panel,'#788b98',7,true);line(c,panel,'#0d1724',5,true);
    const grad=c.createLinearGradient(0,y,0,y+h);
    grad.addColorStop(0,'#040b12');grad.addColorStop(.27,'#243444');grad.addColorStop(1,'#111b2a');
    polygon(c,panel,grad);
    for(let k=0;k<6;k++)line(c,[[108+k*18,y+h*.66],[126+k*18,y+h*.36]],'#61788958',5);
    for(const k of [0,1,2])rect(c,298+k*29,y+.48*h,21,8,3,k===1?s.accent:'#9eadb9');
    if(reverse)line(c,[[78,y+h-28],[248,y+h-38],[398,y+h-38]],'#788c96',2);
  }
  line(c,p,'#070f1af2',53,true);line(c,outline(s,16),'#8995a3',6,true);
  line(c,outline(s,34),'#7185979c',3,true);rim(c,outline(s,26));c.restore();
}
export function finish(id,part){
  const s=editions[id],width=part==='skin'?576:part==='shade'?512:320;
  const cn=document.createElement('canvas');cn.width=width;cn.height=2*width;
  const c=cn.getContext('2d');c.scale(width/W,width/W);c.lineJoin='round';
  if(part==='skin')face(c,id,s);else shade(c,id,s,part==='reverse');
  const im=c.getImageData(0,0,width,2*width);
  let seed=13+Object.keys(editions).indexOf(id);
  for(let i=0;i<im.data.length;i+=4){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const delta=(seed/4294967296-.5)*12;
    for(let j=0;j<3;j++)im.data[i+j]+=delta;
  }
  c.putImageData(im,0,0);
  const map=new T.CanvasTexture(cn);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,metalness:.16,roughness:.62,
    transparent:part==='shade',depthWrite:part!=='shade'});
}
