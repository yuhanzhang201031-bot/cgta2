/** Display-only nameplates. A class title identifies a style, while the
 * accompanying photo credit identifies the individual ship in the photo.
 * The cards are fictional gaming choices, not a claim about either one. */
import {type VehicleDef} from '../../shared/vehicles';
import {t,td} from '../i18n';
import {PHOTOS} from '../render/photos';
import {text,tr} from './labels';
import {signature} from './jobs';
import type {Label} from './catalog';

const plates:Record<string,Label>={
 sh_tico:['提康德罗加级 · 73','Ticonderoga · 73','タイコンデロガ級 · 73'],
 type055:['055 型 · 南昌 101','Type 055 · Nanchang 101','055型 · 南昌 101'],
 sh_sejong:['世宗大王级 · 991','Sejong the Great · 991','世宗大王級 · 991'],
 sh_sachsen:['萨克森级 · 汉堡 F220','Sachsen · Hamburg F220','ザクセン級 · F220'],
 burke:['伯克级 · 马斯廷 89','Burke · Mustin 89','バーク級 · 89'],
 type45:['45 型 · 卫士 D36','Type 45 · Defender D36','45型 · D36'],
 atago:['爱宕级 · 177','Atago · 177','あたご型 · 177'],
 fremm:['法系 FREMM · D652','French FREMM · D652','仏 FREMM · D652'],
};
export function plate(v:VehicleDef){
 if(plates[v.id])return tr(plates[v.id]);
 return td(v.name);
}
/** The local preview supplies the chosen paint; in play the caller supplies
 * the active model skin. Never infer another player's appearance from our save. */
export function appearance(v:VehicleDef,skin?:string){
 if(v.id==='j20'&&skin==='carrier35')return t('skin.carrier35');
 return plate(v);
}
export function identity(v:VehicleDef){
 const p=PHOTOS[v.id];
 const ref=p?text('照片参照：','Photo: ','写真資料：')+p.title:
  v.unbuilt?text('未建成的设计 · 游戏演绎','Unbuilt · game interpretation','未成艦・ゲーム版'):text('原创外观','Original design','独自デザイン');
 const s=signature(v.id);
 const job=tr(s.job.label)+' · '+s.titles.map(tr).join(' / ');
 return ref+'　'+text('单机专属：','Solo: ','ソロ：')+job+'　'+text('配置为游戏虚构。','Fictional fit.','編成は架空です。');
}
export function sidebar(v:VehicleDef){
 return td(v.role)+' · '+tr(signature(v.id).job.label);
}
