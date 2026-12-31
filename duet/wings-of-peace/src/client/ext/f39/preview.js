(() => {
  'use strict';
  const find = s => document.querySelector(s);
  const each = (selector, fn) => document.querySelectorAll(selector).forEach(fn);
  const canvas = find('#view'), slider = find('#scrub'), play = find('#play');
  const studio = createF39Studio(canvas, F39Swatch);
  const views = {main:[.68,.69], top:[Math.PI, Math.PI/2], back:[2.24,.55]};
  let [yaw,pitch] = views.main;
  let lod='near', preset='main', progress=.58, drag=null, raf=0, playing=false;
  let previous=0, paused=false;
  const selected = {left:true,right:true,tail:true};
  const pressed = (el,v) => el.setAttribute('aria-pressed',String(v));
  function repaint() {
    const count = Object.values(selected).filter(Boolean).length;
    const pct = Math.round(progress*100);
    const phase = count===0 || progress<=.02 ? '完整外观' :
      progress<.55 ? '正在分离' : progress<.68 ? '分离展示' : progress<.97 ? '材质淡出' : '部件隐藏';
    find('#phase').textContent=phase;
    find('#progress').textContent=pct+'%';
    slider.value=String(pct);
    slider.setAttribute('aria-valuetext',pct+'% · '+phase);
    play.disabled = slider.disabled = count===0;
    play.classList.toggle('playing',playing);
    find('#actionText').textContent=playing?'暂停':paused?'继续播放':progress===1?'重新播放':'播放动画';
    find('#all').textContent=count===3?'取消全选':'全部选择';
    each('[data-part]',el=>pressed(el,selected[el.dataset.part]));
    each('[data-view]',el=>pressed(el,el.dataset.view===preset));
    each('[data-lod]',el=>pressed(el,el.dataset.lod===lod));
    each('[data-time]',el=>{
      pressed(el,Number(el.dataset.time)===pct);
      el.disabled=count===0;
    });
    const mesh=F39Swatch[lod];
    const triangles=Object.values(mesh.parts).reduce((n,p)=>n+p.length/4,0);
    find('#detail').textContent=(lod==='near'?'近景':'远景')+'  /  '+triangles+' 面';
    const state=F39Art.frame(selected,progress);
    const zoom=lod==='far' ? .58 : 1;
    studio.draw({state,yaw,pitch,lod,zoom,moving:playing || !!drag});
    canvas.setAttribute('aria-label','小飞机样件 · '+phase+' · 拖动或用方向键旋转视角');
  }
  function stop() {
    if (raf) cancelAnimationFrame(raf);
    raf=0; playing=false; paused=false; previous=0;
  }
  function tick(now) {
    if (!playing) return;
    if (previous) progress=Math.min(1,progress+(now-previous)/3100);
    previous=now;
    if (progress>=1) stop();
    repaint();
    if (playing) raf=requestAnimationFrame(tick);
  }
  play.addEventListener('click',()=>{
    if (playing) {
      stop();paused=true;repaint();
    } else {
      if (!paused || progress>=1) progress=0;
      paused=false;playing=true;previous=0;
      repaint();raf=requestAnimationFrame(tick);
    }
  });
  function seek(t) {stop();progress=t;repaint();}
  each('[data-time]',el=>el.onclick=()=>seek(Number(el.dataset.time)/100));
  slider.oninput=()=>seek(slider.valueAsNumber/100);
  function chooseView(key) {
    preset=key;
    [yaw,pitch]=views[key];
    repaint();
  }
  each('[data-view]',el=>el.onclick=()=>chooseView(el.dataset.view));
  each('[data-lod]',el=>el.onclick=()=>{lod=el.dataset.lod;repaint();});
  function select() {
    stop();
    if (!Object.values(selected).some(Boolean)) progress=0;
    else if (progress===0) progress=.58;
    repaint();
  }
  each('[data-part]',el=>el.onclick=()=>{
    const key=el.dataset.part;
    selected[key]=!selected[key];
    select();
  });
  find('#all').onclick=()=>{
    const on=!Object.values(selected).every(Boolean);
    F39Art.keys.forEach(k=>selected[k]=on);
    select();
  };
  find('#reset').onclick=()=>{
    stop(); progress=0; lod='near'; drag=null;
    F39Art.keys.forEach(k=>selected[k]=true);
    chooseView('main');
  };
  function rotate(x,y) {
    preset='custom';
    yaw=(yaw+x)%(2*Math.PI);
    pitch=Math.max(-1.42,Math.min(Math.PI/2,pitch+y));
    repaint();
  }
  canvas.onpointerdown=e=>{
    if (drag || e.button!==0) return;
    drag={id:e.pointerId,x:e.clientX,y:e.clientY};
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove=e=>{
    if (drag?.id!==e.pointerId) return;
    rotate((drag.x-e.clientX)*.009,(e.clientY-drag.y)*.009);
    drag.x=e.clientX;drag.y=e.clientY;
  };
  canvas.onlostpointercapture=canvas.onpointercancel=canvas.onpointerup=e=>{
    if (drag?.id===e.pointerId) {drag=null;repaint();}
  };
  canvas.onkeydown=e=>{
    const delta={ArrowLeft:[.1,0],ArrowRight:[-.1,0],ArrowUp:[0,.1],ArrowDown:[0,-.1]}[e.key];
    if (delta) {e.preventDefault();rotate(...delta);}
  };
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden && playing) {stop();paused=true;repaint();}
  });
  new ResizeObserver(repaint).observe(canvas);
  repaint();
})();
