// Original fictional practice-yard diagrams. This module owns UI only: no game state,
// saves, collisions or input sampling. Coordinates are local metres: Three.js Y-up, +Z inward.
export type BuildingMapId='workshop'|'supply'|'inspection';
type Lang='zh'|'en'|'ja';
type Lines=Readonly<Record<Lang,string>>;
const tr=(zh:string,en:string,ja:string):Lines=>({zh,en,ja});
export type FloorPoint=readonly [number,number];
export interface BuildingCard {
  id:BuildingMapId; number:string; title:Lines; job:Lines; place:Lines; color:string;
  center:FloorPoint; goal:FloorPoint;
}
export const MAP_CARDS:readonly BuildingCard[]=[
  {id:'workshop',number:'01',title:tr('维修车间','Workshop','整備工場'),job:tr('把工具箱送到地面标记处。','Deliver the tool case to the floor marker.','工具箱を床の目印に届けよう。'),place:tr('工具交接点','Tool handoff','工具受渡し'),color:'#90dcc6',center:[40,28],goal:[-4,4]},
  {id:'supply',number:'02',title:tr('补给库','Supply depot','資材倉庫'),job:tr('到收货标记处核对箱号。','Check the crate number at the receiving marker.','入荷マークで箱番号を確かめよう。'),place:tr('收货核对点','Receiving','入荷確認'),color:'#f5c577',center:[68,28],goal:[5,3]},
  {id:'inspection',number:'03',title:tr('检修棚','Inspection shed','点検小屋'),job:tr('在停车标记处完成例行签到。','Check in at the marked inspection stop.','停止マークで点検受付をしよう。'),place:tr('检修签到点','Check-in','点検受付'),color:'#adc8ff',center:[96,28],goal:[0,5]}
];
const words={
  deck:tr('场务任务图','Yard assignment maps','構内作業マップ'),
  close:tr('返回游戏','Back to game','ゲームに戻る'),
  task:tr('本楼任务','Assignment','この建物の作業'),
  entry:tr('入口','Entrance','入口'),goal:tr('任务点','Objective','作業地点'),
  level:tr('地面层','Ground floor','地上階'),
  schematic:tr('练习区平面示意','Practice floor diagram','練習場の略図'),
  cards:tr('建筑','Building','建物'), current:tr('查看中','Viewing','表示中')
};
const toLang=(s:string):Lang=>s.toLowerCase().startsWith('ja')?'ja':s.toLowerCase().startsWith('zh')?'zh':'en';
export function localToDrawing([x,z]:FloorPoint):[number,number]{return [174-8.4*x,123-8.4*z];}
export function toWorldGoal(id:BuildingMapId):[number,number]{const c=MAP_CARDS.find(x=>x.id===id)!;return [c.center[0]+c.goal[0],c.center[1]+c.goal[1]];}
const icon=(i:number)=>{
  const line=['<rect x="1" y="6" width="18" height="12" rx="2"/><path d="M6 6V3h8v3M1 11h18M9 10v3h2v-3"/>','<path d="m1 6 9-4 9 4v10l-9 4-9-4z M1 6l9 4 9-4 M10 10v10 M5.5 4l9 4"/>','<rect x="3" y="3" width="14" height="16" rx="2"/><rect x="7" y="1" width="6" height="4" rx="1"/><path d="m6 12 3 3 5-6"/>'][i];return '<g stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">'+line+'</g>';
};
// Visible furnishings drawn at their actual local positions in districtInterior.ts. No invented
// rooms or collision hints. Our map reads with approach direction at top: +Z up, -X right.
function fixtures(id:BuildingMapId){
 const features:string[]=[];
 function rect(x:number,z:number,w:number,d:number,kind:string,fill:string,stroke='#b5c4bf'){
  const [px,py]=localToDrawing([x,z]);features.push('<rect data-fixture="'+kind+'" x="'+(px-w*4.2).toFixed(2)+'" y="'+(py-d*4.2).toFixed(2)+'" width="'+(w*8.4).toFixed(2)+'" height="'+(d*8.4).toFixed(2)+'" rx=".7" fill="'+fill+'" stroke="'+stroke+'" stroke-width=".65"/>');
 }
 for(const side of [-1,1]){
  if(id==='workshop'){
   for(const z of [-5.95,.15]){rect(side*8.20,z,1.72,4.64,'bench','#a58a67');rect(side*8.12,z,1.10,3.83,'inset','#586b68');}
   rect(side*8.05,5.68,1.47,2.18,'reel','#995f48');for(const d of [-.53,-.18,.18,.53])rect(side*(8.05+d),5.68,.07,1.53,'reel-band','#d4b990');
  }else if(id==='supply'){
   for(const z of [-4.55,4.47]){rect(side*8.22,z,1.73,6.28,'rack','#718881');for(const dz of [-2.1,-.06,1.98])rect(side*8.13,z+dz,1.06,1.49,'box','#bca888');}
  }else{
   const z=side<0?2.12:-.62;rect(side*8.21,z,2.40,4.28,'booth','#769da6');rect(side*8.81,z,.19,2.62,'screen','#283e44');
   for(const p of [-7.65,6.78])rect(side*7.98,p,.96,1.44,'gauge','#ddcfaa');
  }
 }
 return '<g aria-hidden="true">'+features.join('')+'</g>';
}
let sequence=0;
export function renderFloorDiagram(id:BuildingMapId,locale='zh-CN',ns='bmap'):string{
  const c=MAP_CARDS.find(v=>v.id===id);if(!c)throw Error('Unknown yard building');
  // Namespace can be supplied by embedders. Never interpolate arbitrary markup/attributes.
  ns=ns.replace(/[^a-zA-Z0-9_-]/g,'').slice(0,48)||'bmap';
  const l=toLang(locale),i=MAP_CARDS.indexOf(c),[gx,gy]=localToDrawing(c.goal);
  const [west,north]=localToDrawing([10,11]), [east,south]=localToDrawing([-10,-11]),[wl]=localToDrawing([6,-11]),[wr]=localToDrawing([-6,-11]);
  const ticks=Array.from({length:8},(_,j)=>'<path d="M'+(96+j*22)+' 21v3"/>').join('');
  return `<svg class="bmap-drawing" role="img" aria-labelledby="${ns}-title ${ns}-desc" viewBox="0 0 348 270" xmlns="http://www.w3.org/2000/svg">
   <title id="${ns}-title">${c.title[l]} · ${words.schematic[l]}</title><desc id="${ns}-desc">${words.entry[l]} → ${c.place[l]}. ${c.job[l]}</desc>
   <defs><pattern id="${ns}-grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0V14" fill="none" stroke="#456267" stroke-opacity=".42" stroke-width=".65"/></pattern></defs>
   <rect width="348" height="270" rx="4" fill="#14292f"/><rect width="348" height="270" rx="4" fill="url(#${ns}-grid)"/>
   <g fill="none" stroke="#648488" opacity=".6"><path d="M8 20V8h13M327 8h13v12M8 250v12h13M327 262h13v-12"/>${ticks}</g>
   <g fill="#b7d0cd" font-family="system-ui,sans-serif" font-size="9.5" letter-spacing="1"><text x="17" y="35">F1</text><text x="330" y="35" text-anchor="end">SH/${c.number}</text></g>
   <rect x="${west}" y="${north}" width="${east-west}" height="${south-north}" fill="#374d50" fill-opacity=".85"/>
   ${fixtures(id)}
   <path d="M${wl} ${south}H${west}V${north}H${east}V${south}H${wr}" fill="none" stroke="#d5e3d8" stroke-width="5" stroke-linejoin="round"/>
   <path d="M${wl} ${south}H${wr}" stroke="#79d9d5" stroke-width="2" stroke-dasharray="4 5"/>
   <path d="M174 233v-10m-4 4 4-5 4 5" stroke="#9ce7df" fill="none" stroke-width="2"/>
   <circle cx="${gx}" cy="${gy}" r="19.2" fill="none" stroke="${c.color}" stroke-opacity=".7" stroke-width="1.2"/>
   <rect x="${gx-15}" y="${gy-15}" width="30" height="30" rx="6" fill="#16282c" stroke="${c.color}" stroke-width="2"/><g transform="translate(${gx-9},${gy-9}) scale(.90)" color="${c.color}">${icon(i)}</g>
   <text x="${gx}" y="${gy+32}" text-anchor="middle" fill="#f7f5e8" font-family="system-ui,sans-serif" font-size="12" font-weight="600">${c.place[l]}</text>
   <text x="174" y="249" text-anchor="middle" fill="#a5e5db" font-family="system-ui,sans-serif" font-size="11">${words.entry[l]}</text>
   <path d="M20 239v4h42v-4" stroke="#bdd0cb" fill="none"/><text x="20" y="255" fill="#b1c3bf" font-family="system-ui,sans-serif" font-size="9">5 m</text></svg>`;
}
const css=`
.bmap-overlay[hidden]{display:none!important}.bmap-overlay,.bmap-overlay *{box-sizing:border-box}.bmap-overlay{position:fixed;inset:0;z-index:180;background:#020a0dba;display:grid;place-items:center;padding:max(8px,env(safe-area-inset-top)) max(8px,env(safe-area-inset-right)) max(8px,env(safe-area-inset-bottom)) max(8px,env(safe-area-inset-left));font:14px/1.4 system-ui,sans-serif;color:#f4f6ec;pointer-events:auto;overflow:auto;touch-action:pan-y;overscroll-behavior:contain}
.bmap-panel{max-height:100%;overflow:auto;width:min(100%,470px);border:1px solid #516268;border-radius:12px;background:#132127;box-shadow:0 18px 72px #0009;padding:16px;text-align:left}.bmap-header{display:flex;align-items:center;justify-content:space-between;gap:8px}.bmap-kicker{margin:0;color:#9fb7b7;font-size:11px;letter-spacing:.12em}.bmap-close,.bmap-tabs button{font:inherit;cursor:pointer;border:1px solid #42565d;color:#e4ede8;background:#1c3037;min-height:44px;border-radius:5px;box-shadow:none}.bmap-close{padding:0 11px}.bmap-tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px;margin:13px 0}.bmap-tabs button{min-width:0;padding:4px 3px;display:grid;justify-items:center;align-content:center;font-weight:600;line-height:1.2}.bmap-tabs small{color:#adc2bc;font-size:10px;letter-spacing:.11em}.bmap-tabs button[aria-selected=true]{color:#fff;border-color:var(--bmap-accent);box-shadow:inset 0 -3px var(--bmap-accent);background:#273a3c}.bmap-overlay button:focus-visible{outline:3px solid #fff;outline-offset:1px}.bmap-heading{display:flex;gap:10px;align-items:baseline;justify-content:space-between}.bmap-heading h2{margin:2px 0 9px;font-size:clamp(20px,4vw,27px);letter-spacing:.02em;color:#fcf7e6}.bmap-heading span{white-space:nowrap;color:#9cb6b5;font-size:12px}.bmap-drawing{display:block;width:100%;height:auto;border:1px solid #3e5559;border-radius:5px}.bmap-task{margin:10px 0 0;padding:8px 12px;border-left:3px solid var(--bmap-accent);background:#1c3035}.bmap-task small{font-size:11px;color:var(--bmap-accent)}.bmap-task p{margin:3px 0 0;color:#f5f1df;line-height:1.4}
@media(max-height:520px) and (min-width:560px){.bmap-panel{width:min(98%,780px);padding:8px 12px}.bmap-body{display:grid;grid-template-columns:1.4fr 1fr;gap:8px;align-items:center}.bmap-tabs{margin:5px 0}.bmap-drawing{max-height:calc(100dvh - 160px)}.bmap-task{margin:0}.bmap-heading h2{font-size:18px;margin:0 0 3px}}
`;
interface Options {container:HTMLElement; locale?:string|(()=>string); onClose?:()=>void}
export function createBuildingMapPanel({container,locale='zh-CN',onClose}:Options){
  const doc=container.ownerDocument, root=doc.createElement('div'), scope='sh-bmap-'+(++sequence);
  const lang=()=>toLang(typeof locale==='function'?locale():locale);
  root.className='bmap-overlay';root.hidden=true;root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-labelledby',scope+'-head');
  const style=doc.createElement('style');style.textContent=css;root.append(style);const panel=doc.createElement('section');panel.className='bmap-panel';root.append(panel);container.append(root);
  let idx=0,previous:HTMLElement|null=null,disposed=false;
  const currentTab=()=>panel.querySelector<HTMLButtonElement>('[aria-selected="true"]');
  const paint=()=>{const l=lang(),c=MAP_CARDS[idx];root.style.setProperty('--bmap-accent',c.color);root.lang=l==='zh'?'zh-CN':l;
    panel.innerHTML=`<div class="bmap-header"><span class="bmap-kicker">${words.deck[l]}</span><button type="button" class="bmap-close">${words.close[l]} ×</button></div>
    <div class="bmap-tabs" role="tablist" aria-label="${words.cards[l]}">${MAP_CARDS.map((v,j)=>`<button type="button" role="tab" id="${scope}-tab-${j}" aria-controls="${scope}-view" aria-selected="${j===idx}" tabindex="${j===idx?0:-1}" data-index="${j}"><small>${v.number}</small>${v.title[l]}</button>`).join('')}</div>
    <div role="tabpanel" id="${scope}-view" aria-labelledby="${scope}-tab-${idx}"><div class="bmap-heading"><h2 id="${scope}-head">${c.title[l]}</h2><span>${words.level[l]} · 01</span></div>
    <div class="bmap-body">${renderFloorDiagram(c.id,l,scope+'-svg')}<div class="bmap-task"><small>${c.number} / ${words.task[l]}</small><p>${c.job[l]}</p></div></div></div>`;
  };
  function open(id:BuildingMapId=MAP_CARDS[0].id){if(disposed)return;const n=MAP_CARDS.findIndex(v=>v.id===id);if(n<0)return;if(root.hidden)previous=doc.activeElement instanceof HTMLElement?doc.activeElement:null;idx=n;root.hidden=false;paint();currentTab()?.focus({preventScroll:true});}
  function close(){if(root.hidden)return;root.hidden=true;const restore=previous;previous=null;if(restore?.isConnected)restore.focus({preventScroll:true});onClose?.();}
  function select(n:number){idx=(n+MAP_CARDS.length)%MAP_CARDS.length;paint();currentTab()?.focus({preventScroll:true});}
  root.addEventListener('click',e=>{e.stopPropagation();const t=e.target as Element;if(t===root||t.closest('.bmap-close'))close();else{const tab=t.closest<HTMLElement>('[data-index]');if(tab)select(Number(tab.dataset.index));}});
  root.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape'){e.preventDefault();close();return;}if(e.key==='Tab'){e.preventDefault();const x=currentTab(),y=panel.querySelector<HTMLElement>('.bmap-close');(doc.activeElement===x?y:x)?.focus();return;}
   if(!(e.target as Element).closest('[role="tab"]'))return;
   const n=e.key==='ArrowRight'?idx+1:e.key==='ArrowLeft'?idx-1:e.key==='Home'?0:e.key==='End'?MAP_CARDS.length-1:null;if(n!==null){e.preventDefault();select(n);}
  });root.addEventListener('keyup',e=>e.stopPropagation());
  return {open,close,get isOpen(){return !root.hidden;},destroy(){disposed=true;close();root.remove();}};
}
