(function(){
  'use strict';
  const $=s=>document.querySelector(s), canvas=$('canvas');
  const angles={gallery:[.935,.605],top:[0,Math.PI/2],side:[Math.PI/2,0],rear:[Math.PI,.16],below:[.71,-.76]};
  let az,el,zoom=1,view,level='near',entry,model,drag=null,pending=0;
  function active(selector,value,key){
    for(const el of document.querySelectorAll(selector))
      el.setAttribute('aria-pressed',String(el.dataset[key]===value));
  }
  function redraw(){
    pending=0;
    const scale=drag?.78:Math.min(2.25,2600/canvas.clientWidth,2050/canvas.clientHeight);
    canvas.width=Math.round(canvas.clientWidth*scale);
    canvas.height=Math.round(canvas.clientHeight*scale);
    F9Studio.draw(canvas,model,az,el,zoom,!!drag);
    canvas.dataset.frame=[entry.id,level,view||'free'].join('/');
  }
  function update(){
    if(!pending)pending=requestAnimationFrame(redraw);
  }
  function refresh(){
    model=PeaceF9.build(entry.id,level);
    active('[data-level]',level,'level');
    $('#count').textContent=(model.index.length/3).toLocaleString('zh-CN')+' 三角形';
    update();
  }
  function select(e,i){
    entry=e;
    document.documentElement.style.setProperty('--accent',e.accent);
    $('#number').textContent='F9  /  0'+(i+1)+' — 04';
    $('h1').textContent=e.name;$('h2').textContent=e.title;$('#note').textContent=e.about;
    active('nav button',e.id,'id');refresh();
  }
  function preset(type){
    view=type;[az,el]=angles[type];zoom=1;
    active('[data-view]',view,'view');update();
  }
  function turn(x,y){
    view=null;az+=x;el=Math.min(Math.PI/2,Math.max(-Math.PI/2,el+y));
    active('[data-view]',view,'view');update();
  }
  function size(f){zoom=Math.max(.55,Math.min(2.5,zoom*f));update()}
  PeaceF9.catalog.forEach((item,i)=>{
    const b=document.createElement('button');
    b.dataset.id=item.id;b.textContent=item.name;
    b.onclick=()=>select(item,i);$('nav').appendChild(b);
  });
  for(const b of document.querySelectorAll('[data-view]'))b.onclick=()=>preset(b.dataset.view);
  for(const b of document.querySelectorAll('[data-level]'))b.onclick=()=>{level=b.dataset.level;refresh()};
  $('#reset').onclick=()=>preset('gallery');
  $('#out').onclick=()=>size(1/1.2);$('#in').onclick=()=>size(1.2);
  canvas.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY];
  };
  canvas.onpointermove=e=>{
    if(!drag||!e.isPrimary)return;
    turn((drag[0]-e.clientX)*.009,(e.clientY-drag[1])*.009);drag=[e.clientX,e.clientY];
  };
  canvas.onlostpointercapture=()=>{drag=null;update()};
  canvas.addEventListener('wheel',e=>{e.preventDefault();size(e.deltaY<0?1.09:1/1.09)},{passive:false});
  canvas.onkeydown=e=>{
    const f={ArrowLeft:()=>turn(-.12,0),ArrowRight:()=>turn(.12,0),ArrowUp:()=>turn(0,.12),ArrowDown:()=>turn(0,-.12),
      '+':()=>size(1.2),'=':()=>size(1.2),'-':()=>size(1/1.2),'0':()=>preset('gallery')}[e.key];
    if(f){e.preventDefault();f()}
  };
  new ResizeObserver(update).observe(canvas);
  select(PeaceF9.catalog[0],0);preset('gallery');
})();
