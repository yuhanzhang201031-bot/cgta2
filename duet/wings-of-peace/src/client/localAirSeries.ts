import {getLang} from './i18n';
import type {RoomOpts} from '../shared/protocol';

export type AirLeg='win'|'loss'|'draw';
export class AirSeries {
  readonly legs:AirLeg[]=[];
  private awaitingResult=true;
  constructor(readonly options:RoomOpts){}
  get wins(){return this.legs.filter(v=>v==='win').length;}
  get losses(){return this.legs.filter(v=>v==='loss').length;}
  get done(){return this.wins===2||this.losses===2||this.legs.length===3;}
  add(winner:number,playerTeam:number){
    if(!this.awaitingResult||this.done)return false;
    this.legs.push(winner===-1?'draw':winner===playerTeam?'win':'loss');
    this.awaitingResult=false;return true;
  }
  advance(){
    if(this.awaitingResult||this.done)return false;
    this.awaitingResult=true;return true;
  }
}
export const seriesWords=()=>({
  'zh-CN':{format:'赛制',single:'单场对打',series:'三局系列赛',rules:'先赢两局即胜；平局也算一局。打满三局比胜场，相同则系列赛打平。',round:'第 {n} 局',final:'系列赛结束',progress:'系列赛比分 · 我方 : 对手',outcome:{win:'胜',loss:'负',draw:'平'},next:'下一局',again:'再打一轮系列赛',details:'本局两队成绩',won:'赢下系列赛',lost:'系列赛落败',drawn:'系列赛平局'},
  en:{format:'Match format',single:'Single match',series:'Best of three',rules:'Two wins end the series early. Draws use a round. After three rounds, most wins takes the series; equal wins is a tie.',round:'Round {n}',final:'Series complete',progress:'Series score · Your team : Opponents',outcome:{win:'Win',loss:'Loss',draw:'Draw'},next:'Next round',again:'Play a new series',details:'Round scoreboard',won:'Series won',lost:'Series lost',drawn:'Series drawn'},
  ja:{format:'試合形式',single:'シングルマッチ',series:'3試合シリーズ',rules:'2勝先取。引き分けも1試合に数えます。3試合後は勝ち数で決まり、同数なら引き分けです。',round:'第 {n} 試合',final:'シリーズ終了',progress:'シリーズ成績 · 味方 : 相手',outcome:{win:'勝',loss:'負',draw:'分'},next:'次の試合',again:'新しいシリーズを開始',details:'今回の試合成績',won:'シリーズ勝利',lost:'シリーズ敗北',drawn:'シリーズ引き分け'}
})[getLang()];
