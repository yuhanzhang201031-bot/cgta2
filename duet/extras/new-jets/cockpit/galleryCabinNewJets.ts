/** Panel layouts for the 10 new jets, in the same format as cockpit-panels'
 * galleryCabinSpecs.ts (Face + Cab), so they can be appended to its SPECS.
 * All artwork is original game art: era and origin set the broad look, not a
 * photo or a real system. Screens and dials read only game speed, height,
 * attitude, heading, power and gear; no weapon, aiming, target or sensor page.
 * Control grips and the fictional laser effect follow the same rules as the
 * existing STICK / THROTTLE / LASER tables (laser only on strike and multirole
 * types, no target, range, lock or weapon state). */
import type {Theme} from './galleryCabinFaces';
import type {Spec,Cab} from './galleryCabinSpecs';
import type {Stick,Throttle,ControlSpec} from './galleryControls';

const T=(o:Partial<Theme>&Pick<Theme,'panel'|'lang'>):Theme=>({
 grain:'crinkle',bezel:'#2b3033',face:'#0b0d0e',mark:'#ece9dc',needle:'#f6f2e2',ink:'#7cf08a',screen:'#06100d',
 label:'#d8d5c6',accent:'#ffb347',sky:['#1d5f9e','#6fb3dd'],ground:['#8a5a32','#3c291b'],...o});
const soviet=(o:Partial<Theme>={})=>T({panel:['#5ea29f','#2d6764'],grain:'enamel',bezel:'#1e2b2c',label:'#f2efe0',ink:'#9cf6b8',
 sky:['#2b86c8','#8fcbe8'],ground:['#7c4a28','#3a2313'],accent:'#ff8a4a',lang:'ru',...o});
const C=(o:Partial<Cab>={}):Cab=>({depth:.5,shell:0x171c21,glare:0x36495c,alloy:0x6d8190,console:'knobs',hood:'flat',...o});
const ORIG='原创（无照片依据，只参考年代与产地的大致风格）';
const RU=['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ'];

export const NEW_SPECS:Spec[]=[
{id:'mig29',name:'МИГ-29',theme:soviet({panel:['#4e9a9a','#245e60'],ink:'#a8f7c4'}),cab:C({glare:0x284040,alloy:0x86958f,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[18,10,250,268],[272,10,320,268],[596,10,250,268]],inst:[
 {k:'asi',x:90,y:80,r:40,max:1600},{k:'mach',x:200,y:80,r:34},{k:'alt',x:90,y:200,r:40,style:'drum'},{k:'vsi',x:200,y:200,r:34},
 {k:'adi',x:432,y:92,r:58,outside:true},{k:'hsi',x:432,y:222,r:40},
 {k:'annun',x:284,y:30,cols:2,rows:6,cw:34,ch:15,labels:[...RU,'ВЗЛЕТ','ЛЕВ','ПРАВ','РИО']},
 {k:'gearLamp',x:320,y:215},{k:'switches',x:518,y:60,n:4,dx:22},{k:'clock',x:548,y:130,r:26},{k:'knobs',x:516,y:230,n:3,dx:32,r:10},
 {k:'mini',x:650,y:70,r:30,label:'ОБ',src:'thr'},{k:'mini',x:740,y:70,r:30,label:'ОБ',src:'thr'},
 {k:'mini',x:650,y:170,r:30,label:'Т°',src:'oil'},{k:'mini',x:740,y:170,r:30,label:'ТОПЛ',src:'fuel'},
 {k:'bars',x:620,y:232,w:200,h:12,n:16},{k:'plate',x:720,y:276,text:'МИГ-29',size:12},
]},
{id:'mig21',name:'МИГ-21БИС',theme:soviet({panel:['#4b5b57','#222c2a'],grain:'crinkle',bezel:'#1b2220',ink:'#c9f5a0',accent:'#ffb347'}),
 cab:C({glare:0x2c3432,alloy:0x8a908a,console:'switches',rivets:true}),basis:ORIG,
 plates:[[30,10,804,268]],inst:[
 {k:'asi',x:90,y:70,r:38,max:1400},{k:'adi',x:200,y:82,r:48,outside:true},{k:'alt',x:310,y:70,r:38,style:'1hand'},{k:'mach',x:410,y:70,r:30},
 {k:'vsi',x:90,y:195,r:34},{k:'hsi',x:200,y:205,r:40},{k:'turn',x:310,y:195,r:32},{k:'clock',x:410,y:195,r:26},
 {k:'mini',x:520,y:70,r:30,label:'ОБ',src:'thr'},{k:'mini',x:610,y:70,r:30,label:'Т°',src:'oil'},
 {k:'mini',x:700,y:70,r:30,label:'ТОПЛ',src:'fuel'},{k:'mini',x:785,y:70,r:28,label:'ГИДР',src:'hyd'},
 {k:'annun',x:480,y:160,cols:4,rows:2,cw:40,ch:16,labels:RU},
 {k:'gearLamp',x:700,y:200},{k:'switches',x:482,y:245,n:6,dx:26,guard:true},{k:'knobs',x:760,y:200,n:2,dx:40,r:11},
 {k:'plate',x:770,y:252,text:'МИГ-21',size:12},
]},
{id:'su25',name:'СУ-25',theme:soviet({panel:['#6b9c98','#38605d'],ink:'#ffe08a',accent:'#ff7a3a'}),cab:C({glare:0x2e3e3c,alloy:0x8f9c96,console:'levers',rivets:true,hood:'split'}),basis:ORIG,
 plates:[[20,10,410,268],[434,10,410,268]],inst:[
 {k:'adi',x:110,y:80,r:52,outside:true},{k:'asi',x:240,y:70,r:38,max:1100},{k:'alt',x:350,y:70,r:38,style:'drum'},
 {k:'hsi',x:110,y:210,r:40},{k:'vsi',x:240,y:200,r:32},{k:'turn',x:350,y:200,r:32},
 {k:'annun',x:450,y:22,cols:6,rows:3,cw:44,ch:16,labels:['ГИДР 1','ГИДР 2','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖ Л','ПОЖ П','ФОНАРЬ','ЗАКР','ТОРМ','ПОМПАЖ','ВЗЛЕТ','ПВД','РИО','АКК','СПУ']},
 {k:'mini',x:770,y:50,r:30,label:'ОБ',src:'thr'},
 {k:'mini',x:480,y:130,r:30,label:'ОБ',src:'thr'},{k:'mini',x:570,y:130,r:30,label:'Т°',src:'oil'},{k:'mini',x:660,y:130,r:30,label:'ТОПЛ',src:'fuel'},{k:'mini',x:770,y:140,r:30,label:'ГИДР',src:'hyd'},
 {k:'switches',x:470,y:250,n:7,dx:26,guard:true},{k:'gearLamp',x:690,y:225},{k:'clock',x:785,y:230,r:24},
]},
{id:'a10',name:'A-10C',theme:T({panel:['#40464a','#1d2124'],lang:'en',ink:'#8cf29a'}),cab:C({glare:0x30383d,alloy:0x737d84,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[20,10,824,268]],inst:[
 {k:'mfd',x:60,y:40,w:150,h:150,page:'chart'},{k:'mfd',x:654,y:40,w:150,h:150,page:'sys'},
 {k:'adi',x:432,y:80,r:52},{k:'asi',x:300,y:78,r:36,max:900},{k:'alt',x:564,y:78,r:36,style:'drum'},
 {k:'hsi',x:432,y:210,r:46},{k:'vsi',x:300,y:190,r:30},{k:'mini',x:564,y:190,r:30,label:'RPM',src:'thr'},
 {k:'lcd',x:60,y:236,w:120,h:34,src:'spd'},{k:'gearLamp',x:230,y:246},{k:'knobs',x:290,y:255,n:3,dx:26,r:9},
 {k:'annun',x:640,y:230,cols:5,rows:2,cw:34,ch:15,labels:['ENG L','ENG R','HYD L','HYD R','GEN','FUEL','APU','OXY','GEAR','CANOPY']},
]},
{id:'av8b',name:'AV-8B',theme:T({panel:['#4c5357','#262b2e'],grain:'matte',lang:'en',ink:'#9ff07e'}),cab:C({glare:0x3a4248,alloy:0x8a949a,console:'knobs'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'keypad',x:336,y:16,cols:8,rows:2,kw:18,kh:14},{k:'text',x:330,y:56,w:204,h:30,color:'#9ff07e'},
 {k:'mfd',x:60,y:60,w:150,h:150,page:'hsi',title:'MPCD'},{k:'mfd',x:654,y:60,w:150,h:150,page:'eng',title:'MPCD'},
 {k:'adi',x:432,y:150,r:40},{k:'asi',x:300,y:140,r:30,max:1200},{k:'alt',x:564,y:140,r:30,style:'drum'},
 {k:'mini',x:300,y:228,r:28,label:'NOZ',src:'thr'},{k:'mini',x:564,y:228,r:28,label:'RPM',src:'thr'},{k:'gearLamp',x:432,y:236},
 {k:'annun',x:64,y:252,cols:5,rows:1,cw:30,ch:14,labels:['L FUEL','R FUEL','HYD','WATER','GEAR']},
 {k:'switches',x:660,y:268,n:5,dx:28},
]},
{id:'tornado',name:'TORNADO',theme:T({panel:['#4a4f4c','#222624'],lang:'en',ink:'#7dffb0',accent:'#ffc35a'}),cab:C({glare:0x313633,alloy:0x7d847f,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[16,8,300,272],[320,8,224,272],[548,8,300,272]],inst:[
 {k:'adi',x:100,y:90,r:56},{k:'asi',x:230,y:70,r:36,max:1500},{k:'alt',x:230,y:175,r:36,style:'3hand'},{k:'hsi',x:100,y:215,r:40},{k:'vsi',x:250,y:252,r:22},
 {k:'mfd',x:352,y:28,w:160,h:140,page:'chart',keys:'none',title:'CPMD'},
 {k:'tape',x:360,y:200,w:26,h:52,src:'thr'},{k:'tape',x:400,y:200,w:26,h:52,src:'thr'},{k:'gearLamp',x:480,y:228},
 {k:'mini',x:600,y:60,r:28,label:'RPM',src:'thr'},{k:'mini',x:680,y:60,r:28,label:'RPM',src:'thr'},{k:'mini',x:760,y:60,r:28,label:'TOT',src:'oil'},
 {k:'mini',x:600,y:150,r:28,label:'FUEL',src:'fuel'},{k:'mini',x:680,y:150,r:28,label:'HYD',src:'hyd'},{k:'clock',x:760,y:150,r:26},
 {k:'annun',x:572,y:200,cols:5,rows:3,cw:46,ch:14,labels:['L ENG','R ENG','HYD 1','HYD 2','GEN','FUEL','OIL','CANOPY','SPOIL','WING','REHEAT','ICE','NWS','BRAKE','OXY']},
 {k:'knobs',x:580,y:262,n:4,dx:30,r:8},
]},
{id:'f117',name:'F-117A',theme:T({panel:['#2a2826','#100f0e'],grain:'matte',lang:'en',ink:'#ffb347',label:'#cdbfa6',screen:'#120c05'}),
 cab:C({glare:0x1f1d1b,alloy:0x55504a,shell:0x141210,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:56,y:44,w:170,h:170,page:'pfd',keys:'side',mono:'#ffb347'},{k:'mfd',x:638,y:44,w:170,h:170,page:'hsi',keys:'side',mono:'#ffb347'},
 {k:'mfd',x:342,y:36,w:180,h:150,page:'chart',title:'MAP'},
 {k:'lcd',x:252,y:50,w:62,h:30,src:'hdg',color:'#ffb347'},{k:'gearLamp',x:284,y:140},
 {k:'adi',x:580,y:90,r:30},{k:'alt',x:580,y:180,r:30,style:'drum'},
 {k:'keypad',x:330,y:238,cols:10,rows:2,kw:18,kh:13},
 {k:'annun',x:60,y:246,cols:6,rows:1,cw:34,ch:16,labels:['ENG L','ENG R','HYD','FUEL','GEN','OXY']},
 {k:'switches',x:640,y:266,n:6,dx:28,guard:true},
]},
{id:'f5e',name:'F-5E',theme:T({panel:['#43484b','#202426'],lang:'en',ink:'#9cf56a',needle:'#fff6d8'}),cab:C({glare:0x33393d,alloy:0x8a9296,console:'knobs',rivets:true}),basis:ORIG,
 plates:[[40,10,784,268]],inst:[
 {k:'asi',x:170,y:75,r:44,max:1500},{k:'adi',x:300,y:80,r:52},{k:'alt',x:430,y:75,r:44,style:'3hand'},
 {k:'vsi',x:170,y:200,r:36},{k:'hsi',x:300,y:205,r:46},{k:'turn',x:430,y:200,r:34},
 {k:'mini',x:560,y:60,r:30,label:'RPM',src:'thr'},{k:'mini',x:650,y:60,r:30,label:'RPM',src:'thr'},{k:'mini',x:750,y:60,r:30,label:'FUEL',src:'fuel'},
 {k:'mini',x:560,y:150,r:30,label:'EGT',src:'oil'},{k:'mini',x:650,y:150,r:30,label:'EGT',src:'oil'},{k:'mini',x:750,y:150,r:30,label:'HYD',src:'hyd'},
 {k:'gearLamp',x:560,y:236},{k:'clock',x:650,y:234,r:24},
 {k:'annun',x:700,y:222,cols:2,rows:3,cw:42,ch:14,labels:['L GEN','R GEN','HYD','FUEL','OXY','CANOPY']},
 {k:'plate',x:80,y:150,text:'F-5E',size:14},
]},
{id:'viggen',name:'AJ 37 VIGGEN',theme:T({panel:['#3c423d','#191c1a'],grain:'smooth',lang:'sv',ink:'#7dff9a',accent:'#ffd27a'}),cab:C({glare:0x2b302c,alloy:0x6f7871,console:'switches'}),basis:ORIG,
 plates:[[20,10,824,268]],inst:[
 {k:'asi',x:90,y:80,r:42,max:1600},{k:'mach',x:200,y:80,r:36},{k:'alt',x:90,y:200,r:42,style:'drum'},{k:'vsi',x:200,y:200,r:34},
 {k:'annun',x:262,y:30,cols:2,rows:6,cw:30,ch:15,labels:['OLJA','HYDR 1','HYDR 2','BRÄNSLE','STÄLL','GEN','IS','EBK','RESERV','HUV','TÄND','SYRE']},
 {k:'gearLamp',x:290,y:210},
 {k:'mfd',x:342,y:30,w:180,h:170,page:'pfd',keys:'none',mono:'#7dff9a',title:'CI'},
 {k:'knobs',x:360,y:250,n:5,dx:34,r:10},
 {k:'adi',x:640,y:90,r:50},{k:'hsi',x:640,y:215,r:40},
 {k:'mini',x:760,y:60,r:30,label:'VARV',src:'thr'},{k:'mini',x:760,y:150,r:30,label:'TEMP',src:'oil'},{k:'mini',x:760,y:236,r:26,label:'BRÄNSLE',src:'fuel'},
]},
{id:'kf21',name:'KF-21',theme:T({panel:['#2c3236','#111416'],grain:'smooth',lang:'en',ink:'#66e0ff'}),cab:C({glare:0x22282c,alloy:0x58646c,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'wide',x:120,y:30,w:624,h:190,panes:['hsi','pfd','chart'],tabs:true},
 {k:'lcd',x:34,y:40,w:66,h:30,src:'spd'},{k:'lcd',x:34,y:90,w:66,h:30,src:'alt'},{k:'gearLamp',x:66,y:176},
 {k:'lcd',x:764,y:40,w:66,h:30,src:'hdg'},{k:'lcd',x:764,y:90,w:66,h:30,src:'mach'},
 {k:'annun',x:760,y:140,cols:2,rows:4,cw:32,ch:14,labels:['ENG','HYD','FUEL','GEN','OXY','GEAR','ICE','NAV']},
 {k:'keypad',x:300,y:250,cols:10,rows:1,kw:22,kh:16,labels:'1234567890'},{k:'switches',x:600,y:268,n:5,dx:26},{k:'knobs',x:140,y:258,n:4,dx:30,r:9},
]},
];

/** Grip and throttle per new type, and the fictional laser effect on strike and
 * multirole types only (same colour rule as the existing table). */
export const NEW_STICK:Partial<Record<Stick,string[]>>={
 russian:['mig29','mig21','su25'],
 center:['a10','av8b','tornado','f117','f5e','viggen'],
 side:['kf21'],
};
export const NEW_THROTTLE:Partial<Record<Throttle,string[]>>={
 single:['mig21','av8b','viggen'],
 twin:['mig29','su25','a10','tornado','f117','f5e','kf21'],
};
const GREEN='#5dff86',RED='#ff4a3a';
export const NEW_LASER:Record<string,ControlSpec['laser']>={
 su25:{color:RED,hud:true},a10:{color:GREEN,hud:true},av8b:{color:GREEN,hud:true},tornado:{color:GREEN,hud:true},
 f117:{color:GREEN,hud:true},viggen:{color:GREEN,hud:true},kf21:{color:GREEN,hud:true},
};
