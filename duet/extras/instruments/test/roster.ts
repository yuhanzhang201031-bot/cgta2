import * as fs from 'node:fs';
import {SPECS,controlsOf} from '../src/client/render/galleryCabinSpecs';
import {HUDS} from '../src/client/render/hudSymbology';
import {CW_SPECS} from '../src/client/render/galleryCabinColdWar';
import {VERIFIED} from './verified';
const cw=new Set(CW_SPECS.map(s=>s.id));
const fam:any={usGD:'美式（F-16 系：速度/高度带）',usMD:'美式（F-15 系：方框数字）',usNavy:'美海军式',usA10:'A-10 式',hmd:'头盔显示（近似为固定位置）',ru:'俄式 ИЛС-31',ru5:'俄式新型广角',zh:'国产全息',euro:'欧洲广角',sight:'光学瞄准具（固定环）'};
const kindName:any={asi:'空速表',alt:'高度表',adi:'姿态仪',hsi:'航向/水平状态仪',vsi:'升降速度表',turn:'转弯侧滑仪',mach:'马赫表',mini:'小表',clock:'时钟',mfd:'多功能显示器',wide:'大面积显示器',tape:'带式表',lcd:'数字窗',text:'数据显示',keypad:'控制面板键',annun:'告警灯',switches:'开关',knobs:'旋钮',gearLamp:'起落架灯',bars:'条形表',plate:'铭牌',eng:'发动机表',aoa:'迎角表',gm:'过载表',uap:'迎角过载表(УАП)',kus:'速度表(КУС)',fuelq:'油量表',aoaIdx:'进近迎角指示灯',edp:'发动机数字显示'};
const rows=[['序号','机型','id','状态','座舱类型','单位','仪表（数量）','平显','布局依据','依据说明','网上核对结果','来源']];
let n=0;
for(const s of SPECS){
 n++;const c:Record<string,number>={};for(const i of s.inst){if(['plate','switches','knobs'].includes(i.k))continue;c[i.k]=(c[i.k]??0)+1;}
 const screens=(c.mfd??0)+(c.wide??0),dials=['asi','alt','adi','hsi','vsi','turn','mach','eng','aoa','gm','uap','kus','fuelq','clock'].reduce((a,k)=>a+(c[k]??0),0);
 const type=screens===0?'模拟':dials<=3?'玻璃':'混合';
 const h=HUDS[s.id];
 rows.push([String(n),s.name,s.id,cw.has(s.id)?'待用（游戏里还没有这架飞机）':'游戏内',type,s.theme.units==='imp'?'节/英尺/磅':'公里每小时/米/公斤',
  Object.entries(c).map(([k,v])=>kindName[k]+'×'+v).join('；'),h?fam[h.family]+'：'+h.basis:'真机无平显',
  s.fid==='photo'?'按公开照片/手册图':s.fid==='partial'?'主要显示器已知，细节补全':'公开资料很少，推断',s.basis,VERIFIED[s.id]??'未逐条上网核对',(s.src??[]).join('；')]);
}
const csv='\uFEFF'+rows.map(r=>r.map(x=>/[",\n]/.test(x)?'"'+x.replace(/"/g,'""')+'"':x).join(',')).join('\r\n');
fs.writeFileSync('/mnt/project-files/steel-horizon/instruments/机型与仪表清单.csv',csv);
console.log(rows.length-1, rows.filter(r=>r[3]==='游戏内').length);
