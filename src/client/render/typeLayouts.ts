/** Front panels rebuilt one aircraft at a time (second pass over instrumentLayouts.ts). Every entry has its own panel
 * outline, instrument set, dial scales, lettering and colours; nothing is shared between types except the drawing code.
 *
 * Basis of each arrangement is in `basis`, sources in `src`. Instrument names, numbers and dial ranges follow the lists in
 * publicly available manuals; positions follow those lists and published cockpit photographs, and are approximate. The
 * artwork is drawn from scratch: no photo, texture or model is copied. Canvas coordinates: 864 × 288. */
import {G,R,gau,slab,plate,sw,knb,lamp,bank,type TypeLayout} from './typeParts';
import {GLASS_LAYOUTS} from './typeLayoutsGlass';
import {SOVIET_LAYOUTS} from './typeLayoutsSoviet';
import {WEST_LAYOUTS} from './typeLayoutsWest';
import {CREW_LAYOUTS} from './typeLayoutsCrew';

const STEAM:Record<string,TypeLayout>={
// ---------------------------------------------------------------- MiG-15bis
mig15:{units:'met',fid:'photo',basis:'米格-15比斯：飞行手册仪表板图例 31 项中的主要仪表（ВД-17 高度表、КУС-1200 空速表、АЧС-1 时钟、АГК-47Б 地平仪、ВАР-75 升降速度表、ДГМК-3 罗盘、АРК-5 无线电罗盘、ТЭ-15 转速表、ТГЗ-47 排温表、ЭМИ-3Р 三针表、КЭС-857 油量表、УВПД-3 座舱压力表、М-0.95 马赫表、ПРВ-46 无线电高度表等），板面中央有改出螺旋用的白色竖线；位置按公开照片近似',
 src:['DCS: MiG-15bis Flight Manual，图 4.5 仪表板图例（仪表名称与编号）','米格-15比斯座舱公开照片'],
 theme:{panel:['#4a5254','#23292b'],grain:'crinkle',face:'#0a0b0b',needle:'#f4efd9',accent:'#ff8a4a'},
 shape:{outline:[[[10,34],[118,8],[330,0],[534,0],[746,8],[854,34],[854,262],[690,284],[174,284],[10,262]]],crest:{line:[[-8,-30],[110,-4],[300,9],[564,9],[754,-4],[872,-30]],over:58,mid:66,thick:17}},
 inst:[
 {k:'stripe',x:428,y:30,w:8,h:252,col:'#e9e6da'},
 gau(58,86,26,'fix',0,160,40,'КИСЛОРОД',{fix:118,zones:[[0,30,R]],unit:'КГ/СМ²'}),gau(58,160,24,'fix',0,60,20,'ИК-14',{fix:31}),
 {k:'alt',x:140,y:70,r:38,style:'3hand'},{k:'clock',x:236,y:38,r:25},
 gau(236,120,44,'ias',0,1200,200,'СКОРОСТЬ',{div:100,sub:4,from:0,sweep:336,unit:'КМ/ЧАС ×100',zones:[[1040,1076,R]],two:'tas',pow:.86}),
 {k:'adi',x:350,y:90,r:46},{k:'comp',x:350,y:212,r:45,label:'ДГМК-3'},
 gau(140,164,34,'ralt',0,1200,200,'ПРВ-46',{div:100,sub:2,from:0,sweep:324,unit:'М ×100'}),
 gau(236,226,32,'mach',.3,1,.1,'ЧИСЛО М',{zones:[[.92,1,R]],from:-150,sweep:300,nums:.19}),
 {k:'mech',x:104,y:216,w:72,h:54},lamp(34,214,1,10,6,'r','ШАССИ'),lamp(34,246,1,10,6,'g','ЩИТКИ'),lamp(72,246,1,10,6,'y','300 Л'),
 gau(514,86,38,'vs',-75,75,25,'ВАР-75',{rate:true,unit:'М/СЕК'}),
 {k:'comp',x:514,y:186,r:38,label:'АРК-5',radio:true},
 gau(610,76,40,'rpm',0,110,10,'ТЭ-15',{div:10,sub:2,from:-150,sweep:300,unit:'ОБ/МИН ×10%',zones:[[46,92,G],[99,102,R]]}),
 gau(704,74,36,'egt',200,900,100,'ТГЗ-47',{div:100,from:-140,sweep:280,unit:'°С ×100',zones:[[690,720,R]]}),
 gau(612,176,38,'oil',0,8,2,'ЭМИ-3Р',{sub:4,from:-150,sweep:120,unit:'МАСЛО'}),
 gau(704,166,33,'fuel',0,1200,200,'КЭС-857',{div:100,from:-130,sweep:260,unit:'КЕРОСИН Л',zones:[[0,300,R]]}),
 gau(792,88,28,'fix',-30,30,10,'ВА-340',{fix:8,from:-60,sweep:120,sub:2,unit:'28 В'}),
 gau(792,166,30,'cabin',0,12,2,'УВПД-3',{from:-150,sweep:210,unit:'КАБИНА КМ'}),gau(792,236,24,'fix',0,100,20,'ЭМ-10',{fix:42}),
 ...bank(556,236,62,15,3,[['ГЕНЕРАТОР','#ff6a4a'],['ЗАПУСК ЗАПР.','#ff6a4a'],['БАК 2 ПУСТ','#ffc14a'],['ФОТО С-13','#8fe08a'],['МАРКЕР','#f2efe2'],['ПОЖАР','#ff5a45']]),
 sw(480,262,3,18),knb(276,266,1,20,7)]},

// ---------------------------------------------------------------- F-86F
f86:{units:'imp',fid:'photo',basis:'F-86F：飞行手册仪表板 34 项中的主要仪表（左侧液压与无线电罗盘、空速、马赫；中间姿态仪、从动罗盘；右侧转速、排温、燃油流量、油量、滑油；下排升降速度、转弯侧滑、座舱高度），左下起落架手柄；位置按公开照片近似',
 src:['DCS: F-86F Flight Manual，4.2 仪表板条目（仪表名称与单位）','F-86F 座舱公开照片'],
 theme:{panel:['#3c4143','#1c2022'],grain:'crinkle',accent:'#ffb347'},
 shape:{outline:[[[6,58],[92,30],[196,4],[668,4],[772,30],[858,58],[858,250],[640,284],[224,284],[6,250]]],crest:{line:[[-8,-54],[88,-20],[200,7],[330,12],[534,12],[664,7],[776,-20],[872,-54]],over:66,mid:76,thick:19}},
 inst:[
 gau(50,110,26,'hydPsi',0,4000,1000,'HYD PRESS',{div:1000,unit:'PSI ×1000',zones:[[2700,3300,G]]}),gau(50,182,25,'fix',0,400,100,'LOADMETER',{fix:110,div:100}),
 {k:'comp',x:128,y:82,r:36,label:'RADIO COMPASS',radio:true},
 gau(230,66,42,'iasKt',0,700,100,'AIRSPEED',{sub:4,from:0,sweep:344,unit:'KNOTS',div:100,zones:[[600,620,R]],pow:.9}),
 gau(128,172,34,'mach',.4,1.3,.1,'MACH',{from:-150,sweep:300,nums:.17}),
 {k:'adi',x:340,y:84,r:50},{k:'comp',x:340,y:206,r:46,label:'DIRECTIONAL IND.'},
 {k:'alt',x:230,y:166,r:42,style:'3hand'},
 gau(458,64,31,'g',-5,10,5,'ACCEL G',{sub:5,from:-225,sweep:270,zones:[[7.3,10,R]]}),
 {k:'turn',x:458,y:146,r:34},gau(458,232,34,'fpm',-6000,6000,2000,'RATE OF CLIMB',{rate:true,div:1000,sub:4,unit:'FT/MIN ×1000'}),
 gau(556,62,38,'rpm',0,110,10,'TACHOMETER',{div:10,from:-140,sweep:300,unit:'% RPM ×10',zones:[[60,98,G],[100,103,R]]}),
 gau(654,74,35,'egt',0,1000,200,'EXHAUST TEMP',{div:100,sub:4,unit:'°C ×100',zones:[[300,620,G],[690,720,R]]}),
 gau(556,154,34,'pph',0,12000,2000,'FUEL FLOW',{div:1000,unit:'LBS/HR ×1000'}),gau(654,164,34,'fuelLb',0,4000,500,'FUEL QTY',{div:100,unit:'LBS ×100',zones:[[0,400,R]]}),
 gau(744,98,30,'psi',0,100,20,'OIL PRESS',{unit:'PSI',zones:[[15,40,G]]}),gau(744,178,30,'cabin',0,15,5,'CABIN ALT',{sub:5,unit:'×1000 M'}),
 {k:'clock',x:814,y:128,r:25},gau(814,196,24,'fix',0,30,10,'VOLTS',{fix:27.6,sub:5}),
 ...bank(186,220,48,17,2,[['INSTR PWR\nOFF','#ffb347'],['ALT ON','#ffb347'],['T.O. TRIM','#8fe08a'],['GEN OFF','#ff6a4a']]),
 ...bank(510,212,54,18,3,[['FWD FIRE','#ff5a45'],['AFT FIRE','#ff5a45'],['EMER FUEL','#ffb347']]),
 {k:'gearLamp',x:82,y:242},sw(520,262,4,22),knb(636,262,2,26,8),plate(754,238,'LANDING LIGHT',6.5),sw(740,268,2,26)]},

// ---------------------------------------------------------------- F-16C Block 50
f16c:{units:'imp',fid:'photo',basis:'F-16C Block 50：左多功能显示器上方是威胁告警方位显示与告警灯，中间平显下方是前上方控制面板，姿态仪左右夹着竖带式迎角表和升降速度表，左空速/马赫、右高度表，下面水平状态仪；中右一列滑油压力、喷口、转速、涡轮温度；右多功能显示器上方是数据输入显示、备用地平仪和燃油流量。油量表真机在右副仪表板，这里移到中间左下',
 src:['Hoggit Wiki「Instrument Panel」（F-16C 各部件相对位置）','F-16C Block 50 座舱公开照片'],
 plates:[[14,26,204,256],[222,4,420,280],[646,26,204,256]],
 theme:{panel:['#3b4042','#1e2224'],grain:'crinkle',ink:'#9cf56a'},
 shape:{outline:[[[14,40],[30,26],[218,26],[218,282],[14,282]],[[222,4],[642,4],[642,284],[222,284]],[[646,26],[834,26],[850,40],[850,282],[646,282]]],coaming:[92,22],lip:[34,12]},
 inst:[
 {k:'rwr',x:66,y:72,r:33},...bank(112,38,46,17,2,[['HANDOFF','#8fe08a'],['LAUNCH','#ff6a4a'],['PRI MODE','#8fe08a'],['UNKNOWN','#8fe08a'],['SYS TEST','#8fe08a'],['T','#8fe08a']]),
 {k:'mfd',x:38,y:130,w:154,h:132,page:'chart'},
 {k:'keypad',x:372,y:16,cols:6,rows:3,kw:16,kh:13,labels:'1234567890↑↓DENTRC'},knb(354,28,1,20,8),knb(354,58,1,20,8),
 ...bank(232,14,46,17,2,[['MASTER CAUTION','#ffc14a'],['TF FAIL','#ffc14a'],['ENG FIRE','#ff5a45'],['HYD/OIL','#ff5a45']]),
 ...bank(506,14,46,17,2,[['FLCS','#ff5a45'],['CANOPY','#ff5a45'],['TO/LDG\nCONFIG','#ff5a45','gear'],['OXY LOW','#ff5a45']]),
 gau(278,100,38,'iasKt',0,800,100,'AIRSPEED',{div:100,sub:5,from:0,sweep:344,unit:'KNOTS ×100',pow:.86,zones:[[780,800,R]]}),
 {k:'alt',x:557,y:100,r:34,style:'drum'},
 {k:'adi',x:422,y:134,r:50},{k:'vtape',x:330,y:84,w:26,h:92,v:'aoa',step:5,span:24,label:'AOA',zones:[[-10,0,'#b5301f'],[11,15,'#3f9a4c'],[20,40,'#b5301f']]},
 {k:'vtape',x:488,y:84,w:26,h:92,v:'fpm',step:1000,span:5200,label:'VVI'},
 {k:'hsi',x:422,y:240,r:41},
 gau(278,192,30,'fuelLb',0,8000,2000,'FUEL LBS',{div:1000,sub:4,count:4,zones:[[0,800,R]]}),
 gau(623,66,17,'psi',0,100,20,'OIL',{zones:[[25,65,G]]}),gau(623,110,17,'noz',0,100,20,'NOZ'),
 gau(618,176,21,'rpm',0,110,10,'RPM',{div:10,zones:[[70,101,G],[103,106,R]]}),gau(618,232,21,'egt',200,1200,200,'FTIT',{div:100,zones:[[500,935,G],[1000,1040,R]]}),
 knb(330,214,1,20,10),plate(330,234,'INSTR MODE',6),sw(244,258,4,22),plate(277,274,'FUEL QTY SEL',6),
 {k:'pages',x:498,y:212,w:84,h:54,kind:'fuel',col:'#9cf56a'},
 {k:'pages',x:658,y:40,w:88,h:56,kind:'ded',col:'#9cf56a'},{k:'adi',x:786,y:74,r:28},
 {k:'mfd',x:672,y:130,w:154,h:132,page:'hsi'}]},

// ---------------------------------------------------------------- F-22A
f22:{units:'imp',fid:'photo',basis:'F-22A：中央 8×8 英寸主显示器，左右各一块 6.25 英寸副显示器（第三块在两膝之间，不在本板上），遮光罩下方两块 3×4 英寸前上方显示器夹着综合控制面板；没有圆表；副显示器按真机略向驾驶员转',
 src:['oocities「F-22 Cockpit」技术资料（六块显示器的尺寸与位置）','F-22 座舱公开照片（美国空军/洛马）'],
 plates:[[10,8,844,274]],
 theme:{panel:['#2e3235','#15181a'],grain:'matte',ink:'#67e6c4'},
 shape:{outline:[[[8,96],[64,70],[190,58],[196,6],[668,6],[674,58],[800,70],[856,96],[856,282],[8,282]]],crest:{line:[[-8,-92],[60,-64],[176,-44],[206,10],[330,16],[534,16],[658,10],[688,-44],[804,-64],[872,-92]],over:80,mid:96,thick:20}},
 inst:[
 {k:'pages',x:212,y:20,w:108,h:72,kind:'icaws',col:'#67e6c4'},{k:'pages',x:544,y:20,w:108,h:72,kind:'comm',col:'#67e6c4'},
 {k:'keypad',x:346,y:22,cols:8,rows:2,kw:17,kh:13,labels:'1234567890NEWSCE'},knb(338,58,1,20,5),knb(526,58,1,20,5),
 {k:'mfd',x:344,y:86,w:176,h:176,page:'chart'},
 {k:'mfd',x:142,y:122,w:150,h:142,page:'pfd'},{k:'mfd',x:572,y:122,w:150,h:142,page:'eng'},
 {k:'gearLamp',x:66,y:126},slab(34,160,64,16,'EMER JETT','#ffc14a'),slab(34,180,64,16,'MASTER CAUT','#ffc14a'),sw(44,232,3,22),plate(66,254,'LANDING / TAXI',6),
 {k:'pages',x:764,y:112,w:66,h:46,kind:'stby'},...bank(762,176,34,15,2,[['L FIRE','#ff5a45'],['R FIRE','#ff5a45'],['APU','#ff5a45'],['CANOPY','#ff5a45']]),sw(776,236,3,20),plate(796,256,'BATT  ·  GEN',6)]},

// ---------------------------------------------------------------- J-20
j20:{units:'met',fid:'partial',basis:'歼-20：一块 24×9 英寸左右的整体大屏横贯仪表板，下方三块小辅助显示器，广角平显；大屏分窗内容和小屏用途未公开，按国产新机通用画面推断',
 src:['新华网 2025-01-03「战机座舱演变史」（一平三下到大屏的演变）','歼-20 座舱公开画面（航展与央视镜头）'],
 plates:[[10,4,844,280]],theme:{panel:['#33373a','#171a1c'],grain:'matte',ink:'#74f0d2',label:'#cfd6d3'},
 shape:{outline:[[[8,40],[40,4],[824,4],[856,40],[856,250],[812,284],[52,284],[8,250]]],crest:{line:[[-8,-38],[36,2],[240,12],[330,18],[534,18],[624,12],[828,2],[872,-38]],over:84,mid:104,thick:20}},
 inst:[
 {k:'wide',x:56,y:22,w:752,h:192,panes:['pfd','chart','eng','sys'],tabs:true},
 {k:'pages',x:196,y:240,w:112,h:34,kind:'fuel',col:'#74f0d2'},{k:'pages',x:376,y:240,w:112,h:34,kind:'stby'},{k:'pages',x:556,y:240,w:112,h:34,kind:'comm',col:'#74f0d2'},
 {k:'gearLamp',x:84,y:256},...bank(116,238,32,15,2,[['主告警','#ffc14a'],['火警','#ff5a45'],['液压','#ffc14a'],['发电','#ffc14a']]),
 ...bank(686,238,32,15,2,[['减速板','#8fe08a','brk'],['加力','#ffb347','ab'],['防冰','#8fe08a'],['氧气','#ffc14a']]),knb(786,256,1,20,10)]},

// ---------------------------------------------------------------- J-10C
j10c:{units:'met',fid:'partial',basis:'歼-10C：“一平三下”——一块广角平显加三块彩色多功能显示器，左右两块在上、中间一块偏下，平显下面是前上方控制面板，右侧留小型备用仪表；尺寸与备用表位置按公开照片推断',
 src:['新华网 2025-01-03「战机座舱演变史」（一平三下布局）','歼-10C 座舱公开照片'],
 plates:[[14,20,838,262]],theme:{panel:['#3e4447','#1b1f21'],grain:'matte',ink:'#7deaff',label:'#d4dad6'},
 shape:{outline:[[[10,52],[54,24],[290,20],[312,4],[552,4],[574,20],[810,24],[854,52],[854,262],[596,284],[268,284],[10,262]]],crest:{line:[[-8,-50],[50,-18],[280,-10],[318,12],[546,12],[584,-10],[814,-18],[872,-50]],over:72,mid:92,thick:19}},
 inst:[
 {k:'keypad',x:342,y:18,cols:5,rows:3,kw:17,kh:13,labels:'123456789*0#↑↓确'},{k:'pages',x:462,y:20,w:78,h:44,kind:'comm',col:'#7deaff'},
 {k:'mfd',x:76,y:54,w:186,h:150,page:'pfd'},{k:'mfd',x:334,y:96,w:186,h:166,page:'chart'},{k:'mfd',x:602,y:50,w:186,h:144,page:'eng'},
 {k:'mech',x:40,y:232,w:62,h:38},...bank(124,232,40,16,3,[['主告警','#ffc14a'],['火警','#ff5a45'],['液压','#ffc14a'],['滑油','#ffc14a'],['发电','#ffc14a'],['座舱盖','#ffc14a']]),
 {k:'adi',x:578,y:248,r:23},gau(642,248,23,'ias',0,1600,400,'速度',{div:100,sub:4,from:0,sweep:330,unit:'km/h ×100'}),{k:'alt',x:704,y:248,r:23,style:'1hand'},{k:'clock',x:764,y:246,r:20},
 sw(274,262,2,20),knb(816,240,1,20,9)]},

// ---------------------------------------------------------------- Su-27S
su27:{units:'met',fid:'photo',basis:'苏-27С：上排从左到右为前缘襟翼指示、УАП 迎角过载表、КУС 空速马赫表、ПКП 指引地平仪、ДА 升降速度表、双针转速表、两只排温表、条带式油量表，右上为雷达/光电下视显示器；下排为起落架等机构指示器、时钟、无线电高度表、气压高度表、ПНП 航向仪、配平中立灯、«Экран» 信息板、告警灯和右下 СПО-15 «Берёза»（游戏不提供告警数据，灯保持熄灭）',
 src:['DCS Su-27 Flight Manual「仪表板」1–20 项（仪表名称、上下排与量程）','苏-27С 座舱公开照片'],
 theme:{panel:['#5f9a98','#33625f'],grain:'enamel',bezel:'#20292a',label:'#f2efe2',ink:'#8ff0a8'},
 shape:{outline:[[[8,50],[46,14],[316,2],[548,2],[818,14],[856,50],[856,270],[820,284],[44,284],[8,270]]],crest:{line:[[-8,-48],[44,-10],[200,4],[300,12],[564,12],[664,4],[820,-10],[872,-48]],over:70,mid:84,thick:18}},
 inst:[
 gau(42,72,18,'aoa',0,30,10,'НОСКИ',{sub:2,from:-130,sweep:130}),
 {k:'uap',x:119,y:64,r:43,amax:40,gmax:10},{k:'kus',x:226,y:66,r:46,max:1600},
 {k:'mech',x:18,y:120,w:54,h:64},{k:'clock',x:48,y:232,r:25},
 gau(124,170,38,'ralt',0,1000,100,'РВ',{div:100,sub:2,from:0,sweep:322,unit:'М ×100',pow:.72}),
 gau(228,172,42,'alt',0,20000,2000,'ВЫСОТА',{div:1000,sub:2,from:0,sweep:360,unit:'КМ',count:5}),
 {k:'adi',x:344,y:98,r:56,outside:true},{k:'hsi',x:344,y:228,r:50},
 gau(462,84,40,'vs',-200,200,50,'ДА-200',{rate:true,div:10,sub:2,unit:'М/СЕК ×10'}),
 gau(462,178,36,'rpm',0,110,10,'ОБОРОТЫ %',{div:10,sub:2,from:-145,sweep:290,zones:[[70,101,G],[104,107,R]]}),
 gau(548,170,26,'egt',200,1000,200,'Т ГАЗОВ Л',{div:100,sub:2}),gau(548,234,26,'egt',200,1000,200,'Т ГАЗОВ П',{div:100,sub:2,e:1}),
 {k:'mfd',x:570,y:20,w:134,h:100,page:'scope',mono:'#8ff0a8',keys:'none'},
 {k:'fbar',x:600,y:154,w:58,h:112,label:'ТОПЛИВО'},
 ...bank(722,26,36,17,3,[['ПОЖАР Л','#ff5a45'],['ПОЖАР П','#ff5a45'],['ОТКАЗ','#ffc14a'],['ГИДРО 1','#ffc14a'],['ГИДРО 2','#ffc14a'],['ГЕН','#ffc14a'],['МАСЛО','#ffc14a'],['КИСЛ','#ffc14a'],['ФОНАРЬ','#ffc14a'],['ФОРСАЖ','#8fe08a','ab'],['ТОРМОЗ','#8fe08a','brk'],['ШАССИ','#8fe08a','gear']]),
 {k:'spo',x:690,y:136,w:140,h:106},
 slab(690,254,140,16,'ЭКРАН   ·   СИСТЕМА ИСПРАВНА','#ffc14a'),
 lamp(104,240,3,22,5,'g','ТРИММЕР НЕЙТР.'),sw(190,262,3,24),knb(424,252,2,30,9),plate(440,272,'ПОДСВЕТ',6)]},

// ================================================================ batch 2
// ---------------------------------------------------------------- F-15C
f15c:{units:'imp',fid:'photo',basis:'F-15C：左上竖向状况显示器、左下多用途彩色显示器，中间姿态仪和水平状态仪，左右夹着空速、迎角、过载和高度、升降速度，右上战术告警显示器，右侧两列发动机表（转速、涡轮温度、燃油流量、喷口、滑油）和油量表；位置按公开照片近似',
 src:['F-15C 座舱公开照片（美国空军）',"DCS FC3 Flight Manual「F-15C cockpit instruments」目录（仪表名称）"],
 theme:{panel:['#484d50','#24282a'],grain:'matte',ink:'#8fe98a'},
 shape:{outline:[[[8,60],[36,16],[300,8],[330,2],[534,2],[564,8],[828,16],[856,60],[856,268],[826,284],[38,284],[8,268]]],crest:{line:[[-8,-58],[32,-12],[296,0],[334,12],[530,12],[568,0],[832,-12],[872,-58]],over:84,mid:98,thick:21}},
 inst:[
 {k:'mfd',x:40,y:38,w:104,h:88,page:'scope',mono:'#8fe98a'},{k:'mfd',x:40,y:174,w:104,h:82,page:'data'},
 gau(212,78,38,'iasKt',0,1000,100,'AIRSPEED',{div:100,sub:4,from:0,sweep:344,unit:'KNOTS ×100',zones:[[800,830,R]],pow:.9}),
 {k:'aoa',x:212,y:166,r:31,max:45,mode:'units',on:21},{k:'gm',x:212,y:240,r:29,limit:9},
 {k:'adi',x:322,y:96,r:52},{k:'hsi',x:322,y:222,r:50},
 {k:'alt',x:434,y:86,r:38,style:'drum'},gau(434,172,32,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000,sub:4,unit:'FPM ×1000'}),{k:'clock',x:434,y:244,r:25},
 {k:'rwr',x:524,y:74,r:36},gau(524,172,38,'fuelLb',0,14000,2000,'FUEL LBS',{div:1000,sub:2,count:5,zones:[[0,1500,R]]}),
 gau(610,54,24,'rpm',0,110,20,'L RPM',{div:10,zones:[[70,100,G]]}),gau(670,54,24,'rpm',0,110,20,'R RPM',{div:10,e:1,zones:[[70,100,G]]}),
 gau(610,112,24,'egt',200,1200,200,'L FTIT',{div:100,zones:[[940,1000,R]]}),gau(670,112,24,'egt',200,1200,200,'R FTIT',{div:100,e:1,zones:[[940,1000,R]]}),
 gau(610,170,24,'pph',0,60000,20000,'L FLOW',{div:1000,sub:4}),gau(670,170,24,'pph',0,60000,20000,'R FLOW',{div:1000,e:1,sub:4}),
 gau(610,228,24,'noz',0,100,20,'L NOZ'),gau(670,228,24,'noz',0,100,20,'R NOZ',{e:1}),
 gau(730,54,24,'psi',0,100,20,'L OIL',{zones:[[20,60,G]]}),gau(730,112,24,'psi',0,100,20,'R OIL',{e:1,zones:[[20,60,G]]}),gau(730,170,24,'hydPsi',0,5000,1000,'UTIL HYD',{div:1000}),gau(730,228,24,'cabin',0,15,5,'CABIN',{unit:'KM'}),
 ...bank(764,36,40,16,2,[['MASTER CAUT','#ffc14a'],['AI','#ff6a4a'],['SAM','#ff6a4a'],['LOW ALT','#ffc14a'],['L BURN','#ff5a45'],['R BURN','#ff5a45'],['AFTERBURN','#8fe08a','ab'],['SPD BRAKE','#8fe08a','brk'],['CANOPY','#ffc14a'],['NOSE WHL','#8fe08a','gear']]),
 {k:'mech',x:768,y:148,w:72,h:62},sw(776,252,4,20),plate(806,272,'FUEL QTY SELECT',6),...bank(492,232,64,16,1,[['A/P','#8fe08a'],['ROLL RATIO','#ffc14a']])]},

// ---------------------------------------------------------------- F-4E
f4e:{units:'imp',fid:'photo',basis:'F-4E：正中雷达显示器，下面依次是姿态指引仪和水平状态仪；左边空速马赫、迎角、备用地平仪、无线电高度表，右边气压高度和升降速度；右主仪表板是油量表和左右成对的燃油流量、转速、排温、喷口表，告警方位显示器；左副仪表板是起落架和襟翼指示；名称和量程按手册，位置按公开照片近似',
 src:['Heatblur F-4E Manual「Flight Director Group」「Right Main Panel」「Left Sub-Panel」（仪表名称、顺序与量程）','F-4E 前舱公开照片'],
 theme:{panel:['#35393a','#181b1b'],grain:'crinkle',ink:'#8fe98a',label:'#efe9d2'},
 shape:{outline:[[[8,78],[60,40],[210,30],[300,6],[564,6],[654,22],[804,30],[856,70],[856,262],[826,284],[38,284],[8,262]]],crest:{line:[[-8,-76],[56,-36],[204,-22],[304,8],[560,8],[660,-14],[808,-26],[872,-68]],over:66,mid:84,thick:20}},
 inst:[
 {k:'mfd',x:382,y:24,w:100,h:74,page:'scope',mono:'#8fe98a',keys:'none'},{k:'adi',x:432,y:153,r:40},{k:'hsi',x:432,y:243,r:35},
 gau(326,82,42,'iasKt',0,800,100,'AIRSPEED',{div:100,sub:4,from:0,sweep:346,pow:.86,unit:'KNOTS ×100',zones:[[750,780,R]]}),
 {k:'aoa',x:326,y:170,r:31,max:30,mode:'units',on:19.2},{k:'adi',x:326,y:242,r:28},
 gau(236,84,34,'raltFt',0,5000,1000,'RADAR ALT',{div:1000,sub:5,from:-30,sweep:300,pow:.55,unit:'FT ×1000'}),{k:'gm',x:236,y:164,r:30,limit:8.5},{k:'clock',x:236,y:236,r:26},
 {k:'mech',x:28,y:96,w:74,h:66},slab(28,172,74,15,'SLATS  IN'),slab(28,190,74,15,'FLAPS  UP'),...bank(118,64,78,17,1,[['RADAR','#8fe08a'],['HEAT','#8fe08a'],['GUNS','#8fe08a'],['ARM','#ff6a4a']]),sw(128,178,4,22),plate(161,196,'MASTER ARM · STATION',6),knb(132,222,3,26,9),plate(64,222,'STAB TRIM',6),gau(64,250,20,'fix',-10,10,5,'TRIM',{fix:0,from:-120,sweep:240}),
 {k:'alt',x:535,y:82,r:38,style:'drum'},gau(538,174,35,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000,sub:4,unit:'FPM ×1000'}),...bank(506,228,64,16,1,[['MASTER CAUTION','#ffc14a'],['L FIRE','#ff5a45'],['R FIRE','#ff5a45']]),
 gau(625,86,37,'fuelLb',0,13000,1000,'FUEL LBS',{div:1000,sub:1,count:5,nums:.15}),{k:'rwr',x:626,y:178,r:36},gau(626,250,24,'hydPsi',0,5000,1000,'HYD',{div:1000}),
 gau(704,66,25,'pph',0,12000,3000,'L FLOW',{div:1000,sub:3}),gau(768,70,25,'pph',0,12000,3000,'R FLOW',{div:1000,sub:3,e:1}),
 gau(704,127,25,'rpm',0,110,20,'L RPM',{div:10,zones:[[65,102,G]]}),gau(768,129,25,'rpm',0,110,20,'R RPM',{div:10,e:1,zones:[[65,102,G]]}),
 gau(704,188,25,'egt',0,1200,200,'L EGT',{div:100,zones:[[640,680,R]]}),gau(768,188,25,'egt',0,1200,200,'R EGT',{div:100,e:1,zones:[[640,680,R]]}),
 gau(704,249,25,'noz',0,100,25,'L NOZZLE'),gau(768,249,25,'noz',0,100,25,'R NOZZLE',{e:1}),
 ...bank(802,92,40,16,1,[['ALT ENCD','#ffc14a'],['DC BUS','#ffc14a'],['L OVRHT','#ff6a4a'],['R OVRHT','#ff6a4a'],['CANOPY','#ffc14a'],['A/B','#8fe08a','ab'],['SPD BRK','#8fe08a','brk']])]},

// ---------------------------------------------------------------- F-14D
f14d:{units:'imp',fid:'photo',basis:'F-14D：正中上下两块多功能显示器（D 型用它们换掉了竖向显示器和水平状态显示器）；左仪表板是空速马赫、高度、升降速度、无线电高度、竖带式迎角表和发动机仪表组；右仪表板是机翼后掠角指示器、备用地平仪、方位距离航向仪、告警接收机和无线电遥显；名称按 F-14 手册，D 型位置按公开照片近似',
 src:['Heatblur F-14 Manual「Right Instrument Panel」「Center Panel」（仪表名称）','F-14D 前舱公开照片'],
 theme:{panel:['#4b5154','#24292b'],grain:'matte',ink:'#8dffa6',needle:'#fff4cc'},
 shape:{outline:[[[8,70],[70,26],[300,14],[330,2],[534,2],[564,14],[794,26],[856,70],[856,258],[812,284],[52,284],[8,258]]],crest:{line:[[-8,-68],[66,-22],[296,-4],[334,12],[530,12],[568,-4],[798,-22],[872,-68]],over:78,mid:94,thick:21}},
 inst:[
 {k:'mfd',x:364,y:30,w:136,h:98,page:'pfd'},{k:'mfd',x:364,y:168,w:136,h:96,page:'chart'},
 gau(112,82,40,'iasKt',0,800,100,'AIRSPEED',{div:100,sub:4,from:0,sweep:344,unit:'KNOTS ×100',pow:.88}),{k:'alt',x:112,y:178,r:39,style:'drum'},
 gau(208,76,34,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000,sub:4,unit:'FPM ×1000'}),gau(208,162,34,'raltFt',0,5000,1000,'RADAR ALT',{div:1000,sub:5,from:-30,sweep:300,pow:.55,unit:'FT ×1000'}),
 {k:'vtape',x:262,y:36,w:26,h:100,v:'aoa',step:5,span:26,label:'AOA',zones:[[13,16,'#3f9a4c'],[22,40,'#b5301f']]},{k:'edp',x:258,y:174,w:72,h:94,title:'ENG'},
 {k:'gearLamp',x:44,y:112},slab(20,146,46,16,'HOOK','#ffb347'),slab(20,166,46,16,'WHEELS','#ff6a4a'),{k:'clock',x:50,y:218,r:24},gau(196,240,26,'hydPsi',0,4000,1000,'HYD PSI',{div:1000}),...bank(88,232,66,15,1,[['EMERG STORES','#ffc14a'],['L FUEL SHUT OFF','#ff6a4a']]),
 gau(566,82,38,'sweep',20,75,5,'WING SWEEP',{sub:5,from:-120,sweep:240,unit:'DEG',zones:[[20,68,G]],nums:.15}),{k:'adi',x:656,y:76,r:34},{k:'gm',x:740,y:78,r:32,limit:6.5},
 {k:'hsi',x:568,y:184,r:44},{k:'rwr',x:662,y:168,r:36},gau(742,164,30,'cabin',0,15,5,'CABIN ALT',{unit:'KM',sub:5}),
 {k:'pages',x:628,y:232,w:80,h:36,kind:'comm',col:'#8dffa6'},gau(748,240,26,'psi',0,100,25,'OIL PSI',{zones:[[25,65,G]]}),
 ...bank(786,104,46,16,1,[['L STALL','#ff5a45'],['R STALL','#ff5a45'],['MASTER CAUT','#ffc14a'],['R FUEL OFF','#ff6a4a'],['A/B','#8fe08a','ab'],['SPD BRK','#8fe08a','brk']])]},

// ---------------------------------------------------------------- F/A-18E
fa18e:{units:'imp',fid:'photo',basis:'F/A-18E：左右数字显示指示器，平显下方触摸式前方控制显示器，中央下方 8×10 英寸多用途彩色显示器，左下发动机燃油显示器，右下备用地平仪、空速、高度、升降速度表和右侧告警方位显示器，左右两排告警灯；布局按公开照片近似，备用表名称取自 F/A-18 手册',
 src:['Shephard Media「iPhone-style avionics for Super Hornet」（触摸式前方控制显示器）','DCS F/A-18C Early Access Guide「Instrument Panel」（同族仪表名称与左右分区）','F/A-18E 座舱公开照片（美国海军）'],
 theme:{panel:['#454c50','#22272a'],grain:'matte',ink:'#9cf0c0'},
 shape:{outline:[[[8,84],[52,22],[300,12],[326,2],[538,2],[564,12],[812,22],[856,84],[856,284],[8,284]]],crest:{line:[[-8,-82],[48,-18],[296,-4],[332,12],[532,12],[568,-4],[816,-18],[872,-82]],over:82,mid:98,thick:20}},
 inst:[
 {k:'mfd',x:114,y:40,w:136,h:128,page:'pfd'},{k:'mfd',x:614,y:40,w:136,h:128,page:'hsi'},
 {k:'mfd',x:356,y:20,w:152,h:72,page:'data',keys:'none'},{k:'mfd',x:344,y:124,w:176,h:136,page:'chart'},
 {k:'edp',x:118,y:200,w:128,h:78,title:'ENG / FUEL'},
 ...bank(270,26,52,16,1,[['MASTER CAUT','#ffc14a'],['L FIRE','#ff5a45'],['GO','#8fe08a'],['NO GO','#ffc14a'],['L BLEED','#ff6a4a']]),...bank(270,140,42,15,1,[['A/A','#8fe08a'],['A/G','#8fe08a'],['MASTER ARM','#ff6a4a'],['EMERG JETT','#ffc14a']]),sw(282,246,2,20),
 ...bank(542,26,52,16,1,[['R FIRE','#ff5a45'],['APU FIRE','#ff5a45'],['R BLEED','#ff6a4a'],['LOCK','#8fe08a'],['SHOOT','#8fe08a']]),knb(560,148,1,20,9),plate(560,164,'IR COOL',6),knb(560,188,1,20,9),plate(560,204,'SPIN',6),
 {k:'mech',x:26,y:108,w:58,h:62},slab(26,182,58,15,'FLAPS  AUTO','#8fe08a'),slab(26,200,58,15,'LDG GEAR','#8fe08a','gear'),sw(34,252,3,20),
 {k:'adi',x:618,y:238,r:30},gau(683,238,25,'iasKt',0,800,200,'AIRSPEED',{div:100,sub:4,from:0,sweep:330}),{k:'alt',x:743,y:238,r:25,style:'drum'},gau(804,240,26,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000,sub:2}),
 {k:'rwr',x:808,y:126,r:30},slab(786,166,44,15,'HOOK','#ffb347'),slab(786,184,44,15,'FUEL LO','#ffc14a')]},

// ---------------------------------------------------------------- MiG-29
mig29:{units:'met',fid:'photo',basis:'米格-29（9.12）：手册中央仪表板 22 项：左侧 УАП 迎角过载表、100–900 空速表、空速马赫表、0–30 公里气压高度表，中间 ПКП 地平仪和 ПНП 航向仪，右侧升降速度、双针转速、两只 200–1100°С 涡轮温度表、带式油量表，右上角下视显示器，下面 «Экран»、信号灯板和 СПО-15（不提供告警数据，灯保持熄灭）；位置按公开照片近似',
 src:['DCS MiG-29 Flight Manual，图 15 中央仪表板 1–22 项（名称与量程，下视显示器在右上角）','米格-29 座舱公开照片'],
 theme:{panel:['#4f9097','#2a5960'],grain:'enamel',label:'#f2efe2',ink:'#9cf6b8'},
 shape:{outline:[[[8,76],[88,40],[250,26],[316,2],[548,2],[590,8],[820,12],[856,44],[856,272],[824,284],[40,284],[8,262]]],crest:{line:[[-8,-74],[84,-36],[244,-18],[322,12],[540,12],[600,2],[822,-8],[872,-44]],over:66,mid:86,thick:18}},
 inst:[
 {k:'gearLamp',x:48,y:104},{k:'mech',x:22,y:142,w:58,h:62},{k:'clock',x:52,y:242,r:26},
 {k:'uap',x:136,y:88,r:40,amax:35,gmax:10},gau(232,82,36,'ias',100,900,100,'СКОРОСТЬ',{div:100,sub:2,from:-150,sweep:300,unit:'КМ/Ч ×100'}),
 {k:'kus',x:136,y:184,r:40,max:2500},gau(232,172,38,'alt',0,30000,5000,'ВЫСОТА',{div:1000,sub:5,from:0,sweep:360,unit:'КМ',count:5}),gau(232,252,26,'ralt',0,1000,200,'РВ',{div:100,sub:4,from:0,sweep:315,pow:.72}),
 ...bank(92,240,44,15,2,[['РАДИО','#8fe08a'],['ТП','#8fe08a'],['АВТ','#8fe08a'],['ГЛАВНЫЙ','#ff6a4a']]),
 {k:'adi',x:344,y:96,r:55,outside:true},{k:'hsi',x:344,y:226,r:51},
 gau(458,84,39,'vs',-200,200,50,'ВАР',{rate:true,div:10,sub:2,unit:'М/СЕК ×10'}),gau(458,180,38,'rpm',0,110,10,'ОБОРОТЫ',{div:10,sub:2,from:-145,sweep:290,unit:'% ×10',zones:[[70,100,G],[103,106,R]]}),
 gau(546,158,27,'egt',200,1100,300,'Т°С Л',{div:100,sub:3}),gau(546,226,27,'egt',200,1100,300,'Т°С П',{div:100,sub:3,e:1}),
 {k:'mfd',x:604,y:24,w:148,h:104,page:'scope',mono:'#9cf6b8',keys:'none'},{k:'fbar',x:592,y:154,w:54,h:112,label:'ТОПЛ'},
 ...bank(772,34,34,16,2,[['ОТКАЗ','#ff5a45'],['ПОЖАР','#ff5a45'],['ФОРСАЖ','#8fe08a','ab'],['ТОРМОЗ','#8fe08a','brk'],['ШАССИ','#8fe08a','gear'],['ГИДРО','#ffc14a'],['МАСЛО','#ffc14a'],['ГЕН','#ffc14a'],['КИСЛ','#ffc14a'],['ФОНАРЬ','#ffc14a']]),
 {k:'spo',x:674,y:148,w:138,h:98},slab(674,256,138,15,'ЭКРАН','#ffc14a'),
 ...bank(424,234,38,15,2,[['САУ','#8fe08a'],['УГЛЫ','#8fe08a'],['ВЫСОТА','#8fe08a'],['УВОД','#8fe08a']])]},

// ---------------------------------------------------------------- Su-25
su25:{units:'met',fid:'photo',basis:'苏-25：手册仪表板 20 项：0–1100 公里/时指示／真空速表、迎角过载表、地平仪、升降速度表、0–1500 米无线电高度表、气压高度表、航向仪、转速表、油量表等；АСП-17 瞄准具下没有雷达屏，左下是挂点指示灯，右侧 СПО-15（灯保持熄灭）；位置按公开照片近似',
 src:['DCS FC3 Flight Manual「Su-25 instrument panel」图例 20 项（名称与空速、无线电高度量程）','苏-25 座舱公开照片'],
 theme:{panel:['#75a5a0','#45706b'],grain:'enamel',label:'#f4f1e4',ink:'#ffe08a'},
 shape:{outline:[[[8,44],[30,14],[330,10],[346,26],[518,26],[534,10],[834,14],[856,44],[856,252],[742,284],[122,284],[8,252]]],crest:{line:[[-8,-42],[26,-8],[330,4],[540,4],[838,-8],[872,-42]],over:62,mid:70,thick:19}},
 inst:[
 {k:'mech',x:26,y:44,w:66,h:68},{k:'clock',x:58,y:158,r:28},
 gau(154,76,44,'ias',0,1100,100,'СКОРОСТЬ',{div:100,sub:2,from:0,sweep:336,unit:'КМ/Ч ×100',two:'tas',pow:.85}),{k:'uap',x:154,y:184,r:42,amax:30,gmax:8},
 gau(254,70,40,'alt',0,10000,1000,'ВЫСОТА',{div:1000,sub:2,from:0,sweep:360,unit:'КМ',count:5}),gau(254,166,36,'ralt',0,1500,300,'РВ-15',{div:100,sub:3,from:0,sweep:315,unit:'М ×100',pow:.7}),
 {k:'adi',x:364,y:106,r:50,outside:true},{k:'hsi',x:364,y:226,r:50},
 gau(474,100,39,'vs',-150,150,50,'ВАР-150',{rate:true,div:10,sub:5,unit:'М/СЕК ×10'}),gau(474,200,39,'rpm',0,110,10,'ОБОРОТЫ',{div:10,sub:2,from:-145,sweep:290,unit:'% ×10',zones:[[45,96,G],[99,102,R]]}),
 gau(562,64,29,'egt',200,900,100,'Т°С Л',{div:100,nums:.18}),gau(562,136,29,'egt',200,900,100,'Т°С П',{div:100,e:1,nums:.18}),gau(562,208,29,'oil',0,8,2,'МАСЛО',{unit:'КГ/СМ²',zones:[[2,5,G]]}),
 {k:'fbar',x:612,y:40,w:58,h:122,label:'ТОПЛИВО'},gau(640,212,28,'hyd',0,300,100,'ГИДРО',{sub:5,zones:[[190,230,G]]}),
 ...bank(692,34,48,17,3,[['ПОЖАР Л','#ff5a45'],['ПОЖАР П','#ff5a45'],['ОТКАЗ','#ff5a45'],['ГИДРО 1','#ffc14a'],['ГИДРО 2','#ffc14a'],['ТОПЛИВО','#ffc14a'],['ШАССИ','#8fe08a','gear'],['ТОРМОЗ','#8fe08a','brk'],['ГЕН','#ffc14a']]),
 {k:'spo',x:700,y:112,w:134,h:112},
 lamp(112,256,5,18,5,'g','ПОДВЕСКИ  1–5'),lamp(212,256,5,18,5,'g','ПОДВЕСКИ  6–10'),sw(434,268,4,20),knb(560,262,2,26,8),slab(620,256,96,15,'ЗАЩИТА ВКЛ','#8fe08a')]},

// ---------------------------------------------------------------- MiG-17F
mig17:{units:'met',fid:'partial',basis:'米格-17Ф：在米格-15比斯仪表的基础上加了加力指示、转弯侧滑表，地平仪换成带航向指引的 АГИ-1，仍有改出螺旋用的白竖线；没有找到逐项图例，排列按公开照片和同族手册推断',
 src:['米格-17Ф 座舱公开照片','DCS: MiG-15bis Flight Manual，图 4.5（同族仪表名称）'],
 theme:{panel:['#50605f','#27312f'],grain:'crinkle',face:'#0a0b0b',needle:'#f4efd9'},
 shape:{outline:[[[10,58],[90,18],[330,4],[534,4],[774,18],[854,58],[854,246],[760,284],[104,284],[10,246]]],crest:{line:[[-8,-56],[86,-12],[320,10],[544,10],[778,-12],[872,-56]],over:58,mid:68,thick:17}},
 inst:[
 {k:'stripe',x:428,y:32,w:8,h:250,col:'#e9e6da'},
 {k:'alt',x:72,y:106,r:34,style:'3hand'},gau(164,82,46,'ias',0,1200,200,'КУС-1200',{div:100,sub:4,from:0,sweep:336,unit:'КМ/ЧАС ×100',two:'tas',pow:.86,zones:[[1100,1140,R]]}),
 gau(164,188,38,'mach',.3,1.2,.1,'ЧИСЛО М',{from:-150,sweep:300,nums:.17,zones:[[1.15,1.2,R]]}),gau(72,190,32,'ralt',0,600,100,'РВ-2',{div:100,sub:2,from:0,sweep:320,unit:'М ×100'}),
 {k:'adi',x:276,y:88,r:50},{k:'comp',x:276,y:210,r:48,label:'ГИК-1'},{k:'turn',x:376,y:92,r:32},{k:'comp',x:376,y:182,r:35,label:'АРК-5',radio:true},
 gau(500,84,38,'vs',-150,150,50,'ВАР-150',{rate:true,sub:5,unit:'М/СЕК'}),gau(596,80,42,'rpm',0,110,10,'ТЭ-15',{div:10,sub:2,from:-150,sweep:300,unit:'% ×10',zones:[[46,92,G],[99,102,R]]}),gau(692,86,38,'egt',200,900,100,'ТГЗ-47',{div:100,from:-140,sweep:280,unit:'°С ×100',zones:[[720,745,R]]}),
 gau(500,184,38,'oil',0,8,2,'ЭМИ-3Р',{sub:4,from:-150,sweep:120,unit:'МАСЛО'}),gau(596,186,38,'fuel',0,1200,200,'КЕРОСИН',{div:100,from:-130,sweep:260,unit:'Л ×100',zones:[[0,300,R]]}),gau(692,182,34,'cabin',0,12,2,'УВПД-3',{from:-150,sweep:210,unit:'КАБИНА КМ'}),
 gau(780,112,28,'fix',0,160,40,'КИСЛОРОД',{fix:122,zones:[[0,30,R]]}),gau(780,182,26,'fix',0,100,20,'ТОПЛ ДАВЛ',{fix:46}),{k:'clock',x:376,y:252,r:24},
 {k:'mech',x:104,y:240,w:60,h:38},slab(168,264,52,15,'ФОРСАЖ','#ffb347','ab'),...bank(452,238,62,16,4,[['ГЕНЕРАТОР','#ff6a4a'],['ПОЖАР','#ff5a45'],['ОСТАТОК 300','#ffc14a'],['ЩИТКИ','#8fe08a'],['ВОЗД. ТОРМОЗ','#8fe08a','brk'],['ШАССИ','#8fe08a','gear'],['МАРКЕР','#f2efe2'],['ДАЛЬНОМЕР','#8fe08a']])]},

// ---------------------------------------------------------------- MiG-19S
mig19:{units:'met',fid:'partial',basis:'米格-19С：双发，转速表双针、左右各一只排温表，КУС-2000 空速表和 М 数表量程到超音速，左侧加迎风减速板与平尾传动指示；没有找到逐项图例，排列按公开照片推断',
 src:['米格-19С 座舱公开照片','English Wikipedia: Mikoyan-Gurevich MiG-19'],
 theme:{panel:['#56696b','#2a3638'],grain:'enamel',needle:'#f4efd9'},
 shape:{outline:[[[10,40],[40,16],[300,10],[340,2],[524,2],[564,10],[824,16],[854,40],[854,268],[800,284],[64,284],[10,268]]],crest:{line:[[-8,-38],[36,-10],[296,2],[346,12],[518,12],[568,2],[828,-10],[872,-38]],over:60,mid:74,thick:18}},
 inst:[
 gau(62,76,32,'fix',0,160,40,'КИСЛОРОД',{fix:120,zones:[[0,30,R]]}),{k:'clock',x:62,y:152,r:27},gau(62,226,28,'hyd',0,300,100,'ГИДРО',{sub:5,zones:[[190,230,G]]}),
 {k:'kus',x:160,y:76,r:46,max:2000},gau(160,182,40,'mach',.6,2,.2,'ЧИСЛО М',{from:-150,sweep:300,sub:4,nums:.17}),
 {k:'alt',x:262,y:70,r:40,style:'3hand'},gau(262,166,36,'vs',-150,150,50,'ВАР-150',{rate:true,sub:5,unit:'М/СЕК'}),{k:'turn',x:262,y:246,r:28},
 {k:'adi',x:372,y:98,r:52},{k:'comp',x:372,y:222,r:48,label:'ГИК-1'},
 {k:'comp',x:482,y:94,r:38,label:'АРК-5',radio:true},gau(482,190,36,'ralt',0,600,100,'РВ-УМ',{div:100,sub:2,from:0,sweep:320,unit:'М ×100'}),
 gau(584,82,44,'rpm',0,110,10,'ОБОРОТЫ Л·П',{div:10,sub:2,from:-150,sweep:300,unit:'% ×10',zones:[[60,98,G],[101,104,R]]}),
 gau(678,70,31,'egt',200,900,100,'ТВГ-11 Л',{div:100,nums:.18}),gau(678,146,31,'egt',200,900,100,'ТВГ-11 П',{div:100,e:1,nums:.18}),
 gau(584,186,38,'fuel',0,2000,500,'КЕРОСИН',{div:100,from:-130,sweep:260,sub:5,unit:'Л ×100',zones:[[0,300,R]]}),gau(678,222,30,'oil',0,8,2,'МАСЛО',{zones:[[2,5,G]]}),
 gau(756,80,30,'cabin',0,12,3,'УВПД',{from:-150,sweep:210,sub:3,unit:'КАБИНА КМ'}),{k:'mech',x:728,y:128,w:70,h:62},
 ...bank(734,210,50,16,2,[['ПОЖАР Л','#ff5a45'],['ПОЖАР П','#ff5a45'],['ФОРСАЖ','#ffb347','ab'],['ТОРМОЗ','#8fe08a','brk']]),
 ...bank(440,244,48,16,4,[['ГЕН Л','#ff6a4a'],['ГЕН П','#ff6a4a'],['ОСТАТОК','#ffc14a'],['АРУ','#8fe08a']]),sw(112,262,4,22),knb(208,262,1,20,8)]},
};
/** Sub-versions whose front panel differs from a type above only in the listed points. */
const but=(from:string,o:Partial<TypeLayout>,swap:(list:TypeLayout['inst'])=>TypeLayout['inst']=l=>l):TypeLayout=>({...STEAM[from]!,...o,inst:swap(STEAM[from]!.inst)});
const at=(x:number,y:number)=>(i:TypeLayout['inst'][number])=>i.x===x&&i.y===y;
export const TYPE_LAYOUTS:Record<string,TypeLayout>={...STEAM,...GLASS_LAYOUTS,...SOVIET_LAYOUTS,...WEST_LAYOUTS,...CREW_LAYOUTS,
 f15a:but('f15c',{basis:'F-15A：同 F-15C 的表和位置；左下没有彩色显示器，是早期的武器控制面板（挂点灯和开关）'},l=>[...l.filter(i=>!at(40,174)(i)),
  plate(92,166,'ARMAMENT CONTROL SET',6.5),...bank(30,176,38,16,3,[['MRM','#8fe08a'],['SRM','#8fe08a'],['GUN','#8fe08a'],['STA 2','#8fe08a'],['STA 5','#8fe08a'],['STA 8','#8fe08a'],['CTR','#8fe08a'],['COMBAT','#ffc14a'],['ARM','#ff6a4a']]),sw(48,262,4,24)]),
 f16d:but('f16c',{basis:'F-16D Block 50 前舱：仪表板与 F-16C Block 50 相同'}),
 su27ub:but('su27',{basis:'苏-27УБ 前舱：与苏-27С 同一块仪表板，告警灯板多两只教员呼叫灯'},l=>[...l,slab(836,26,1,1,'')].filter(i=>!('w' in i&&i.w===1)).concat(bank(722,106,36,15,3,[['ИНСТР','#8fe08a'],['СВЯЗЬ','#8fe08a'],['КАБ 2','#8fe08a']]))),
 su33:but('su27',{basis:'苏-33：沿用苏-27 的圆表布局，左侧加着舰迎角指示灯和拦阻钩灯，时钟下移，蓝绿色漆略深',theme:{...STEAM.su27!.theme,panel:['#578f92','#2c5a5c']}},l=>[...l.filter(i=>!at(190,262)(i)).map(i=>at(548,170)(i)?{...i,x:554}:at(548,234)(i)?{...i,x:554}:i),
  slab(178,246,58,15,'ГАК ВЫПУЩЕН','#ffb347'),slab(178,264,58,15,'ПОСАДКА АВ','#8fe08a','gear')]),
};
