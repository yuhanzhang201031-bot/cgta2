(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const canvas=$('model'),q=new URLSearchParams(location.search);
  let view;
  try {view=F40Renderer.create(canvas)}
  catch(e){$('error').textContent=e.message;$('error').hidden=false}
  const seed=F40.list.find(s=>s.id===q.get('id'))||F40.list[0];
  const state={
    family:Object.hasOwn(F40Samples.surfaces,q.get('family'))?q.get('family'):'air',
    lod:q.get('lod')==='far'?'far':'near',era:seed.era,code:seed.code,compare:'paint'
  };
  let angle=F40Samples.surfaces[state.family].angle.slice(),pointer,queued=false;
  const current=()=>F40.find('f40-'+state.code+'-'+state.era);
  function draw(){
    queued=false;
    if(!view)return;
    const dpr=Math.max(1.55,Math.min(devicePixelRatio||1,2));
    const w=Math.round(canvas.clientWidth*dpr),h=Math.round(canvas.clientHeight*dpr);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
    const r=view.render({...state,id:current().id,angle,before:state.compare==='base',zoom:state.lod==='near'?1:.68});
    $('data').textContent=r.triangles.toLocaleString('en-US')+' 面 · '+r.draws+' 批';
  }
  function schedule(){if(!queued){queued=true;requestAnimationFrame(draw)}}
  function gallery(){
    $('countries').replaceChildren(...F40.list.filter(d=>d.era===state.era).map(d=>{
      const btn=document.createElement('button');
      btn.dataset.key=d.code;btn.title=d.title;
      btn.append(F40.artwork(d.id,state.family,'far'),d.country);
      return btn
    }))
  }
  function update(rebuild=false){
    const d=current(),f=F40.finishes[state.family],s=F40Samples.surfaces[state.family];
    $('proof').href='proof.html?id='+d.id+'&lod='+state.lod;
    if(rebuild)gallery();
    for(const key of ['family','era','lod','compare','countries']){
      const val=key==='countries'?state.code:state[key];
      for(const b of $(key).children)b.setAttribute('aria-pressed',String(b.dataset.key===val))
    }
    $('sample').textContent=s.name+'  /  '+s.zh;
    $('index').textContent='PLATE  '+String(d.index+1).padStart(2,'0')+'   /   16';
    $('eyebrow').textContent=d.country+'    /    '+d.en.toUpperCase();
    $('name').textContent=d.title;$('desc').textContent=d.description;
    $('strip').replaceChildren(F40.artwork(d.id,state.family,state.lod));
    $('swatches').replaceChildren(...d.colors.map(color=>{
      const el=document.createElement('b');el.style.backgroundColor=color;el.title=color.toUpperCase();return el
    }));
    $('finish').textContent=state.compare==='base'?'v0 样件原色':f.label;
    schedule()
  }
  for(const key of ['family','era','lod','compare','countries'])$(key).addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    state[key==='countries'?'code':key]=b.dataset.key;
    if(key==='family')angle=F40Samples.surfaces[state.family].angle.slice();
    if(key==='era'||key==='countries')state.compare='paint';
    update(key==='era'||key==='family')
  });
  $('reset').onclick=()=>{angle=F40Samples.surfaces[state.family].angle.slice();schedule()};
  $('side').onclick=()=>{angle=[Math.PI/2,.035];schedule()};
  $('top').onclick=()=>{angle=[Math.PI/2,Math.PI/2];schedule()};
  function rotate(dx,dy){
    angle[0]+=dx;angle[1]=Math.max(-1.56,Math.min(1.57,angle[1]+dy));schedule()
  }
  canvas.onpointerdown=e=>{pointer=[e.clientX,e.clientY,e.pointerId];canvas.setPointerCapture(e.pointerId)};
  canvas.onlostpointercapture=()=>{pointer=null};
  canvas.onpointermove=e=>{
    if(!pointer||pointer[2]!==e.pointerId)return;
    rotate((e.clientX-pointer[0])*.009,(e.clientY-pointer[1])*.009);
    pointer=[e.clientX,e.clientY,e.pointerId]
  };
  canvas.onkeydown=e=>{
    const key={ArrowUp:[0,.1],ArrowDown:[0,-.1],ArrowLeft:[-.13,0],ArrowRight:[.13,0]}[e.key];
    if(key){e.preventDefault();rotate(...key)}
  };
  new ResizeObserver(schedule).observe(canvas);
  window.addEventListener('pagehide',event=>{if(!event.persisted)view?.dispose()});
  update(true)
})();
