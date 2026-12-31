/** Instrument panels and HUDs for Cold War US / Soviet jets (and the Su-47 /
 * MiG-1.44 prototypes) that are NOT in the game yet. They are keyed by the
 * aircraft id a future model will use; nothing here appears until a model with
 * that id is added and has a seat node, so this file changes nothing on its own.
 *
 * Layouts follow the common arrangement of each family's front panel (Soviet
 * "T" with KUS/UAP on the left, US "basic T" with engine stacks on the right,
 * vertical-tape panels of the F-105D/F-106, side-by-side crews of the F-111,
 * A-6 and Su-24) from public photos and type articles; per-type detail is filled
 * in and marked 'partial' or 'inferred'. Engine figures are public numbers,
 * rounded, used only to drive the display. */
import type {Theme,Inst} from './galleryCabinFaces';
import type {Spec,Cab} from './galleryCabinSpecs';
import type {Stick,Throttle} from './galleryControls';
import type {HudCfg} from './hudSymbology';

const TH=(o:Partial<Theme>&Pick<Theme,'panel'|'lang'>):Theme=>({grain:'crinkle',bezel:'#2b3033',face:'#0b0d0e',mark:'#ece9dc',needle:'#f6f2e2',ink:'#7cf08a',screen:'#06100d',
 label:'#d8d5c6',accent:'#ffb347',sky:['#1d5f9e','#6fb3dd'],ground:['#8a5a32','#3c291b'],...o});
const sov=(o:Partial<Theme>={})=>TH({panel:['#4f6b6a','#253534'],grain:'enamel',bezel:'#1e2b2c',label:'#f2efe0',ink:'#9cf6b8',accent:'#ff8a4a',lang:'ru',units:'met',...o});
const usa=(o:Partial<Theme>={})=>TH({panel:['#2f3233','#151718'],lang:'en',units:'imp',label:'#efe9d2',...o});
const cab=(o:Partial<Cab>={}):Cab=>({depth:.5,shell:0x171c21,glare:0x30383d,alloy:0x7d8790,console:'knobs',hood:'flat',rivets:true,...o});

type E={n:number;cls:string;dry:number;ab:number|null;fuel:number;g:number};
/** Engine data for the display only (public figures, rounded; kN per engine, kg internal fuel). */
export const CW_ENGINES:Record<string,E>={
 mig15:{n:1,cls:'centrifugal',dry:26.5,ab:null,fuel:1170,g:8},mig17:{n:1,cls:'centrifugal',dry:26,ab:33.1,fuel:1170,g:8},
 mig19:{n:2,cls:'turbojet',dry:25.5,ab:31.9,fuel:1800,g:8},mig23:{n:1,cls:'turbojet',dry:83.8,ab:127,fuel:4300,g:8.5},
 mig25:{n:2,cls:'turbojet',dry:73.5,ab:100,fuel:14570,g:4.5},mig27:{n:1,cls:'turbojet',dry:78.5,ab:112.8,fuel:4500,g:7},
 su7:{n:1,cls:'turbojet',dry:66.6,ab:94.1,fuel:2940,g:8},su9:{n:1,cls:'turbojet',dry:66.6,ab:94,fuel:3200,g:6},
 su15:{n:2,cls:'turbojet',dry:45,ab:70,fuel:6860,g:6.5},su17:{n:1,cls:'turbojet',dry:76.5,ab:110,fuel:3770,g:7},
 su24:{n:2,cls:'turbojet',dry:75,ab:110,fuel:11700,g:6},yak38:{n:3,cls:'turbojet_dry',dry:42,ab:null,fuel:2900,g:5},
 tu128:{n:2,cls:'turbojet',dry:69,ab:99,fuel:13000,g:4},mig144:{n:2,cls:'lbtf_ab',dry:108,ab:176,fuel:12000,g:9},
 su47:{n:2,cls:'lbtf_ab',dry:93,ab:152,fuel:12000,g:9},
 f86:{n:1,cls:'turbojet_dry',dry:26.3,ab:null,fuel:1650,g:7},f100:{n:1,cls:'turbojet',dry:44.5,ab:71,fuel:4000,g:7.3},
 f101:{n:2,cls:'turbojet',dry:52,ab:75,fuel:9000,g:6},f102:{n:1,cls:'turbojet',dry:52,ab:76,fuel:3300,g:6},
 f104:{n:1,cls:'turbojet',dry:48,ab:70,fuel:2700,g:7.2},f105:{n:1,cls:'turbojet',dry:76.5,ab:117,fuel:3400,g:8.67},
 f106:{n:1,cls:'turbojet',dry:76,ab:109,fuel:4500,g:7},f111:{n:2,cls:'lbtf_ab',dry:56,ab:94,fuel:15000,g:7.33},
 f8:{n:1,cls:'turbojet',dry:47.6,ab:80,fuel:4200,g:6.4},a4:{n:1,cls:'turbojet_dry',dry:50,ab:null,fuel:2500,g:8},
 a6:{n:2,cls:'turbojet_dry',dry:41,ab:null,fuel:7200,g:6.5},a7:{n:1,cls:'lbtf_dry',dry:64.5,ab:null,fuel:4500,g:7},
 yf12:{n:2,cls:'lbtf_ab_hm',dry:111,ab:151,fuel:36000,g:4},yf23:{n:2,cls:'fadec_ab',dry:102,ab:156,fuel:9000,g:9},
 f20:{n:1,cls:'fadec_ab',dry:47.4,ab:76,fuel:2200,g:9},
};

// ---------- family templates ----------
type SovOpt={radar?:string;uap?:boolean;kusMax?:number;twin?:boolean;three?:boolean;vsiMax?:number};
/** Soviet analog panel: KUS (or ASI) and UAP on the left, attitude/heading in the middle,
 * altimeter and VSI right of them, engine instruments on the right; radar scope top-centre on interceptors. */
function sovietPanel(o:SovOpt):Inst[]{
 const L:Inst[]=[];
 L.push(o.kusMax?{k:'kus',x:84,y:76,r:38,max:o.kusMax}:{k:'asi',x:84,y:76,r:38,max:1200});
 if(o.uap)L.push({k:'uap',x:84,y:196,r:32,amax:30,gmax:8});else L.push({k:'turn',x:84,y:196,r:32});
 L.push({k:'mach',x:184,y:196,r:28},{k:'adi',x:262,y:110,r:42,outside:true},{k:'hsi',x:262,y:232,r:32},
  {k:'alt',x:600,y:76,r:36,style:'1hand'},{k:'vsi',x:600,y:192,r:30,max:o.vsiMax??150});
 if(o.radar)L.push({k:'mfd',x:361,y:23,w:142,h:76,page:'chart',mono:'#c9f5a0',keys:'none',title:o.radar});
 else L.push({k:'clock',x:432,y:70,r:26});
 L.push({k:'eng',x:712,y:60,r:28,src:'rpm',dual:!!(o.twin||o.three)},{k:'eng',x:800,y:60,r:28,src:'egt',dual:!!o.twin},
  {k:'fuelq',x:712,y:172,r:30},{k:'gearLamp',x:432,y:226});
 if(o.three)L.push({k:'eng',x:800,y:172,r:26,src:'rpm',e:2,label:'ПД ОБ %'});else L.push({k:'eng',x:800,y:172,r:26,src:'oil'});
 return L;
}
type UsOpt={radar?:string;twin?:boolean;tapes?:boolean;aoa?:'units'|'deg';aoaOn?:number;asiMax?:number;mfds?:boolean};
/** US analog "basic T": ASI/Mach, ADI, altimeter on top; AoA, HSI, VSI below; engine stack on the right.
 * F-105D/F-106 style vertical tapes when `tapes`. */
function usPanel(o:UsOpt):Inst[]{
 const L:Inst[]=[];
 if(o.tapes)L.push({k:'tape',x:120,y:20,w:40,h:200,src:'spd'},{k:'tape',x:520,y:20,w:44,h:200,src:'alt'});
 else L.push({k:'asi',x:170,y:82,r:38,max:o.asiMax??800,machWin:true},{k:'alt',x:458,y:82,r:38,style:'drum'});
 L.push({k:'adi',x:316,y:96,r:48},{k:'hsi',x:316,y:226,r:38},{k:'vsi',x:458,y:216,r:30});
 if(o.aoa)L.push({k:'aoa',x:64,y:190,r:28,max:30,mode:o.aoa,on:o.aoaOn});
 L.push({k:'gm',x:64,y:64,r:26,limit:7.33,min:-4,max:10});
 if(!o.tapes)L.push({k:'clock',x:170,y:206,r:24});
 if(o.radar)L.push({k:'mfd',x:614,y:20,w:120,h:76,page:'chart',mono:'#9cff7a',keys:'none',title:o.radar});
 const e0=o.radar?152:50;
 L.push({k:'eng',x:640,y:e0,r:22,src:'rpm',dual:!!o.twin},{k:'eng',x:716,y:e0,r:22,src:'egt',dual:!!o.twin},
  {k:'eng',x:640,y:e0+66,r:22,src:'ff',dual:!!o.twin},{k:'eng',x:716,y:e0+66,r:22,src:'noz',dual:!!o.twin});
 L.push({k:'fuelq',x:800,y:o.radar?186:100,r:30},{k:'gearLamp',x:800,y:o.radar?258:206});
 return L;
}
/** Side-by-side crew: pilot set on the left half, engines and navigator display on the right half. */
function sideBySide(o:{met:boolean;radar:string;twinVsi?:number}):Inst[]{
 return [
  o.met?{k:'kus',x:70,y:80,r:34,max:1600}:{k:'asi',x:70,y:80,r:34,max:800,machWin:true},
  {k:'adi',x:170,y:96,r:40,outside:o.met},o.met?{k:'alt',x:270,y:80,r:32,style:'1hand'}:{k:'alt',x:270,y:80,r:32,style:'drum'},
  o.met?{k:'uap',x:70,y:200,r:28,amax:25,gmax:6}:{k:'aoa',x:70,y:200,r:28,max:30,mode:'units',on:19},
  {k:'hsi',x:170,y:220,r:32},{k:'vsi',x:270,y:200,r:28,max:o.twinVsi??150},
  {k:'eng',x:380,y:60,r:28,src:'rpm',dual:true},{k:'eng',x:484,y:60,r:28,src:'egt',dual:true},{k:'fuelq',x:432,y:170,r:32},{k:'gearLamp',x:432,y:252},
  {k:'mfd',x:584,y:24,w:220,h:150,page:'chart',mono:o.met?'#c9f5a0':'#9cff7a',keys:'none',title:o.radar},
  {k:'adi',x:620,y:236,r:30,outside:o.met},o.met?{k:'kus',x:740,y:236,r:30,max:1600}:{k:'asi',x:740,y:236,r:30,max:800},
 ];
}
/** Early glass prototypes: two colour displays with analog standby instruments (MiG-1.44, Su-47, YF-23, F-20). */
function protoGlass(o:{met:boolean;wide?:boolean}):Inst[]{
 return [
  {k:'mfd',x:78,y:48,w:204,h:170,page:'pfd',title:'MFD'},{k:'mfd',x:582,y:48,w:204,h:170,page:'chart',title:'MFD'},
  o.met?{k:'uap',x:360,y:80,r:30,amax:60,gmax:9}:{k:'aoa',x:360,y:80,r:30,max:40,mode:'deg',on:13},
  {k:'adi',x:432,y:156,r:34,outside:o.met},o.met?{k:'kus',x:504,y:80,r:30,max:2500}:{k:'asi',x:504,y:80,r:30,max:900,machWin:true},
  {k:'edp',x:330,y:206,w:204,h:74,title:o.met?'ДВИГ':'ENGINE'},{k:'gearLamp',x:432,y:56},
 ];
}

const P=(id:string,name:string,theme:Theme,inst:Inst[],basis:string,fid:'photo'|'partial'|'inferred',src:string[],c:Partial<Cab>={}):Spec=>
 ({id,name,theme,cab:cab(c),basis,fid,src,plates:[[16,6,832,276]],inst});
const W=(t:string)=>'W:'+t;
export const CW_SPECS:Spec[]=[
 P('mig15','МИГ-15БИС',sov(),sovietPanel({}),'米格-15bis：УС 速度表、АГК 地平仪、高度表、升降速度、转弯侧滑仪，右侧转速、排温、油量；АСП-3Н 陀螺瞄准具','photo',[W('Mikoyan-Gurevich MiG-15')]),
 P('mig17','МИГ-17Ф',sov(),sovietPanel({}),'米格-17F：与米格-15 相近的模拟仪表排列；АСП-4Н 瞄准具','photo',[W('Mikoyan-Gurevich MiG-17')]),
 P('mig19','МИГ-19С',sov(),sovietPanel({twin:true}),'米格-19S：双发，双针转速/排温；АСП-5Н 瞄准具','photo',[W('Mikoyan-Gurevich MiG-19')]),
 P('mig23','МИГ-23МЛ',sov(),sovietPanel({radar:'РП-23',uap:true,kusMax:2500}),'米格-23ML：中央雷达显示器，КУС、УАП 迎角过载表；АСП-17МЛ 瞄准具','photo',[W('Mikoyan-Gurevich MiG-23')]),
 P('mig25','МИГ-25ПД',sov(),sovietPanel({radar:'РП-25',uap:true,kusMax:3000,twin:true}),'米格-25PD：中央雷达显示器，КУС-3000，双发表','photo',[W('Mikoyan-Gurevich MiG-25')]),
 P('mig27','МИГ-27К',sov(),sovietPanel({uap:true,kusMax:2000}),'米格-27K：对地型，无雷达屏；АСП-17 瞄准具','partial',[W('Mikoyan MiG-27')]),
 P('su7','СУ-7Б',sov(),sovietPanel({kusMax:2000}),'苏-7B：模拟仪表，АСП-5Н 瞄准具','photo',[W('Sukhoi Su-7')]),
 P('su9','СУ-9',sov(),sovietPanel({radar:'ЦД-30',kusMax:2500}),'苏-9：截击机，中央小雷达显示器','partial',[W('Sukhoi Su-9')]),
 P('su15','СУ-15ТМ',sov(),sovietPanel({radar:'РП-26',uap:true,kusMax:2500,twin:true}),'苏-15TM：截击机，中央雷达显示器，双发表','photo',[W('Sukhoi Su-15')]),
 P('su17','СУ-17М4',sov(),sovietPanel({uap:true,kusMax:2000}),'苏-17M4：模拟仪表，АСП-17 瞄准具','photo',[W('Sukhoi Su-17')]),
 P('su24','СУ-24М',sov(),sideBySide({met:true,radar:'ПНС-24'}),'苏-24M：并列双座，飞行员一组飞行表，右侧领航员雷达/导航显示器，中间双发表','photo',[W('Sukhoi Su-24')]),
 P('yak38','ЯК-38',sov(),sovietPanel({uap:true,kusMax:1200,three:true}),'雅克-38：主发动机与两台升力发动机转速表；АСП-17 瞄准具','partial',[W('Yakovlev Yak-38')]),
 P('tu128','ТУ-128',sov(),sovietPanel({kusMax:2000,twin:true}),'图-128：重型截击机前舱模拟仪表（雷达操作员在后舱），无瞄准具','partial',[W('Tupolev Tu-128')]),
 P('mig144','МИГ 1.44',sov({panel:['#2a2e30','#121415'],grain:'matte'}),protoGlass({met:true}),'米格-1.44（原型机）：两块彩色显示器加模拟备份表；公开照片很少，推断','inferred',[W('Mikoyan Project 1.44')],{rivets:false}),
 P('su47','СУ-47 БЕРКУТ',sov({panel:['#2a2e30','#121415'],grain:'matte'}),protoGlass({met:true}),'苏-47 金雕（原型机）：两块彩色液晶多功能显示器加模拟备份表（公开照片）','partial',[W('Sukhoi Su-47')],{rivets:false}),
 P('f86','F-86F',usa(),usPanel({}),'F-86F：标准六表与发动机转速、排温；A-4 陀螺瞄准具','photo',[W('North American F-86 Sabre')]),
 P('f100','F-100D',usa(),usPanel({aoa:'units',aoaOn:19}),'F-100D：基本 T 型排列，发动机表在右','photo',[W('North American F-100 Super Sabre')]),
 P('f101','F-101B',usa(),usPanel({radar:'MG-13',twin:true}),'F-101B：截击型，右上雷达显示器，双发表','partial',[W('McDonnell F-101 Voodoo')]),
 P('f102','F-102A',usa(),usPanel({radar:'MG-10'}),'F-102A：雷达显示器在中下部（这里放右上），无瞄准具','partial',[W('Convair F-102 Delta Dagger')]),
 P('f104','F-104G',usa(),usPanel({radar:'NASARR',aoa:'units',aoaOn:16}),'F-104G：右上雷达显示器，基本 T 型飞行表','photo',[W('Lockheed F-104 Starfighter')]),
 P('f105','F-105D',usa(),usPanel({tapes:true,radar:'R-14A'}),'F-105D：竖向带式空速/高度表（综合飞行仪表系统），雷达显示器','photo',[W('Republic F-105 Thunderchief')]),
 P('f106','F-106A',usa(),usPanel({tapes:true,radar:'MA-1'}),'F-106A：竖向带式仪表与大雷达显示器，无瞄准具','photo',[W('Convair F-106 Delta Dart')]),
 P('f111','F-111F',usa(),sideBySide({met:false,radar:'APQ-144'}),'F-111F：并列双座，左飞行员飞行表，右侧武器系统官雷达显示器，中间双发表','photo',[W('General Dynamics F-111 Aardvark')]),
 P('f8','F-8E',usa(),usPanel({radar:'APQ-94',aoa:'units',aoaOn:15}),'F-8E：基本 T 型，迎角表，雷达显示器','partial',[W('Vought F-8 Crusader')]),
 P('a4','A-4E',usa(),usPanel({aoa:'units',aoaOn:17.5}),'A-4E：基本 T 型，迎角表，单发表','photo',[W('Douglas A-4 Skyhawk')]),
 P('a6','A-6E',usa(),sideBySide({met:false,radar:'VDI'}),'A-6E：并列双座，飞行员竖向显示指示器（VDI），右侧轰炸领航员雷达','photo',[W('Grumman A-6 Intruder')]),
 P('a7','A-7E',usa(),usPanel({radar:'PMD',aoa:'units',aoaOn:17}),'A-7E：美国最早装平显的机型之一，投影地图显示器在右上','photo',[W('LTV A-7 Corsair II')]),
 P('yf12','YF-12A',usa(),usPanel({radar:'ASG-18',twin:true,asiMax:500}),'YF-12A（原型机）：模拟仪表，大雷达在后舱（这里只放前舱小显示器）','partial',[W('Lockheed YF-12')]),
 P('yf23','YF-23',usa({panel:['#202325','#0b0c0d'],grain:'matte'}),protoGlass({met:false}),'YF-23（原型机）：彩色多功能显示器为主；公开资料有限，推断','inferred',[W('Northrop YF-23')],{rivets:false}),
 P('f20','F-20',usa(),protoGlass({met:false}),'F-20（原型机）：两块多功能显示器、平显和前方控制面板','partial',[W('Northrop F-20 Tigershark')],{rivets:false}),
];
export const CW_STICK:Partial<Record<Stick,string[]>>={
 center:['mig15','mig17','mig19','mig23','mig25','mig27','su7','su9','su15','su17','su24','yak38','tu128','f86','f100','f101','f102','f104','f105','f106','f111','f8','a4','a6','a7','yf12','f20'],
 side:['yf23'],russian:['mig144','su47'],
};
export const CW_THROTTLE:Partial<Record<Throttle,string[]>>={
 single:['mig15','mig17','mig23','mig27','su7','su9','su17','yak38','f86','f100','f102','f104','f105','f106','f8','a4','a7','f20'],
 twin:['mig19','mig25','su15','su24','tu128','mig144','su47','f101','f111','a6','yf12','yf23'],
};
const sight=(s:HudCfg['sight'],units:'imp'|'met',basis:string,depress=2):HudCfg=>({family:'sight',fovH:16,fovV:12,color:s==='ggs'?'#ffb070':'#ff8a52',units,sight:s,depress,basis});
export const CW_HUDS:Record<string,HudCfg|null>={
 mig15:sight('ggs','met','АСП-3Н 陀螺瞄准具（固定环）'),mig17:sight('ggs','met','АСП-4Н 瞄准具（固定环）'),mig19:sight('asp','met','АСП-5Н 瞄准具（固定环）'),
 mig23:sight('asp17','met','АСП-17МЛ 瞄准具（固定环）'),mig25:sight('asp','met','ПД 瞄准具（固定环）'),mig27:sight('asp17','met','АСП-17 瞄准具（固定环）'),
 su7:sight('asp','met','АСП-5Н 瞄准具（固定环）'),su9:sight('asp','met','瞄准具（固定环）'),su15:sight('asp','met','瞄准具（固定环）'),
 su17:sight('asp17','met','АСП-17 瞄准具（固定环）'),su24:sight('asp17','met','АСП-17 瞄准具（固定环）'),yak38:sight('asp17','met','АСП-17 瞄准具（固定环）'),
 tu128:null,
 mig144:{family:'ru5',fovH:30,fovV:22,color:'#5cff7e',units:'met',lang:'ru',basis:'米格-1.44：俄式广角平显（推断）'},
 su47:{family:'ru5',fovH:30,fovV:22,color:'#5cff7e',units:'met',lang:'ru',basis:'苏-47：俄式广角平显（推断）'},
 f86:sight('ggs','imp','A-4 陀螺瞄准具（固定环）'),f100:sight('ggs','imp','A-4 瞄准具（固定环）'),f101:sight('lcoss','imp','MA-7 瞄准具（固定环）'),
 f102:null,f104:sight('lcoss','imp','光学瞄准具（固定环）'),f105:sight('lcoss','imp','光学瞄准具（固定环）'),f106:null,
 f111:sight('lcoss','imp','前置计算光学瞄准具（固定环）'),f8:sight('lcoss','imp','光学瞄准具（固定环）'),a4:sight('lcoss','imp','光学瞄准具（固定环）'),a6:null,
 a7:{family:'usNavy',fovH:20,fovV:15,color:'#64ff8a',units:'imp',lang:'en',basis:'A-7：AN/AVQ-7 平显（早期布局近似）'},yf12:null,
 yf23:{family:'usMD',fovH:30,fovV:24,color:'#64ff8a',units:'imp',lang:'en',basis:'YF-23：美式平显（推断）'},
 f20:{family:'usMD',fovH:24,fovV:18,color:'#64ff8a',units:'imp',lang:'en',basis:'F-20：GEC 平显（布局近似）'},
};
