import {getLang} from './i18n';

export const ROADCUT_HASH='#offline-missions/desert-roadcut';
export const roadcutUrl=(hash:string,search:string)=>hash===ROADCUT_HASH&&!new URLSearchParams(search).has('room');
const byLang={
 'zh-CN':{title:'峡谷东岸 · 地质巡检',brief:'亲自驾驶砾岩巡检车，在两处路肩停车记录砂岩，也可挑战定点停车折返。',back:'返回离线任务',forward:'前进',reverse:'倒车',record:'记录露头',again:'重新巡检',look:'看岩层',chase:'看巡检车', near:'停车后记录',ready:'可以记录',complete:'巡检完成',lead:'桥头层理',last:'岩屑堆',hint:'按住 W / S 行驶，松开停车；E 记录，C 切换视角。',file:'野外笔记',firstNote:'A  桥头 · 水平层带',secondNote:'B  东岸 · 坡脚碎屑',endNote:'两处露头均已记录。',prev:'稍微倒车',next:'向前行驶',station:'站',drive:'巡检中',travel:'沿路肩',saved:'已记录',redo:'再跑一次'},
 en:{title:'East Cut · Geology Run',brief:'Drive the Slate survey crawler and log two roadside outcrops, or try the precision parking return.',back:'Back to missions',forward:'Forward',reverse:'Reverse',record:'Log outcrop',again:'Restart run',look:'View outcrop',chase:'View crawler',near:'Stop before logging',ready:'Ready to log',complete:'Survey complete',lead:'Bridge strata',last:'Talus fan',hint:'Hold W/S to drive; release to stop. E logs, C changes view.',file:'Field notebook',firstNote:'A  Bridge · bedded sandstone',secondNote:'B  East cut · talus apron',endNote:'Both outcrops logged.',prev:'Reverse slightly',next:'Drive forward',station:'Stop',drive:'Surveying',travel:'Shoulder route',saved:'Logged',redo:'Run again'},
 ja:{title:'峡谷東岸・地質調査',brief:'スレート調査車で二か所の露頭を訪れ、停車して記録。折り返しの車庫入れにも挑戦できます。',back:'任務に戻る',forward:'前進',reverse:'後退',record:'露頭を記録',again:'最初から',look:'地層を見る',chase:'調査車を見る',near:'停車して記録',ready:'記録できます',complete:'調査完了',lead:'橋際の地層',last:'斜面の岩片',hint:'W / S 長押しで走行、離して停車。E で記録、C で視点切替。',file:'調査ノート',firstNote:'A  橋際・砂岩層',secondNote:'B  東岸・岩片',endNote:'二か所の露頭を記録しました。',prev:'少し後退',next:'前へ進む',station:'地点',drive:'調査中',travel:'路肩ルート',saved:'記録済み',redo:'もう一度'}
};
export const roadcutWords=()=>byLang[getLang()];
const len=Math.hypot(82,-20);
export const eastPoint=(u:number,v:number)=>({x:-905+(82*u+20*v)/len,z:-1102+(-20*u+82*v)/len});
export const eastYaw=Math.atan2(82,-20);
export const roadStops=[15,48] as const;
export class RoadcutState{
 // Let the survey driver reverse across the repaired abutment, not into the ravine.
 protected get minU(){return -8;}
 u=4;speed=0;logged=0;lens=false;
 get target():number{return roadStops[Math.min(1,this.logged)];}
 get distance(){return Math.abs(this.u-this.target);}
 get ready(){return this.logged<2&&this.distance<=3&&Math.abs(this.speed)<.2;}
 drive(seconds:number,input:number){if(this.logged===2||!Number.isFinite(seconds)||seconds<=0)return;
   let left=Math.min(.35,seconds);const axis=Math.sign(input||0),goal=axis>0?6:axis<0?-3:0;
   while(left>1e-8){const dt=Math.min(1/120,left);left-=dt;const s=this.speed,k=axis?6:12;
     this.speed=s+Math.sign(goal-s)*Math.min(Math.abs(goal-s),dt*k);
     this.u+=(s+this.speed)*.5*dt;
     if(this.u<this.minU||this.u>61){this.u=Math.max(this.minU,Math.min(61,this.u));this.speed=0;}
   }
 }
 record(){if(!this.ready)return false;this.logged++;if(this.logged===2)this.speed=0;return true;}
 reset(){this.u=4;this.speed=0;this.logged=0;this.lens=false;}
}
