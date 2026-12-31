import * as T from 'three';

// All insignia and lettering are drawn here. No bitmap, external font or logo.
const seven = ['abcedf','bc','abged','abgcd','fgbc','afgcd','afgecd','abc','abcdefg','abfgcd'];
const bars = {a:[0,0,1,0],b:[1,0,1,1],c:[1,1,1,2],d:[0,2,1,2],e:[0,1,0,2],f:[0,0,0,1],g:[0,1,1,1]};

export function livery(card, role, level, mirror=false) {
  if(level===2 || (typeof document==='undefined' && typeof OffscreenCanvas==='undefined')) return null;
  const width=level===0?(role==='hull'||role==='shell'?1536:1024):384;
  const height=width===1536?768:width;
  const canvas=typeof document==='undefined'?new OffscreenCanvas(width,height):document.createElement('canvas');
  canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d');
  ctx.scale(width/1000,height/1000);
  const [base,shade,deep,light,ink,signal,white]=card.palette;
  const navy=card.number==='29', steel=card.number==='31';
  const paint=(fill,x,y,w,h)=>{ctx.fillStyle=fill;ctx.fillRect(x,y,w,h)};
  function path(color,pts,w=0) {
    ctx.beginPath();
    for(let i=0;i<pts.length;i+=2) i?ctx.lineTo(pts[i],pts[i+1]):ctx.moveTo(pts[i],pts[i+1]);
    if(w){ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()}
    else{ctx.fillStyle=color;ctx.closePath();ctx.fill()}
  }
  function numeral(x,y,n,flip=false) {
    ctx.save();ctx.translate(x,y);ctx.scale(flip?-n:n,n);ctx.transform(1,0,-.13,1,0,0);
    ctx.lineCap='square';
    for(const d of card.number) {
      for(const k of seven[d])path(white,bars[k],.19);
      ctx.translate(1.49,0);
    }
    ctx.restore();
  }
  const seam=(pts,w=2)=>{path('#ffffff56',pts.map((v,i)=>i%2?v-1.7:v),w*.75);path('#0b1c3068',pts,w)};
  function rivets(x,y,w,h,count){
    if(level) return;
    for(let i=0;i<count;i++){
      const u=x+w*i/count,v=y+h*i/count;
      paint('#1f30486e',u,v,1.6,2.8);paint('#e0f3ff90',u+1,v,1.2,2.2);
    }
  }
  function emblem(x,y,w,h){
    ctx.save();ctx.translate(x,y);ctx.scale(w/100,h/100);
    ctx.beginPath();ctx.arc(0,0,44,0,Math.PI*2);ctx.fillStyle=ink;ctx.fill();
    ctx.beginPath();ctx.arc(0,0,41,0,Math.PI*2);ctx.strokeStyle=white;ctx.lineWidth=2;ctx.stroke();
    path(white,[-34,-7,-6,0,0,-21,6,0,34,-7,0,25]);
    path(signal,[-18,-22,0,-34,18,-22,0,-28]);ctx.restore();
  }
  paint(base,0,0,1000,1000);
  if(role==='wing'||role==='tail'||role==='fin'||role==='brow'){
    if(role==='fin'){
      paint(deep,0,0,1000,1000);
      path(shade,[0,65,277,65,685,745,1000,745,1000,1000,0,1000]);
      path(base,[0,463,286,795,709,1000,0,1000]);
      path(ink,[0,0,1000,0,1000,202,0,97]);
      path(signal,[0,72,1000,185,1000,239,0,110]);
      path(white,[0,128,1000,257,1000,270,0,143]);
      emblem(449,390,296,242);
      numeral(mirror?645:345,577,92,mirror);
      seam([796,16,775,687,845,890,856,1000],5);
      seam([0,786,537,790,813,826]);seam([158,0,167,380,91,1000]);
      rivets(761,291,0,398,24);
      for(let i=0;i<5;i++)paint(white,880,367+i*18,i===1?47:27,5);
    }else{
      if(steel){
        path(shade,[0,282,149,290,233,590,603,660,593,753,263,735,201,1000,0,1000]);
        path(light,[0,0,539,0,89,162,191,223,0,169]);
      } else if(navy) {
        path(shade,[0,0,780,0,544,209,854,248,590,480,210,478,377,652,0,847]);
        path(deep,[500,42,1000,42,1000,298,407,369,591,256,301,194]);
        path(light,[0,399,151,402,285,557,104,574,331,879,0,944]);
        path(shade,[1000,609,419,799,753,921,642,1000,1000,1000]);
      }else{
        path(shade,[0,0,1000,0,1000,332,552,215,415,382,170,307,198,761,0,624]);
        path(deep,[1000,0,330,0,258,161,717,87,645,281,1000,480]);
        path(deep,[1000,337,529,506,637,736,250,940,795,769,1000,863]);
        path(light,[0,540,383,687,124,731,454,830,221,820,0,748]);
      }
      paint('#d5edf268',0,0,44,1000);paint('#1d3e4d46',794,0,206,1000);
      seam([47,0,47,1000],3); seam([791,0,791,704,829,926,808,1000],5);
      seam([0,480,535,480,596,502,791,503]);seam([0,854,821,881,1000,899]);
      if(role!=='brow'){
        paint(ink,0,0,1000,33);paint(signal,0,38,1000,18);
        seam([0,432,999,432],navy?7:2);
        if(navy){paint('#16364782',0,395,1000,7);paint(white,92,407,170,6)}
        seam([132,75,171,657,144,928]); seam([0,248,998,266]);
        seam([593,487,559,854]);seam([792,650,1000,658]);
        for(const y of [85,439,465,846])rivets(47,y,746,0,45);
        for(const x of [235,617]) for(const y of [564,777]){
          ctx.beginPath();ctx.arc(x,y,16,0,Math.PI*2);ctx.lineWidth=2;ctx.strokeStyle='#23395080';ctx.stroke();
        }
        if(role==='wing'){
          emblem(462,335,225,132);
          for(let j=0;j<3;j++)paint(white,197,613+j*8,j===0?98:56,3);
          path('#e6b763',[318,872,760,873,760,878,318,877]);
          for(let j=0;j<6;j++)paint(ink,360+j*63,872,24,6);
        }
      }
    }
  }else{
    // The UV seam runs underneath the shell.
    paint(light,0,0,1000,252);paint(light,0,748,1000,252);
    for(const side of [0,1]){
      ctx.save();if(side){ctx.translate(0,1000);ctx.scale(1,-1)}
      path(shade,[160,500,334,307,499,399,654,219,760,345,912,276,1000,401,1000,500]);
      path(steel?base:deep,[368,500,586,344,635,457,822,334,946,500]);
      path('#f0f7f343',[0,270,410,214,678,302,975,219,1000,135,0,151]);
      seam([54,341,264,341,367,286,496,266,996,265],2);
      seam([213,405,380,407,397,429,492,430,522,397,874,396],1.7);
      seam([47,154,365,156,423,173,750,173,792,141,954,141]);
      for(const x of [134,217,328,402,489,605,711,814,886]){
        seam([x,0,x,500],1.25);
        rivets(x+3,184,0,301,20);
      }
      if(role==='hull'){
        paint(ink,174,278,81,84);paint(signal,174,355,81,9);
        ctx.save();ctx.translate(189,340);ctx.scale(1,-1.48);
        if(side){ctx.translate(46,0);ctx.scale(-1,1)}
        numeral(0,0,17);ctx.restore();
        for(let j=0;j<4;j++)paint(ink,262,310+j*9,j%2?22:13,4);
        path(white,[359,325,395,315,359,305,370,315]);
        paint('#26374a40',397,312,36,6);
      }
      if(role==='shell'){
        paint(deep,0,194,70,256);paint(signal,62,195,8,256);
        for(let j=0;j<4;j++)paint(ink,133+j*17,183,7,73);
      }
      ctx.restore();
    }
    paint('#eff6ff24',0,478,1000,44);
  }
  // Fixed stipple and sun-bleached panels are purely graphic.
  if(!level) {
    let s=1220+Number(card.number);
    const random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296);
    for(let i=0;i<13000;i++)paint(i%2?'#fff9ec12':'#0b1d3210',random()*1000,random()*1000,random()*2+.7,1.7);
  }
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;texture.anisotropy=4;
  texture.name='F4/'+card.label+'/'+role; return texture;
}
