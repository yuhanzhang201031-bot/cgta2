// Simulated-DOM logic test for titleScreen.ts. Not a browser: no layout, CSS or decoding.
import ts from '/opt/node-tools/node_modules/typescript/lib/typescript.js';
import fs from 'node:fs';
const src=fs.readFileSync(process.argv[2],'utf8').replace("import type { Lang } from './i18n';",'');
const js=ts.transpileModule(src,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText
  .replace('import.meta.url','"file:///x/titleScreen.js"');
fs.writeFileSync('./ts.mjs',js);
class El{constructor(tag,id){this.tag=tag;this.id=id;this.attrs={};this.l={};this.classList=new CL();this.style={setProperty:(k,v)=>{this.style[k]=v;}};this.hidden=false;this.isConnected=false;this.textContent='';}
  setAttribute(k,v){this.attrs[k]=String(v);} getAttribute(k){return this.attrs[k];} removeAttribute(k){delete this.attrs[k]; if(k==='src')this.src='';}
  addEventListener(t,f,o){(this.l[t]??=[]).push({f,once:o?.once});} removeEventListener(){}
  fire(t,e={}){const ls=this.l[t]||[];this.l[t]=ls.filter(x=>!x.once);ls.forEach(x=>x.f({key:e.key,preventDefault(){}}));}
  focus(){doc.activeElement=this;} remove(){this.isConnected=false;} getClientRects(){return [1];}
  set innerHTML(h){this._h=h;this.kids={};const v=new El('video');v.muted=true;v.currentTime=0;v.duration=7.5;v.plays=0;v.paused=true;
    v.canPlayType=()=> 'maybe'; v.play=()=>{v.plays++;v.paused=false;return env.playReject?Promise.reject(new Error('x')):Promise.resolve();};
    v.pause=()=>{v.paused=true;}; v.load=()=>{}; this.kids.video=v;
    for(const id of ['sh-title-enter','sh-title-skip','sh-title-sound']){const b=new El('button',id);b.hidden=/id="sh-title-sound"[^>]*hidden/.test(h)&&id==='sh-title-sound';b.textContent=(h.match(new RegExp(`id="${id}"[^>]*>([^<]*)`))||[])[1];this.kids['#'+id]=b;}}
  get innerHTML(){return this._h;}
  querySelector(s){return this.kids?.[s]??null;}
  appendChild(c){c.isConnected=true;}
}
class CL{constructor(){this.s=new Set();} add(...a){a.forEach(x=>this.s.add(x));} remove(...a){a.forEach(x=>this.s.delete(x));} contains(x){return this.s.has(x);} toString(){return [...this.s].join(' ');}}
const env={reduce:false,playReject:false};
const timers=[];
const doc={activeElement:null,createElement:t=>new El(t),getElementById:()=>app,querySelector:()=>null};
const app=new El('div','app');
let stage; app.appendChild=c=>{c.isConnected=true;stage=c;};
const mq={get matches(){return env.reduce;},l:[],addEventListener(t,f){this.l.push(f);},removeEventListener(){}};
Object.assign(globalThis,{document:doc,location:{hash:'',search:''},sessionStorage:{v:{},getItem(k){return this.v[k]??null;},setItem(k,v){this.v[k]=v;}},
  matchMedia:()=>mq,window:{setTimeout:(f,ms)=>{timers.push({f,ms,on:true});return timers.length;},clearTimeout:id=>{if(timers[id-1])timers[id-1].on=false;}}});
const {showTitleScreen}=await import('./ts.mjs?'+Date.now());
const results=[];
const ok=(name,c)=>{results.push(`${c?'PASS':'FAIL'} ${name}`);};
const reset=()=>{sessionStorage.v={};timers.length=0;env.reduce=false;env.playReject=false;stage=null;mq.l=[];};
const flushTimer=ms=>timers.filter(t=>t.on&&t.ms===ms).forEach(t=>{t.on=false;t.f();});
const tick=()=>new Promise(r=>setImmediate(r));
let started=0;const start=()=>started++;
// 1 normal play to the end
reset();showTitleScreen('zh-CN',start);let v=stage.kids.video,snd=stage.kids['#sh-title-sound'];
ok('film: requests dawn.mp4 muted',v.src.endsWith('/dawn.mp4')&&v.muted&&v.plays===1&&stage.classList.contains('pending'));
ok('film: sound button hidden before playing',snd.hidden===true);
v.fire('playing');ok('film: playing shows sound button and duration var',stage.classList.contains('playing')&&!stage.classList.contains('pending')&&snd.hidden===false&&stage.style['--sh-film']==='7.5s');
v.currentTime=5.0;v.fire('timeupdate');ok('film: no title before 5.2 s',!stage.classList.contains('revealed'));
v.currentTime=5.25;v.fire('timeupdate');ok('film: title at 5.2 s',stage.classList.contains('revealed'));
snd.fire('click');ok('film: sound on unmutes',v.muted===false&&snd.getAttribute('aria-pressed')==='true'&&snd.textContent==='关闭声音');
snd.focus();v.fire('ended');ok('film: ended hides sound, keeps reveal, moves focus to enter',snd.hidden&&stage.classList.contains('revealed')&&stage.classList.contains('playing')&&doc.activeElement===stage.kids['#sh-title-enter']);
ok('film: waits for confirmation after end',started===0&&stage.isConnected);
stage.kids['#sh-title-enter'].fire('click');ok('film: enter starts game, stores seen, mutes and stops video',started===1&&sessionStorage.v['steel.title.seen.v1']==='1'&&v.paused&&v.muted&&!v.src);
// 2 second launch in same session bypasses
started=0;stage=null;showTitleScreen('zh-CN',start);ok('reload: same session skips title',started===1&&stage===null);
// 3 skip with sound on mid-film stops audio
reset();started=0;showTitleScreen('en',start);v=stage.kids.video;snd=stage.kids['#sh-title-sound'];v.fire('playing');snd.fire('click');
ok('en: copy and sound label',snd.textContent==='Sound off'&&!stage.innerHTML.includes('<small'));
stage.kids['#sh-title-skip'].fire('click');ok('skip: stops playing audio',started===1&&v.paused&&v.muted);
// 4 Escape early
reset();started=0;showTitleScreen('ja',start);stage.fire('keydown',{key:'Escape'});ok('early: Escape enters at once',started===1&&stage.isConnected===false&&stage.innerHTML.includes('STEEL HORIZON'));
// 5 reduced motion: never requests video
reset();env.reduce=true;started=0;showTitleScreen('zh-CN',start);v=stage.kids.video;ok('reduce: no video request',!v.src&&v.plays===0&&!stage.classList.contains('pending')&&stage.kids['#sh-title-sound'].hidden);
// 6 motion preference changes while playing
reset();showTitleScreen('zh-CN',start);v=stage.kids.video;snd=stage.kids['#sh-title-sound'];v.fire('playing');snd.fire('click');mq.l.forEach(f=>f());
ok('change: stops film, falls back to still',!v.src&&v.paused&&v.muted&&snd.hidden&&!stage.classList.contains('playing'));
// 7 error
reset();showTitleScreen('zh-CN',start);v=stage.kids.video;v.fire('error');ok('fail: error falls back to still',!v.src&&!stage.classList.contains('pending'));
// 8 stall: never plays within 1.8 s
reset();showTitleScreen('zh-CN',start);v=stage.kids.video;flushTimer(1800);ok('stall: 1.8 s timeout falls back',!v.src&&!stage.classList.contains('pending'));
v.fire('playing');ok('stall: late playing is ignored',!stage.classList.contains('playing')&&stage.kids['#sh-title-sound'].hidden);
// 9 play() rejects
reset();env.playReject=true;showTitleScreen('zh-CN',start);v=stage.kids.video;await tick();ok('reject: play() rejection falls back',!v.src);
// 10 safety timer 9.5 s after playing
reset();showTitleScreen('zh-CN',start);v=stage.kids.video;v.fire('playing');flushTimer(9500);ok('hang: 9.5 s safety falls back',!v.src&&!stage.classList.contains('playing'));
// 11 direct links and rooms
reset();started=0;location.hash='#air';showTitleScreen('zh-CN',start);ok('dock: hash skips title',started===1&&stage===null);location.hash='';
location.search='?room=abc';started=0;showTitleScreen('zh-CN',start);ok('room: invitation skips title',started===1&&stage===null);location.search='';
console.log(results.join('\n'));console.log(results.filter(r=>r.startsWith('PASS')).length+'/'+results.length+' passed');
