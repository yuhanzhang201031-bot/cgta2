(() => {
'use strict';
const $=sel=>document.querySelector(sel);
const canvas=$('canvas'), ctx=canvas.getContext('2d',{alpha:false});
const modes=F37Weather.modes, controls=[...document.querySelectorAll('[data-mode]')];
const params=new URLSearchParams(location.search);
const texts=[
  '仅显示虚构山湖底景',
  '山脊帽状云与向背风侧延伸的云尾',
  '远山雨幕与近水雨圈，拉远后水花淡出',
  '冰晶翻转、侧向漂移和远处雪点',
  '山后、谷口和水面各层雾带独立流动'
];
const started=performance.now();
let current=modes.includes(params.get('mode')) ? params.get('mode') : 'cloud';
let paused=params.has('still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const art=F37Weather.create({mode:current, waterline:620/810});
const baked=performance.now()-started;
const paint=F37Fixture(), before=document.createElement('canvas');
before.width=canvas.width; before.height=canvas.height;
paint(before.getContext('2d'),art,true);
let comparing=false, cycle=false, timer=0, previous=0, dirty=true;
function reflect() {
  const {range,flakes,impacts,transitioning}=art.stats();
  const i=modes.indexOf(current);
  $('#stamp').textContent=comparing?'左侧关闭 F37　/　右侧开启':controls[i].textContent+'　·　'+(transitioning?'渐变中':range<.46?'近景':range>.66?'远景':'过渡距离');
  $('#counts').textContent='LOD '+Math.round(range*100)+'%　雪粒 '+flakes+'　雨圈 '+impacts;
  $('#caption').textContent=texts[i];
}
function render() {
  paint(ctx,art);
  if(comparing) {
    const width=canvas.width*Number($('#split').value)/100;
    if(width>0) ctx.drawImage(before,0,0,width,canvas.height,0,0,width,canvas.height);
  }
  dirty=false;
}
function buttons() {
  controls.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===current)));
  $('#pause').textContent=paused?'播放':'暂停';
  $('#cycle').setAttribute('aria-pressed',String(cycle));
  $('#compare').setAttribute('aria-pressed',String(comparing));
  $('#separator').hidden=$('#split').hidden=!comparing;
  dirty=true;
  reflect();
}
function select(name) {
  current=name;
  timer=0;
  art.target(name,paused ? 0 : 1.7);
  buttons();
}
for(const b of controls) b.onclick=()=>{ cycle=false; select(b.dataset.mode); };
$('#pause').onclick=()=>{paused=!paused; previous=0; buttons();};
$('#cycle').onclick=()=>{cycle=!cycle; timer=0; if(cycle) paused=false; buttons();};
$('#compare').onclick=()=>{comparing=!comparing; buttons();};
$('#split').oninput=()=>{$('#separator').style.left=$('#split').value+'%';dirty=true;};
$('#range').oninput=()=>{art.setDistance(Number($('#range').value)/100);dirty=true;reflect();};
$('#intensity').oninput=()=>{
  const value=$('#intensity').value;
  art.setIntensity(Number(value)/100);
  $('#amount').value=value+'%';dirty=true;reflect();
};
$('#range').value=String(Number(params.get('distance')||0)*100);
$('#range').oninput();
const initialTime=Number(params.get('time'));
if(Number.isFinite(initialTime) && initialTime>0) art.advance(initialTime);
let wasChanging=false;
function frame(now) {
  if(!paused && !document.hidden) {
    const dt=previous ? Math.min(.1,(now-previous)/1000) : 0;
    art.advance(dt);
    if(cycle && (timer+=dt)>7) select(modes[modes.indexOf(current)%4+1]);
    const changing=art.stats().transitioning;
    if(wasChanging && !changing) reflect();
    wasChanging=changing;
    dirty=true;
  }
  if(dirty) render();
  previous=now;
  requestAnimationFrame(frame);
}
buttons();
render();
window.F37Preview=Object.freeze({art,render,baked,ready:performance.now()-started});
requestAnimationFrame(frame);
})();
