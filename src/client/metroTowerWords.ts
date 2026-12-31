import {getLang} from './i18n';
export const towerText=(zh:string,en:string,ja:string)=>getLang()==='zh-CN'?zh:getLang()==='ja'?ja:en;
export const towerTitle=()=>towerText('潮汐中心 · 三层巡检','Tideglass · three-floor tour','潮汐センター・3フロア巡回');
export const towerBrief=()=>towerText('步行进大厅，搭电梯到空中花园和观景台。单人离线，不影响街区巡检。','Walk into the lobby and take the lift to the sky garden and lookout. An additional offline mission.','ロビーからエレベーターで空中庭園と展望室へ。オフラインの追加ミッション。');
