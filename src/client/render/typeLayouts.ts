/** Front panels rebuilt one aircraft at a time (second pass over instrumentLayouts.ts). Every entry has its own panel
 * outline, instrument set, dial scales, lettering and colours; nothing is shared between types except the drawing code.
 *
 * Basis of each arrangement is in `basis`, sources in `src`. Instrument names, numbers and dial ranges follow the lists in
 * publicly available manuals; positions follow those lists and published cockpit photographs, and are approximate. The
 * artwork is drawn from scratch: no photo, texture or model is copied. Canvas coordinates: 864 × 288. */
import type {Inst,Theme} from './galleryCabinFaces';
import type {Gauge,Read} from './typeDials';
import type {Layout} from './instrumentLayouts';
import type {Cab} from './galleryCabinSpecs';

export type TypeLayout=Layout&{theme?:Partial<Theme>;cab?:Partial<Cab>};
const G='#3f9a4c',R='#d23a28',Y='#d9a21e',B='#3f86c9',WHITE='#f2efe2';
const gau=(x:number,y:number,r:number,v:Read,min:number,max:number,step:number,label:string,o:Partial<Gauge>={}):Inst=>({k:'gau',x,y,r,v,min,max,step,label,...o});
const slab=(x:number,y:number,w:number,h:number,text:string,col?:string,lit?:'gear'|'ab'|'brk'|'always'):Inst=>({k:'slab',x,y,w,h,text,col,lit});
const plate=(x:number,y:number,text:string,size=7,align?:CanvasTextAlign):Inst=>({k:'plate',x,y,text,size,align});
const sw=(x:number,y:number,n:number,dx=18,guard?:boolean):Inst=>({k:'switches',x,y,n,dx,guard});
const knb=(x:number,y:number,n:number,dx=26,r=8):Inst=>({k:'knobs',x,y,n,dx,r});
const lamp=(x:number,y:number,n:number,dx:number,r:number,colors:string,label?:string):Inst=>({k:'lamps',x,y,n,dx,r,colors,label});
/** rows of lettered lamps */
const bank=(x:number,y:number,w:number,h:number,cols:number,items:[string,string?,('gear'|'ab'|'brk')?][],gap=3):Inst[]=>items.map(([s,c,l],k)=>slab(x+(k%cols)*(w+gap),y+Math.floor(k/cols)*(h+gap),w,h,s,c,l));

export const TYPE_LAYOUTS:Record<string,TypeLayout>={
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
 gau(556,154,34,'pph',0,12000,2000,'FUEL FLOW',{div:1000,unit:'LBS/HR ×1000'}),gau(654,164,34,'fuelLb',0,3000,500,'FUEL QTY',{div:100,unit:'LBS ×100',zones:[[0,400,R]]}),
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
};
