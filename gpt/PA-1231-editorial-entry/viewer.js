/* Only ordinary scenic image choice and a small notes toggle; deliberately no game. */
(function(root){
 const mount=(doc,win,L,S)=>{
  const art=doc.getElementById('art'),stage=doc.getElementById('stage'),announce=doc.getElementById('announce');
  const controls={coast:doc.getElementById('coast'),city:doc.getElementById('city'),info:doc.getElementById('info')};
  let state=S.initial(),raf=0,ready=false;
  function draw(){
   const {width,height}=stage.getBoundingClientRect(),result=L.layout(Math.floor(width),Math.floor(height),state);
   art.innerHTML=result.art;
   for(const [id,el] of Object.entries(controls)){
    const [x,y,w,h]=result.meta.buttons[id];Object.assign(el.style,{left:(100*x/result.meta.w)+'%',top:(100*y/result.meta.h)+'%',width:(100*w/result.meta.w)+'%',height:(100*h/result.meta.h)+'%'});
    if(id==='info')el.setAttribute('aria-expanded',String(state.info));else el.setAttribute('aria-pressed',String(state.scene===id));
   }
   controls.info.setAttribute('aria-label',state.info?'收起说明 Close notes':'作品说明 Notes');
   announce.textContent=state.scene==='coast'?'海岬暮光 Northglass Coast':'雨夜街景 Rainline Row';
   if(state.info)announce.textContent+='；静态美术 Static art';
   if(!ready){ready=true;stage.classList.add('ready');}
  }
  function act(a){const prev=state;state=S.reduce(state,a);if(state!==prev)draw();}
  for(let id of ['coast','city'])controls[id].addEventListener('click',()=>act({type:'scene',value:id}));
  controls.info.addEventListener('click',()=>act({type:'toggle-note'}));
  win.addEventListener('keydown',e=>{if(['ArrowLeft','ArrowRight','Escape'].includes(e.key)){e.preventDefault();act({type:'key',key:e.key});}});
  win.addEventListener('resize',()=>{win.cancelAnimationFrame(raf);raf=win.requestAnimationFrame(draw);});
  draw();return {snapshot:()=>({...state}),draw};
 };
 if(typeof module==='object'&&module.exports)module.exports={mount};else root.EntryViewer={mount};
})(globalThis);
