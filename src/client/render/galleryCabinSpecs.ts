/** Per-aircraft panel layouts for the gallery seat. All artwork is original game
 * art: era and origin set the broad look (Soviet turquoise enamel, grey Western
 * fascias, glass cockpits), not any photo or real system. No weapon, aiming,
 * target or sensor page exists here; screens show only speed, height, attitude,
 * heading, power and gear. */
import type {Face,Theme,Inst} from './galleryCabinFaces';
import type {ControlSpec,Stick,Throttle} from './galleryControls';
import {NEW_SPECS,NEW_STICK,NEW_THROTTLE,NEW_LASER} from './galleryCabinNewJets';
import {LAYOUTS,type Fid,type Shape3d} from './instrumentLayouts';
import {TYPE_LAYOUTS} from './typeLayouts';
import {CW_SPECS,CW_STICK,CW_THROTTLE} from './galleryCabinColdWar';
import {HERITAGE_SPECS,HERITAGE_STICK,HERITAGE_THROTTLE} from './heritageCabins';

/** 3D dressing around the face. Colours are hex numbers for vertex colours. */
export type Cab={depth:number;shell:number;glare:number;alloy:number;console:'knobs'|'switches'|'levers'|'none';rivets?:boolean;hood?:'flat'|'tall'|'split'};
export type Spec=Face&{cab:Cab;basis:string;fid?:Fid;src?:string[];shape?:Shape3d};

const T=(o:Partial<Theme>&Pick<Theme,'panel'|'lang'>):Theme=>({
 grain:'crinkle',bezel:'#2b3033',face:'#0b0d0e',mark:'#ece9dc',needle:'#f6f2e2',ink:'#7cf08a',screen:'#06100d',
 label:'#d8d5c6',accent:'#ffb347',sky:['#1d5f9e','#6fb3dd'],ground:['#8a5a32','#3c291b'],...o});
const usGrey=(o:Partial<Theme>={})=>T({panel:['#3d4245','#1d2123'],lang:'en',...o});
const navy=(o:Partial<Theme>={})=>T({panel:['#4c5357','#262b2e'],grain:'matte',lang:'en',...o});
const soviet=(o:Partial<Theme>={})=>T({panel:['#5ea29f','#2d6764'],grain:'enamel',bezel:'#1e2b2c',label:'#f2efe0',ink:'#9cf6b8',
 sky:['#2b86c8','#8fcbe8'],ground:['#7c4a28','#3a2313'],accent:'#ff8a4a',lang:'ru',...o});
const rusBlack=(o:Partial<Theme>={})=>T({panel:['#25282b','#0e1011'],grain:'matte',lang:'ru',ink:'#7fe0ff',label:'#c9d1d4',sky:['#3b8fd4','#a3d6f0'],ground:['#9a6a3c','#4a3220'],...o});
const china=(o:Partial<Theme>={})=>T({panel:['#393d40','#191b1d'],grain:'matte',lang:'zh',ink:'#6fe8ff',label:'#d2d8d6',sky:['#1f6fb0','#7cc4e8'],ground:['#6e5a3a','#3a2f20'],...o});
const french=(o:Partial<Theme>={})=>T({panel:['#222426','#0b0c0d'],lang:'fr',label:'#e2ddc8',...o});
const C=(o:Partial<Cab>={}):Cab=>({depth:.5,shell:0x171c21,glare:0x36495c,alloy:0x6d8190,console:'knobs',hood:'flat',...o});
const ORIG='原创（无照片依据，只参考年代与产地的大致风格）';
const REAL16='F-16A/C 公开座舱照片的面板布局（前视窗控制板居中、左右多功能显示器、中央姿态仪和水平状态仪、左侧起落架手柄、右侧发动机仪表）；画面为原创游戏美术';
const REAL15='F-15A/C 公开座舱照片的面板布局（平显控制板居中、中央姿态仪和水平状态仪、右侧双发仪表列、左下起落架手柄）；雷达和告警显示器位置换成系统页；画面为原创游戏美术';

const legacyPlates:[number,number,number,number][]=[];
export const SPECS:Spec[]=[
{id:'f22',name:'F-22 RAPTOR',theme:T({panel:['#2b2f33','#121416'],grain:'matte',lang:'en',ink:'#5fe3c8'}),
 cab:C({glare:0x2a3138,alloy:0x56636c,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'text',x:40,y:20,w:170,h:52,color:'#5fe3c8'},{k:'lcd',x:654,y:20,w:170,h:52,src:'hdg'},
 {k:'keypad',x:352,y:12,cols:8,rows:2,kw:16,kh:14},
 {k:'mfd',x:338,y:66,w:188,h:184,page:'pfd'},
 {k:'mfd',x:84,y:100,w:150,h:150,page:'hsi'},{k:'mfd',x:630,y:100,w:150,h:150,page:'eng'},
 {k:'gearLamp',x:286,y:126},{k:'annun',x:553,y:104,cols:2,rows:4,cw:26,ch:16,labels:['GEN','HYD','OIL','OXY','ENG','FUEL','ICE','NAV']},
]},
{id:'f35a',name:'F–35A / HORIZON',theme:T({panel:['#243542','#080e16'],grain:'smooth',lang:'en',ink:'#79d6e2'}),
 cab:C({depth:.55}),basis:'厂商模拟器宽屏照片参考，画面为原创（沿用草稿已验收画面，只修问题）',plates:legacyPlates,inst:[]},
{id:'f15ex',name:'F-15EX',theme:usGrey({ink:'#8ef0ff',grain:'smooth',panel:['#3a3f43','#1a1d20']}),
 cab:C({glare:0x30383f,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[20,10,824,268]],inst:[
 {k:'wide',x:180,y:22,w:504,h:176,panes:['hsi','pfd'],title:'LAD'},
 {k:'adi',x:100,y:72,r:36},{k:'asi',x:100,y:172,r:30,max:2400},
 {k:'lcd',x:712,y:30,w:110,h:40,src:'mach'},{k:'lcd',x:712,y:84,w:110,h:40,src:'alt'},{k:'gearLamp',x:767,y:172},
 {k:'keypad',x:300,y:244,cols:10,rows:1,kw:22,kh:18,labels:'1234567890'},
]},
{id:'f16c',name:'F-16C',theme:usGrey({ink:'#9cf56a'}),cab:C({glare:0x2f3439,alloy:0x7a8288,console:'switches'}),basis:REAL16,
 plates:[[16,112,126,168],[142,100,580,184],[296,4,272,100],[722,24,128,256]],inst:[
 {k:'keypad',x:372,y:12,cols:5,rows:3,kw:20,kh:13},{k:'text',x:346,y:68,w:172,h:30},
 {k:'annun',x:304,y:14,cols:1,rows:4,cw:56,ch:12,labels:['ENG FIRE','HYD/OIL','FLCS','MASTER']},
 {k:'annun',x:506,y:14,cols:1,rows:4,cw:56,ch:12,labels:['CANOPY','TO/LDG','OXY LOW','ECM']},
 {k:'mfd',x:152,y:118,w:150,h:150,page:'hsi',title:'L MFD'},{k:'mfd',x:562,y:118,w:150,h:150,page:'eng',title:'R MFD'},
 {k:'asi',x:350,y:150,r:27,max:1600},{k:'adi',x:432,y:150,r:36},{k:'alt',x:514,y:150,r:27,style:'3hand'},
 {k:'clock',x:350,y:238,r:21},{k:'hsi',x:432,y:238,r:34},{k:'vsi',x:514,y:238,r:22},
 {k:'gearLamp',x:56,y:150},{k:'switches',x:36,y:244,n:3,dx:30},
 {k:'mini',x:756,y:66,r:27,label:'OIL',src:'oil'},{k:'mini',x:820,y:66,r:27,label:'NOZ',src:'thr'},
 {k:'mini',x:756,y:140,r:27,label:'RPM',src:'thr'},{k:'mini',x:820,y:140,r:27,label:'FTIT',src:'oil'},
 {k:'mini',x:788,y:222,r:32,label:'FUEL',src:'fuel'},
]},
{id:'fa18e',name:'F/A-18E',theme:navy({ink:'#a4e6ff'}),cab:C({glare:0x3a4248,alloy:0x8a949a,console:'knobs'}),basis:ORIG,
 plates:[[26,10,812,268]],inst:[
 {k:'mfd',x:56,y:42,w:150,h:150,page:'pfd',title:'L DDI'},{k:'mfd',x:658,y:42,w:150,h:150,page:'sys',title:'R DDI'},
 {k:'mfd',x:340,y:22,w:184,h:60,page:'data',keys:'top'},{k:'mfd',x:352,y:122,w:160,h:128,page:'chart'},
 {k:'adi',x:279,y:132,r:24},{k:'alt',x:279,y:204,r:24,style:'drum'},
 {k:'gearLamp',x:585,y:150,hook:true},{k:'annun',x:548,y:216,cols:3,rows:2,cw:26,ch:14,labels:['GEN','HYD','OIL','FUEL','HOOK','ICE']},
]},
{id:'f14d',name:'F-14D',theme:navy({panel:['#555b5e','#2a2e30'],ink:'#7dffa0',needle:'#fff4cc'}),cab:C({glare:0x3d4447,alloy:0x9b9f9a,console:'knobs',rivets:true}),basis:ORIG,
 plates:[[20,10,214,262],[236,10,392,262],[630,10,214,262]],inst:[
 {k:'asi',x:72,y:78,r:42,max:1600},{k:'vsi',x:72,y:202,r:34},
 {k:'alt',x:180,y:80,r:40,style:'drum'},{k:'mach',x:180,y:202,r:34},
 {k:'mfd',x:330,y:24,w:204,h:132,page:'adi',keys:'none',mono:'#7dffa0',title:'VDI'},{k:'hsi',x:432,y:234,r:44},
 {k:'annun',x:240,y:30,cols:2,rows:5,cw:36,ch:16,labels:['GEN','HYD','OIL','FUEL','HOOK','GEAR','OXY','ICE','NAV','CANOPY']},
 {k:'turn',x:276,y:206,r:30},
 {k:'clock',x:600,y:62,r:26},{k:'mini',x:690,y:70,r:30,label:'RPM',src:'thr'},{k:'mini',x:780,y:70,r:30,label:'RPM',src:'thr'},
 {k:'mini',x:600,y:175,r:30,label:'FUEL',src:'fuel'},{k:'gearLamp',x:690,y:162,hook:true},{k:'mini',x:780,y:175,r:30,label:'OIL',src:'oil'},
 {k:'switches',x:590,y:254,n:6,dx:30},
]},
{id:'typhoon',name:'TYPHOON',theme:usGrey({panel:['#2e3134','#141618'],grain:'matte',ink:'#c9b8ff',accent:'#ffcf6a'}),cab:C({glare:0x262b30,alloy:0x606a72,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:66,y:44,w:148,h:148,page:'hsi',title:'MHDD 1'},{k:'mfd',x:358,y:44,w:148,h:148,page:'pfd',title:'MHDD 2'},{k:'mfd',x:650,y:44,w:148,h:148,page:'eng',title:'MHDD 3'},
 {k:'annun',x:96,y:236,cols:8,rows:2,cw:40,ch:14,labels:['GEN','HYD','OIL','FUEL','OXY','ICE','NAV','GEAR','ENG','DOOR','BATT','AUX']},
 {k:'knobs',x:520,y:250,n:6,dx:30,r:9},{k:'gearLamp',x:760,y:250},
]},
{id:'rafale',name:'RAFALE M',theme:french({ink:'#7ff0d8',grain:'matte',panel:['#26292b','#0d0f10']}),cab:C({glare:0x22272b,alloy:0x5c666d,console:'levers',hood:'tall'}),basis:ORIG,
 plates:[[20,8,824,272]],inst:[
 {k:'mfd',x:52,y:70,w:150,h:150,page:'chart',keys:'side'},{k:'mfd',x:662,y:70,w:150,h:150,page:'sys',keys:'side'},
 {k:'mfd',x:290,y:30,w:284,h:110,page:'pfd',keys:'none',title:'VTH'},
 {k:'lcd',x:300,y:170,w:120,h:40,src:'spd'},{k:'lcd',x:444,y:170,w:120,h:40,src:'alt'},
 {k:'annun',x:300,y:234,cols:6,rows:1,cw:42,ch:16,labels:['HYDR','CARBU','HUILE','TRAIN','CROSSE','OXY']},
 {k:'gearLamp',x:250,y:150,hook:true},{k:'plate',x:127,y:30,text:'RAFALE M',size:14},
]},
{id:'gripen',name:'GRIPEN',theme:T({panel:['#3e4446','#1c2022'],lang:'sv',ink:'#ffd27a',grain:'smooth'}),cab:C({glare:0x30373a,alloy:0x737c80,console:'switches'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:84,y:40,w:130,h:170,page:'hsi',keys:'side'},{k:'mfd',x:367,y:40,w:130,h:170,page:'pfd',keys:'side'},{k:'mfd',x:650,y:40,w:130,h:170,page:'chart',keys:'side'},
 {k:'lcd',x:94,y:240,w:110,h:34,src:'spd'},{k:'lcd',x:660,y:240,w:110,h:34,src:'alt'},
 {k:'annun',x:336,y:246,cols:6,rows:1,cw:30,ch:18,labels:['OLJA','HYDR','BRÄNSLE','STÄLL','IS','GEN']},
 {k:'gearLamp',x:290,y:96},{k:'switches',x:262,y:204,n:3,dx:28},{k:'knobs',x:540,y:110,n:3,dx:34,r:10},{k:'mini',x:573,y:200,r:26,label:'BRÄNSLE',src:'fuel'},
]},
{id:'m2000',name:'MIRAGE 2000-5',theme:french({ink:'#9fe7ff'}),cab:C({glare:0x2a2d30,alloy:0x777d80,console:'knobs'}),basis:ORIG,
 plates:[[30,8,190,272],[232,8,400,272],[644,8,190,272]],inst:[
 {k:'mfd',x:60,y:26,w:130,h:110,page:'hsi'},{k:'mfd',x:674,y:26,w:130,h:110,page:'sys'},
 {k:'adi',x:432,y:140,r:62},{k:'asi',x:300,y:110,r:44,max:1600},{k:'alt',x:564,y:110,r:44,style:'3hand'},
 {k:'vsi',x:300,y:228,r:32},{k:'hsi',x:564,y:228,r:34},
 {k:'annun',x:60,y:182,cols:4,rows:3,cw:34,ch:16,labels:['HYDR','HUILE','CARBU','TRAIN','OXY','GEN','BATT','NAV']},
 {k:'knobs',x:692,y:202,n:4,dx:36,r:10},{k:'plate',x:432,y:262,text:'2000-5',size:13},
]},
{id:'su57',name:'СУ-57',theme:rusBlack({ink:'#7fe0ff'}),cab:C({glare:0x1d2124,alloy:0x4d565c,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:60,y:30,w:350,h:170,page:'pfd'},{k:'mfd',x:454,y:30,w:350,h:170,page:'chart'},
 {k:'lcd',x:90,y:238,w:120,h:36,src:'spd'},{k:'lcd',x:230,y:238,w:110,h:36,src:'alt'},
 {k:'keypad',x:360,y:242,cols:7,rows:2,kw:18,kh:13,labels:'1234567890АБВГ'},
 {k:'lcd',x:530,y:238,w:110,h:36,src:'hdg'},{k:'gearLamp',x:720,y:252},
]},
{id:'su35',name:'СУ-35С',theme:rusBlack({panel:['#33383b','#16191b'],ink:'#ffd36c',grain:'crinkle'}),cab:C({glare:0x262c30,alloy:0x5b656b,console:'knobs'}),basis:ORIG,
 plates:[[18,10,252,268],[272,10,320,268],[594,10,252,268]],inst:[
 {k:'mfd',x:44,y:42,w:200,h:200,page:'pfd'},{k:'mfd',x:620,y:42,w:200,h:200,page:'hsi'},
 {k:'adi',x:432,y:76,r:46,outside:true},{k:'asi',x:330,y:88,r:36,max:1600},{k:'alt',x:534,y:88,r:36,style:'drum'},
 {k:'hsi',x:432,y:190,r:42},{k:'mini',x:330,y:190,r:28,label:'ОБ',src:'thr'},{k:'mini',x:534,y:190,r:28,label:'ОБ',src:'thr'},
 {k:'annun',x:330,y:254,cols:6,rows:1,cw:30,ch:16,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2']},
]},
{id:'mig31',name:'МИГ-31БМ',theme:soviet({panel:['#5a9fa6','#2a646b']}),cab:C({glare:0x2a3a3c,alloy:0x8c9894,console:'levers',rivets:true}),basis:ORIG,
 plates:[[20,10,280,268],[306,10,252,268],[564,10,280,268]],inst:[
 {k:'mfd',x:332,y:34,w:200,h:150,page:'pfd',title:'МФИ'},
 {k:'adi',x:110,y:76,r:44,outside:true},{k:'asi',x:222,y:70,r:36,max:3000},{k:'hsi',x:110,y:198,r:40},{k:'vsi',x:222,y:182,r:32},
 {k:'alt',x:640,y:76,r:40,style:'3hand'},{k:'mach',x:752,y:76,r:36},
 {k:'mini',x:620,y:194,r:30,label:'ОБ',src:'thr'},{k:'mini',x:700,y:194,r:30,label:'ОБ',src:'thr'},{k:'mini',x:780,y:194,r:30,label:'Т°',src:'oil'},
 {k:'annun',x:330,y:228,cols:6,rows:2,cw:32,ch:15,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ']},
 {k:'clock',x:222,y:256,r:20},
]},
{id:'j20',name:'歼-20',theme:china({ink:'#62f0d0'}),cab:C({glare:0x22282c,alloy:0x56616a,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'text',x:320,y:10,w:224,h:40,color:'#62f0d0'},{k:'keypad',x:60,y:16,cols:8,rows:2,kw:16,kh:12},{k:'switches',x:668,y:42,n:6,dx:26},
 {k:'wide',x:60,y:64,w:744,h:168,panes:['hsi','pfd','eng']},
 {k:'annun',x:300,y:254,cols:8,rows:1,cw:30,ch:16,labels:['液压','滑油','燃油','起落架','发电','氧气','防冰','导航']},
 {k:'plate',x:150,y:262,text:'歼-20',size:13},
]},
{id:'j16',name:'歼-16',theme:china({panel:['#4a5054','#24282a'],ink:'#ffd36c',grain:'crinkle'}),cab:C({glare:0x30383d,alloy:0x707a80,console:'knobs'}),basis:ORIG,
 plates:[[30,8,232,272],[262,8,340,272],[602,8,232,272]],inst:[
 {k:'mfd',x:70,y:26,w:150,h:130,page:'pfd'},{k:'mfd',x:644,y:26,w:150,h:130,page:'chart'},{k:'mfd',x:342,y:122,w:180,h:128,page:'hsi'},
 {k:'adi',x:432,y:54,r:36},{k:'asi',x:300,y:62,r:30,max:2400},{k:'alt',x:564,y:62,r:30,style:'drum'},
 {k:'lcd',x:80,y:202,w:120,h:36,src:'spd'},{k:'hsi',x:270,y:212,r:30},{k:'vsi',x:594,y:212,r:30},{k:'lcd',x:664,y:202,w:120,h:36,src:'alt'},
]},
{id:'j10c',name:'歼-10C',theme:china({panel:['#202325','#0b0c0d'],ink:'#8cf58a'}),cab:C({glare:0x1f2326,alloy:0x535c62,console:'levers'}),basis:ORIG,
 plates:[[44,8,776,272]],inst:[
 {k:'mfd',x:80,y:62,w:150,h:150,page:'hsi'},{k:'mfd',x:332,y:28,w:200,h:200,page:'pfd'},{k:'mfd',x:634,y:62,w:150,h:150,page:'sys'},
 {k:'bars',x:90,y:246,w:130,h:14,n:16},{k:'annun',x:640,y:246,cols:5,rows:1,cw:30,ch:16,labels:['液压','滑油','燃油','起落架','氧气']},
 {k:'switches',x:650,y:34,n:5,dx:28},{k:'plate',x:155,y:26,text:'歼-10C',size:13},
]},
{id:'su34',name:'СУ-34',theme:soviet({panel:['#6f8a94','#3b525a'],grain:'matte',ink:'#ffd36c'}),cab:C({glare:0x34444a,alloy:0x8a979c,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[18,10,326,268],[344,10,176,268],[520,10,326,268]],inst:[
 {k:'mfd',x:40,y:42,w:170,h:150,page:'pfd'},{k:'adi',x:290,y:72,r:34,outside:true},{k:'asi',x:290,y:172,r:30,max:1600},
 {k:'mini',x:380,y:62,r:28,label:'ОБ',src:'thr'},{k:'mini',x:484,y:62,r:28,label:'ОБ',src:'thr'},{k:'clock',x:432,y:142,r:22},
 {k:'annun',x:348,y:192,cols:4,rows:2,cw:40,ch:16,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ']},{k:'gearLamp',x:432,y:258},
 {k:'alt',x:574,y:72,r:34,style:'drum'},{k:'hsi',x:574,y:172,r:30},{k:'mfd',x:654,y:42,w:170,h:150,page:'chart'},
]},
{id:'f4e',name:'F-4E PHANTOM II',theme:T({panel:['#2a2c2c','#121313'],lang:'en',label:'#efe9d2',needle:'#ffffff'}),cab:C({glare:0x2b2d2d,alloy:0x8f918a,console:'knobs',rivets:true}),basis:ORIG,
 plates:[[24,10,224,268],[250,10,382,268],[634,10,210,268]],inst:[
 {k:'adi',x:432,y:96,r:58},{k:'asi',x:300,y:86,r:44,max:1600},{k:'alt',x:564,y:86,r:44,style:'3hand'},
 {k:'hsi',x:432,y:226,r:50},{k:'vsi',x:300,y:212,r:36},{k:'turn',x:564,y:212,r:34},
 {k:'mach',x:170,y:80,r:36},{k:'clock',x:170,y:202,r:26},{k:'gearLamp',x:72,y:202},
 {k:'mini',x:700,y:72,r:32,label:'RPM',src:'thr'},{k:'mini',x:790,y:72,r:32,label:'RPM',src:'thr'},
 {k:'mini',x:700,y:184,r:32,label:'FUEL',src:'fuel'},{k:'mini',x:790,y:184,r:32,label:'OIL',src:'oil'},
]},
{id:'j35',name:'歼-35',theme:china({panel:['#2f3437','#14171a'],ink:'#a4e6ff',grain:'smooth'}),cab:C({glare:0x283036,alloy:0x5f6b73,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'wide',x:120,y:30,w:624,h:180,panes:['pfd','chart'],tabs:true},
 {k:'gearLamp',x:70,y:100,hook:true},{k:'adi',x:796,y:92,r:30},{k:'lcd',x:762,y:150,w:72,h:34,src:'hdg'},
 {k:'keypad',x:250,y:248,cols:12,rows:1,kw:22,kh:18,labels:'1234567890甲乙'},
 {k:'annun',x:590,y:248,cols:4,rows:1,cw:34,ch:18,labels:['尾钩','起落架','液压','燃油']},
]},
{id:'f16a',name:'F-16A',theme:usGrey({panel:['#45494b','#222527'],ink:'#8cf98c'}),cab:C({glare:0x34393c,alloy:0x80878b,console:'switches'}),basis:REAL16,
 plates:[[16,112,126,168],[142,26,580,258],[722,24,128,256]],inst:[
 {k:'mfd',x:160,y:40,w:128,h:110,page:'data',keys:'side',mono:'#8cf98c',title:'DISPLAY'},
 {k:'annun',x:160,y:168,cols:2,rows:3,cw:62,ch:14,labels:['ENG FIRE','HYD/OIL','FLCS','MASTER','TO/LDG','CANOPY']},
 {k:'asi',x:348,y:96,r:38,max:1600},{k:'adi',x:450,y:100,r:52},{k:'alt',x:560,y:96,r:38,style:'drum'},
 {k:'mini',x:348,y:214,r:28,label:'AOA',src:'hyd'},{k:'hsi',x:450,y:222,r:46},{k:'vsi',x:560,y:214,r:30},
 {k:'clock',x:650,y:96,r:24},{k:'switches',x:620,y:250,n:3,dx:26},
 {k:'gearLamp',x:56,y:150},{k:'switches',x:36,y:244,n:3,dx:30},
 {k:'mini',x:756,y:66,r:27,label:'OIL',src:'oil'},{k:'mini',x:820,y:66,r:27,label:'NOZ',src:'thr'},
 {k:'mini',x:756,y:140,r:27,label:'RPM',src:'thr'},{k:'mini',x:820,y:140,r:27,label:'FTIT',src:'oil'},
 {k:'mini',x:788,y:222,r:32,label:'FUEL',src:'fuel'},
]},
{id:'f16b',name:'F-16B',theme:usGrey({panel:['#484c4e','#242729'],ink:'#8cf98c'}),cab:C({glare:0x34393c,alloy:0x80878b,console:'switches'}),basis:REAL16+'（前舱与 F-16A 相同）',
 plates:[[16,112,126,168],[142,26,580,258],[722,24,128,256]],inst:[
 {k:'mfd',x:160,y:40,w:128,h:110,page:'data',keys:'side',mono:'#8cf98c',title:'DISPLAY'},
 {k:'annun',x:160,y:168,cols:2,rows:3,cw:62,ch:14,labels:['ENG FIRE','HYD/OIL','FLCS','MASTER','TO/LDG','CANOPY']},
 {k:'asi',x:348,y:96,r:38,max:1600},{k:'adi',x:450,y:100,r:52},{k:'alt',x:560,y:96,r:38,style:'drum'},
 {k:'mini',x:348,y:214,r:28,label:'AOA',src:'hyd'},{k:'hsi',x:450,y:222,r:46},{k:'vsi',x:560,y:214,r:30},
 {k:'clock',x:650,y:96,r:24},{k:'switches',x:620,y:250,n:3,dx:26},
 {k:'gearLamp',x:56,y:150},{k:'switches',x:36,y:244,n:3,dx:30},
 {k:'mini',x:756,y:66,r:27,label:'OIL',src:'oil'},{k:'mini',x:820,y:66,r:27,label:'NOZ',src:'thr'},
 {k:'mini',x:756,y:140,r:27,label:'RPM',src:'thr'},{k:'mini',x:820,y:140,r:27,label:'FTIT',src:'oil'},
 {k:'mini',x:788,y:222,r:32,label:'FUEL',src:'fuel'},
]},
{id:'f16d',name:'F-16D',theme:usGrey({ink:'#9cf56a',panel:['#3b4043','#1b1f21']}),cab:C({glare:0x2f3439,alloy:0x7a8288,console:'switches'}),basis:REAL16+'（前舱与 F-16C 相同）',
 plates:[[16,112,126,168],[142,100,580,184],[296,4,272,100],[722,24,128,256]],inst:[
 {k:'keypad',x:372,y:12,cols:5,rows:3,kw:20,kh:13},{k:'text',x:346,y:68,w:172,h:30},
 {k:'annun',x:304,y:14,cols:1,rows:4,cw:56,ch:12,labels:['ENG FIRE','HYD/OIL','FLCS','MASTER']},
 {k:'annun',x:506,y:14,cols:1,rows:4,cw:56,ch:12,labels:['CANOPY','TO/LDG','OXY LOW','ECM']},
 {k:'mfd',x:152,y:118,w:150,h:150,page:'hsi',title:'L MFD'},{k:'mfd',x:562,y:118,w:150,h:150,page:'eng',title:'R MFD'},
 {k:'asi',x:350,y:150,r:27,max:1600},{k:'adi',x:432,y:150,r:36},{k:'alt',x:514,y:150,r:27,style:'3hand'},
 {k:'clock',x:350,y:238,r:21},{k:'hsi',x:432,y:238,r:34},{k:'vsi',x:514,y:238,r:22},
 {k:'gearLamp',x:56,y:150},{k:'switches',x:36,y:244,n:3,dx:30},
 {k:'mini',x:756,y:66,r:27,label:'OIL',src:'oil'},{k:'mini',x:820,y:66,r:27,label:'NOZ',src:'thr'},
 {k:'mini',x:756,y:140,r:27,label:'RPM',src:'thr'},{k:'mini',x:820,y:140,r:27,label:'FTIT',src:'oil'},
 {k:'mini',x:788,y:222,r:32,label:'FUEL',src:'fuel'},
]},
{id:'f15a',name:'F-15A',theme:usGrey({panel:['#4b4f50','#272a2b'],label:'#f2efe2'}),cab:C({glare:0x3a3f41,alloy:0x8b9193,console:'knobs',rivets:true}),basis:REAL15,
 plates:[[16,10,212,272],[228,10,400,272],[628,10,220,272]],inst:[
 {k:'switches',x:350,y:24,n:6,dx:30},{k:'knobs',x:356,y:52,n:4,dx:50,r:9},
 {k:'mfd',x:36,y:24,w:160,h:132,page:'sys',title:'VSD'},
 {k:'annun',x:36,y:172,cols:3,rows:2,cw:52,ch:14,labels:['L GEN','R GEN','HYD','OIL','FUEL','CANOPY']},
 {k:'gearLamp',x:70,y:236},{k:'switches',x:140,y:250,n:3,dx:26},
 {k:'mini',x:296,y:110,r:30,label:'AOA',src:'hyd'},{k:'asi',x:296,y:210,r:36,max:2400},
 {k:'adi',x:432,y:124,r:50},{k:'hsi',x:432,y:234,r:40},
 {k:'alt',x:568,y:110,r:34,style:'drum'},{k:'vsi',x:568,y:214,r:30},
 {k:'mini',x:666,y:46,r:24,label:'RPM',src:'thr'},{k:'mini',x:730,y:46,r:24,label:'RPM',src:'thr'},
 {k:'mini',x:666,y:108,r:24,label:'FTIT',src:'oil'},{k:'mini',x:730,y:108,r:24,label:'FTIT',src:'oil'},
 {k:'mini',x:666,y:170,r:24,label:'NOZ',src:'thr'},{k:'mini',x:730,y:170,r:24,label:'NOZ',src:'thr'},
 {k:'mini',x:808,y:76,r:30,label:'FUEL',src:'fuel'},{k:'clock',x:808,y:170,r:22},
 {k:'annun',x:648,y:216,cols:3,rows:2,cw:58,ch:14,labels:['L ENG','R ENG','L BURN','R BURN','JFS','BLEED']},
]},
{id:'f15c',name:'F-15C',theme:usGrey({panel:['#45494b','#202325'],ink:'#ffd36c'}),cab:C({glare:0x353a3d,alloy:0x80878a,console:'levers'}),basis:REAL15,
 plates:[[16,10,212,272],[228,10,400,272],[628,10,220,272]],inst:[
 {k:'switches',x:350,y:24,n:6,dx:30},{k:'knobs',x:356,y:52,n:4,dx:50,r:9},
 {k:'mfd',x:36,y:24,w:160,h:132,page:'sys',title:'MPCD'},
 {k:'annun',x:36,y:172,cols:3,rows:2,cw:52,ch:14,labels:['L GEN','R GEN','HYD','OIL','FUEL','CANOPY']},
 {k:'gearLamp',x:70,y:236},{k:'switches',x:140,y:250,n:3,dx:26},
 {k:'mini',x:296,y:110,r:30,label:'AOA',src:'hyd'},{k:'asi',x:296,y:210,r:36,max:2400},
 {k:'adi',x:432,y:124,r:50},{k:'hsi',x:432,y:234,r:40},
 {k:'alt',x:568,y:110,r:34,style:'drum'},{k:'vsi',x:568,y:214,r:30},
 {k:'mini',x:666,y:46,r:24,label:'RPM',src:'thr'},{k:'mini',x:730,y:46,r:24,label:'RPM',src:'thr'},
 {k:'mini',x:666,y:108,r:24,label:'FTIT',src:'oil'},{k:'mini',x:730,y:108,r:24,label:'FTIT',src:'oil'},
 {k:'mini',x:666,y:170,r:24,label:'NOZ',src:'thr'},{k:'mini',x:730,y:170,r:24,label:'NOZ',src:'thr'},
 {k:'mini',x:808,y:76,r:30,label:'FUEL',src:'fuel'},{k:'clock',x:808,y:170,r:22},
 {k:'annun',x:648,y:216,cols:3,rows:2,cw:58,ch:14,labels:['L ENG','R ENG','L BURN','R BURN','JFS','BLEED']},
]},
{id:'f15e',name:'F-15E',theme:usGrey({panel:['#3f4345','#1c1f21'],ink:'#ff9fd0'}),cab:C({glare:0x313639,alloy:0x767d81,console:'switches',hood:'split'}),basis:ORIG,
 plates:[[18,8,828,272]],inst:[
 {k:'mfd',x:40,y:90,w:150,h:150,page:'adi',mono:'#7dff7a'},{k:'mfd',x:668,y:90,w:150,h:150,page:'chart',mono:'#7dff7a'},
 {k:'mfd',x:332,y:96,w:200,h:150,page:'hsi'},
 {k:'text',x:310,y:12,w:244,h:44,color:'#7dff7a'},{k:'keypad',x:210,y:14,cols:4,rows:3,kw:16,kh:11},{k:'keypad',x:578,y:14,cols:4,rows:3,kw:16,kh:11,labels:'ABCDEFGH1234'},
 {k:'adi',x:260,y:142,r:30},{k:'asi',x:260,y:222,r:26,max:2400},{k:'alt',x:600,y:142,r:30,style:'drum'},{k:'gearLamp',x:600,y:226},
]},
{id:'su27',name:'СУ-27С',theme:soviet(),cab:C({glare:0x2b3c3d,alloy:0x8e9a96,console:'levers',rivets:true}),basis:ORIG,
 plates:[[20,10,226,268],[248,10,370,268],[620,10,224,268]],inst:[
 {k:'adi',x:432,y:82,r:50,outside:true},{k:'hsi',x:432,y:214,r:46},{k:'asi',x:306,y:82,r:40,max:1600},{k:'alt',x:306,y:206,r:40,style:'1hand'},
 {k:'vsi',x:558,y:82,r:34},{k:'mach',x:558,y:206,r:34},
 {k:'annun',x:36,y:30,cols:3,rows:4,cw:54,ch:18,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ','ОБЛЕД','АКК']},
 {k:'clock',x:100,y:204,r:28},{k:'gearLamp',x:194,y:204},
 {k:'mini',x:680,y:76,r:32,label:'ОБ',src:'thr'},{k:'mini',x:780,y:76,r:32,label:'ОБ',src:'thr'},
 {k:'mini',x:680,y:196,r:30,label:'МАСЛ',src:'oil'},{k:'mini',x:780,y:196,r:30,label:'ТОПЛ',src:'fuel'},
]},
{id:'su27ub',name:'СУ-27УБ',theme:soviet(),cab:C({glare:0x2b3c3d,alloy:0x8e9a96,console:'levers',rivets:true}),basis:ORIG,
 plates:[[20,10,226,268],[248,10,370,268],[620,10,224,268]],inst:[
 {k:'adi',x:432,y:82,r:50,outside:true},{k:'hsi',x:432,y:214,r:46},{k:'asi',x:306,y:82,r:40,max:1600},{k:'alt',x:306,y:206,r:40,style:'1hand'},
 {k:'vsi',x:558,y:82,r:34},{k:'mach',x:558,y:206,r:34},
 {k:'annun',x:36,y:30,cols:3,rows:4,cw:54,ch:18,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ','ОБЛЕД','АКК']},
 {k:'clock',x:100,y:204,r:28},{k:'gearLamp',x:194,y:204},
 {k:'mini',x:680,y:76,r:32,label:'ОБ',src:'thr'},{k:'mini',x:780,y:76,r:32,label:'ОБ',src:'thr'},
 {k:'mini',x:680,y:196,r:30,label:'МАСЛ',src:'oil'},{k:'mini',x:780,y:196,r:30,label:'ТОПЛ',src:'fuel'},
]},
{id:'su30sm',name:'СУ-30СМ',theme:soviet({panel:['#4f8f93','#245558'],ink:'#ffd36c',grain:'matte'}),cab:C({glare:0x283a3c,alloy:0x86938f,console:'switches'}),basis:ORIG,
 plates:[[24,8,250,212],[280,8,304,212],[590,8,250,212],[24,212,816,68]],inst:[
 {k:'mfd',x:60,y:30,w:180,h:150,page:'pfd'},{k:'mfd',x:620,y:30,w:180,h:150,page:'chart'},
 {k:'adi',x:432,y:72,r:40,outside:true},{k:'asi',x:330,y:70,r:30,max:1600},{k:'alt',x:534,y:70,r:30,style:'drum'},
 {k:'hsi',x:432,y:172,r:36},{k:'vsi',x:330,y:172,r:28},{k:'mach',x:534,y:172,r:28},
 {k:'annun',x:90,y:228,cols:5,rows:2,cw:30,ch:16,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГЕН','О2','ПОЖАР','ФОНАРЬ']},
 {k:'knobs',x:330,y:252,n:5,dx:34,r:10},{k:'keypad',x:650,y:228,cols:5,rows:2,kw:22,kh:14,labels:'1234567890'},
]},
{id:'su33',name:'СУ-33',theme:soviet({panel:['#64a6a2','#326d69'],needle:'#ffffff',accent:'#ffd36c'}),cab:C({glare:0x2e3f40,alloy:0x95a19c,console:'levers',rivets:true,hood:'split'}),basis:ORIG,
 plates:[[24,10,436,268],[466,10,374,268]],inst:[
 {k:'adi',x:250,y:118,r:58,outside:true},{k:'hsi',x:250,y:246,r:34},{k:'asi',x:110,y:80,r:40,max:1600},{k:'alt',x:110,y:200,r:40,style:'3hand'},
 {k:'vsi',x:390,y:80,r:34},{k:'mach',x:390,y:198,r:34},
 {k:'gearLamp',x:486,y:120,hook:true},{k:'mini',x:570,y:76,r:32,label:'ОБ',src:'thr'},{k:'mini',x:660,y:76,r:32,label:'ОБ',src:'thr'},{k:'mini',x:750,y:76,r:32,label:'МАСЛ',src:'oil'},
 {k:'annun',x:540,y:162,cols:5,rows:3,cw:48,ch:16,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','ГАК','О2','ПОЖАР','ФОНАРЬ','ГЕН','АКК']},
 {k:'plate',x:660,y:250,text:'СУ-33',size:14},
]},
{id:'j11b',name:'歼-11B',theme:china({panel:['#45494c','#212426'],ink:'#ffcb74',grain:'crinkle'}),cab:C({glare:0x33393d,alloy:0x737c82,console:'knobs'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:70,y:28,w:130,h:100,page:'pfd'},{k:'mfd',x:664,y:28,w:130,h:100,page:'hsi'},
 {k:'mfd',x:250,y:150,w:130,h:100,page:'eng'},{k:'mfd',x:484,y:150,w:130,h:100,page:'chart'},
 {k:'adi',x:432,y:60,r:34},{k:'asi',x:330,y:62,r:28,max:2400},{k:'alt',x:534,y:62,r:28,style:'drum'},
 {k:'lcd',x:70,y:182,w:110,h:36,src:'spd'},{k:'gearLamp',x:126,y:252},
 {k:'annun',x:664,y:170,cols:3,rows:3,cw:46,ch:16,labels:['液压','滑油','燃油','起落架','发电','氧气','防冰','导航','电瓶']},
 {k:'switches',x:680,y:264,n:4,dx:30},
]},
{id:'j15',name:'歼-15',theme:china({panel:['#4d5357','#25292c'],ink:'#a4e6ff'}),cab:C({glare:0x353d42,alloy:0x7b858b,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[24,8,816,272]],inst:[
 {k:'mfd',x:50,y:82,w:160,h:150,page:'hsi'},{k:'mfd',x:322,y:92,w:220,h:160,page:'pfd'},{k:'mfd',x:654,y:82,w:160,h:150,page:'sys'},
 {k:'lcd',x:250,y:16,w:100,h:34,src:'spd'},{k:'adi',x:432,y:38,r:26},{k:'lcd',x:514,y:16,w:100,h:34,src:'alt'},
 {k:'gearLamp',x:266,y:152,hook:true},{k:'annun',x:570,y:112,cols:2,rows:4,cw:30,ch:16,labels:['尾钩','起落架','液压','燃油','滑油','氧气','发电','防冰']},
 {k:'plate',x:110,y:32,text:'歼-15',size:13},
]},
{id:'meteorf8',name:'METEOR F.8',theme:T({panel:['#393c39','#131514'],lang:'en'}),cab:C({depth:.448,alloy:0x928c7b,glare:0x393b39}),
 basis:'馆藏照片参考，机械表组合为原创（沿用草稿已验收画面，只修问题）',plates:legacyPlates,inst:[]},
{id:'mirage3c',name:'MIRAGE IIIC',theme:french({panel:['#1d1f20','#09090a'],needle:'#ffffff',label:'#f1ead0'}),cab:C({glare:0x232526,alloy:0x8a8c86,console:'knobs',rivets:true}),basis:ORIG,
 plates:[[20,10,404,268],[430,10,414,120],[430,136,414,142]],inst:[
 {k:'asi',x:86,y:84,r:42,max:2400},{k:'alt',x:86,y:206,r:42,style:'3hand'},{k:'adi',x:236,y:140,r:68},
 {k:'mach',x:372,y:76,r:30},{k:'vsi',x:372,y:206,r:30},
 {k:'annun',x:456,y:28,cols:6,rows:2,cw:58,ch:20,labels:['HYDR','HUILE','CARBU','TRAIN','GEN','OXY','BATT','NAV']},
 {k:'switches',x:480,y:110,n:9,dx:38},
 {k:'hsi',x:500,y:210,r:44},{k:'mini',x:610,y:206,r:34,label:'N %',src:'thr'},{k:'mini',x:700,y:206,r:30,label:'T°',src:'oil'},
 {k:'clock',x:790,y:180,r:24},{k:'gearLamp',x:790,y:240},
]},
{id:'t4',name:'Т-4 СОТКА',theme:soviet({panel:['#61a6a1','#2f6a65'],accent:'#ffd36c'}),cab:C({glare:0x2b3d3d,alloy:0x91a09a,console:'levers',rivets:true,hood:'split'}),basis:ORIG,
 plates:[[20,10,280,268],[306,10,252,268],[564,10,280,268]],inst:[
 {k:'mfd',x:322,y:30,w:220,h:150,page:'periscope',keys:'none'},
 {k:'adi',x:120,y:80,r:44,outside:true},{k:'asi',x:240,y:76,r:34,max:3600},{k:'alt',x:240,y:192,r:34,style:'1hand'},{k:'hsi',x:120,y:206,r:40},
 {k:'vsi',x:624,y:76,r:34},{k:'mach',x:624,y:192,r:34},{k:'mini',x:744,y:76,r:34,label:'ОБ',src:'thr'},{k:'mini',x:744,y:192,r:34,label:'ОБ',src:'thr'},
 {k:'annun',x:322,y:206,cols:6,rows:2,cw:34,ch:16,labels:['ГИДР','МАСЛ','ТОПЛ','ШАССИ','НОС','ГЕН','О2','ПОЖАР']},
 {k:'plate',x:432,y:262,text:'Т-4  ·  СОТКА',size:13},
]},
{id:'h6k',name:'轰-6K',theme:china({panel:['#7b7a70','#47463f'],grain:'matte',label:'#1d1e1b',ink:'#8ef0ff'}),cab:C({glare:0x4b4a43,alloy:0x8f8e84,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[14,10,360,268],[376,10,112,268],[490,10,360,268]],inst:[
 {k:'mfd',x:40,y:40,w:140,h:130,page:'pfd'},{k:'mfd',x:232,y:40,w:116,h:130,page:'hsi',keys:'side'},
 {k:'adi',x:432,y:60,r:28},{k:'lcd',x:382,y:110,w:100,h:34,src:'alt'},{k:'clock',x:432,y:190,r:22},
 {k:'mfd',x:514,y:40,w:116,h:130,page:'eng',keys:'side'},{k:'mfd',x:682,y:40,w:140,h:130,page:'pfd'},
 {k:'keypad',x:380,y:236,cols:5,rows:2,kw:17,kh:14},
 {k:'annun',x:60,y:222,cols:5,rows:2,cw:34,ch:15,labels:['液压','滑油','燃油','起落架','发电','氧气','防冰','导航','电瓶','舱门']},
 {k:'annun',x:630,y:222,cols:5,rows:2,cw:34,ch:15,labels:['发动机','滑油','燃油','液压','发电','氧气','防冰','导航','电瓶','舱门']},
]},
{id:'tu22m',name:'ТУ-22М3',theme:soviet({panel:['#7894a0','#3e5560'],grain:'enamel',label:'#f4f0e2'}),cab:C({glare:0x384a52,alloy:0x9aa6aa,console:'levers',rivets:true,hood:'split'}),basis:ORIG,
 plates:[[16,10,282,268],[300,10,264,268],[566,10,282,268]],inst:[
 {k:'adi',x:100,y:82,r:42,outside:true},{k:'asi',x:212,y:72,r:32,max:2400},{k:'alt',x:212,y:172,r:32,style:'drum'},{k:'hsi',x:100,y:206,r:38},
 {k:'mini',x:370,y:72,r:28,label:'ОБ',src:'thr'},{k:'mini',x:494,y:72,r:28,label:'ОБ',src:'thr'},
 {k:'mini',x:370,y:172,r:26,label:'Т°',src:'oil'},{k:'mini',x:494,y:172,r:26,label:'Т°',src:'oil'},{k:'gearLamp',x:432,y:140},{k:'clock',x:432,y:250,r:22},
 {k:'asi',x:654,y:72,r:32,max:2400},{k:'adi',x:764,y:82,r:38,outside:true},{k:'alt',x:654,y:172,r:32,style:'1hand'},{k:'vsi',x:764,y:198,r:32},
]},
{id:'b1b',name:'B-1B',theme:usGrey({panel:['#4a4d4e','#252728'],ink:'#7dffa0',label:'#f0ede0'}),cab:C({glare:0x383b3c,alloy:0x8a8e8f,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[24,10,816,268]],inst:[
 {k:'tape',x:60,y:30,w:56,h:200,src:'spd'},{k:'tape',x:140,y:30,w:56,h:200,src:'alt'},
 {k:'adi',x:432,y:92,r:56},{k:'hsi',x:432,y:222,r:46},{k:'vsi',x:300,y:92,r:36},{k:'mach',x:300,y:212,r:32},
 {k:'mfd',x:560,y:40,w:140,h:110,page:'data',keys:'side',mono:'#7dffa0'},
 {k:'annun',x:560,y:200,cols:4,rows:3,cw:36,ch:14,labels:['ENG','HYD','OIL','FUEL','GEAR','OXY','GEN','ICE','NAV','WING','AUX','DOOR']},
 {k:'tape',x:742,y:30,w:30,h:200,src:'thr'},{k:'tape',x:792,y:30,w:30,h:200,src:'thr'},
]},
{id:'b2',name:'B-2 SPIRIT',theme:T({panel:['#1f2123','#0a0b0c'],grain:'matte',lang:'en',ink:'#ffcb74',label:'#c9c4b0'}),cab:C({glare:0x1c1e20,alloy:0x4d5357,console:'switches',hood:'tall'}),basis:ORIG,
 plates:[[14,8,836,272]],inst:[
 {k:'mfd',x:36,y:44,w:166,h:150,page:'pfd'},{k:'mfd',x:244,y:44,w:166,h:150,page:'hsi'},{k:'mfd',x:452,y:44,w:166,h:150,page:'eng'},{k:'mfd',x:660,y:44,w:166,h:150,page:'sys'},
 {k:'lcd',x:60,y:238,w:110,h:36,src:'spd'},{k:'lcd',x:190,y:238,w:120,h:36,src:'alt'},
 {k:'keypad',x:330,y:240,cols:10,rows:2,kw:18,kh:13},{k:'gearLamp',x:620,y:252},
 {k:'annun',x:680,y:238,cols:4,rows:2,cw:34,ch:14,labels:['ENG','HYD','FUEL','GEAR','GEN','OXY','ICE','DOOR']},
]},
{id:'b21',name:'B-21',theme:T({panel:['#a3abb0','#646d73'],grain:'smooth',lang:'en',ink:'#47d7ff',label:'#1f2629',mark:'#f4f6f6',screen:'#0a1419'}),
 cab:C({glare:0x7d878c,alloy:0xc4cbcf,shell:0x3a4044,console:'none',hood:'tall'}),basis:ORIG,
 plates:[],inst:[
 {k:'mfd',x:40,y:24,w:380,h:200,page:'pfd',keys:'none'},{k:'mfd',x:444,y:24,w:380,h:200,page:'chart',keys:'none'},
 {k:'lcd',x:60,y:244,w:110,h:32,src:'hdg'},{k:'bars',x:200,y:252,w:180,h:12,n:20},
 {k:'keypad',x:560,y:248,cols:8,rows:1,kw:26,kh:16,labels:'ABCDEFGH'},{k:'plate',x:470,y:257,text:'B-21',size:12},
]},
{id:'h6n',name:'轰-6N',theme:china({panel:['#5f6462','#30332f'],ink:'#ffd36c',grain:'crinkle'}),cab:C({glare:0x3d413e,alloy:0x868b86,console:'levers',hood:'split'}),basis:ORIG,
 plates:[[16,8,832,196],[16,206,832,74]],inst:[
 {k:'mfd',x:40,y:30,w:200,h:150,page:'pfd'},{k:'mfd',x:332,y:30,w:200,h:150,page:'chart'},{k:'mfd',x:624,y:30,w:200,h:150,page:'eng'},
 {k:'annun',x:40,y:216,cols:4,rows:3,cw:36,ch:14,labels:['液压','滑油','燃油','起落架','发电','氧气','防冰','导航','电瓶','舱门','空调','座椅']},
 {k:'adi',x:270,y:240,r:30},{k:'lcd',x:330,y:220,w:110,h:34,src:'alt'},{k:'lcd',x:460,y:220,w:110,h:34,src:'spd'},
 {k:'gearLamp',x:620,y:240},{k:'knobs',x:690,y:242,n:4,dx:36,r:10},
]},
];
// 10 new jets (new-jets/cockpit/galleryCabinNewJets.ts)
SPECS.push(...NEW_SPECS);
// Real-panel layouts (instrumentLayouts.ts) replace the earlier era/origin-style
// faces. Colours, grain and the 3D dressing parameters (cab) are kept.
for(const s of SPECS){
 const l=LAYOUTS[s.id];if(!l)continue;
 if(s.id==='f35a')s.name='F-35A';
 s.inst=l.inst;s.plates=l.plates??s.plates;s.theme={...s.theme,units:l.units};s.basis=l.basis;s.fid=l.fid;s.src=l.src;s.shape=l.shape;
}
// Cold War US/Soviet jets and prototypes not in the game yet: ready for when their models arrive.
SPECS.push(...CW_SPECS);
// Early jets and trainers (heritageRows.ts).
SPECS.push(...HERITAGE_SPECS);
for(const s of SPECS){const l=TYPE_LAYOUTS[s.id];if(!l)continue;
 s.inst=l.inst;s.plates=l.plates??[];s.theme={...s.theme,...l.theme,units:l.units};s.cab={...s.cab,...l.cab};s.basis=l.basis;s.fid=l.fid;s.src=l.src;s.shape=l.shape;}
/** All types now use the layout painter; the draft artwork for Meteor F.8 and F-35A is retired. */
export const LEGACY=new Set<string>();
export const specOf=(id:string)=>SPECS.find(s=>s.id===id);
export type {Inst};

// ---------- control grips and laser aiming, chosen per type ----------
const STICK:Record<Stick,string[]>={
 side:['f22','f35a','f16a','f16b','f16c','f16d','rafale','b21'],
 spade:['meteorf8'],
 russian:['su57','su35','mig31','su34','su27','su27ub','su30sm','su33','t4','j11b','j15','j16'],
 yoke:['h6k','h6n','tu22m'],
 center:['f15ex','fa18e','f14d','typhoon','gripen','m2000','j20','j10c','f4e','j35','f15a','f15c','f15e','mirage3c','b1b','b2'],
};
const THROTTLE:Record<Throttle,string[]>={
 single:['f35a','f16a','f16b','f16c','f16d','gripen','m2000','j10c','mirage3c','b21'],
 twin:['meteorf8','f22','f15ex','fa18e','f14d','typhoon','rafale','su57','su35','mig31','j20','j16','su34','f4e','j35','f15a','f15c','f15e','su27','su27ub','su30sm','su33','j11b','j15'],
 pedestal2:['h6k','h6n','tu22m'],
 pedestal4:['t4','b1b','b2'],
};
/** Fictional laser aiming effect only on multirole and strike types. F-35A has no
 * head-up glass in reality, so it gets the beam without the glass. */
const GREEN='#5dff86',RED='#ff4a3a';
const LASER:Record<string,ControlSpec['laser']>={
 f15e:{color:GREEN,hud:true},f15ex:{color:GREEN,hud:true},fa18e:{color:GREEN,hud:true},f16c:{color:GREEN,hud:true},f16d:{color:GREEN,hud:true},
 f35a:{color:GREEN,hud:false},rafale:{color:GREEN,hud:true},typhoon:{color:GREEN,hud:true},gripen:{color:GREEN,hud:true},m2000:{color:GREEN,hud:true},
 su34:{color:RED,hud:true},su30sm:{color:RED,hud:true},j16:{color:GREEN,hud:true},j10c:{color:GREEN,hud:true},
};
for(const [k,v] of Object.entries(NEW_STICK))STICK[k as Stick].push(...(v??[]));
for(const [k,v] of Object.entries(NEW_THROTTLE))THROTTLE[k as Throttle].push(...(v??[]));
Object.assign(LASER,NEW_LASER);
for(const [k,v] of Object.entries(CW_STICK))STICK[k as Stick].push(...(v??[]));
for(const [k,v] of Object.entries(CW_THROTTLE))THROTTLE[k as Throttle].push(...(v??[]));
for(const [k,v] of Object.entries(HERITAGE_STICK))STICK[k as Stick].push(...(v??[]));
for(const [k,v] of Object.entries(HERITAGE_THROTTLE))THROTTLE[k as Throttle].push(...(v??[]));
export function controlsOf(id:string):ControlSpec|undefined{
 const stick=(Object.keys(STICK) as Stick[]).find(k=>STICK[k].includes(id));
 const throttle=(Object.keys(THROTTLE) as Throttle[]).find(k=>THROTTLE[k].includes(id));
 if(!stick||!throttle)return;
 const grip=stick==='russian'?0x2a211b:stick==='spade'?0x2b2724:stick==='yoke'?0x3a3f42:0x1a1b1c;
 // The earlier fictional head-up glass is replaced by the real-type HUD (hudCombiner.ts); the beam effect stays.
 const laser=LASER[id];
 return {stick,throttle,grip,laser:laser&&{...laser,hud:false}};
}
