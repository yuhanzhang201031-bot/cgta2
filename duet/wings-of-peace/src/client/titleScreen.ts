import type { Lang } from './i18n';
import { BRAND_CAPS, gameName } from './brand';

// the title itself comes from brand.ts (gameName, BRAND_CAPS); only the button words live here
const copy={
  'zh-CN':['进入主菜单','轻触屏幕开始'],
  en:['Enter main menu','Tap to start'],
  ja:['メインメニューへ','タップして開始']
} as const;
const duration=7.5, revealAt=5.2;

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

// The opening is the live 3D formation (intro/, credits in intro/SOURCES.md). ?title=film plays the earlier harbour
// film, which also stands in if the 3D code cannot be fetched.
export function showOpening(lang:Lang,start:()=>void){
  const app=document.getElementById('app');
  if(!app||!titleEligible(location.hash,location.search)){start();return;}
  if(new URLSearchParams(location.search).get('title')==='film'){showTitleScreen(lang,start);return;}
  const stage=document.createElement('main');
  stage.className='sh-opening';
  stage.style.cssText='position:fixed;inset:0;z-index:97;background:#0b1118';
  app.appendChild(stage);
  import('./intro/index.js').then(({mountIntro})=>{
    mountIntro(stage,{lang,onEnter(){
      stage.remove();
      start();
      const next=[document.querySelector<HTMLElement>('#b-missions'),document.querySelector<HTMLElement>('.dock-app button')].find(n=>n?.getClientRects().length);
      next?.focus({preventScroll:true});
    }});
  }).catch(e=>{console.warn('opening scene unavailable',e);stage.remove();showTitleScreen(lang,start);});
}

export function showTitleScreen(lang:Lang,start:()=>void){
  if(!titleEligible(location.hash,location.search)){start();return;}
  const app=document.getElementById('app');
  if(!app){start();return;}
  const [enter,play]=copy[lang];
  const stage=document.createElement('main');
  stage.className='sh-title';
  stage.lang=lang;
  stage.innerHTML=`
    <div class="sh-title-art" aria-hidden="true">
      <video playsinline disablepictureinpicture disableremoteplayback preload="auto" tabindex="-1"></video>
      <i class="sh-title-bar"></i><i class="sh-title-bar"></i>
    </div>
    <h1><span>${gameName(lang)}</span>${mark}<i aria-hidden="true"></i></h1>
    <button type="button" id="sh-title-play" hidden><span>${play}</span></button>
    <button type="button" id="sh-title-enter" hidden disabled>${enter}<span aria-hidden="true">⟶</span></button>`;
  const video=stage.querySelector('video')!;
  const entry=stage.querySelector<HTMLButtonElement>('#sh-title-enter')!;
  const resume=stage.querySelector<HTMLButtonElement>('#sh-title-play')!;
  app.appendChild(stage);
  let ready=false, still=false, watchdog=0;
  const reveal=()=>stage.classList.add('revealed');
  function complete(){
    if(ready)return;
    ready=true;
    window.clearTimeout(watchdog);
    reveal();
    stage.classList.add('complete');
    resume.hidden=true;
    entry.disabled=entry.hidden=false;
    entry.focus({preventScroll:true});
  }
  entry.addEventListener('click',()=>{
    if(!ready||!stage.isConnected)return;
    stage.remove();
    start();
    const next=[document.querySelector<HTMLElement>('#b-missions'),document.querySelector<HTMLElement>('.dock-app button')].find(n=>n?.getClientRects().length);
    next?.focus({preventScroll:true});
  });
  // If neither codec can play, give the still artwork the same remaining screen time.
  function fallback(){
    if(still||ready)return;
    still=true;
    window.clearTimeout(watchdog);
    const elapsed=Math.min(video.currentTime||0,revealAt);
    video.pause();
    resume.hidden=true;
    stage.classList.remove('playing');
    stage.classList.add('still');
    window.setTimeout(reveal,(revealAt-elapsed)*1000);
    window.setTimeout(complete,(duration-elapsed)*1000);
  }
  const sources:string[]=[];
  if(video.canPlayType('video/mp4; codecs="avc1.64001f"')) sources.push(new URL('./dawn.mp4',import.meta.url).href);
  if(video.canPlayType('video/webm; codecs="vp9, opus"')) sources.push(new URL('./dawn.webm',import.meta.url).href);
  function watch(){
    window.clearTimeout(watchdog);
    if(!still&&!ready&&resume.hidden)watchdog=window.setTimeout(fallback,20000);
  }
  function promptPlay(){
    if(still||ready||video.ended)return;
    window.clearTimeout(watchdog);
    resume.hidden=false;
    resume.focus({preventScroll:true});
  }
  function run(fromTap=false){
    if(still||ready)return;
    resume.hidden=true;
    watch();
    const src=video.src;
    void video.play().catch(err=>{
      if(ready||still||src!==video.src)return;
      if(err.name==='NotAllowedError'&&fromTap){
        // A restrictive embedded view can reject even an explicit gesture.
        // Keep entry reachable without skipping the film.
        video.muted=true;
        void video.play().catch(()=>{if(src===video.src)fallback();});
      }else if(err.name==='NotAllowedError'||err.name==='AbortError')promptPlay();
      // Media errors are handled once by the video error event.
    });
  }
  function load(){
    if(ready||still)return;
    const src=sources.shift();
    if(!src){fallback();return;}
    video.muted=false;
    video.src=src;
    run();
  }
  // A trusted tap starts the same film with its embedded score on restricted browsers.
  resume.addEventListener('click',()=>run(true));
  video.addEventListener('playing',()=>{
    if(still||ready)return;
    stage.classList.add('playing');
    // Use the film clock for the title hit, even on a slow connection.
    if('requestVideoFrameCallback' in video){
      const frame:VideoFrameRequestCallback=(_,data)=>{
        if(ready||still||video.paused||video.ended)return;
        if(data.mediaTime>=revealAt-.001)reveal();
        else video.requestVideoFrameCallback(frame);
      };
      video.requestVideoFrameCallback(frame);
    }
    resume.hidden=true;

    watch();
  });
  video.addEventListener('timeupdate',()=>{
    if(ready||still)return;
    watch();
    if(video.currentTime>=revealAt)reveal();
  });
  video.addEventListener('pause',promptPlay);
  video.addEventListener('error',load);
  video.addEventListener('ended',()=>{if(!still)complete();});
  load();
}
