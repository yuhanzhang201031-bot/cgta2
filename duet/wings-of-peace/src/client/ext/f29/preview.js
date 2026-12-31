(() => {
'use strict';
const $=id=>document.getElementById(id),canvas=$('art'),stage=canvas.parentElement;
const art=globalThis[Symbol.for('wings-of-peace.art.f29')];
const encode=globalThis[Symbol.for('wings-of-peace.art.f29.glb')];
const options={angle:.88,elev:.4,zoom:1,night:false,mono:false};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
let index=0,lod='near',close,distant,frame=0,drag,paint;
function fail(e){
  $('error').hidden=false;$('error').style.display='grid';$('error').textContent=e.message;
}
try{paint=f29Stage(canvas)}catch(e){fail(e);return}
function update(){
  frame=0;
  const dpr=Math.min(Math.max(1.33,window.devicePixelRatio||1),2,2400/canvas.clientWidth);
  const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
  if(w!==canvas.width||h!==canvas.height){canvas.width=w;canvas.height=h;}
  const model=lod==='near'?close:distant;
  $('tris').textContent=lod.toUpperCase()+' / '+model.triangles.toLocaleString('en-US')+' TRI';
  for(const id of ['near','far','night','mono'])$(id).setAttribute('aria-pressed',Boolean(options[id])||lod===id);
  stage.classList.toggle('night',options.night);
  try{paint(model,close,options);canvas.dataset.shown=model.id+'_'+lod;}catch(e){fail(e);}
}
function queue(){if(!frame)frame=requestAnimationFrame(update)}
function select(i){
  const item=art.catalogue[i];
  index=i;
  close=art.build(item.id);distant=art.build(item.id,'far');
  for(const k of ['name','en','profile','finish'])$(k).textContent=item[k];
  $('code').textContent=item.id.toUpperCase();
  $('number').textContent='0'+(index+1);
  stage.style.setProperty('--paint',item.accent);
  [...$('fleet').children].forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  queue();
}
art.catalogue.forEach((item,i)=>{
 const b=document.createElement('button'),n=document.createElement('span');
 n.textContent='0'+(i+1);b.append(n,item.name);
 b.title=item.profile;b.style.setProperty('--paint',item.accent);b.onclick=()=>select(i);
 $('fleet').appendChild(b);
});
for(const k of ['near','far'])$(k).onclick=()=>{lod=k;queue();};
for(const k of ['night','mono'])$(k).onclick=()=>{
  options[k]=!options[k];if(options[k]) options[k==='night'?'mono':'night']=false;queue();
};
for(const [k,angle,elev] of [['front',0,.062],['side',Math.PI/2,.016],['back',-2.45,.325],['top',0,Math.PI/2-.0001],['reset',.88,.4]])
  $(k).onclick=()=>{Object.assign(options,{angle,elev,zoom:1});queue();};
function zoom(f){options.zoom=clamp(f*options.zoom,.47,2.6);queue();}
$('minus').onclick=()=>zoom(.86);$('plus').onclick=()=>zoom(1/.86);
canvas.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0012))},{passive:false});
canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,a:options.angle,h:options.elev};
};
canvas.onpointermove=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  options.angle=drag.a-(e.clientX-drag.x)*.012;
  options.elev=clamp(drag.h+(e.clientY-drag.y)*.009,.01,Math.PI/2-.0001);queue();
};
canvas.onlostpointercapture=()=>{drag=null};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail(Error('图形上下文已中断，请重新打开预览。'))});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.ctrlKey||e.metaKey)return;
  if(/^[1-6]$/.test(e.key))select(+e.key-1);
  else if(e.key==='0')$('reset').click();
  else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
    e.preventDefault();options.angle+=e.key==='ArrowLeft'?-.19:.19;queue();
  }
});
$('save').onclick=()=>{
 const selected=lod==='near'?close:distant;
 const url=URL.createObjectURL(new Blob([encode(selected)],{type:'model/gltf-binary'}));
 const a=document.createElement('a');a.href=url;a.download=selected.id+'_'+lod+'.glb';
 a.click();setTimeout(()=>URL.revokeObjectURL(url),5000);
};
select(0);new ResizeObserver(queue).observe(canvas);
})();
