/** Navigation for existing local modes. The picker never launches or changes a mission. */
import {getLang,type Lang} from './i18n';

const sections = ['all','duel','flight','walk'] as const;
type Section = typeof sections[number];
const storageKey='steel.missions.shelf.v1';
export const categories:Readonly<Record<string,Exclude<Section,'all'>>>={
 'b-air-duel':'duel','b-kursk':'duel','b-britain':'duel','b-iwojima':'duel','b-tide-air':'flight','b-district-mission':'walk','b-tower-mission':'walk','b-showcase':'walk',
 'b-metro-port':'walk','b-pacific-landing':'flight','b-two-islands':'flight','b-desert-roadcut':'walk','b-rotor-mission':'flight'
};
const copy:Record<Lang,{label:string;titles:readonly string[];notes:readonly string[]}> = {
 'zh-CN':{label:'按玩法找任务',titles:['全部','对打 AI','飞行活动','地面探索'],notes:['所有任务都能单人离线启动。','和电脑对手打正式空战，不是穿环练习。','这里有飞行挑战、着陆练习和双岛巡航。','步行、驾车或登上观景点，看港城和荒漠。']},
 en:{label:'Find a mission by activity',titles:['All','Vs CPU','Flight activities','On the ground'],notes:['Every mission here starts offline with one player.','A full air match against computer opponents, not a gate race.','Air challenges, landing practice and the two-island coast.','Walk, drive or visit viewpoints in the port and desert.']},
 ja:{label:'遊び方から任務を探す',titles:['すべて','対CPU戦','飛行アクティビティ','地上探索'],notes:['すべて一人でオフラインから始められます。','ゲート競走ではなく、CPU相手の空戦です。','飛行チャレンジ、着陸練習、二島の周遊。','港や砂漠を歩いたり、乗り物や展望所から眺めたりできます。']}
};
const remembered=():Section=>{try{const f=sessionStorage.getItem(storageKey);return sections.find(v=>v===f)??'all';}catch{return 'all';}};
export function shelfMarkup(){
 const w=copy[getLang()];
 return '<div class="mission-shelf" id="mission-shelf" role="group" aria-label="'+w.label+'">'+sections.map((k,i)=>{
  const count=Object.values(categories).filter(v=>k==='all'||v===k).length;
  return '<button type="button" id="shelf-'+k+'" data-shelf="'+k+'" aria-controls="mission-cards" aria-pressed="false">'+w.titles[i]+' <small>'+count+'</small></button>';
 }).join('')+'</div><p id="shelf-summary" class="mission-shelf-summary" aria-live="polite" aria-atomic="true"></p>';
}
/** Unknown future cards stay discoverable under All. A deep link may return to a card
 * outside the saved category: show it without overwriting that session preference. */
export function bindShelf(root:HTMLElement|undefined,returned?:string){
 const bar=root?.querySelector<HTMLElement>('#mission-shelf');if(!bar)return;
 const buttons=Array.from(bar.querySelectorAll<HTMLButtonElement>('button[data-shelf]'));
 const cards=Array.from(root!.querySelectorAll<HTMLButtonElement>('#mission-cards > button'));
 if(!buttons.length||!cards.length)return;
 const summary=root!.querySelector<HTMLElement>('#shelf-summary'), w=copy[getLang()];
 const apply=(section:Section,save=false)=>{
  for(const b of buttons)b.setAttribute('aria-pressed',String(b.dataset.shelf===section));
  for(const card of cards) card.hidden=section!=='all'&&categories[card.id]!==section;
  if(summary)summary.textContent=w.notes[sections.indexOf(section)];
  if(save){try{sessionStorage.setItem(storageKey,section);}catch{/* private or portable storage */}}
 };
 for(const [i,b] of buttons.entries()){
  b.addEventListener('click',()=>apply(sections[i],true));
  b.addEventListener('keydown',e=>{
   const k=e.key;if(e.altKey||e.ctrlKey||e.metaKey||!['Home','End','ArrowLeft','ArrowRight'].includes(k))return;
   const j=k==='Home'?0:k==='End'?sections.length-1:(i+(k==='ArrowLeft'?3:1))%sections.length;
   e.preventDefault();buttons[j].focus();apply(sections[j],true);
  });
 }
 const prev=remembered(), section=returned&&prev!=='all'&&categories[returned]!==prev?'all':prev;
 apply(section);
 const focus=cards.find(c=>!c.hidden&&c.id===returned)??cards.find(c=>!c.hidden);
 focus?.focus({preventScroll:true});
}
