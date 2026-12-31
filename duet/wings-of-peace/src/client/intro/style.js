export const styles = `
:host { all:initial; display:block; color-scheme:dark; }
* { box-sizing:border-box }
[hidden] { display:none !important }
.intro {
  --orange:#ff923c; --gutter:6.1cqw;
  --edge:max(4.4cqh,15px);
  position:relative; width:100%; height:100%; color:#fff;
  container-type:size; overflow:hidden; outline:none; user-select:none;
  font-family:"Microsoft YaHei UI","Microsoft YaHei","PingFang SC",Arial,sans-serif;
  background:linear-gradient(#092245,#496480 57%,#10294a);
  transition:opacity .42s; -webkit-tap-highlight-color:transparent;
}
.poster,canvas,.hud,.shade { position:absolute;inset:0;width:100%;height:100%;display:block }
.poster { background:center / cover no-repeat }
@container (min-aspect-ratio:1.12) { .poster {background-position:78% center} }
.shade {
  background:linear-gradient(0deg,rgba(3,14,31,.97),rgba(4,20,42,.69) 13%,transparent 34%),
    radial-gradient(ellipse 54% 47% at 11% 51%,rgba(3,22,51,.66),transparent 72%),
    linear-gradient(90deg,rgba(1,20,47,.38),transparent 52%),
    linear-gradient(180deg,rgba(1,14,35,.56),transparent 23%);
  pointer-events:none;
}
.hud { transition:opacity .32s }
.exiting .hud { opacity:0;pointer-events:none }
.intro.fade {opacity:0}
header,.bottom { position:absolute;left:max(var(--gutter),env(safe-area-inset-left));right:max(var(--gutter),env(safe-area-inset-right)) }
header { top:max(var(--edge),env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:center }
.brand,.controls,.control,.message,.status,.subtitle,.start,footer,.telemetry {display:flex;align-items:center}
.brand {gap:clamp(9px,1cqw,21px)}
.brand svg {width:clamp(62px,5.85cqw,106px)}
.brand i {font:normal clamp(27px,2.36cqw,50px)/1 A5Numbers,Impact,sans-serif;letter-spacing:.03em}
.bearing { position:absolute; width:32cqw;left:50%;top:54%;transform:translate(-50%,-50%);height:48px;
  mask-image:linear-gradient(90deg,transparent,#000 26%,#000 74%,transparent);opacity:.85 }
.bearing:after {content:"";position:absolute;left:50%;bottom:4px;transform:translateX(-50%);
  border:5px solid transparent;border-bottom:7px solid var(--orange)}
.bearing div {display:flex;position:absolute;left:50%;top:2px;width:174%;transform:translateX(-50%)}
.bearing b {flex:1;position:relative;text-align:center;font:normal clamp(12px,.95cqw,17px)/1 A5Labels,sans-serif;letter-spacing:.12em;}
.bearing b:after {content:"";position:absolute;top:calc(100% + 6px);left:50%;width:100%;height:5px;
  background:repeating-linear-gradient(90deg,#fff9 0 1px,transparent 1px 20%)}
.bearing b:before {content:"";position:absolute;top:calc(100% + 6px);left:50%;width:1px;height:9px;background:white}
button { border:0;outline-offset:5px;cursor:pointer;background:none;color:inherit;font-family:inherit;touch-action:manipulation;margin:0 }
button:focus-visible {outline:2px solid white}
.controls {gap:clamp(12px,1.5cqw,30px)}
.control {min-height:42px;padding:0;gap:.62em;letter-spacing:.09em;font-size:clamp(13px,1cqw,19px);font-weight:600;
 transition:color .2s; text-shadow:0 1px 5px #062346}
.control:hover {color:#ffc078}
.control svg {width:1.3em;height:1.3em}
.pause {padding:0 4px;position:relative;justify-content:center;width:40px}
.pause:after {content:"";display:block;height:15px;width:1px;background:#fff5;position:absolute;left:calc(100% + .46cqw)}

.identity { position:absolute;left:var(--gutter);top:50%;width:min(35.4cqw,78cqh);transform:translateY(-50%);
 transition:top .5s, opacity .64s, translate .74s cubic-bezier(.16,1,.3,1); }
h1 {margin:0}
.wordmark {width:100%;display:block;transform:skewX(-6deg) scaleY(.9);}
.subtitle {margin:1.35cqh 0 0;gap:4.7%;text-shadow:0 1px 10px #001632}
.subtitle strong {font:normal min(1.37cqw,3cqh)/1 A5Labels,Arial,sans-serif;letter-spacing:.46em;white-space:nowrap;
 margin-right:-.46em}
.subtitle span {flex:1;height:2px;background:var(--orange);transform:skewX(-21deg)}
.subtitle span:last-child {background:linear-gradient(90deg,var(--orange) 70%,transparent 70% 76%,var(--orange) 76% 83%,transparent 83% 89%,var(--orange) 89% 96%,transparent 96%)}
.actions {position:absolute;top:calc(100% + 5.6cqh);left:0;display:flex}
.start {position:relative;gap:2.6em;padding:.92em 1.74em .92em 2em;letter-spacing:.21em;font-weight:800;
 font-size:clamp(15px,min(1.34cqw,2.6cqh),26px);white-space:nowrap;color:#0b2138;
 background:linear-gradient(110deg,#ffaf4e,#ff8737 85%);clip-path:polygon(6% 0,100% 0,94% 100%,0 100%);
 transition:filter .2s,transform .22s;animation:appear .34s ease-out both}
.start:after {content:"";width:1px;height:57%;position:absolute;right:30%;background:#712b115e;transform:skewX(-14deg)}
.start svg {width:1.15em;height:1.15em;transition:transform .2s}
.start:hover {filter:brightness(1.15)}
.start:hover svg {transform:translateX(3px)}
.start:focus-visible {box-shadow:inset 0 0 0 4px white}
.start:active {transform:scale(.975)}
@keyframes appear {from{opacity:0;translate:-12px}to{opacity:1;translate:0}}
[data-state=ready] .identity,[data-state=error] .identity {top:45%}
.intro.waiting .identity {opacity:0;translate:-3.2cqw}
.bottom {bottom:max(4.4cqh,env(safe-area-inset-bottom),14px)}
.status,footer {justify-content:space-between}
.status {align-items:baseline;margin:0 0 clamp(15px,2.1cqh,30px)}
.message {gap:1em;font-size:clamp(14px,1.11cqw,21px);font-weight:600;letter-spacing:.12em;text-shadow:0 1px 4px #041930;max-width:78%}
.message span {white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.bars {position:relative;width:.32em;height:.89em;transform:skewX(-21deg);background:var(--orange);margin:0 1.13em 0 .2em;flex:none}
.bars:before,.bars:after {content:"";position:absolute;inset:0;background:inherit;left:.55em;width:100%;animation:pulse 1.2s ease-in-out infinite alternate}
.bars:after {left:1.1em;animation-delay:.42s}
@keyframes pulse {0% {opacity:.28}100%{opacity:1}}
.number {font:clamp(34px,3.36cqw,70px)/.9 A5Numbers,Impact,sans-serif;white-space:nowrap;letter-spacing:.01em}
.number b {font-weight:400}
.number em {font:inherit;color:var(--orange);font-size:.56em;margin-left:4px}
.track {position:relative;height:3px;background:#dbecff4d;isolation:isolate}
.track:before {content:"";position:absolute;top:0;left:0;width:100%;height:100%;
 background:repeating-linear-gradient(90deg,transparent 0 calc(5% - 1px),#00122aaa calc(5% - 1px) 5%);z-index:1}
.track svg {position:absolute;left:var(--progress);width:clamp(23px,2.27cqw,42px);top:50%;transform:translate(-60%,-50%);
 color:#fff6df;filter:drop-shadow(0 0 8px #ff953e);z-index:2}
.fill {position:absolute;inset:0 auto 0 0;width:var(--progress);background:linear-gradient(90deg,#ff7530,#ffb450 94%,#fff7bb)}
.fill:after {content:"";position:absolute;right:0;top:-1px;height:5px;width:min(100%,68px);background:linear-gradient(90deg,transparent,#fff1b2);filter:blur(3px)}
footer {margin-top:clamp(20px,3cqh,46px)}
.credit {font:400 clamp(12px,.97cqw,18px)/1.25 Arial,sans-serif;letter-spacing:.038em;color:#e4ecf8}
.telemetry {gap:.47em;font:clamp(12px,1cqw,17px)/1 A5Labels,Arial,sans-serif;letter-spacing:.1em;color:#c4d5e6}
.telemetry b {font-weight:400;min-width:2.21em;text-align:right;color:#fff}
.telemetry span {color:#91a7bc}
.telemetry i {display:inline-block;margin:0 .85em;width:1px;height:.93em;background:#fff6;transform:skewX(-16deg)}
[data-state=ready] .status,[data-state=ready] .track,[data-state=error] .number,[data-state=error] .track {display:none}
[data-state=ready] footer,[data-state=error] footer {border-top:1px solid #d1e5fd47;padding-top:clamp(15px,2.25cqh,32px)}
[data-state=hold] .pause:after {display:none}
.paused * {animation-play-state:paused!important}
@container (max-aspect-ratio: 1.12) {
  .shade {background:linear-gradient(180deg,#051630b0,rgba(4,22,53,.43) 26%,transparent 42%,transparent 65%,#03142bd4 87%,#04152bf5)}
 .bearing {display:none}
 .identity,[data-state=ready] .identity,[data-state=error] .identity {width:min(66cqw,42cqh);left:50%;top:21.5%;transform:translate(-50%,-50%)}
 .subtitle strong {font-size:min(2.65cqw,1.64cqh)}
 .actions {position:absolute;top:calc(50% + 54cqh);left:50%;transform:translate(-50%,-50%)}
 .message {max-width:70%}
 .status {align-items:center}
 .start {font-size:clamp(15px,2cqh,20px)}
}
@container (max-width:670px) {
 .brand {gap:7px}.brand svg {width:54px}.brand i {font-size:24px}
 .controls {gap:10px}.control {font-size:12px}
 .bearing,.telemetry {display:none}
 .credit {font-size:11px;letter-spacing:.02em}
 footer {justify-content:center;margin-top:22px}
 .bottom {bottom:max(3.3cqh,14px,env(safe-area-inset-bottom))}
 .number {font-size:31px}
 .message {font-size:13px;letter-spacing:.07em}
}
@container (max-height:520px) and (min-aspect-ratio:1.12) {
 .brand svg {width:55px}.brand i{font-size:24px}.bearing {display:none}
 header{top:max(2cqh,env(safe-area-inset-top))}
 .bottom {bottom:max(3cqh,env(safe-area-inset-bottom))}
 .message,.control{font-size:12px}.number{font-size:26px}.status{margin-bottom:10px}
 .telemetry,.credit {font-size:10px}footer{margin-top:12px}
 .track {height:2px}.track svg {width:19px}
 .start {font-size:13px;padding:.73em 1.7em;gap:1.8em}
 .actions {top:calc(100% + 4cqh)}
}
@media (prefers-reduced-motion:reduce) {
 .intro,.intro * {animation:none!important;transition:none!important}
}
`;
