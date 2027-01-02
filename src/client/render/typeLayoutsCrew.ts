/** Front panels that run across the whole cabin: side-by-side attack aircraft and bombers. The board is fitted from wall to
 * wall, so the left pilot sits at x = 217 and the other crew member at x = 647; the middle belongs to both. Positions follow
 * published photographs and are approximate. */
import {G,R,gau,slab,plate,sw,knb,bank,type TypeLayout} from './typeParts';
import type {Inst} from './galleryCabinFaces';

const RED='#ff5a45',AMB='#ffc14a',GRN='#8fe08a';
/** the same set of instruments again, moved sideways: the second pilot's half */
const again=(dx:number,list:Inst[]):Inst[]=>list.map(i=>({...i,x:i.x+dx}) as Inst);
const RPM=(x:number,y:number,r:number,label:string,e=0)=>gau(x,y,r,'rpm',0,110,20,label,{div:10,sub:4,e,from:-145,sweep:290,nums:.23,zones:[[65,98,G],[101,104,R]]});
const EGT=(x:number,y:number,r:number,label:string,e=0,max=1000)=>gau(x,y,r,'egt',200,max,200,label,{div:100,e,nums:.23});
const DECK=(mid=236):[number,number][]=>[[6,34],[40,10],[824,10],[858,34],[858,176],[530,196],[508,mid],[356,mid],[334,196],[6,176]];

const TU_PILOT:Inst[]=[
 {k:'kus',x:112,y:46,r:26,max:2500},{k:'adi',x:217,y:54,r:32,outside:true},{k:'alt',x:284,y:44,r:25,style:'1hand'},{k:'uap',x:112,y:106,r:25,amax:20,gmax:3},
 {k:'hsi',x:217,y:128,r:31},gau(284,104,25,'vs',-100,100,50,'ДА-100',{rate:true,div:10,sub:5}),gau(161,36,13.5,'ralt',0,1500,500,'РВ-5',{div:100,pow:.6,from:0,sweep:320}),{k:'clock',x:164,y:96,r:19},{k:'turn',x:284,y:158,r:20}];
const H6_PILOT:Inst[]=[{k:'mfd',x:112,y:30,w:84,h:96,page:'pfd'},{k:'mfd',x:232,y:30,w:84,h:96,page:'hsi'}];
const B1_PILOT:Inst[]=[
 {k:'vtape',x:88,y:32,w:22,h:92,v:'mach',step:.1,span:.5,label:'M'},{k:'vtape',x:124,y:32,w:30,h:92,v:'iasKt',step:50,span:240,label:'KTS'},{k:'mfd',x:174,y:28,w:88,h:82,page:'adi',mono:'#b6ffbf',keys:'none'},
 {k:'vtape',x:280,y:32,w:32,h:92,v:'altFt',step:500,span:2600,label:'ALT FT'},{k:'hsi',x:217,y:150,r:28},{k:'gm',x:152,y:160,r:17,min:-1,max:4,limit:3},{k:'adi',x:282,y:160,r:18}];
const B2_PILOT:Inst[]=[{k:'mfd',x:34,y:36,w:68,h:88,page:'eng'},{k:'mfd',x:138,y:30,w:68,h:94,page:'pfd'},{k:'mfd',x:242,y:30,w:68,h:94,page:'hsi'}];

const TU16_PILOT:Inst[]=[
 gau(112,46,26,'ias',0,1200,200,'КУС-1200',{div:100,sub:4,from:0,sweep:336,unit:'КМ/ЧАС ×100'}),{k:'adi',x:217,y:52,r:31},gau(284,46,26,'alt',0,10000,1000,'ВД-17',{div:1000,sub:2,from:0,sweep:360,count:5}),gau(112,108,25,'vs',-50,50,10,'ВР-50',{rate:true,unit:'М/СЕК'}),
 {k:'comp',x:217,y:126,r:31,label:'ГПК-48'},{k:'comp',x:284,y:108,r:25,label:'АРК-5',radio:true},gau(164,36,14,'ralt',0,1200,400,'РВ',{div:100,from:0,sweep:320}),{k:'turn',x:164,y:98,r:18},gau(160,152,18,'mach',.3,1,.1,'М',{from:-150,sweep:300})];
const F3D_LEFT:Inst[]=[
 {k:'asi',x:105,y:44,r:22,max:600,machWin:true},{k:'adi',x:218,y:54,r:32},{k:'alt',x:157,y:42,r:20,style:'3hand'},{k:'hsi',x:217,y:128,r:30},gau(103,106,23,'fpm',-6000,6000,2000,'V/S',{rate:true,div:1000,sub:2}),{k:'turn',x:158,y:100,r:21},{k:'clock',x:54,y:112,r:18}];

export const CREW_LAYOUTS:Record<string,TypeLayout>={
// ---------------------------------------------------------------- Su-24M
su24:{units:'met',fid:'partial',basis:'苏-24М：并列双座，一整块仪表板横贯全舱；左边飞行员面前是圆表，中间竖排双发表和后掠角，右边领航员面前是雷达显示管和「卡拉」电视显示管，下面带操作键盘',
 src:['English Wikipedia: Sukhoi Su-24','苏-24М 座舱公开照片'],
 theme:{panel:['#6fa39e','#3f6b68'],grain:'enamel',label:'#f4f1e4'},
 shape:{outline:[DECK()],crest:{line:[[-8,-32],[36,0],[150,6],[284,6],[380,-2],[824,0],[872,-32]],over:54,mid:46,thick:18}},
 inst:[
 {k:'kus',x:106,y:46,r:26,max:1600},{k:'uap',x:106,y:106,r:25,amax:25,gmax:7},{k:'mech',x:36,y:40,w:36,h:42},{k:'clock',x:54,y:112,r:18},
 gau(158,38,17,'ralt',0,1500,500,'РВ-21',{div:100,pow:.6,from:0,sweep:320}),{k:'adi',x:217,y:54,r:32,outside:true},{k:'hsi',x:217,y:128,r:31},gau(160,102,20,'fix',0,160,40,'КИСЛ',{fix:120}),
 {k:'alt',x:284,y:46,r:26,style:'1hand'},gau(284,106,25,'vs',-200,200,100,'ДА-200',{rate:true,div:10,sub:5}),gau(284,160,20,'sweep',16,72,14,'КРЫЛО',{from:-150,sweep:200,col:'#ffd27a'}),
 RPM(346,42,21,'ОБ Л'),RPM(398,42,21,'ОБ П',1),EGT(346,94,21,'Т°С Л'),EGT(398,94,21,'Т°С П',1),{k:'fbar',x:430,y:24,w:34,h:90,label:'ТОПЛ'},gau(372,146,22,'hyd',0,300,100,'ГИДРО'),
 ...bank(404,132,40,14,2,[['ПОЖ Л',RED],['ПОЖ П',RED],['ОТКАЗ',RED],['ГЕН',AMB],['ФОРС',GRN,'ab'],['ТОРМ',GRN,'brk']]),sw(370,214,8,18),
 {k:'kus',x:512,y:42,r:22,max:1600},{k:'adi',x:512,y:100,r:24,outside:true},{k:'mfd',x:556,y:28,w:128,h:104,page:'scope',mono:'#c9f5a0',keys:'none',title:'ОРИОН-А'},{k:'mfd',x:708,y:34,w:88,h:82,page:'tv',mono:'#d8ddd6',keys:'none',title:'КАЙРА'},
 knb(570,164,5,24,7),{k:'keypad',x:706,y:144,cols:5,rows:2,kw:14,kh:12,labels:'1234567890'},...bank(806,36,38,14,1,[['РПО',GRN],['ГЛАВН',RED],['ПНС',GRN],['РСБН',GRN],['МИС',GRN],['АВАР',RED]])]},

// ---------------------------------------------------------------- Su-34
su34:{units:'met',fid:'photo',basis:'苏-34：并列双座玻璃座舱，一整块黑灰仪表板，每人面前一大一小两块彩屏，中间再放一块，带按键面板和备用姿态、速度、高度小表；平显在左座',
 src:['English Wikipedia: Sukhoi Su-34','苏-34 座舱公开照片'],
 theme:{panel:['#3b4346','#1a1f21'],grain:'matte',ink:'#8fe4ff'},
 shape:{outline:[DECK(240)],crest:{line:[[-8,-32],[36,0],[130,8],[304,8],[432,0],[560,8],[734,8],[828,0],[872,-32]],over:56,mid:50,thick:18}},
 inst:[
 {k:'mfd',x:38,y:36,w:76,h:82,page:'eng'},{k:'mfd',x:150,y:30,w:134,h:112,page:'pfd'},{k:'adi',x:332,y:150,r:20,outside:true},
 {k:'pages',x:316,y:26,w:62,h:42,kind:'comm'},{k:'keypad',x:318,y:82,cols:4,rows:3,kw:13,kh:11,labels:'1234567890АБ'},{k:'mfd',x:402,y:36,w:82,h:88,page:'hsi'},{k:'pages',x:380,y:148,w:104,h:40,kind:'stby'},
 {k:'mfd',x:520,y:36,w:76,h:82,page:'sys'},{k:'mfd',x:632,y:30,w:134,h:112,page:'chart'},...bank(786,40,40,14,1,[['ПОЖАР',RED],['ОТКАЗ',RED],['ОСТ',AMB],['ГИДРО',AMB],['ФОРС',GRN,'ab'],['ТОРМ',GRN,'brk']]),
 {k:'mech',x:378,y:200,w:42,h:34},{k:'clock',x:462,y:216,r:16},...bank(42,136,38,14,2,[['ГЛАВН',RED],['САУ',GRN],['РЭБ',GRN],['ОСО',GRN]]),knb(530,150,4,22,7)]},

// ---------------------------------------------------------------- F-111F
f111:{units:'imp',fid:'photo',basis:'F-111F：并列双座，一整块仪表板；左座用竖向带式表（迎角、空速、高度、升降速度）夹着姿态仪，中间双发表、后掠角和油量，右座武器官面前是雷达显示器和 Pave Tack 虚像显示器',
 src:['twz.com「Flying the iconic swing-wing F-111」','MIT OCW 16.885J: F-111 system study','F-111F 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#3f4547','#1c2022'],grain:'crinkle'},
 shape:{outline:[DECK(228)],crest:{line:[[-8,-34],[36,-2],[110,8],[330,8],[392,-4],[472,-4],[530,8],[760,8],[828,-2],[872,-34]],over:56,mid:44,thick:18}},
 inst:[
 {k:'adi',x:54,y:60,r:22},{k:'asi',x:54,y:122,r:22,max:800},{k:'vtape',x:94,y:28,w:22,h:96,v:'aoa',step:5,span:26,label:'AOA'},{k:'vtape',x:132,y:28,w:32,h:96,v:'iasKt',step:50,span:240,label:'KTS'},{k:'adi',x:220,y:58,r:36},{k:'hsi',x:220,y:138,r:32},
 {k:'vtape',x:274,y:28,w:34,h:96,v:'altFt',step:500,span:2600,label:'ALT FT'},{k:'vtape',x:324,y:28,w:22,h:96,v:'fpm',step:1000,span:7000,label:'V/S'},{k:'clock',x:150,y:160,r:16},
 RPM(382,48,21,'L RPM'),RPM(432,48,21,'R RPM',1),EGT(382,100,21,'L TIT',0,1400),EGT(432,100,21,'R TIT',1,1400),gau(382,152,21,'sweep',16,72,14,'WING SWEEP',{from:-150,sweep:210,col:'#ffd27a'}),gau(432,152,21,'fuelLb',0,35000,10000,'FUEL',{div:1000}),{k:'gearLamp',x:406,y:200},
 {k:'mfd',x:484,y:38,w:84,h:86,page:'tv',mono:'#c9ffcf',keys:'none',title:'PAVE TACK'},{k:'mfd',x:592,y:30,w:122,h:104,page:'scope',mono:'#9cff7a',keys:'none',title:'ATTACK RADAR'},knb(606,166,4,26,7),{k:'keypad',x:736,y:38,cols:4,rows:4,kw:14,kh:12,labels:'123N456S789E0C#W'},
 ...bank(734,112,36,14,2,[['TFR',GRN],['ARM',RED],['LASER',AMB],['BOMB',GRN]]),...bank(478,150,36,14,2,[['L FIRE',RED],['R FIRE',RED],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']])]},

// ---------------------------------------------------------------- A-6E
a6:{units:'imp',fid:'photo',basis:'A-6E：并列双座但不对称：左座正前方是大竖向显示器（VDI），圆表围在两边；中间一列双发表；右座轰炸员面前是带长筒罩的搜索雷达和红外显示器',
 src:['twz.com「Confessions of an A-6 Intruder pilot」','A-6 flight manual（archive.org 扫描件）','A-6E 座舱公开照片（美国海军航空博物馆）'],
 theme:{panel:['#353b3d','#15191b'],grain:'matte'},
 shape:{outline:[[[6,36],[44,10],[470,10],[486,26],[824,26],[858,50],[858,184],[530,196],[508,232],[356,232],[334,196],[6,176]]],crest:{line:[[-8,-34],[40,-2],[130,8],[320,8],[466,-2],[490,-18],[828,-18],[872,-46]],over:58,mid:44,thick:18}},
 inst:[
 {k:'mfd',x:160,y:28,w:114,h:96,page:'adi',mono:'#b6ffbf',keys:'side'},{k:'asi',x:112,y:48,r:26,max:600},{k:'aoa',x:112,y:108,r:24,max:30,mode:'units',on:22},{k:'adi',x:54,y:58,r:22},{k:'gm',x:54,y:118,r:21,min:-3,max:8,limit:6.5},
 {k:'hsi',x:217,y:170,r:22},{k:'alt',x:324,y:46,r:25,style:'3hand'},gau(324,104,24,'fpm',-6000,6000,2000,'V/S',{rate:true,div:1000,sub:2}),gau(290,164,19,'raltFt',0,5000,1000,'RAD ALT',{div:1000,pow:.55,from:0,sweep:320}),
 RPM(383,42,20,'L RPM'),RPM(433,42,20,'R RPM',1),EGT(383,92,20,'L EGT'),EGT(433,92,20,'R EGT',1),gau(383,144,20,'pph',0,8000,2000,'FF',{div:1000}),gau(433,144,20,'fuelLb',0,16000,4000,'FUEL',{div:1000}),
 {k:'mfd',x:494,y:46,w:82,h:82,page:'tv',mono:'#d6ffd9',keys:'none',title:'FLIR'},{k:'mfd',x:598,y:42,w:124,h:104,page:'scope',mono:'#9cff7a',keys:'none',title:'SEARCH RADAR'},knb(740,154,4,24,7),{k:'keypad',x:742,y:46,cols:5,rows:4,kw:14,kh:12,labels:'123NE456SW789*C0#-+.'},
 ...bank(742,118,40,14,2,[['ARM',RED],['ATTACK',GRN]]),...bank(370,182,38,14,3,[['FIRE',RED],['CAUTION',AMB],['HOOK',GRN],['GEAR',GRN,'gear'],['BRAKE',GRN,'brk'],['LAUNCH',AMB]]),{k:'clock',x:512,y:168,r:14}]},

// ---------------------------------------------------------------- Sukhoi T-4
t4:{units:'met',fid:'photo',basis:'苏霍伊 Т-4（100 号机）：三倍音速试验机，绿松石色漆；机头放平时前面没有窗，靠中间的潜望镜显示屏看外面，所以它放在正中；四台发动机的转速、排温成两排，还有重心和机头位置指示；两侧各一组飞行表',
 src:['English Wikipedia: Sukhoi T-4','Т-4 座舱公开照片（莫尼诺博物馆）'],
 theme:{panel:['#68a9a0','#386a65'],grain:'enamel',label:'#f4f1e4'},
 shape:{outline:[DECK(232)],crest:{line:[[-8,-32],[36,0],[300,4],[344,12],[520,12],[564,4],[828,0],[872,-32]],over:48,mid:56,thick:18}},
 inst:[
 ...[{k:'kus',x:112,y:46,r:26,max:3500},{k:'adi',x:217,y:54,r:32,outside:true},{k:'alt',x:284,y:46,r:25,style:'1hand'},gau(112,106,25,'mach',.4,3.2,.4,'ЧИСЛО М',{from:-150,sweep:300}),{k:'hsi',x:217,y:128,r:31},gau(284,106,25,'vs',-200,200,100,'ДА-200',{rate:true,div:10,sub:5})] as Inst[],
 {k:'uap',x:161,y:102,r:14.5,amax:20,gmax:3},gau(161,38,14,'fix',0,12,4,'НОС',{fix:0,unit:'ГРАД',col:'#ffd27a'}),{k:'mech',x:36,y:40,w:36,h:42},{k:'clock',x:54,y:116,r:18},
 {k:'mfd',x:372,y:28,w:120,h:84,page:'periscope',keys:'none',title:'ПЕРИСКОП'},gau(336,50,18,'fix',20,50,10,'ЦТ %',{fix:36}),gau(530,50,18,'hyd',0,300,100,'ГИДРО'),gau(336,102,18,'fuel',0,60000,20000,'ТОПЛ Т',{div:1000}),gau(530,102,18,'cabin',0,20,5,'УВПД'),
 ...[0,1,2,3].map(k=>RPM(372+k*41,160,16,'ОБ '+(k+1),k)),...[0,1,2,3].map(k=>EGT(372+k*41,202,16,'Т°С '+(k+1),k)),
 {k:'kus',x:580,y:46,r:23,max:3500},{k:'adi',x:647,y:54,r:32,outside:true},{k:'alt',x:714,y:46,r:23,style:'1hand'},{k:'hsi',x:647,y:128,r:31},gau(580,106,23,'mach',.4,3.2,.4,'ЧИСЛО М',{from:-150,sweep:300}),{k:'uap',x:712,y:106,r:25,amax:20,gmax:3},
 ...bank(754,34,42,14,2,[['ПОЖАР 1',RED],['ПОЖАР 2',RED],['ПОЖАР 3',RED],['ПОЖАР 4',RED],['ОТКАЗ',RED],['ЭДСУ',AMB],['ГЕН',AMB],['НОС ВН',GRN],['ШАССИ',GRN,'gear'],['ФОРС',GRN,'ab']]),sw(764,144,4,20)]},

// ---------------------------------------------------------------- Tu-22M3
tu22m:{units:'met',fid:'photo',basis:'图-22М3：四人机组的前两座，蓝灰色漆，左右各一组完整圆表，中间是双发转速、排温、油量和后掠角；起落架、襟翼指示在中间下方；没有彩屏（未升级型）',
 src:['English Wikipedia: Tupolev Tu-22M','图-22М3 座舱公开照片'],
 theme:{panel:['#7d9db0','#46606f'],grain:'enamel',label:'#f4f1e4'},
 shape:{outline:[DECK()],crest:{line:[[-8,-32],[36,0],[200,6],[432,2],[664,6],[828,0],[872,-32]],over:54,mid:50,thick:18}},
 inst:[
 ...TU_PILOT,{k:'mech',x:38,y:42,w:38,h:44},gau(56,122,20,'fix',0,160,40,'КИСЛ',{fix:120}),
 RPM(348,44,23,'НК-25 Л'),RPM(402,44,23,'НК-25 П',1),EGT(348,98,22,'Т°С Л'),EGT(402,98,22,'Т°С П',1),gau(460,44,24,'fuel',0,54000,18000,'ТОПЛИВО Т',{div:1000,from:-130,sweep:260}),gau(460,98,22,'sweep',20,65,15,'КРЫЛО',{from:-150,sweep:200,col:'#ffd27a'}),
 ...bank(362,132,44,14,3,[['ПОЖАР Л',RED],['ПОЖАР П',RED],['ОТКАЗ',RED],['ГЕН Л',AMB],['ГЕН П',AMB],['ГИДРО',AMB],['ФОРСАЖ',GRN,'ab'],['ТОРМОЗ',GRN,'brk'],['ШАССИ',GRN,'gear']]),sw(374,216,7,20),
 ...again(430,TU_PILOT),gau(800,54,22,'cabin',0,20,5,'УВПД'),gau(800,114,22,'hyd',0,300,100,'ГИДРО')]},

// ---------------------------------------------------------------- H-6K / H-6N
h6k:{units:'met',fid:'partial',basis:'轰-6К：一整块仪表板，正副驾驶各两块液晶显示器，中间一块发动机和燃油显示、一块导航，下面一排备用姿态、空速、高度圆表；标注用中文；排列按公开照片近似',
 src:['English Wikipedia: Xi\'an H-6','轰-6К 座舱公开照片与央视公开画面'],
 theme:{panel:['#59615f','#2c3130'],grain:'matte'},
 shape:{outline:[DECK(240)],crest:{line:[[-8,-32],[36,0],[180,8],[330,8],[432,2],[534,8],[684,8],[828,0],[872,-32]],over:58,mid:52,thick:18}},
 inst:[
 ...H6_PILOT,{k:'mfd',x:350,y:36,w:62,h:84,page:'eng'},{k:'mfd',x:450,y:30,w:70,h:92,page:'chart'},...again(444,H6_PILOT),
 {k:'mech',x:36,y:44,w:40,h:46},{k:'clock',x:56,y:120,r:18},...bank(806,40,38,14,1,[['主告警',AMB],['火警 左',RED],['火警 右',RED],['液压',AMB],['发电',AMB],['起落架',GRN,'gear'],['减速',GRN,'brk']]),
 {k:'adi',x:428,y:170,r:20,outside:true},{k:'kus',x:376,y:166,r:20,max:1200},{k:'alt',x:480,y:166,r:20,style:'1hand'},knb(120,160,5,24,7),knb(580,160,5,24,7),{k:'keypad',x:380,y:204,cols:7,rows:2,kw:13,kh:11,labels:'1234567890北南东西'}]},
// ---------------------------------------------------------------- B-1B
b1b:{units:'imp',fid:'photo',basis:'B-1B：前面两座，仪表板横贯全舱；每人一组竖向带式马赫、空速、高度表夹着竖向状态显示器，下面是水平状态仪；中间四台 F101 的竖条发动机表并排，旁边燃油和后掠角；用操纵杆而不是方向盘',
 src:['English Wikipedia: Rockwell B-1 Lancer','B-1B 座舱公开照片（美国空军）'],
 theme:{panel:['#4a4f50','#232728'],grain:'matte'},
 shape:{outline:[DECK(226)],crest:{line:[[-8,-32],[36,0],[160,8],[280,8],[400,2],[464,2],[584,8],[704,8],[828,0],[872,-32]],over:62,mid:54,thick:18}},
 inst:[
 ...B1_PILOT,...again(430,B1_PILOT),{k:'mech',x:34,y:46,w:38,h:44},{k:'clock',x:54,y:120,r:17},
 ...['rpm','egt','pph'].flatMap((v,j)=>[0,1].map(k=>({k:'vtape',x:336+(j*2+k)*21+(k?0:0),y:34,w:13,h:78,v,step:v==='rpm'?10:v==='egt'?100:2000,span:v==='rpm'?60:v==='egt'?500:9000,label:''} as Inst))),
 plate(354,132,'RPM %',5.5),plate(396,132,'EGT',5.5),plate(438,132,'FF',5.5),gau(488,50,20,'sweep',15,67.5,17.5,'SWEEP',{from:-150,sweep:210,col:'#ffd27a'}),gau(488,98,20,'fuelLb',0,300000,50000,'FUEL',{div:1000}),
 ...bank(346,148,40,14,4,[['FIRE 1',RED],['FIRE 2',RED],['FIRE 3',RED],['FIRE 4',RED],['TFR',GRN],['SCAS',AMB],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),{k:'gearLamp',x:432,y:202},...bank(760,40,40,14,2,[['CAUTION',AMB],['OXY',AMB],['BAY 1',GRN],['BAY 2',GRN],['BAY 3',GRN],['NUC LK',GRN]])]},

// ---------------------------------------------------------------- B-2A
b2:{units:'imp',fid:'photo',basis:'B-2A：两人机组，每人面前三到四块 6 英寸彩色显示器排成一排（全机八块），中间共用数据输入面板，下面只留很小的备用圆表；没有平显，深灰色',
 src:['English Wikipedia: Northrop B-2 Spirit','B-2A 座舱公开照片（美国空军）'],
 theme:{panel:['#3c4143','#191d1e'],grain:'matte'},
 shape:{outline:[DECK(232)],crest:{line:[[-8,-32],[36,0],[110,8],[330,8],[432,4],[534,8],[754,8],[828,0],[872,-32]],over:74,mid:66,thick:18}},
 inst:[
 ...B2_PILOT,{k:'mfd',x:346,y:30,w:68,h:94,page:'sys'},{k:'mfd',x:450,y:30,w:68,h:94,page:'chart'},...B2_PILOT.map(i=>({...i,x:864-i.x-('w' in i?i.w:0)}) as Inst),
 {k:'keypad',x:366,y:150,cols:8,rows:2,kw:13,kh:11,labels:'1234567890NSEWCL'},{k:'pages',x:370,y:190,w:58,h:34,kind:'comm'},{k:'adi',x:456,y:206,r:15},{k:'asi',x:494,y:206,r:13,max:600},
 ...bank(140,144,42,14,4,[['FIRE',RED],['CAUTION',AMB],['BAY L',GRN],['BAY R',GRN]]),...bank(540,144,42,14,4,[['GEAR',GRN,'gear'],['BRAKE',GRN,'brk'],['ANT RET',GRN],['CLDS',AMB]]),knb(52,154,2,26,7),knb(786,154,2,26,7)]},

// ---------------------------------------------------------------- B-21
b21:{units:'imp',fid:'inferred',basis:'B-21：座舱没有公开照片，只知道是数字化玻璃座舱；这里按每人一块整幅宽屏、中间触控面板推断，照实标成推断',
 src:['English Wikipedia: Northrop Grumman B-21 Raider（座舱未公开）'],
 theme:{panel:['#4a5052','#202425'],grain:'matte'},
 shape:{outline:[DECK(222)],crest:{line:[[-8,-32],[36,0],[90,8],[360,8],[432,2],[504,8],[774,8],[828,0],[872,-32]],over:74,mid:66,thick:18}},
 inst:[
 {k:'wide',x:46,y:30,w:322,h:118,panes:['eng','pfd','hsi']},{k:'wide',x:496,y:30,w:322,h:118,panes:['chart','pfd','sys']},
 {k:'pages',x:394,y:32,w:76,h:50,kind:'comm'},{k:'keypad',x:398,y:98,cols:4,rows:3,kw:15,kh:13,labels:'123456789*0#'},{k:'pages',x:392,y:164,w:80,h:42,kind:'stby'},...bank(200,164,44,14,3,[['CAUTION',AMB],['GEAR',GRN,'gear'],['BRAKE',GRN,'brk']]),...bank(520,164,44,14,3,[['BAY',GRN],['ANT',GRN],['FIRE',RED]])]},

// ---------------------------------------------------------------- Tu-16
tu16:{units:'met',fid:'partial',basis:'图-16：正副驾驶并排，一整块深灰皱纹漆仪表板左右各一套飞行表，中间是两台 АМ-3 的转速、排气温度、滑油压力和燃油流量，再下面是自动驾驶 АП-6Е 和弹舱灯，用驾驶盘；没有找到逐项图例，排列按公开照片近似',
 src:['English Wikipedia: Tupolev Tu-16','图-16 座舱公开照片（莫尼诺、基辅博物馆）'],
 theme:{panel:['#4e5553','#242928'],grain:'crinkle',sky:['#1c2022','#0e1011'],ground:['#2b2723','#171411']},
 shape:{outline:[DECK(240)],crest:{line:[[-8,-32],[36,0],[432,6],[828,0],[872,-32]],over:54,mid:52,thick:18}},
 inst:[
 ...TU16_PILOT,...again(430,TU16_PILOT),{k:'mech',x:38,y:42,w:38,h:44},gau(56,122,20,'fix',0,160,40,'КИСЛ',{fix:122}),gau(800,54,22,'cabin',0,12,3,'КАБИНА'),gau(800,114,22,'hyd',0,300,100,'ГИДРО'),
 RPM(346,42,23,'АМ-3 Л'),RPM(400,42,23,'АМ-3 П',1),EGT(346,98,22,'Т°С Л',0,900),EGT(400,98,22,'Т°С П',1,900),gau(456,42,23,'fuel',0,36000,12000,'КЕРОСИН Т',{div:1000,from:-130,sweep:260}),gau(456,98,22,'oil',0,8,2,'МАСЛО'),gau(346,150,19,'ff',0,9000,3000,'РАСХОД',{div:1000}),
 ...bank(376,134,40,14,3,[['ПОЖ Л',RED],['ПОЖ П',RED],['ГЕН',AMB],['ЛЮК',GRN],['АП-6Е',GRN],['ОСТ',AMB],['ШАССИ',GRN,'gear'],['ЩИТКИ',GRN],['АНТИОБЛ',GRN]]),sw(374,218,7,20)]},
// ---------------------------------------------------------------- Tu-22B
tu22b:{units:'met',fid:'partial',basis:'图-22Б：实机只有一名飞行员、坐在偏左，右半边仪表板是燃油、重心、襟翼和自动驾驶的管理表；模型里有右座，这里右边仍按管理面板做，不摆第二套飞行表；超音速，所以有 М 数表和重心指示；没有找到逐项图例，排列按公开照片近似',
 src:['English Wikipedia: Tupolev Tu-22','图-22 座舱公开照片'],
 theme:{panel:['#6f9592','#3c5b59'],grain:'enamel',label:'#f4f1e4'},
 shape:{outline:[DECK(232)],crest:{line:[[-8,-32],[36,0],[217,10],[400,2],[828,0],[872,-32]],over:60,mid:48,thick:18}},
 inst:[
 ...TU_PILOT,{k:'mech',x:38,y:42,w:38,h:44},gau(56,122,20,'fix',0,160,40,'КИСЛ',{fix:120}),
 RPM(348,44,23,'ВД-7 Л'),RPM(402,44,23,'ВД-7 П',1),EGT(348,98,22,'Т°С Л'),EGT(402,98,22,'Т°С П',1),gau(460,44,24,'mach',.4,1.6,.2,'ЧИСЛО М',{from:-150,sweep:300}),gau(460,98,22,'fix',20,50,10,'ЦТ %',{fix:34}),
 ...bank(362,132,44,14,3,[['ПОЖАР Л',RED],['ПОЖАР П',RED],['ОТКАЗ',RED],['ГЕН',AMB],['КРЕН',AMB],['ГИДРО',AMB],['ФОРСАЖ',GRN,'ab'],['ТОРМОЗ',GRN,'brk'],['ШАССИ',GRN,'gear']]),sw(374,214,7,20),
 ...[0,1,2,3].map(k=>gau(540+k*58,46,24,'fuel',0,14000,7000,'БАК '+(k+1),{div:1000,from:-130,sweep:260,share:.25})),...[0,1,2,3].map(k=>gau(540+k*58,104,22,k%2?'hyd':'ff',0,k%2?300:20000,k%2?100:5000,k%2?'ГИДРО '+(k>1?2:1):'РАСХОД '+(k>1?'П':'Л'),{div:k%2?1:1000})),
 {k:'mfd',x:766,y:34,w:70,h:72,page:'scope',mono:'#c9f5a0',keys:'none'},...bank(532,142,44,14,5,[['АП',GRN],['КРЫЛО',GRN],['ХВОСТ',GRN],['ПЕРЕКАЧ',AMB],['СЛИВ',RED],['ЛЮК',GRN],['РЛС',GRN],['ПУШКА',GRN],['ОБОГРЕВ',GRN],['КОНД',GRN]])]},
// ---------------------------------------------------------------- F3D-2
f3d2:{units:'imp',fid:'partial',basis:'F3D-2：并排双座夜间战斗机，左座飞行表，中间双发表，右座雷达员面前是 AN/APQ-35 的搜索和跟踪两块显示器；黑色板；没有找到逐项图例，排列按公开照片近似',
 src:['English Wikipedia: Douglas F3D Skyknight','F3D-2 座舱公开照片（美国海军航空博物馆）'],
 theme:{panel:['#2f3436','#131618'],grain:'matte'},
 shape:{outline:[DECK(228)],crest:{line:[[-8,-32],[36,0],[217,8],[432,2],[647,8],[828,0],[872,-32]],over:54,mid:44,thick:18}},
 inst:[
 ...F3D_LEFT,{k:'mech',x:34,y:40,w:34,h:42},{k:'gm',x:284,y:46,r:24,min:-3,max:8,limit:5},gau(284,104,23,'raltFt',0,1000,500,'RAD ALT',{div:100,from:0,sweep:320}),
 RPM(342,44,22,'L RPM'),RPM(394,44,22,'R RPM',1),EGT(342,96,21,'L EGT'),EGT(394,96,21,'R EGT',1),gau(446,44,22,'fuelLb',0,12000,4000,'FUEL',{div:1000}),gau(446,96,21,'psi',0,100,50,'OIL PSI'),
 ...bank(354,128,38,14,3,[['FIRE L',RED],['FIRE R',RED],['HYD',AMB],['GEAR',GRN,'gear'],['BRAKE',GRN,'brk'],['HOOK',GRN]]),sw(380,210,6,20),
 {k:'mfd',x:522,y:36,w:96,h:96,page:'scope',mono:'#ffcf7a',keys:'none',title:'SEARCH'},{k:'mfd',x:652,y:44,w:82,h:82,page:'chart',mono:'#ffcf7a',keys:'none',title:'TRACK'},knb(536,166,5,26,7),{k:'alt',x:784,y:56,r:24,style:'3hand'},{k:'asi',x:784,y:116,r:23,max:600}]},
};
CREW_LAYOUTS.h6n={...CREW_LAYOUTS.h6k!,basis:'轰-6N：同轰-6К 一类的玻璃仪表板，机头装受油管，左侧多一只受油指示灯；排列按公开照片近似',inst:[...CREW_LAYOUTS.h6k!.inst,slab(40,148,50,14,'受油就绪',GRN)]};
