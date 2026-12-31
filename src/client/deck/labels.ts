import {getLang} from '../i18n';
import {names,role,selection,summarize,type Card,type Label,type Layout} from './catalog';
export const text=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
export const tr=(a:Label)=>text(...a);
export const deckName=()=>text('导弹配装','Missile deck','ミサイル編成');
export const html=(s:string)=>String(s).replace(/[&<>"']/g,k=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[k]!));
export const rank=(n:number)=>String(n).padStart(2,'0');
export const cardLabel=(c:Card)=>tr(c.flag.label)+' · '+tr(c.title);
export const stat=(c:Card)=>`${c.side==='surf'?'+':'−'}${c.power}%`;
export function fitLabel(l:Layout,ids:string[]){
 const p=selection(l,ids);return p? (p==="job"?"★ "+tr(l.job.label):tr(names[p])):text('自选','Custom','カスタム');
}
export function summary(l:Layout,ids:string[]){
 const s=summarize(l,ids);
 return `${fitLabel(l,ids)}   ·   ${tr(role.surf)} ${s.surf}  /  ${tr(role.sky)} ${s.sky}`;
}
