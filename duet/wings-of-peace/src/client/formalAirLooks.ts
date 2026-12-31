// Offline-only presentation roster. These shapes reuse the same existing arcade flight slot.
// No flight, opponent, network or simulation definitions are registered here.
import {AIRCRAFT,type VehicleDef} from '../shared/vehicles';
import {studies} from './restoredJets';
import {localAircraft} from './flightRoster';
import {getLang} from './i18n';
import {glbName,glbProps} from './render/glbCatalog';
import {heritage,heritageJet} from './heritageCatalog';
import {heavyAir,museumHeavy} from './heavyCatalog';
export const FORMAL_BASE='f16c';
export const extraAirLooks=['j35','f16a','f16b','f16d','f15a','f15c','f15e','su27','su27ub','su30sm','su33','j11b','j15','meteorf8','mirage3c','t4','h6k','tu22m','b1b','b2','b21','h6n','mig29','mig21','su25','a10','av8b','tornado','f117','f5e','viggen','kf21','mig15','mig17','mig19','mig23','mig25','mig27','su7','su9','su15','su17','su24','yak38','tu128','mig144','su47','f86','f100','f101','f102','f104','f105','f106','f111','f8','a4','a6','a7','yf12','yf23','f20','j10a','tejas','f35c','b52h','xb70',...Object.keys(glbProps),...studies.map(a=>a.id)] as const;
const available=new Set<string>(extraAirLooks);
export const extraLook=(id:unknown):string=>typeof id==='string'&&available.has(id)?id:'';
export const formalAirframes:VehicleDef[]=[...AIRCRAFT,...extraAirLooks.map(id=>localAircraft[id])];
export const lookWords=()=>({
  'zh-CN':{extra:'独立机身 · 通用操控',note:'可在本场手动驾驶。新增机型各有机身模型，共用街机操控和对局规则。',count:'架可选飞机'},
  en:{extra:'Distinct airframe · Arcade handling',note:'Fly this airframe yourself. Added models share the standard arcade handling and match rules.',count:'playable aircraft'},
  ja:{extra:'専用機体モデル・共通操作',note:'この機体は自分で操縦できます。追加機の操縦と対戦ルールは共通です。',count:'機から選択'}
})[getLang()];
export function lookName(id:string):string{
  const lang=getLang()==='zh-CN'?'zh':getLang()==='ja'?'ja':'en';
  const glb=glbName(id,lang);if(glb)return glb;
  const jet=studies.find(a=>a.id===id);if(jet)return lang==="zh"?jet.nameZh||jet.name:jet.name;
  return heritageJet(id)?heritage[id][lang]:museumHeavy(id)?heavyAir[id][lang]:lang==='zh'?({j35:'歼-35',j15:'歼-15',j11b:'歼-11B',su27:'苏-27S',su27ub:'苏-27UB',su30sm:'苏-30SM',su33:'苏-33',mig29:'米格-29',mig21:'米格-21bis',su25:'苏-25',a10:'A-10C',av8b:'AV-8B 鹞II',tornado:'狂风 IDS',f117:'F-117A 夜鹰',f5e:'F-5E 虎II',viggen:'萨博 AJ 37 雷式',kf21:'KF-21 猎鹰',mig15:'米格-15bis',mig17:'米格-17F',mig19:'米格-19S',mig23:'米格-23ML',mig25:'米格-25PD',mig27:'米格-27K',su7:'苏-7BKL',su9:'苏-9',su15:'苏-15TM',su17:'苏-17M4',su24:'苏-24M',yak38:'雅克-38',tu128:'图-128',mig144:'米格 1.44',su47:'苏-47 金雕',f86:'F-86F 佩刀',f100:'F-100D 超级佩刀',f101:'F-101B 巫毒',f102:'F-102A 三角剑',f104:'F-104G 星式',f105:'F-105D 雷公',f106:'F-106A 三角标枪',f111:'F-111F 土豚',f8:'F-8E 十字军',a4:'A-4E 天鹰',a6:'A-6E 入侵者',a7:'A-7E 海盗II',yf12:'YF-12A',yf23:'YF-23 黑寡妇II',f20:'F-20 虎鲨'} as Record<string,string>)[id]??localAircraft[id]?.name??id:localAircraft[id]?.name??id;
}
let session:string|undefined;
const key='steel-horizon.offline-air.appearance.1';
export function readLook(){
 if(session!==undefined)return session;
 try{return session=extraLook(localStorage.getItem(key));}catch{return session='';}
}
export function saveLook(id:string){
 session=extraLook(id);
 try{if(session)localStorage.setItem(key,session);else localStorage.removeItem(key);}catch{/* private mode: keep the session choice */}
}
export function renderLook(chosen:string|undefined,local:boolean,mode:string,own:boolean,vid:string):string{
 return local&&mode==='air'&&own&&vid===FORMAL_BASE?extraLook(chosen)||vid:vid;
}
