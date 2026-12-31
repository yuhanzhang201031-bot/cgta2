'use strict';
(function(){
  const $=id=>document.getElementById(id),scene=$('scene'),safe=$('safe'),card=$('panel'),fold=$('fold'),grip=$('grip'),ann=$('announce');
  const notes=[['MORNING / 01','潮水刚过石阶'],['SUNDOWN / 02','最后一束光扫过礁石'],['BLUE HOUR / 03','潮痕只剩一线银白']];
  let saved={};try{saved=JSON.parse(localStorage.getItem('tide-journal-v1'))||{}}catch{}
  let anchor= saved.a&&['l','r','t','b'].includes(saved.a.side)&&Number.isFinite(saved.a.t)?saved.a:{side:'l',t:1},open=saved.open===true,hour=[0,1,2].includes(saved.hour)?saved.hour:0,drag=null;
  const store=()=>{try{localStorage.setItem('tide-journal-v1',JSON.stringify({a:anchor,open,hour}))}catch{}};
  const wh=()=>[Math.max(1,safe.clientWidth),Math.max(1,safe.clientHeight)];
  function draw(){
    const p=Dock.frame(...wh(),open,anchor);card.style.width=p.w+'px';card.style.height=p.h+'px';card.style.transform='translate('+p.x+'px,'+p.y+'px)';card.dataset.ready='1';
    fold.setAttribute('aria-expanded',String(open));$('details').hidden=!open;$('mark').textContent=open?'−':'＋';
    document.body.dataset.hour=String(hour);$('english').textContent=notes[hour][0];$('note').textContent=notes[hour][1];return p;
  }
  fold.addEventListener('click',()=>{open=!open;draw();store()});$('next').addEventListener('click',()=>{hour=(hour+1)%3;draw();store();ann.textContent=notes[hour][1]});
  function end(e,cancel){if(!drag||e.pointerId!==drag.id)return;if(cancel)anchor=drag.a;drag=null;grip.setAttribute('aria-pressed','false');if(grip.hasPointerCapture(e.pointerId))grip.releasePointerCapture(e.pointerId);draw();store()}
  grip.addEventListener('pointerdown',e=>{if(drag||e.button!==0)return;let box=draw();drag={id:e.pointerId,a:{...anchor},px:e.clientX,py:e.clientY,x:box.x,y:box.y};grip.setPointerCapture(e.pointerId);grip.setAttribute('aria-pressed','true')});
  grip.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;anchor=Dock.dock(...wh(),open,drag.x+e.clientX-drag.px,drag.y+e.clientY-drag.py);draw()});
  grip.addEventListener('pointerup',e=>end(e,false));grip.addEventListener('pointercancel',e=>end(e,true));grip.addEventListener('lostpointercapture',e=>end(e,true));
  grip.addEventListener('keydown',e=>{let handled=true;if(e.key==='Home')anchor={side:'l',t:1};else if(e.key==='Escape'&&drag){end({pointerId:drag.id},true)}else if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key)){const p=draw(),key=e.key;if(e.shiftKey){const side={ArrowLeft:'l',ArrowRight:'r',ArrowUp:'t',ArrowDown:'b'}[key];anchor={side,t:.5}}else{const d=key==='ArrowDown'||key==='ArrowRight'?1:-1;const orthogonal='lr'.includes(anchor.side)?(key==='ArrowLeft'||key==='ArrowRight'):(key==='ArrowUp'||key==='ArrowDown');anchor=orthogonal?{side:{ArrowLeft:'l',ArrowRight:'r',ArrowUp:'t',ArrowDown:'b'}[key],t:anchor.t}:{...anchor,t:Dock.clamp(anchor.t+d*.1,0,1)}}}else handled=false;if(handled){e.preventDefault();draw();store()}});
  window.addEventListener('resize',()=>{if(drag)end({pointerId:drag.id},true);draw()});if(typeof ResizeObserver==='function')new ResizeObserver(draw).observe(safe);
  let seed=5339;function rand(){seed=(seed*1664525+1013904223)>>>0;return seed/4294967296}
  function line(id,d,color,width,alpha){let p=document.createElementNS(scene.namespaceURI,'path');for(const [k,v] of Object.entries({d,stroke:color,'stroke-width':width,opacity:alpha}))p.setAttribute(k,String(v));$(id).append(p)}
  for(let i=0;i<296;i++){let k=rand(),y=478+450*k*k,x=1600*rand(),l=5+rand()*37*(.12+k),wv=rand()*1.8*k;line('water','M'+x+' '+y+'q'+l*.5+' '+wv+' '+l+' 0',i%3?'#e6e2cd':'#344d57',.4+k*1.45,.13+rand()*.53)}
  for(let i=0;i<17;i++){let y=557+i*9;let max=Math.min(620,583-(y-570)*2.54);line('strata','M-12 '+y+'q80 -15 143 -13t'+Math.floor(max*.37)+' -34l'+Math.floor(max*.17)+' -6','#434e4b',.85+i%3,.15+rand()*.21)}
  for(let i=0;i<47;i++){let k=rand(),x=250+450*k,y=702-k*123+(rand()-.4)*10,l=7+rand()*32;line('foam','M'+x+' '+y+'q'+l*.6+' -1 '+l+' -7','#e7ead8',.8+rand()*1.1,.32+rand()*.55)}
  draw();
})();
