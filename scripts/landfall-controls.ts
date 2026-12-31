// Input regressions without DOM dependencies. Local-only Chromium replay
// separately exercises these inputs against actual gameplay and the rendered HUD.
import {strict as check} from 'node:assert';
import {ButtonEdges,freshButtons,readButtonState} from '../src/client/buttons';
import {Input} from '../src/client/input';
import {setLang,t} from '../src/client/i18n';
const surface=new EventTarget();
const d=Object.assign(new EventTarget(),{documentElement:{dataset:{}},hidden:false});
Object.assign(globalThis,{window:surface,document:d,screen:{},innerWidth:844,innerHeight:390});
const view=Object.assign(new EventTarget(),{requestPointerLock(){}});
const input=new Input(view as any,Object.assign(new EventTarget(),{style:{}}) as any);
const send=(target:EventTarget,type:string,obj:object={})=>target.dispatchEvent(Object.assign(new Event(type,{cancelable:true}),obj));
const key=(code='Space',repeat=false)=>send(surface,'keydown',{code,repeat});
const up=(code='Space')=>send(surface,'keyup',{code});
const click=(button:number)=>{send(view,'mousedown',{button});send(surface,'mouseup',{button});};
const map=(a:boolean,b:boolean)=>{input.poll();check.equal(input.c.fire,a);check.equal(input.c.fire2,b);};
let presses=0;
for(const k of ['air','ship','ground'] as const){
 input.setKind(k);input.setEnabled(true);
 for(let i=0;i<120;i++){
  key();up();map(false,true);check.equal(input.pressedBits,2);map(false,false);presses++;
  click(0);map(true,false);map(false,false);presses++;
  click(2);map(false,k==='air');map(false,false);presses++;
  key();map(false,true);check.equal(input.pressedBits,2);
  key('Space',true);map(false,true);check.equal(input.pressedBits,0);
  click(0);map(true,true);check.equal(freshButtons(2,3,input.pressedBits),1);up();map(false,false);presses++;
  send(view,'mousedown',{button:0});map(true,false);
  key();up();map(true,true);check.equal(freshButtons(1,3,input.pressedBits),2);
  send(surface,'mouseup',{button:0});map(false,false);presses++;
 }
 key();up();input.setEnabled(false);input.setEnabled(true);map(false,false);
 input.setEnabled(false);key();input.setEnabled(true);key('Space',true);map(false,false);up();
 key();send(surface,'blur');map(false,false);up();
 key();up();input.setKind(k);map(false,false);
 click(0);send(surface,'pagehide');map(false,false);
 key();d.hidden=true;send(d,'visibilitychange');map(false,false);d.hidden=false;
 key();send(surface,'orientationchange');map(false,false);
 key();up();map(false,true);key();up();map(false,true);check.equal(freshButtons(2,2,input.pressedBits),2);
 key();input.setKind('none');map(false,false);
}
input.setKind('ground');key('Digit4');up('Digit4');key('Digit5');up('Digit5');
check.deepEqual(input.takeActions(),['wpn0','wpn1']);
const e=new ButtonEdges();
e.down(9,1);e.down(11,2);e.cancel(9);check.equal(e.read(),2);check.equal(e.read(),0);
e.down(13,2);e.down(14,2);e.cancel(13);check.equal(e.read(),2);
e.down(13,1);e.down(15,2);check.equal(e.read(),3);
check.deepEqual(readButtonState([2],[3,2,0],[0,0,1]),{code:'empty',seconds:0});
check.deepEqual(readButtonState([],[],[]),{code:'none',seconds:0});
check.deepEqual(readButtonState([1,2],[3,4,7],[0,1.3,.6]),{code:'cool',seconds:.6});
check.deepEqual(readButtonState([1,2],[3,4,7],[0,1.3,0]),{code:'submitted',seconds:0});
for(const lang of ['en','zh-CN','ja'] as const){
 setLang(lang,false);
 for(const code of ['empty','none','cool','submitted']){
  const msg=t('button.'+code,{s:'1.3'});
  check(msg&&!msg.includes('button.')&&!msg.includes('{'));if(code==='cool')check(msg.includes('1.3'));
 }
}
console.log(JSON.stringify({presses,kinds:3,ignored:['repeat','blur','hidden','paused','pagehide','rotation','swap'],locales:3,statuses:4,OK:true}));
