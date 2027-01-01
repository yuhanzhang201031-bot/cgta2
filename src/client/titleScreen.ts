import type { Lang } from './i18n';
import { BRAND_CAPS, gameName } from './brand';

// the title itself comes from brand.ts (gameName, BRAND_CAPS); only the button words live here
const copy={ 'zh-CN':'轻触屏幕开始', en:'Tap to start', ja:'タップして開始' } as const;
const titleLead=2.3; // Keep the title over the final seconds, independent of film length.

// Draw the same cut-metal lettering on phones and desktops, without a font download.
const letters:Record<string,[number,string]>={
  W:[78,'M0 0H15L24 45L33 8H45L54 45L63 0H78L62 64H47L39 30L31 64H16Z'],
  I:[14,'M0 0H14V64H0Z'],
  N:[60,'M0 0H14L46 42V0H60V64H46L14 22V64H0Z'],
  G:[56,'M9 0H56L52 11H14V53H42V38H28V27H56V64H9L0 55V9Z'],
  S:[56,'M56 0H9L0 9V32L9 40H43V53H0V64H47L56 55V32L47 24H13V11H56Z'],
  O:[60,'M11 0H49L60 11V53L49 64H11L0 53V11ZM18 11L14 15V49L18 53H42L46 49V15L42 11Z'],
  F:[54,'M0 0H54L50 11H14V27H46L42 38H14V64H0Z'],
  P:[58,'M0 0H49L58 9V31L49 40H14V64H0ZM14 11V29H40L44 25V15L40 11Z'],
  E:[54,'M0 0H54L50 11H14V26H46L42 37H14V53H54L50 64H0Z'],
  A:[62,'M24 0H38L62 64H47L42 50H20L15 64H0ZM31 16L24 39H38Z'],
  C:[54,'M9 0H54L50 11H14V53H50L54 64H9L0 55V9Z']
};
let penX=0;
const glyphs=[...BRAND_CAPS].map(c=>{
  const l=letters[c];
  if(!l){penX+=26;return '';}
  const at=penX; penX+=l[0]+13;
  return `<path transform="translate(${at} 0)" d="${l[1]}"/>`;
}).join('');
const mark=`<svg class="sh-mark" viewBox="0 0 ${penX+2} 66" aria-hidden="true" focusable="false">
  <defs><linearGradient id="sh-alloy" x2="0" y2="1">
    <stop stop-color="#fffefb"/><stop offset=".42" stop-color="#f8f7f0"/>
    <stop offset=".54" stop-color="#f1ddbd"/><stop offset=".58" stop-color="#c7ad8e"/>
    <stop offset="1" stop-color="#fff1d6"/>
  </linearGradient></defs>
  <g transform="translate(11 1) skewX(-8)" fill="url(#sh-alloy)" stroke="#fff4ce" stroke-width=".55" fill-rule="evenodd">
    ${glyphs}
  </g>
</svg>`;

// A normal load always plays the intro. Deep links and room invites retain direct navigation.
export function titleEligible(hash:string,search:string){
  return !hash&&!new URLSearchParams(search).get('room');
}

function enterMenu(start:()=>void){
  start();
  const next=[document.querySelector<HTMLElement>('#b-missions'),document.querySelector<HTMLElement>('.dock-app button')].find(n=>n?.getClientRects().length);
  next?.focus({preventScroll:true});
}

// Play the local film by default. Keep the formation available via ?title=scene.
export function showOpening(lang:Lang,start:()=>void){
  const app=document.getElementById('app');
  if(!app||!titleEligible(location.hash,location.search)){start();return;}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches){enterMenu(start);return;}
  if(new URLSearchParams(location.search).get('title')!=='scene'){showTitleScreen(lang,start);return;}
  const stage=document.createElement('main');
  stage.className='sh-opening';
  stage.style.cssText='position:fixed;inset:0;z-index:97;background:#0b1118';
  app.appendChild(stage);
  // The scene's own deadline only starts after its module arrives.
  const deadline=window.setTimeout(finish,12000);
  motion.addEventListener('change',finish);
  function stopWaiting(){
    window.clearTimeout(deadline);
    motion.removeEventListener('change',finish);
  }
  function finish(){
    if(!stage.isConnected)return;
    stopWaiting();
    stage.remove();
    enterMenu(start);
  }
  import('./intro/index.js').then(({mountIntro})=>{
    if(!stage.isConnected)return;
    stopWaiting();
    mountIntro(stage,{lang,autoEnter:true,onEnter:finish});
  }).catch(e=>{
    if(!stage.isConnected)return;
    stopWaiting();
    console.warn('opening scene unavailable',e);
    stage.remove();
    showTitleScreen(lang,start);
  });
}

export function showTitleScreen(lang:Lang,start:()=>void){
  if(!titleEligible(location.hash,location.search)){start();return;}
  const app=document.getElementById('app');
  if(!app){start();return;}
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches){enterMenu(start);return;}
  const play=copy[lang];
  const stage=document.createElement('main');
  stage.className='sh-title';
  stage.lang=lang;
  stage.innerHTML=`
    <div class="sh-title-art" aria-hidden="true">
      <video muted playsinline disablepictureinpicture disableremoteplayback preload="auto" tabindex="-1"></video>
    </div>
    <h1><span>${gameName(lang)}</span>${mark}<i aria-hidden="true"></i></h1>
    <button type="button" id="sh-title-play" hidden><span>${play}</span></button>`;
  const video=stage.querySelector('video')!;
  const resume=stage.querySelector<HTMLButtonElement>('#sh-title-play')!;
  app.appendChild(stage);
  let ready=false, watchdog=0, lastTime=0;
  const revealAt=()=>Number.isFinite(video.duration)?Math.max(0,video.duration-titleLead):Infinity;
  const reveal=()=>stage.classList.add('revealed');
  function complete(){
    if(ready)return;
    ready=true;
    window.clearTimeout(watchdog);
    motion.removeEventListener('change',complete);
    video.pause();
    video.removeAttribute('src');
    video.load();
    stage.remove();
    enterMenu(start);
  }
  motion.addEventListener('change',complete);
  const sources:string[]=[];
  if(video.canPlayType('video/mp4; codecs="avc1.64001f"')) sources.push(new URL('./dawn.mp4',import.meta.url).href);
  if(video.canPlayType('video/webm; codecs="vp9"')) sources.push(new URL('./dawn.webm',import.meta.url).href);
  function watch(){
    window.clearTimeout(watchdog);
    watchdog=window.setTimeout(complete,20000);
  }
  function promptPlay(){
    if(ready||video.ended)return;
    // Keep the deadline active while a browser waits for a gesture.
    resume.hidden=false;
    resume.focus({preventScroll:true});
  }
  function run(fromTap=false){
    if(ready)return;
    resume.hidden=true;
    watch();
    const src=video.src;
    void video.play().catch(err=>{
      if(ready||src!==video.src)return;
      if(err.name==='NotAllowedError'||err.name==='AbortError'){
        if(fromTap)complete();
        else promptPlay();
      }
      // Media errors are handled once by the video error event.
    });
  }
  function load(){
    if(ready)return;
    const src=sources.shift();
    if(!src){complete();return;}
    lastTime=0;
    stage.classList.remove('revealed','playing');
    video.muted=true;
    video.src=src;
    run();
  }
  // Some mobile browsers still require a gesture even when muted.
  resume.addEventListener('click',()=>run(true));
  video.addEventListener('playing',()=>{
    if(ready)return;
    stage.classList.add('playing');
    // Use the film clock for the title hit, even on a slow connection.
    if('requestVideoFrameCallback' in video){
      const frame:VideoFrameRequestCallback=(_,data)=>{
        if(ready||video.paused||video.ended)return;
        if(data.mediaTime>=revealAt()-.001)reveal();
        else video.requestVideoFrameCallback(frame);
      };
      video.requestVideoFrameCallback(frame);
    }
    resume.hidden=true;
  });
  video.addEventListener('timeupdate',()=>{
    if(ready)return;
    if(video.currentTime>lastTime){lastTime=video.currentTime;watch();}
    if(video.currentTime>=revealAt())reveal();
  });
  video.addEventListener('pause',promptPlay);
  video.addEventListener('error',load);
  video.addEventListener('ended',complete);
  load();
}
