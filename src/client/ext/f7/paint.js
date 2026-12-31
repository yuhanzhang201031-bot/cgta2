/**
 * F7 • original painted surfaces. All coords here are illustration coordinates.
 * No bitmaps, downloaded silhouettes, glyph fonts, or data from a sim.
 */
import { CanvasTexture, SRGBColorSpace } from 'three';

const ink = '#132940', white = '#fffaf0', red = '#da3c36', blue = '#154c93';
export const paints = {
  mirage5:    ['#d6b685','#977358','#655f4b','#d7d7c5','#fe9f46'],
  mirage4000: ['#e8ecef','#b5cce3','#164383','#adc1d0','#e84940'],
  mirageiv:   ['#91a5b5','#8b9da8','#3f5566','#72818a','#ffba58'],
};

export function illustrate(id, area, level, reverse=false) {
  const [base, mid, dark, belly, accent] = paints[id];
  const desert=id==='mirage5', show=id==='mirage4000', far=level==='far';
  const body=area==='hull', wing=area==='wing'||area==='underside', cheeks=area==='cheek', fin=area==='fin';
  const wide=body||cheeks, H=wide?350:1000;
  const w=(level==='near'?2048:level==='mid'?1024:256)/(body||wing?1:2);
  let page;
  if(typeof document!=='undefined') page=document.createElement('canvas');
  else if(typeof OffscreenCanvas!=='undefined') page=new OffscreenCanvas(w,w);
  else return null;
  page.width=w; page.height=wide?w/2:w;
  const g=page.getContext('2d');
  if(!g) return null;
  g.scale(page.width/1000,page.height/H);
  const rect=(c,x,y,a,b)=>{g.fillStyle=c;g.fillRect(x,y,a,b)};
  function path(c,d,width=0) {
    const p=new Path2D(d);
    if(!width){g.fillStyle=c;g.fill(p)}
    else {g.strokeStyle=c;g.lineWidth=width;g.stroke(p)}
  }
  function mark(x,y,r,c) {
    g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,2*Math.PI);g.fill()
  }
  function badge(x,y,r,aspect=1) {
    g.save();g.translate(x,y);g.scale(1,aspect);
    [ink,'#ffc264',red,white,blue].forEach((c,i)=>mark(0,0,[1.04,1,.9,.613,.329][i]*r,c));
    g.restore()
  }
  // Slanted, hand-drawn numerals for this series. Keep the lettering readable on both sides.
  const glyphs={
    '0':'M12 0H3L0 3V17L3 20H12L15 17V3Z','5':'M15 0H0V9H12L15 12V17L12 20H0',
    '4':'M12 20V0L0 12V14H16','I':'M1 0H13M7 0V20M1 20H13','V':'M0 0L7.5 20L15 0'
  };
  function number(x,y,str,sx,sy,col) {
    g.save();g.translate(x,y);g.scale(reverse?-sx:sx,sy);g.transform(1,0,-.16,1,0,0);
    g.translate(2-(str.length*21-6)/2,-10);
    for(const a of str){path(col,glyphs[a],3.1);g.translate(21,0)}
    g.restore()
  }
  rect(base,0,0,1000,H);
  if(desert) {
    path(mid,'M-5 0H170 Q205 61 306 55 T451 146 Q439 213 361 208 T250 303 Q197 330 172 248 T45 155 Z M540 0H965 C900 175 791 89 709 259 Q630 280 573 175 T540 0');
    path(dark,'M179 0 C280 28 236 132 360 121 S410 65 518 118 Q560 108 490 0 Z M631 0 Q620 151 739 135 T951 265 L1010 220V5 Q922 89 853 34L822 0 Z');
    if(wing||fin) {
      path(mid,'M-25 186 C210 67 176 520 320 418 S569 368 550 548 S730 824 825 760 Q977 739 1040 888 V1080 H560 C407 1010 535 604 307 627 Q130 665 -15 476 Z');
      path(dark,'M-8 538 Q209 563 226 820 T382 1010 H-10Z M1051 216 Q616 140 715 353 C820 464 506 538 665 647 Q931 583 1010 720 Z')
    }
  }
  if(body||cheeks) {
    const y=cheeks?189:226;
    rect(belly,0,y,1000,350-y);
    if(show) {
      path(blue,'M27 117L346 146L503 139L1020 119V359H-5V146Z');
      path(white,'M0 123 L380 158L1070 135V141L379 164L0 127Z');
      path(red,'M0 110L346 134L1000 110V118L346 143L0 115Z');
      path('#315f9e','M0 246L1120 205V370H0Z')
    } else if(!desert) {
      rect('#e0e6eb',0,5,1000,3);
      path('#546875','M0 68L219 73Q309 73 381 86L525 93L469 97L0 91Z');
      rect('#354958',0,217,1000,7)
    }
    if(body) {
      const n=desert?142:show?119:106;
      rect(show?'#d9e3ea':'#26333c',0,0,n,350);
      rect(show?red:'#b49963',n-7,0,5,350);
      rect(ink,n,0,1.2,350);
      if(!show)path('#212f38','M0 0H350L242 38L75 64H0Z');
      if(!far)number(desert?276:show?251:233,show?103:138,desert?'05':show?'4000':'IV',show?.85:1.1,1.65,show?blue:desert?white:ink);
      if(!show)rect(accent,839,0,6,350);
      rect('#52616b',899,0,101,350);
      rect('#85939b',907,0,3,350);
      rect('#494c51',939,0,61,350)
    }
    if(cheeks) {
      rect('#30404c',0,0,17,H);
      rect(show?red:'#b3a78a',17,0,12,H);
      if(!far)badge(show?334:274,108,33,1.62);
      if(!far) {
        path(white,'M84 107L111 154H59Z',3);path(red,'M84 119L102 149H66Z',4);
        rect(white,57,171,60,4);rect(white,57,179,41,3)
      }
    }
    // Painted ambient occlusion, panel variation, and gentle weathering.
    const shade=g.createLinearGradient(0,0,0,H);
    for(const [t,col] of [[0,'#ffffff15'],[.3,'#ffffff04'],[.55,'#21323b17'],[.82,'#1b29362a'],[1,'#101a3024']])shade.addColorStop(t,col);
    rect(shade,0,0,1000,H)
  }
  if(wing) {
    if(show){
      path(blue,'M24 0H192L924 954L907 1000H791Z');
      path(white,'M192 0H232L931 907L917 948Z');
      path(red,'M232 0H296L950 845L935 910Z');
      path(blue,'M973 0H1000V1000H955Z')
    } else if(!desert){
      path('#68829b44','M75 0L935 900L940 955L42 0Z');
      path('#49586822','M820 0L866 0L939 936L911 890Z');
      path('#6d7f8c','M0 920L1000 888V1000H0Z');
      rect('#f3b750',0,914,1000,9)
    } else {rect('#c26739',0,922,1000,78);rect('#fbd380',0,916,1000,8)}
    if(area==='underside') {
      rect(show?blue:belly,0,0,1000,1000);
      path(show?white:'#21394e44','M14 0L885 980L845 997L0 24Z');
      if(show)path(red,'M0 27L859 995H780L0 96Z');
      rect(show?red:accent,0,948,1000,52)
    }
    badge(show?728:690,show?441:460,show?55:desert?60:51,show?1.93:desert?2.04:2.64);
    if(!far) {
      path('#1323315a','M52 0L925 1000M94 0L960 1000M145 0L957 934M310 0L898 670M861 0L938 980M477 146H929M564 322H985M712 678H981M933 671L975 708M558 113V240H639V113ZM806 480L836 494V560H794V512Z',2);
      rect('#f0f5f746',846,0,3,1000);
      path('#13253689','M855 0L909 932M856 279H986M885 701H1000M894 804H1000',3.3);
      path('#ffffff68','M860 0L914 932',2);
      g.setLineDash([3,7]);path('#000e2870','M865 0L921 943M481 156H905M540 317H955M699 665H964',2);g.setLineDash([]);
      const grad=g.createLinearGradient(0,0,0,235);
      grad.addColorStop(0,'#0b122655');grad.addColorStop(1,'#0b122600');rect(grad,0,0,1000,250)
    }
  }
  if(fin) {
    if(show) {
      path(blue,'M0 21H1000V423L0 755Z');
      path(red,'M0 791L1000 458V540L0 865Z');
      number(733,269,'4000',5.2,5.75,white)
    } else if(desert) {
      path('#da6733','M0 0H1000V139H0Z');rect('#fed495',0,135,1000,12);
      path(white,'M201 735L753 214L651 457L915 389L356 733L531 522Z');
      number(692,788,'05',4,4,white)
    } else {
      path(blue,'M0 0H1000V195L0 522Z');
      path(white,'M0 523L1000 193V274L0 604Z');
      path(red,'M0 604L1000 274V351L0 686Z');
      number(671,665,'IV',6.5,7.1,ink);
      rect('#374753',0,0,1000,70)
    }
    path('#17253273','M864 26L796 826H976M873 64L811 810H1011M325 875H1000M485 90H994',3);
    rect('#15273520',0,907,1000,93)
  }
  if(!far&&(body||cheeks)){
    for(const x of [48,99,141,177,219,305,375,430,505,580,655,730,791,845,886,931,984]) {
      rect('#131c3159',x,0,.82,H);rect('#fff7db42',x+1,0,.65,H);
      if(level==='near')for(let k=6;k<350;k+=7)mark(x-2,k,.67,'#1217286d')
    }
    for (const v of [48,99,208,267,301]) {
      rect('#14203239',0,v,1000,1.1);rect('#ffffff42',0,v+1.3,1000,1)
    }
    for(let j=0;j<6;j++) {
      const x=450+65*j;
      g.lineWidth=1;g.strokeStyle='#18243880';g.strokeRect(x,127+j%2*26,27,29);
      if(level==='near') {
        rect('#000c2568',x+2,130+j%2*26,7,3);rect('#ffeee2b0',x,164+j%2*26,21,1.5);
        for(let i=0;i<4;i++)rect('#17273e7e',x+4,140+4*i+j%2*26,15-i*2,1.2)
      }
    }
  }
  if(level==='near'){
    let seed=23;
    const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(let i=0;i<5200;i++)rect(i%2?'#1718160b':'#fffaf20f',random()*1000,random()*H,random()*5+.2,.3+random()*1.3);
  }
  const out=new CanvasTexture(page);
  out.colorSpace=SRGBColorSpace;out.anisotropy=4;out.name=id+'.'+area;
  return out
}
