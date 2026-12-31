import {getLang} from './i18n';
export const AIR_DUEL_HASH='#offline-missions/air-duel';
export const airDuelUrl=(hash:string,query:string)=>hash===AIR_DUEL_HASH&&!new URLSearchParams(query).has('room');
export function airDuelWords(){return ({
 'zh-CN':{title:'空战对打 · 玩家对电脑',brief:'自己选飞机，和电脑队伍对打。不用联网，不穿环，也不限起降练习。',line:'本地对局 · 团队死斗',deploy:'下一步：选飞机出战',hint:'选好地图和难度后，下一页可选飞机，从空中或跑道出发。',defaultName:'离线空战'},
 en:{title:'Air battle · Player vs CPU',brief:'Pick your plane and take on a computer team. Offline combat, not a gate race or flight lesson.',line:'Local match · Team deathmatch',deploy:'Next: choose aircraft',hint:'Choose a map and difficulty. Next, select your aircraft and an airborne or runway start.',defaultName:'Offline air battle'},
 ja:{title:'空中対戦・プレイヤー対CPU',brief:'自分の機体を選んでCPUチームと対戦。通信もゲート通過も不要。離着陸練習とは別の対戦です。',line:'ローカル対戦・チームデスマッチ',deploy:'次へ：出撃機を選ぶ',hint:'マップと難易度を選び、次の画面で機体と出撃地点（空中／滑走路）を選択。',defaultName:'オフライン空戦'}
 })[getLang()];}
