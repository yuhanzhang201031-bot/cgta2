// F5 original, procedural paint. One atlas per display, no files or network.
export const schemes = {
  f15j:{base:'#97a7b1',patch:'#677f90',deep:'#536878',trim:'#cf4930',mark:'#293e4e',nose:'#74838c',serial:'015',tail:'51 • 015',star:[1.78,2.17,.352],sides:[-.814,-.105,.143],fin:[3.764,1.219,.835],leading:[-.437,.824,2.226,3.467,2.93]},
  f2a:{base:'#417ca6',patch:'#24486e',deep:'#142e50',trim:'#e2c16b',mark:'#e1eef1',nose:'#738190',serial:'202',tail:'02 • 202',star:[1.359,2.38,.355],sides:[-1.711,-.467,.109],fin:[3.572,1.39,.776],leading:[-.79,1.14,1.58,3.77,2.26]},
  f4ej:{base:'#bac5ca',patch:'#8799a8',deep:'#697c88',trim:'#f15b28',mark:'#293742',nose:'#293843',serial:'404',tail:'44 • 404',star:[.962,1.747,.329],sides:[-.462,-.018,.153],fin:[4.215,1.13,.735],leading:[-1.183,.695,1.646,3.27,2.24]}
};
export function paint(id,plain=false) {
  const cfg=schemes[id], eagle=id==='f15j', blue=id==='f2a', phantom=id==='f4ej';
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=2048;
  const c=canvas.getContext('2d',{willReadFrequently:true});
  let seed=343;
  const rnd=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  function path(ps,closed=false){
    c.beginPath(); ps.forEach(([u,v],i)=>i?c.lineTo(u,v):c.moveTo(u,v));if(closed)c.closePath()
  }
  function fill(ps,col){path(ps,true);c.fillStyle=col;c.fill()}
  function line(ps,col,w=.009){path(ps);c.strokeStyle=col;c.lineWidth=w;c.stroke()}
  function rect(u,v,w,h,color){c.fillStyle=color;c.fillRect(u,v,w,h)}
  function disc(u,v,r,color){c.fillStyle=color;c.beginPath();c.arc(u,v,r,0,Math.PI*2);c.fill()}
  function roundel([u,v,r]){disc(u,v,r*1.095,'#f5f2e8');disc(u,v,r,'#b81c30')}
  function join(ps,rivets=false){
    c.save();c.translate(0,.006);
    line(ps,'rgba(247,251,252,.39)',.008);c.restore();line(ps,'rgba(8,26,37,.53)',.007);
    if(rivets){c.save();c.translate(.014,.02);c.setLineDash([.009,.035]);line(ps,'rgba(18,28,35,.72)',.009);c.restore()}
  }
  function badge(u,v,w,h) {
    c.save();c.translate(u,v);c.scale(w,h);
    fill([[-.54,-.42],[.49,-.42],[.15,-.13],[.41,.02],[-.43,.33],[-.05,.02],[-.42,-.05]],'#ecede9');
    fill([[-.36,-.365],[.36,-.365],[-.01,-.11],[.237,-.007],[-.29,.219],[-.024,-.02],[-.283,-.067]],cfg.trim);
    disc(.12,-.227,.051,'#163045');c.restore()
  }
  function stencil(u,v,w=.11) {
    rect(u,v,w,.008,cfg.mark);rect(u,v+.017,w*.68,.007,cfg.mark);rect(u,v+.034,w*.91,.005,cfg.mark)
  }
  function panel(u,v,w,h){
    const e=.024;
    join([[u+e,v],[u+w-e,v],[u+w,v+e],[u+w,v+h-e],[u+w-e,v+h],[u+e,v+h],[u,v+h-e],[u,v+e],[u+e,v]]);
    disc(u+.031,v+.029,.009,cfg.deep);disc(u+w-.031,v+h-.029,.009,cfg.deep)
  }
  function mottles(){
    for(let i=0;i<(phantom?9:23);i++){
      c.save();c.translate(rnd()*10-5,rnd()*4);c.rotate(.33+rnd());
      c.scale(.4+rnd()*1.48,.3+rnd()*.68);
      c.beginPath();c.moveTo(-1,0);
      c.bezierCurveTo(-1,-.58,-.49,-.42,-.18,-.8);c.bezierCurveTo(.28,-1.19,.42,-.37,.85,-.23);
      c.bezierCurveTo(1.49,.02,.86,.85,.12,.57);c.bezierCurveTo(-.18,.46,-1.08,.78,-1,0);
      c.globalAlpha=phantom?.41:blue?.91:.658;c.fillStyle=i%5?cfg.patch:cfg.deep;c.fill();c.restore()
    }
  }
  function wings(){
    mottles();
    const [u0,v0,u1,v1,back]=cfg.leading;
    const front=v=>u0+(u1-u0)*(v-v0)/(v1-v0);
    for(let v=v0+.11;v<v1-.04;v+=.342){
      const left=front(v),right=back-(phantom?.09:.12)*(v-v0);
      if(right>left+.32)join([[left+.01,v],[left+.12,v],[left+.26,v+.055],[right,v+.055]],true)
    }
    for(let t of [.075,.16,.69,.86]) {
      const seam=v=>front(v)*(1-t)+(back-.07*(v-v0))*t;
      join([[seam(v0),v0],[seam(v1),v1]],true)
    }
    line([[u0+.03,v0],[u1+.03,v1]],'rgba(251,249,241,.6)',.05);
    if(phantom){
      fill([[-1,2.537],[3,2.537],[3,4],[-1,4]],cfg.trim);
      rect(-1,2.65,4,.056,'#eceee9');
      rect(-1,2.728,4,.022,'#303f4c')
    }else{
      rect(-1,v1-.164,5,.46,eagle?cfg.deep:cfg.patch);
      rect(-1,v1-.159,5,.027,eagle?'#fa6d3a':cfg.trim)
    }
    for(let i=0;i<4;i++){const v=v0+.146+i*.23; panel(front(v)+.32,v,.19,.114)}
    roundel(cfg.star);
    for(let i=0;i<3;i++)stencil(.82+i*.262,1.118,.14);
    const y=phantom?.558:eagle?.84:.49;
    for(let i=0;i<21;i++){
      const u=-4.33+i*.41;
      join([[u,0],[u,.23],[u+.067,.32],[u+.067,y*.94]],i%2===0);
      if(i%3===0)panel(u+.096,.105,.243,.152);
      if(i%6===0)stencil(u+.123,.156);
    }
    for(let v of [.06,.234,.47,.71]) join([[-1.3,v],[1.44,v],[2.68,v*.927]],true);
    if(eagle){
      rect(-2.23,.351,.145,.429,cfg.trim);rect(-2.11,.35,.036,.43,'#f7efe0');
      line([[.53,.904],[2.572,.905],[2.982,1.247]],cfg.mark,.018)
    }
    if(phantom) {
      rect(-5.1,0,1.75,.657,cfg.nose);rect(-3.421,0,.084,.455,'#f1c354');
      rect(-1.718,.432,.087,.347,cfg.trim);
    }
    if(eagle)rect(-5.1,0,1.427,.476,cfg.nose);
    for(let i=0;i<2;i++){
      const u=1.041+i*.613;
      join([[u,.428],[u+.051,.465],[u+.421,.465],[u+.46,.43]],true);
      rect(u+.085,.417,.26,.022,'#ad623d');
      for(let k=0;k<6;k++)rect(u+.061+k*.054,.526,.024,.128,'rgba(13,32,42,.448)');
    }
    for(let i=0;i<6;i++) join([[3.01+.22*i,.17],[3.24+.22*i,1.05],[3.74+.22*i,2.17]]);
    join([[3.65,.4],[4.41,2.1]],true)
  }
  function sides(mirror){
    const [fu,fy,fw]=cfg.fin;
    const label=(txt,u,h,sz,col)=>{
      c.save();c.translate(u,-h);if(mirror)c.scale(-1,1);
      c.font='bold '+sz+'px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;c.fillText(txt,0,0);c.restore()
    };
    c.save(); c.scale(1,1.3);mottles();c.restore();
    rect(-5.1,.31,10.2,1.21,blue?'#6b94ad':phantom?'#dde1dd':'#bcc8ce');
    for(let u=-4.1;u<=4.9;u+=.481){
      join([[u,-.68],[u,-.29],[u+.092,-.226],[u+.092,.46],[u,.78]],true);
      if(u>-1.72&&u<2.8&&rnd()<.51){panel(u+.123,.216,.162+rnd()*.18,.097);stencil(u+.157,.24)}
    }
    for(let h of [-.254,-.114,.098,.323])join([[-4.2,h],[-2.3,h],[.8,h],[3,h+.134]],true);
    if(phantom||eagle){const stop=eagle?-3.673:-3.35;
      rect(-5.13,-1,5.13+stop,2,cfg.nose);
      if(phantom)rect(stop-.071,-1,.071,2,'#efc455')}
    if(!blue){const u=eagle?-2.222:-1.765;
      line([[u,-.4],[u+.156,.49]],cfg.trim,.092);
      line([[u+.066,-.4],[u+.222,.49]],'#faf4df',.028)}
    roundel([cfg.sides[0],-cfg.sides[1],cfg.sides[2]]);
    label(cfg.serial,phantom?-2.604:-2.78,phantom?-.154:-.07,.194,cfg.mark);
    for(let i=0;i<4;i++)stencil(-2.87+i*.201,.207,.144);
    fill([[-2.417,-.047],[-2.313,-.047],[-2.365,.046]],'#e2b348');
    line([[-2.417,-.047],[-2.313,-.047],[-2.365,.046],[-2.417,-.047]],'#532c21',.011);
    for(let i=0;i<7;i++)join([[2.38+i*.329,-.255],[3.62+i*.329,-2.289]],true);
    for(let i=0;i<5;i++)join([[2,-.64-i*.298],[5,-.64-i*.298]],i%2===0);
    rect(2.41,-2.4,2.7,2.4-fy-.315,cfg.deep);
    rect(2.41,-fy-.367,2.7,.089,cfg.trim);
    rect(2.41,-fy-.257,2.7,.026,'#f6efe8');
    badge(fu+(phantom?.105:0),-fy+.019,fw*.83,.58);
    label(cfg.tail,fu+.035,fy-.351,.131,cfg.mark);
    stencil(fu-.129,-fy+.47,.262)
  }
  rect(0,0,2048,2048,plain?'#bfc6c9':cfg.base);
  if(plain)return canvas;
  const crop=(y,h,ox,oy,sx,sy,fn)=>{
    c.save();c.beginPath();c.rect(0,y,2048,h);c.clip();
    c.translate(ox,oy);c.scale(sx,sy);fn();c.restore()
  };
  crop(0,640,1024,640,200,-160,wings);
  crop(640,640,1024,640,200,160,wings);
  crop(1280,384,1024,1280+264,200,120,()=>sides(false));
  crop(1664,384,1024,1664+264,200,120,()=>sides(true));
  // Fine pigment variation. Seeded and generated once, outside the render loop.
  const data=c.getImageData(0,0,2048,2048),px=data.data;
  for(let j=0;j<px.length;j+=4){
    const n=(rnd()-.5)*9;
    for(let k=0;k<3;k++)px[j+k]+=n
  }
  c.putImageData(data,0,0);return canvas
}

