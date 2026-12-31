import {LOD} from 'three';
import {Studio} from './surface.js';
import {puma,cv90,zbd04a,warrior,k21} from './tracked.js';
import {vbci,freccia,ratel} from './wheeled.js';

const entries=[
  [puma,'puma','Puma','德国','深折肩线 · 偏置短顶','林地斑块','rock',18,['687052','414b40','8b7457','515438'],'feb453'],
  [cv90,'cv90','CV90','瑞典','长尾平台 · 分齿短裙','北境折线','split',42,['667465','344739','96a47c','454a40'],'f2d988'],
  [zbd04a,'zbd04a','ZBD-04A','中国','抬唇车首 · 低圆顶','苔绿数码','pixel',6,['899666','4e6744','c5bf93','334d43'],'f3db86'],
  [warrior,'warrior','Warrior','英国','方肩高顶 · 层叠侧箱','砂岩哑光','flake',57,['b5996d','9f835c','c3ac84','836846'],'fff0c0'],
  [k21,'k21','K21','韩国','外展双侧 · 收腰折面','秋林斑纹','brush',23,['858653','525240','ab8f69','313932'],'f3ce78'],
  [vbci,'vbci','VBCI','法国','陡直车尾 · 高侧壁','苔岩迷彩','rock',31,['737856','4c5445','a88a69','3b3935'],'eab86d'],
  [freccia,'freccia','Freccia','意大利','渐尖长鼻 · 宽顶折棱','深橄榄','brush',74,['565f48','414c3a','776846','95906d'],'e9b258'],
  [ratel,'ratel','Ratel 20','南非','前伸窗舱 · 错距三轴','赭石细斑','flake',85,['b08a51','927446','c6a165','806245'],'fce594']
];
const builders=new Map(entries.map(([f,id])=>[id,f]));
export const F28=Object.freeze(entries.map(([,id,name,origin,form,paint,pattern,seed,palette,accent],i)=>
  Object.freeze({id,name,origin,form,paint,pattern,seed,palette:Object.freeze(palette),accent,kind:i<5?'履带式':'轮式'})));
export function createShell(id,level='near'){
  const style=F28.find(s=>s.id===id);
  if(!style)throw new RangeError('Unknown F28 shell '+id);
  if(level!=='near' && level!=='far')throw new RangeError('Use near or far');
  const studio=new Studio(style,level==='far');
  builders.get(id)(studio);
  return studio.build();
}
export function createShellLOD(id,threshold=28) {
  if(!(Number.isFinite(threshold)&&threshold>0))throw new RangeError('Expected a positive display distance');
  const lod=new LOD();
  lod.addLevel(createShell(id,'near'),0);
  lod.addLevel(createShell(id,'far'),threshold,.08);
  lod.name='f28/'+id;
  return lod;
}
export function disposeShell(object){
  object.removeFromParent();
  object.traverse(child=>{
    if(!child.isMesh)return;
    child.geometry.dispose();
    child.material.map?.dispose();
    child.material.dispose();
  });
}
