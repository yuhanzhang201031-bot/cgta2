// Pure art entry. Three.js is supplied by the host. +Z nose, +Y up.
import {studio} from './studio.mjs';
import {originals} from './miniatures.mjs';
import {an2} from './an2/paint.mjs';

export const catalogue=Object.freeze([
  ['yak6','雅克-6','Yakovlev Yak-6','低翼运输机','矮翼托着两座短舱。圆钝机首后，小窗一路排向收细的尾梁。','#60754d'],
  ['shche2','谢-2','Shcherbakov Shche-2','高翼运输机','方形客舱上方是一道长翼，尾端竖起两片近椭圆形的端板。','#406654'],
  ['il12','伊尔-12','Ilyushin Il-12','双发客机','银色机腹、蓝色窗带和前轮组成一条低平的侧影。转到正面可看见上扬的外翼。','#23658a'],
  ['tu70','图-70','Tupolev Tu-70','四发客机','长机身两侧各有两座错落的短舱。背脊在红尾前抬起，客窗分成两列。','#ba3e37'],
  ['yak12','雅克-12','Yakovlev Yak-12','轻型通用机','金黄色高翼下是短舱与分叉撑杆。红色腰线从宽机首收向细长机尾。','#df9725'],
  ['su12','苏-12','Sukhoi Su-12','双尾撑原型机','中间的玻璃短舱止于翼后。左右两道尾撑继续向后，连接横跨其间的平尾。','#53798a'],
  ['an2','安-2','Antonov An-2','双翼通用机','从机头望去，上翼比下翼长出一截。四叶桨、翼间撑架和大轮胎保留了厚重的轮廓。','#d85831'],
  ['be8','别-8','Beriev Be-8','两栖飞机','机翼像伞架在船身之上，左右翼下各悬一枚浮筒。高处的单桨与深蓝船底相互呼应。','#16748a']
].map(([key,zh,en,kind,note,color])=>Object.freeze({id:'f17-'+key,key,zh,en,kind,note,color,
  source:key==='an2'?'FGMEMBERS/an2 · GPL-2.0-or-later':'F17 · 原创外观'})));
const models={...originals,an2};

export function createModel(T,id,level='near') {
  const item=catalogue.find(c=>c.id===id);
  if(!item)throw new RangeError('Unknown F17 id '+id);
  if(!['near','far'].includes(level))throw new RangeError('Expected near or far');
  const g=studio(T,level==='far');
  models[item.key](g);
  const model=g.pack(id+'-'+level);
  model.userData={id,level,credit:item.source};
  return model;
}
export function createLOD(T,id,distance=32){
  if(!(Number.isFinite(distance)&&distance>0))throw new RangeError('Expected positive display distance');
  const group=new T.LOD();group.name=id;
  group.addLevel(createModel(T,id,'near'),0);
  group.addLevel(createModel(T,id,'far'),distance,.08);
  return group;
}
export function dispose(root){
  root.traverse(n=>{if(n.isMesh){n.geometry.dispose();n.material.dispose()}});
  root.removeFromParent();
}
