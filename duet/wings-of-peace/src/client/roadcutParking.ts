/** Closed civilian survey-vehicle challenge on the Desert shoulder. Values are game metres. */
import * as T from 'three';
import {ROAD_LIFT} from '../shared/roadmesh';
import {getLang} from './i18n';
import {RoadcutState,eastPoint} from './desertRoadcutState';
export const parkBays=[38,9] as const;
export const parkTolerance=1.2;
const lexicon={
 'zh-CN':{name:'路肩定点停车',enter:'挑战：停车折返',leave:'返回地质巡检',out:'① 前进到远端车位',home:'② 倒回起点车位',hint:'W/S 或触屏按钮驾驶；E 确认，C 俯看。',zero:'让车身中点对准黄线，松开后确认。',save:'确认停车',ready:'已对准，确认停车',brake:'松开按钮，停稳再确认',done:'停车折返完成',offset:'停车偏差',retry:'重跑挑战',lens:'俯看车位',end:'远端 / 起点'},
 en:{name:'Shoulder parking trial',enter:'Try the parking return',leave:'Back to geology run',out:'① Pull into the far bay',home:'② Reverse to the home bay',hint:'Drive with W/S or the touch pads; E confirms, C toggles overhead.',zero:'Line up the middle of the crawler with the gold bar; release to stop, then confirm.',save:'Confirm parking',ready:'Aligned · confirm parking',brake:'Release and come to a stop',done:'Parking return complete',offset:'Parking error',retry:'Retry parking',lens:'Overhead view',end:'Far / home'},
 ja:{name:'路肩の定位置停車',enter:'折り返し駐車に挑戦',leave:'地質調査に戻る',out:'① 前方の枠に進む',home:'② 後退して出発側の枠へ',hint:'W/S またはタッチで走行、E で確定、C で俯瞰。',zero:'車体中央を金色の線に合わせ、ボタンを離して停車し、確定。',save:'停車を確定',ready:'位置よし・停車を確定',brake:'操作を離して完全に停止',done:'折り返し駐車完了',offset:'停車位置のずれ',retry:'再挑戦',lens:'枠を上から見る',end:'奥側 / 出発側'}
};
export const parkingWords=()=>lexicon[getLang()];
export class ParkingState extends RoadcutState{
 protected override get minU(){return 2;}
 errors:number[]=[];
 override get target(){return parkBays[Math.min(1,this.logged)];}
 override get ready(){return this.logged<2&&this.distance<=parkTolerance&&Math.abs(this.speed)<.00001;}
 override record(){if(!this.ready)return false;const error=this.distance;if(!super.record())return false;this.errors.push(error);return true;}
 override reset(){super.reset();this.errors=[];}
}
// Paint these game-world lines on the ground, not as a screen-space target. The
// two strips protrude from under both sides of the crawler so its midpoint is visible.
export function parkingMark(target:number,height:(x:number,z:number)=>number){
 const xyz:number[]=[];
 function stripe(u:number,v:number,du:number,dv:number){
  const nu=Math.max(1,Math.ceil(du/.55)),nv=Math.max(1,Math.ceil(dv/.55));
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const a=u+i*du/nu,b=u+(i+1)*du/nu,c=v+j*dv/nv,d=v+(j+1)*dv/nv;
   for(const [l,t] of [[a,c],[b,d],[b,c],[a,c],[a,d],[b,d]]){
    const p=eastPoint(l,t);xyz.push(p.x,height(p.x,p.z)+ROAD_LIFT+.025,p.z);
   }
  }
 }
 for(const rail of [1.25,6.53]){
  stripe(target-3.3,rail,6.6,.22);
  stripe(target-3.3,rail-.14,.28,.62);stripe(target+3.02,rail-.14,.28,.62);
 }
 stripe(target-.14,.58,.28,6.84);
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));g.computeBoundingSphere();
 const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffd477,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}));
 m.name='Roadcut · parking bay '+target;m.visible=false;return m;
}
