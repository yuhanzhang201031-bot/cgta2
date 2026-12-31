import { badge } from './badges.js';

const W=2048, H=768, tau=Math.PI*2;
const rgb = n=>'#'+n.toString(16).padStart(6,'0');
const detailed = new Set(['me262a','he162a2','e2839','e2839late','kikka','ar234b2']);
function rng(id) {
  let s=1783;
  for(const ch of id) s=(s*31+ch.charCodeAt(0))>>>0;
  return ()=>((s=(Math.imul(1664525,s)+1013904223)>>>0)/4294967296);
}

export function paintAtlas(spec, design, {station,Lb}) {
  const {id, livery:l, canopy} = spec;
  const {mark,at,rise,size,edge,joints,surface,shades} = design;
  const scale = detailed.has(id)?1:.5;
  const atlas=document.createElement('canvas');
  atlas.width=W*scale; atlas.height=H*scale;
  const c=atlas.getContext('2d',{alpha:false});
  if(!c || typeof Path2D==='undefined' || !Path2D.prototype.roundRect) return null;
  c.scale(scale,scale);
  const top=rgb(l.top), lower=rgb(l.belly??l.top), alt=shades.length?shades:(l.camo||[]).map(rgb);
  const allMetal=surface==='alloy', earth=surface==='earth', mottled=surface==='mottle';
  const rand=rng(id), windowStart=canopy.zf0/spec.L, windowEnd=canopy.zf1/spec.L;
  const rect=(x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h);};
  const fill=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d));};
  const stroke=(p,hue,w)=>{c.strokeStyle=hue;c.lineWidth=w;c.stroke(p);};
  function etch(p,w=1.45) {
    c.save();c.translate(1.3,1.55);stroke(p,'#fcf3d54f',w);c.restore();
    stroke(p,'#14202792',w);
  }
  function hatch(x,y,w,h,r,round=false) {
    const p=new Path2D();
    if(round) p.ellipse(x+w/2,y+h/2,w/2,h/2,0,0,tau); else p.roundRect(x,y,w,h,r);
    c.fillStyle='#a6b0b319'; c.fill(p);etch(p,1.8);
    for(let i=0;i<6;i++){
      const a=tau*i/6;
      const u=x+w*(.5+.38*Math.cos(a)),v=y+h*(.5+.392*Math.sin(a));
      rect(u,v,2.4,2.4,'#d9dcd597');rect(u-.6,v-.6,1.6,1.6,'#121923bc');
    }
    rect(x+w*.35,y+h*.48,w*.3,2.4,'#27323b9b');
  }
  function darken(x,y,w,h,opacity) {
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,.11,0,0,1);
    g.addColorStop(0,opacity);g.addColorStop(1,'#2c353300');
    rect(-1,-1,2,2,g);c.restore();
  }
  for(const side of [1,-1]){
    c.save();c.translate(0,side===1?192:576);c.scale(1,-side);
    c.beginPath();c.rect(0,-192,W,384);c.clip();
    rect(0,-194,W,388,top);
    if(alt.length){
      // Keep identical crown junctions on both sides of the dorsal line.
      const seed=rng('design-'+id);
      for(let a=-110,i=0;a<2070;a+=320+seed()*167,i++){
        const offset=seed()*120-60, w=176+83*seed(), bend=58+110*seed();
        const x=Math.round(a+offset),y=x+w;
        const d=surface==='split'||mottled ?
          'M'+x+' -200L'+(x-bend)+' -92L'+(x+32)+' 87H'+(y+88)+'L'+(y-73)+' -49L'+y+' -200Z':
          'M'+x+' -200c-29 73 '+(-bend)+' 51 -80 133s139 120 38 183H'+(y-47)+
          'Q'+(y-118)+' 57 '+(y-8)+' -19T'+y+' -200Z';
        fill(d,alt[i%alt.length]);
      }
    }
    let border='M0 195L0 '+(-edge*H);
    for(let x=0;x<=W;x+=16) {
      const irregular=mottled?13:earth?5:surface==='split'?0:1.9;
      const y=-edge*H+irregular*(Math.sin(x/109)+.47*Math.cos(x/37+side));
      border+='L'+x+' '+y.toFixed(2);
    }
    fill(border+'V195Z',lower);
    if(mottled) {
      for(let i=0;i<452;i++){
        const x=rand()*W, y=rand()*87-56;
        darken(x,y,7+rand()*25,6+rand()*16,rand()>.5?'#34423392':'#52553988');
      }
    }
    if(l.radome!==undefined)rect(0,-194,W*(l.radomeTo??.06),388,rgb(l.radome));
    if(allMetal || id==='mb326' || id==='gnatt1'){
      const start=W*windowStart;
      fill('M0 -194L'+(start+50)+' -194L'+(start+26)+' -90Q'+(start*.38)+' -94 0 -141Z','#333b38');
    }
    if(id==='he162a2') {
      rect(0,-194,76,388,'#a6332c');rect(76,-194,14,388,'#faf1db');
    }
    if(id==='kikka')rect(1586,-194,34,388,'#24352f');
    // Subtle panel reflectance and oxidised edges. No geometry overlays.
    let prev=0;
    for(const j of [...joints,1000]){
      const x=j*.001*W, g=c.createLinearGradient(prev,0,x,0);
      g.addColorStop(0,allMetal?'#424e5c3c':'#131c2324');
      g.addColorStop(.117,allMetal?'#f5f6eb29':'#fffad912');
      g.addColorStop(.985,rand()>.5?'#242e3817':'#cdd6d80e');
      rect(prev,-192,x-prev,384,g);prev=x;
    }
    const shoulder=c.createLinearGradient(0,-189,0,158);
    shoulder.addColorStop(0,'#fff7d71a');
    shoulder.addColorStop(.288,allMetal?'#fff9dd44':'#fff4db11');
    shoulder.addColorStop(.43,'#f2e6c300');
    shoulder.addColorStop(.58,allMetal?'#30435637':'#23314112');
    shoulder.addColorStop(1,'#16212822');
    rect(0,-192,W,384,shoulder);
    const show=(type,x,a,r)=>{
      const st=station(spec.body,x);
      const extent=Math.min(.925,r*Lb/((st.t+st.b)*.5));
      const radius=Math.asin(extent**((st.n+st.nb)*.25))*H/tau;
      c.save();c.translate(W*x,-H*a);c.scale(W*r,radius);badge(c,type,side);c.restore();
    };
    // Linear breaks, double seams, quarter-turn closures and unsymmetrical
    // service hatches. Lines subside through normal trilinear mip filtering.
    const seams=new Path2D(), studs=new Path2D();
    for(const [i,j] of joints.entries()){
      const x=W*j/1000;
      seams.moveTo(x,-192);seams.lineTo(x,192);
      if(i===2 || i===joints.length-2){seams.moveTo(x+6,-192);seams.lineTo(x+6,192);}
      for(let y=-182;y<189;y+=10){
        studs.rect(x-5,y,2,2);
        if(i%4===1)studs.rect(x+4,y,2,2);
      }
    }
    const baseY=allMetal?3:10;
    for(const [i,y] of [-120,-57,baseY,79,134].entries()){
      const a=47+i*22,b=W-65-i*16;
      seams.moveTo(a,y);seams.lineTo(i===2?windowEnd*W:a+(b-a)*.42,y);
      const x=i===2?Math.max(at+size+.02,windowEnd)*W:a+(b-a)*.42;
      seams.moveTo(x,y);seams.lineTo(b,y+(i===3?18:0));
    }
    c.globalAlpha=.75;etch(seams,scale===1?1.48:2.1);
    c.fillStyle='#0e181fae';c.fill(studs); c.globalAlpha=1;
    const x0=W*windowStart,x1=W*windowEnd;
    darken((x0+x1)/2,-108,(x1-x0)*.76,67,'#171e229f');
    if(x0>210)hatch(x0-122,-34,73,47,8);
    if(x0>358)hatch(x0-220,11,53,38,7,true);
    const yH=side===1?53:67;
    for(const j of [1,3,5,8,10]){
      if(j+1>=joints.length)continue;
      const x=joints[j]*W/1000,w=Math.min(88,(joints[j+1]-joints[j])*W/1000-24);
      hatch(x+12,yH,w,37+j%5*3,8,j%3===0);
      if(j===3||j===8) {
        rect(x+17,yH-18,34,8,'#2731399e');
        rect(x+20,yH-16,16,2,'#ebcf9b');
        rect(x+20,yH-13,25,1.4,'#ede9cd');
      }
    }
    if(!mottled && !earth && x1<at*W-160)hatch(x1+29,-44,71,58,8,side===1);
    if(side===1&&!earth)hatch(Math.min(1663,at*W+size*W+47),-80,65,46,12);
    const sill=new Path2D();
    sill.moveTo(x0-9,-105);sill.quadraticCurveTo((x0+x1)*.5,-62,x1+9,-127);
    stroke(sill,'#1c292eb0',8);stroke(sill,'#b5b498ad',2.4);
    for(let i=0;i<11;i++)rect(x0+10+i*8,-56,4,2.9,'#f2e9ccaa');
    rect(x0+10,-50,59,3,'#262c30cf');rect(x0+10,-43,36,2,'#262c3099');
    show(mark,at,rise,size);
    if(id==='me262a')show('nine',.566,.043,.0245);
    if(id==='he162a2')show('two',.415,.001,.032);
    if(earth) {
      if(mark==='test')show('p',.47,.017,.037);
      c.save(); c.translate(.73*W,-14); c.scale(side,1);
      c.textAlign='center'; c.textBaseline='middle'; c.font='bold 33px sans-serif';
      c.fillStyle='#f1e9cd'; c.fillText('W4041/G',0,0,184); c.restore();
    }
    for(let i=0;i<2100;i++){
      const x=rand()*W,y=rand()*383-191;
      rect(x,y,allMetal?9+rand()*30:1+rand()*5,.4+rand(),rand()>.5?'#09111923':'#fff5d829');
    }
    c.restore();
  }
  return atlas;
}
