/** Front panels of the Cold-War jets of the United States, Britain, France and Sweden, one aircraft at a time. Same rules as
 * typeLayouts.ts: own outline, own instruments, positions after published photographs and approximate unless a legend is named. */
import {G,R,gau,slab,plate,sw,knb,lamp,bank,type TypeLayout} from './typeParts';

const RED='#ff5a45',AMB='#ffc14a',GRN='#8fe08a';
/** engine gauges that come in left/right pairs on most twins */
const US_RPM={div:10,sub:2,from:-150,sweep:300,zones:[[65,98,G],[101,104,R]] as [number,number,string][]};
export const WEST_LAYOUTS:Record<string,TypeLayout>={
// ---------------------------------------------------------------- F-100D
f100:{units:'imp',fid:'photo',basis:'F-100D：按手册图例 32 项排：备用地平仪、时钟、塔康距离、主航向指示、空速马赫表、交直流负载表、姿态仪、无线电磁罗盘、航道指示、高度表、升降速度、转弯侧滑、LABS 投弹指示、加速度表、液压、滑油、排温、转速、发动机压比、燃油流量和两只油量表',
 src:['grinnellidesigns.github.io「F-100D manual: Instrument Panel」图例 32 项','F-100D 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#3a3f41','#1b1f21'],grain:'crinkle'},
 shape:{outline:[[[12,74],[60,34],[300,14],[332,30],[532,30],[564,14],[804,34],[852,74],[852,222],[690,284],[174,284],[12,222]]],crest:{line:[[-8,-72],[56,-28],[296,-4],[568,-4],[808,-28],[872,-72]],over:58,mid:66,thick:17}},
 inst:[
 {k:'adi',x:72,y:104,r:33},{k:'clock',x:68,y:182,r:28},gau(139,76,25.4,'km',0,200,50,'TACAN NM',{sub:5,from:0,sweep:330}),{k:'mech',x:112,y:216,w:56,h:54},
 {k:'asi',x:219,y:78,r:41.4,max:800,machWin:true},gau(142,150,26,'fix',0,2,.5,'AC LOAD',{fix:.6}),{k:'gm',x:222,y:178,r:38,min:-5,max:10,limit:7.33},
 {k:'adi',x:329,y:96,r:48},{k:'comp',x:330,y:212,r:46,label:'RMI',radio:true},
 {k:'hsi',x:433,y:86,r:40},{k:'turn',x:432,y:178,r:34},gau(238,252,26,'hydPsi',0,4000,1000,'HYD PSI',{div:1000,zones:[[2800,3200,G]]}),
 {k:'alt',x:529,y:84,r:40.4,style:'3hand'},gau(530,178,37,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2,unit:'1000 FPM'}),
 gau(617,76,33.4,'rpm',0,110,10,'% RPM',US_RPM),gau(616,158,35,'egt',200,1000,100,'EGT °C',{div:100,nums:.17,zones:[[300,620,G],[680,1000,R]]}),gau(616,236,30,'fix',1,3,.5,'E P R',{fix:2.1}),
 gau(694,84,32,'pph',0,12000,3000,'FUEL FLOW',{div:1000,sub:3}),gau(694,160,31,'psi',0,100,20,'OIL PSI',{zones:[[40,50,G]]}),gau(768,98,31,'fuelLb',0,8000,2000,'FUEL FWD',{div:1000}),gau(768,171,28.4,'fuelLb',0,8000,2000,'FUEL TOTAL',{div:1000}),
 ...bank(660,206,44,16,3,[['FIRE',RED],['OVERHEAT',RED],['MASTER',AMB],['BOOST PUMP',AMB],['A / B',GRN,'ab'],['SPD BRK',GRN,'brk']]),lamp(390,240,3,20,5,'rga','LABS'),sw(486,252,4,20),slab(388,266,64,14,'GUN · MISSILE',AMB)]},

// ---------------------------------------------------------------- F-101B
f101:{units:'imp',fid:'partial',basis:'F-101B：双座截击机前舱，雷达给前舱一块小重复显示器，装在正中偏下；双发 J57，左右两列转速、排温、喷口；没有找到逐项图例，排列按公开照片近似',
 src:['English Wikipedia: McDonnell F-101 Voodoo','F-101B 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#4a5052','#24292b'],grain:'crinkle'},
 shape:{outline:[[[8,42],[36,16],[330,8],[534,8],[828,16],[856,42],[856,230],[580,250],[560,284],[304,284],[284,250],[8,230]]],crest:{line:[[-8,-40],[32,-10],[326,0],[346,10],[518,10],[538,0],[832,-10],[872,-40]],over:62,mid:74,thick:19}},
 inst:[
 {k:'gm',x:59,y:80,r:31.1,min:-4,max:10,limit:6.33},{k:'clock',x:60,y:158,r:30},{k:'aoa',x:136,y:172,r:36,max:30,mode:'units',on:18},
 {k:'asi',x:145,y:78,r:41.1,max:850,machWin:true},{k:'alt',x:244,y:78,r:42,style:'3hand'},gau(230,172,36,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 {k:'adi',x:358,y:76,r:50},{k:'hsi',x:472,y:78,r:48},{k:'mfd',x:364,y:154,w:132,h:112,page:'scope',mono:'#9cff7a',keys:'none'},
 {k:'turn',x:322,y:172,r:26},gau(545,172,30.7,'fuelLb',0,14000,2000,'FUEL LBS',{div:1000,zones:[[0,1500,R]]}),
 gau(580,66,32,'rpm',0,110,10,'L % RPM',US_RPM),gau(654,66,32,'rpm',0,110,10,'R % RPM',{...US_RPM,e:1}),gau(621,138,28.4,'egt',200,1000,100,'L EGT',{div:100,nums:.18}),gau(691,138,28.4,'egt',200,1000,100,'R EGT',{div:100,e:1,nums:.18}),
 gau(622,208,28,'noz',0,100,25,'L NOZ %'),gau(690,208,28,'noz',0,100,25,'R NOZ %',{e:1}),
 gau(728,70,30,'pph',0,12000,3000,'FF L·R',{div:1000,e:1}),...bank(768,34,40,16,2,[['L FIRE',RED],['R FIRE',RED],['PITCH UP',RED],['HYD',AMB],['GEN',AMB],['FUEL',AMB],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),{k:'mech',x:768,y:124,w:64,h:62},sw(52,238,6,20),knb(764,210,3,30,8)]},

// ---------------------------------------------------------------- F-102A
f102:{units:'imp',fid:'partial',basis:'F-102A：没有机炮瞄准具，风挡中间是一根竖梁，MG-10 雷达显示器装在仪表板正中最上方带橡胶罩，姿态仪在它正下方；单发表在右侧两列',
 src:['English Wikipedia: Convair F-102 Delta Dagger','F-102A 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#565d5e','#2a2f31'],grain:'crinkle'},
 shape:{outline:[[[12,86],[96,40],[330,34],[354,0],[510,0],[534,34],[768,40],[852,86],[852,236],[780,284],[84,284],[12,236]]],crest:{line:[[-8,-86],[92,-34],[324,-26],[356,16],[508,16],[540,-26],[772,-34],[872,-86]],over:56,mid:96,thick:18}},
 inst:[
 {k:'mfd',x:376,y:24,w:112,h:98,page:'scope',mono:'#ffcf7a',keys:'none'},{k:'adi',x:433,y:206,r:51.1},
 {k:'asi',x:220,y:98,r:44,max:850,machWin:true},gau(220,194,34.8,'mach',.4,1.8,.2,'MACH',{from:-150,sweep:300}),gau(318,84,34,'ralt',0,1000,200,'RADAR ALT',{div:100,pow:.7,from:0,sweep:320}),{k:'hsi',x:326,y:185,r:42.4},
 {k:'gm',x:128,y:108,r:34,min:-4,max:10,limit:7},{k:'clock',x:129,y:186,r:27.1},{k:'mech',x:42,y:104,w:44,h:58},
 {k:'alt',x:544,y:96,r:42,style:'3hand'},gau(544,190,38,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 gau(636,88,35,'rpm',0,110,10,'% RPM',US_RPM),gau(636,168,34,'egt',200,1000,100,'EGT °C',{div:100,nums:.17,zones:[[300,610,G],[660,1000,R]]}),gau(716,94,32,'fix',1,3,.5,'E P R',{fix:2}),gau(716,168,31,'fuelLb',0,8000,2000,'FUEL LBS',{div:1000,zones:[[0,1000,R]]}),
 gau(636,244,28,'pph',0,12000,3000,'FUEL FLOW',{div:1000}),gau(704,240,26,'hydPsi',0,4000,1000,'HYD PSI',{div:1000}),
 ...bank(766,106,38,16,2,[['FIRE',RED],['OVHT',RED],['OIL',AMB],['HYD',AMB],['GEN',AMB],['BAY',AMB],['A / B',GRN,'ab'],['BRK',GRN,'brk']]),...bank(136,236,46,16,3,[['RADAR',GRN],['IR',GRN],['FFAR',GRN],['ARM',RED],['BAY DOOR',AMB],['LOCK',GRN]]),sw(302,264,3,20),knb(750,217,2,30,8)]},

// ---------------------------------------------------------------- F-104G
f104:{units:'imp',fid:'partial',basis:'F-104G：仪表板窄而深，像一块盾牌；NASARR 雷达显示器在正中下方带橡胶罩（飞行员两腿之间往上看），PHI 位置归航指示器是它的特色表，APC 迎角指示在左上，发动机一列在右，喷口表单独；没有找到逐项图例',
 src:['916-starfighter.de: F-104G 20+64 cockpit（Aeronauticum）','English Wikipedia: Lockheed F-104 Starfighter'],
 theme:{panel:['#3d4244','#1a1d1f'],grain:'crinkle'},
 shape:{outline:[[[70,44],[130,14],[734,14],[794,44],[794,196],[650,214],[580,284],[284,284],[214,214],[70,196]]],crest:{line:[[-8,-72],[66,-38],[126,-8],[330,2],[534,2],[738,-8],[798,-38],[872,-72]],over:60,mid:70,thick:17}},
 inst:[
 gau(111,80,28.7,'aoa',0,20,5,'A P C',{zones:[[15,20,R]]}),{k:'gm',x:112,y:156,r:32,min:-3,max:9,limit:7.33},
 {k:'asi',x:197,y:80,r:42.7,max:850,machWin:true},{k:'clock',x:186,y:168,r:29},
 {k:'adi',x:306,y:78,r:50},{k:'comp',x:272,y:187,r:39.8,label:'PHI',radio:true},
 {k:'mfd',x:353,y:142,w:121,h:116,page:'scope',mono:'#ffcf7a',keys:'none'},{k:'adi',x:400,y:76,r:30},
 {k:'alt',x:486,y:76,r:43,style:'drum'},gau(534,172,36,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 gau(577,68,31.1,'rpm',0,110,10,'% RPM',US_RPM),gau(653,68,31.1,'egt',200,1000,100,'EGT °C',{div:100,nums:.17,zones:[[300,600,G],[650,1000,R]]}),gau(612,142,31,'noz',0,10,2,'NOZZLE',{div:1}),gau(684,140,30,'pph',0,12000,3000,'FUEL FLOW',{div:1000}),
 gau(730,74,30,'fuelLb',0,6000,1000,'FUEL LBS',{div:1000,zones:[[0,800,R]]}),gau(750,148,26,'psi',0,100,25,'OIL PSI'),
 ...bank(530,222,42,15,2,[['FIRE',RED],['MASTER',AMB],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),{k:'gearLamp',x:322,y:254}]},

// ---------------------------------------------------------------- F-105D
f105:{units:'imp',fid:'photo',basis:'F-105D：综合飞行仪表系统：姿态指引仪左边是空速／马赫／安全速度竖向带式表（AN/AVU-1），右边是高度与升降速度带式表，下面是航向仪和雷达显示器；右侧发动机圆表',
 src:['Smithsonian NASM A20110242000：Vertical Indicator, Airspeed, Mach, Safe Speed, AN/AVU-1/A (F-105)','F-105D 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#454b4d','#1f2426'],grain:'crinkle'},
 shape:{outline:[[[10,58],[70,20],[794,20],[854,58],[854,204],[620,230],[600,284],[264,284],[244,230],[10,204]]],crest:{line:[[-8,-58],[66,-14],[240,0],[300,10],[564,10],[624,0],[798,-14],[872,-58]],over:64,mid:78,thick:19}},
 inst:[
 {k:'vtape',x:224,y:40,w:34,h:118,v:'mach',step:.1,span:.6,label:'M'},{k:'vtape',x:270,y:40,w:40,h:118,v:'iasKt',step:50,span:300,label:'KTS'},
 {k:'adi',x:386,y:90,r:58},{k:'vtape',x:464,y:40,w:46,h:118,v:'altFt',step:500,span:3000,label:'ALT FT'},{k:'vtape',x:522,y:40,w:30,h:118,v:'fpm',step:1000,span:8000,label:'V/S'},
 {k:'hsi',x:330,y:236,r:34.9},{k:'mfd',x:404,y:197,w:118,h:75,page:'scope',mono:'#9cff7a',keys:'none'},
 {k:'gm',x:61,y:96,r:31.4,min:-4,max:10,limit:7.33},{k:'clock',x:62,y:170,r:28},{k:'asi',x:139,y:84,r:33.4,max:850},{k:'alt',x:138,y:166,r:34,style:'3hand'},
 gau(606,80,34,'rpm',0,110,10,'% RPM',US_RPM),gau(683,80,32.4,'egt',200,1000,100,'EGT °C',{div:100,nums:.17,zones:[[300,610,G],[660,1000,R]]}),gau(606,160,32,'fix',1,3,.5,'E P R',{fix:2.2}),gau(683,160,30.4,'pph',0,16000,4000,'FUEL FLOW',{div:1000}),
 gau(759,86,29.4,'fuelLb',0,12000,3000,'FUEL LBS',{div:1000,zones:[[0,1500,R]]}),gau(753,158,26.4,'psi',0,100,25,'OIL PSI'),
 ...bank(798,56,44,16,1,[['FIRE',RED],['OVHT',RED],['HYD',AMB],['GEN',AMB],['A / B',GRN,'ab'],['BRAKE',GRN,'brk'],['GEAR',GRN,'gear']])]},

// ---------------------------------------------------------------- F-106A
f106:{units:'imp',fid:'photo',basis:'F-106A（竖表型）：空速马赫竖表在左、高度升降竖表在右夹着姿态仪；战术态势显示器 TSD 是仪表板下面中间一块圆形大地图，雷达显示器带罩装在正上方；右侧发动机竖条表',
 src:['f-106deltadart.com: Flight Controls, MA-1, SAGE（TSD 在主仪表板正下方，竖表型与圆表型之分）','English Wikipedia: Convair F-106 Delta Dart'],
 theme:{panel:['#5a6263','#2b3133'],grain:'crinkle'},
 shape:{outline:[[[10,76],[90,34],[330,28],[352,0],[512,0],[534,28],[774,34],[854,76],[854,226],[650,244],[620,284],[244,284],[214,244],[10,226]]],crest:{line:[[-8,-76],[86,-28],[324,-20],[354,16],[510,16],[540,-20],[778,-28],[872,-76]],over:60,mid:98,thick:18}},
 inst:[
 {k:'mfd',x:380,y:22,w:104,h:88,page:'scope',mono:'#9fc8ff',keys:'none'},
 {k:'vtape',x:226,y:54,w:36,h:136,v:'mach',step:.1,span:.6,label:'M'},{k:'vtape',x:276,y:54,w:42,h:136,v:'iasKt',step:50,span:300,label:'KTS'},
 {k:'adi',x:378,y:167,r:41.7},{k:'hsi',x:482,y:167,r:41.7},
 {k:'vtape',x:546,y:54,w:46,h:136,v:'altFt',step:500,span:3000,label:'ALT FT'},{k:'vtape',x:604,y:54,w:36,h:136,v:'fpm',step:1000,span:8000,label:'V/S'},
 {k:'mfd',x:372,y:226,w:120,h:50,page:'chart',mono:'#ffd9a0',keys:'none'},plate(350,262,'T S D',7),
 {k:'gm',x:60,y:112,r:33,min:-4,max:10,limit:7},{k:'clock',x:60,y:186,r:28},{k:'alt',x:150,y:96,r:36,style:'3hand'},{k:'adi',x:150,y:180,r:34},
 {k:'vtape',x:664,y:62,w:30,h:136,v:'rpm',step:10,span:60,label:'RPM'},{k:'vtape',x:702,y:62,w:30,h:136,v:'egt',step:50,span:300,label:'EGT'},{k:'vtape',x:740,y:62,w:34,h:136,v:'pph',step:1000,span:6000,label:'FF'},
 ...bank(790,88,46,16,1,[['FIRE',RED],['OVHT',RED],['HYD',AMB],['GEN',AMB],['A / B',GRN,'ab'],['BRAKE',GRN,'brk'],['DATA LINK',GRN]]),gau(286,246,24.4,'fuelLb',0,10000,2500,'FUEL LBS',{div:1000}),gau(560,246,24.4,'hydPsi',0,4000,1000,'HYD PSI',{div:1000})]},

// ---------------------------------------------------------------- F-111F
f111:{units:'imp',fid:'photo',basis:'F-111F：并列双座，左座是空速迎角竖表、姿态、高度竖表一组，右座武器官面前是雷达显示器和 Pave Tack 虚像显示器；中间双发表与后掠角，整块板像客机一样横贯全舱',
 src:['twz.com「Flying the iconic swing-wing F-111」','MIT OCW 16.885J: F-111 system study','F-111F 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#3f4547','#1c2022'],grain:'crinkle'},
 shape:{outline:[[[6,40],[40,14],[380,14],[400,26],[464,26],[484,14],[824,14],[858,40],[858,250],[826,278],[38,278],[6,250]]],crest:{line:[[-8,-40],[36,-8],[90,6],[340,6],[388,-10],[476,-10],[524,6],[774,6],[828,-8],[872,-40]],over:72,mid:66,thick:20}},
 inst:[
 {k:'vtape',x:34,y:48,w:30,h:120,v:'aoa',step:5,span:30,label:'AOA'},{k:'vtape',x:72,y:48,w:40,h:120,v:'iasKt',step:50,span:300,label:'KTS'},{k:'adi',x:180,y:88,r:52},{k:'hsi',x:183,y:212,r:40.9},
 {k:'vtape',x:246,y:48,w:44,h:120,v:'altFt',step:500,span:3000,label:'ALT FT'},{k:'vtape',x:300,y:48,w:24,h:120,v:'fpm',step:1000,span:8000,label:'V/S'},{k:'adi',x:70,y:227,r:26.5},{k:'asi',x:272,y:223,r:27.7,max:800},
 gau(369,68,26.4,'rpm',0,110,20,'L RPM',{div:10,sub:4}),gau(435,68,26.4,'rpm',0,110,20,'R RPM',{div:10,sub:4,e:1}),gau(369,134,26.4,'egt',200,1400,200,'L TIT',{div:100}),gau(435,134,26.4,'egt',200,1400,200,'R TIT',{div:100,e:1}),
 gau(367,201,25.8,'sweep',16,72,8,'WING SWEEP',{from:-150,sweep:210,col:'#ffd27a'}),gau(435,201,26.1,'fuelLb',0,35000,5000,'FUEL LBS',{div:1000}),{k:'gearLamp',x:400,y:252},
 {k:'mfd',x:490,y:38,w:156,h:140,page:'scope',mono:'#9cff7a',keys:'none',title:'ATTACK RADAR'},{k:'mfd',x:676,y:46,w:150,h:124,page:'tv',mono:'#c9ffcf',keys:'none',title:'VSD  PAVE TACK'},
 knb(504,212,5,32,9),{k:'keypad',x:684,y:202,cols:6,rows:3,kw:18,kh:14,labels:'123456789*0#NSEWCE'},...bank(486,238,44,15,4,[['TFR',GRN],['ARM',RED],['LASER',AMB],['BOMB',GRN],['L FIRE',RED],['R FIRE',RED],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']])]},

// ---------------------------------------------------------------- F-8E
f8:{units:'imp',fid:'partial',basis:'F-8E：海军单座，左上是迎角表，雷达显示器在正中最上方、瞄准具后面，姿态仪在它左下；有变迎角机翼位置指示灯；发动机表一列在右边',
 src:['English Wikipedia: Vought F-8 Crusader','F-8E/J 座舱公开照片（美国海军航空博物馆）'],
 theme:{panel:['#2f3436','#131618'],grain:'matte'},
 shape:{outline:[[[16,62],[84,24],[780,24],[848,62],[848,226],[720,266],[144,266],[16,226]]],crest:{line:[[-8,-64],[80,-18],[290,-4],[344,10],[520,10],[574,-4],[784,-18],[872,-64]],over:58,mid:84,thick:17}},
 inst:[
 {k:'aoa',x:66,y:98,r:34,max:30,mode:'units',on:15},{k:'gm',x:66,y:178,r:32,min:-4,max:10,limit:6.4},
 {k:'asi',x:154,y:82,r:43,max:850,machWin:true},{k:'alt',x:154,y:180,r:40,style:'3hand'},
 {k:'adi',x:258,y:96,r:39.7},{k:'hsi',x:261,y:212,r:37.5},{k:'mfd',x:344,y:44,w:132,h:112,page:'scope',mono:'#ffcf7a',keys:'none'},
 gau(374,212,36,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),gau(456,212,34,'ralt',0,1000,200,'RADAR ALT',{div:100,pow:.7,from:0,sweep:320}),
 gau(540,80,34,'rpm',0,110,10,'% RPM',US_RPM),gau(540,160,33,'egt',200,1000,100,'EGT °C',{div:100,nums:.17}),gau(618,84,33,'fix',1,3,.5,'E P R',{fix:2.1}),gau(618,162,32,'pph',0,12000,3000,'FUEL FLOW',{div:1000}),
 gau(693,92,29.7,'fuelLb',0,9000,3000,'FUEL LBS',{div:1000,zones:[[0,1500,R]]}),gau(692,164,28,'psi',0,100,25,'OIL PSI'),{k:'clock',x:536,y:232,r:25},
 {k:'mech',x:734,y:66,w:58,h:58},...bank(730,136,46,16,2,[['FIRE',RED],['MASTER',AMB],['WING UP',AMB],['HOOK',GRN],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),...bank(582,216,40,16,3,[['GUNS',GRN],['AIM-9',GRN],['ARM',RED],['STA 1',GRN],['STA 2',GRN],['STA 3',GRN]]),sw(108,250,4,20)]},

// ---------------------------------------------------------------- A-4E
a4:{units:'imp',fid:'partial',basis:'A-4E：座舱是整个系列里最窄的，仪表板下半让给中间伸出来的武器面板；姿态仪居中，BDHI 方位距离航向仪在它正下，右上小雷达屏（APG-53），左侧竖排起落架和襟翼，没有液压系统大表',
 src:['skyhawk.org「The Driver\'s Office」','DCS Community A-4E 项目说明','English Wikipedia: Douglas A-4 Skyhawk'],
 theme:{panel:['#3a4042','#171b1d'],grain:'matte'},
 shape:{outline:[[[90,52],[140,18],[724,18],[774,52],[774,186],[610,206],[560,284],[304,284],[254,206],[90,186]]],crest:{line:[[-8,-82],[86,-46],[136,-12],[330,2],[534,2],[728,-12],[778,-46],[872,-82]],over:54,mid:60,thick:16}},
 inst:[
 {k:'mech',x:102,y:58,w:52,h:48},{k:'gm',x:134,y:149,r:28.4,min:-4,max:10,limit:7},
 {k:'asi',x:208,y:71,r:40.4,max:700},{k:'aoa',x:208,y:159,r:32.4,max:30,mode:'units',on:17.5},
 {k:'alt',x:304,y:72,r:42,style:'3hand'},gau(302,164,31.8,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 {k:'adi',x:417,y:84,r:43.6},{k:'hsi',x:413,y:194,r:40.4},{k:'mfd',x:484,y:38,w:86,h:76,page:'scope',mono:'#9cff7a',keys:'none'},
 gau(506,170,33,'ralt',0,1000,200,'RADAR ALT',{div:100,pow:.7,from:0,sweep:320}),
 gau(619,70,29.7,'rpm',0,110,10,'% RPM',US_RPM),gau(621,142,28.1,'egt',200,900,100,'EGT °C',{div:100,nums:.17}),gau(691,70,28.7,'fix',1,3,.5,'E P R',{fix:2}),gau(690,140,29,'fuelLb',0,6000,1000,'FUEL LBS',{div:1000,zones:[[0,900,R]]}),
 {k:'clock',x:564,y:151,r:18.4},...bank(728,54,36,15,1,[['FIRE',RED],['LADDER',AMB],['GEN',AMB],['LAWS',RED],['WHEELS',RED],['BRAKE',GRN,'brk'],['SPOILER',GRN]]),
 ...bank(318,250,40,14,5,[['STA 1',GRN],['STA 2',GRN],['STA 3',GRN],['STA 4',GRN],['STA 5',GRN],['BOMB',GRN],['RKT',GRN],['GUN',GRN],['NOSE/TAIL',AMB],['MASTER',RED]])]},

// ---------------------------------------------------------------- A-6E
a6:{units:'imp',fid:'photo',basis:'A-6E：并列双座但不对称：左座正前方一块大竖向显示器（VDI）显示合成地面和航道，右座轰炸员低头看带长筒罩的雷达和红外显示器；圆表缩到两侧，中间一列双发表',
 src:['twz.com「Confessions of an A-6 Intruder pilot」','A-6 flight manual（archive.org 扫描件）','A-6E 座舱公开照片（美国海军航空博物馆）'],
 theme:{panel:['#353b3d','#15191b'],grain:'matte'},
 shape:{outline:[[[6,46],[60,14],[430,14],[452,40],[804,40],[858,66],[858,256],[820,280],[44,280],[6,256]]],crest:{line:[[-8,-46],[56,-8],[140,10],[300,10],[426,-6],[456,-32],[808,-32],[872,-62]],over:74,mid:64,thick:20}},
 inst:[
 {k:'mfd',x:138,y:40,w:144,h:132,page:'adi',mono:'#b6ffbf',keys:'side'},
 {k:'asi',x:68,y:84,r:38,max:600},{k:'aoa',x:66,y:166,r:32,max:30,mode:'units',on:22},{k:'adi',x:66,y:240,r:30},{k:'hsi',x:160,y:236,r:36},gau(238,238,32,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 {k:'alt',x:354,y:76,r:34.8,style:'3hand'},gau(353,158,32.4,'ralt',0,5000,1000,'RADAR ALT',{div:1000,pow:.55,from:0,sweep:320}),
 gau(420,70,22.4,'rpm',0,110,20,'L RPM',{div:10,sub:4}),gau(478,82,26,'rpm',0,110,20,'R RPM',{div:10,sub:4,e:1}),gau(418,134,26,'egt',200,900,100,'L EGT',{div:100,nums:.19}),gau(478,144,26,'egt',200,900,100,'R EGT',{div:100,e:1,nums:.19}),gau(417,200,25.1,'pph',0,8000,2000,'FF L·R',{div:1000,e:1}),gau(479,208,25.1,'fuelLb',0,16000,4000,'FUEL LBS',{div:1000}),
 {k:'mfd',x:524,y:62,w:162,h:138,page:'scope',mono:'#9cff7a',keys:'none',title:'SEARCH RADAR'},{k:'mfd',x:710,y:84,w:112,h:100,page:'tv',mono:'#d6ffd9',keys:'none',title:'FLIR'},
 knb(540,240,5,30,9),{k:'keypad',x:712,y:214,cols:5,rows:3,kw:18,kh:14,labels:'123456789*0#NSE'},...bank(344,240,40,15,4,[['FIRE',RED],['CAUTION',AMB],['ARM',RED],['ATTACK',GRN],['HOOK',GRN],['GEAR',GRN,'gear'],['BRAKE',GRN,'brk'],['LAUNCH',AMB]])]},

// ---------------------------------------------------------------- A-7E
a7:{units:'imp',fid:'photo',basis:'A-7E：按美国国防技术信息中心公开报告的座舱图图号排：姿态指引仪居中，投影地图显示器在正下方，雷达显示器在左上，左侧下方是发动机和油量一组（与多数飞机相反），右侧空速、高度、升降速度、迎角，右上电子战威胁显示',
 src:['DTIC ADA053775：A-7E front instrument panel（图 2-1，49 项图号）','twz.com「The A-7 Corsair II\'s head-up display」'],
 theme:{panel:['#3b4143','#191d1f'],grain:'matte'},
 shape:{outline:[[[10,48],[60,16],[300,10],[330,22],[534,22],[564,10],[804,16],[854,48],[854,222],[640,244],[616,284],[248,284],[224,244],[10,222]]],crest:{line:[[-8,-48],[56,-10],[296,2],[568,2],[808,-10],[872,-48]],over:64,mid:72,thick:19}},
 inst:[
 {k:'mfd',x:200,y:38,w:110,h:104,page:'scope',mono:'#9cff7a',keys:'none'},{k:'adi',x:412,y:94,r:54},{k:'mfd',x:356,y:170,w:128,h:104,page:'chart',keys:'none'},
 gau(58,86,32,'rpm',0,110,10,'% RPM',US_RPM),gau(132,82,32,'egt',200,1100,100,'T O T °C',{div:100,nums:.17}),gau(58,160,30,'fix',0,100,25,'T O P',{fix:68}),gau(128,156,30,'pph',0,12000,3000,'FUEL FLOW',{div:1000}),
 gau(194,188,28,'fuelLb',0,10000,2500,'FUEL LBS',{div:1000,zones:[[0,1500,R]]}),gau(257,186,25.4,'psi',0,100,25,'OIL PSI'),{k:'gm',x:296,y:246,r:26,min:-4,max:10,limit:7},{k:'adi',x:319,y:182,r:24.4},
 {k:'asi',x:520,y:82,r:42,max:700,machWin:true},{k:'alt',x:616,y:78,r:41,style:'drum'},{k:'hsi',x:547,y:184,r:41.7},gau(637,170,32.4,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 {k:'aoa',x:708,y:82,r:34,max:30,mode:'units',on:17.5},gau(715,162,31.4,'ralt',0,5000,1000,'RADAR ALT',{div:1000,pow:.55,from:0,sweep:320}),{k:'rwr',x:800,y:88,r:33},
 ...bank(758,132,40,15,2,[['FIRE',RED],['CAUTION',AMB],['SAM',RED],['AI',RED],['LOW ALT',RED],['BRAKE',GRN,'brk'],['WHEELS',RED],['LCH BAR',GRN]]),
 {k:'clock',x:596,y:252,r:22},sw(10,219,8,20)]},

// ---------------------------------------------------------------- F-5E
f5e:{units:'imp',fid:'photo',basis:'F-5E-3：按手册图例 37 项排：左边襟翼位置、空速马赫、姿态仪，下面备用地平仪、高度表、迎角；正中雷达显示器；右边时钟、加速度、左右转速、排温、喷口、滑油、座舱高度、油量和流量，告警方位显示在中右；减速伞手柄在左下',
 src:['DCS F-5E-3 Flight Manual 图 4.2「Instrument Panel」图例 37 项（名称与量程）','F-5E 座舱公开照片'],
 theme:{panel:['#4b5355','#242a2c'],grain:'matte'},
 shape:{outline:[[[14,58],[70,26],[794,26],[850,58],[850,214],[720,236],[676,284],[188,284],[144,236],[14,214]]],crest:{line:[[-8,-60],[66,-20],[290,-6],[336,10],[528,10],[574,-6],[798,-20],[872,-60]],over:60,mid:78,thick:18}},
 inst:[
 {k:'mech',x:28,y:66,w:58,h:56},slab(28,134,58,15,'FLAP  AUTO'),slab(28,154,58,15,'CHUTE',AMB),
 {k:'asi',x:139,y:86,r:40.7,max:800,machWin:true},{k:'adi',x:240,y:86,r:40.6},{k:'aoa',x:128,y:178,r:33,max:30,mode:'units',on:15},{k:'alt',x:211,y:184,r:36.4,style:'drum'},
 {k:'hsi',x:305,y:197,r:40.8},{k:'mfd',x:322,y:44,w:110,h:90,page:'scope',mono:'#9cff7a',keys:'none'},gau(398,206,34,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),{k:'adi',x:214,y:255,r:23.1},
 {k:'rwr',x:498,y:80,r:34},{k:'gm',x:485,y:162,r:27.5,min:-4,max:10,limit:7.33},{k:'clock',x:472,y:236,r:26},
 gau(569,68,27.4,'rpm',0,110,10,'L % RPM',US_RPM),gau(637,68,27.4,'rpm',0,110,10,'R % RPM',{...US_RPM,e:1}),gau(570,135,27.4,'egt',200,1000,100,'L EGT',{div:100,nums:.18,zones:[[645,675,G],[690,1000,R]]}),gau(636,135,27.4,'egt',200,1000,100,'R EGT',{div:100,e:1,nums:.18,zones:[[645,675,G],[690,1000,R]]}),
 gau(570,200,28,'noz',0,100,25,'L NOZ %'),gau(636,200,28,'noz',0,100,25,'R NOZ %',{e:1}),
 gau(704,73,26.4,'psi',0,100,25,'OIL PSI'),gau(704,139,26.4,'hydPsi',0,4000,1000,'HYD PSI',{div:1000}),gau(704,203,26.4,'cabin',0,15,3,'CABIN ALT'),gau(771,82,28.4,'fuelLb',0,4600,1000,'FUEL LBS',{div:1000,zones:[[0,600,R]]}),gau(770,150,29,'pph',0,10000,2500,'FF L·R',{div:1000,e:1}),
 ...bank(530,246,42,15,3,[['L FIRE',RED],['R FIRE',RED],['MASTER',AMB],['INTAKE',GRN],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),...bank(740,192,38,15,2,[['HOOK',GRN],['GEN',AMB]])]},

// ---------------------------------------------------------------- F-20A
f20:{units:'imp',fid:'partial',basis:'F-20A：把 F-5 的窄仪表板换成两块单色多功能显示器，中间上方是一块前方控制面板，圆表只剩下面一排备用表和右侧一块综合发动机显示',
 src:['English Wikipedia: Northrop F-20 Tigershark','F-20A 座舱公开照片（加州科学中心）'],
 theme:{panel:['#3c4346','#171b1d'],grain:'matte'},
 shape:{outline:[[[14,62],[76,28],[340,18],[524,18],[788,28],[850,62],[850,206],[700,232],[660,284],[204,284],[164,232],[14,206]]],crest:{line:[[-8,-62],[72,-22],[300,-6],[342,8],[522,8],[564,-6],[792,-22],[872,-62]],over:66,mid:88,thick:18}},
 inst:[
 {k:'mfd',x:190,y:58,w:142,h:132,page:'hsi',mono:'#9cff7a'},{k:'mfd',x:532,y:58,w:142,h:132,page:'scope',mono:'#9cff7a'},
 {k:'pages',x:374,y:34,w:116,h:40,kind:'ded'},{k:'keypad',x:384,y:94,cols:5,rows:4,kw:16,kh:13,labels:'1234567890ABCDEFGHIJ'},
 {k:'adi',x:432,y:212,r:38},{k:'asi',x:350,y:246,r:28,max:900},{k:'alt',x:514,y:246,r:28,style:'drum'},{k:'aoa',x:276,y:246,r:26,max:40,mode:'deg',on:13},gau(588,246,26,'fpm',-6000,6000,2000,'V/S',{rate:true,div:1000,sub:2}),
 {k:'edp',x:720,y:60,w:84,h:110,title:'ENGINE'},{k:'mech',x:96,y:62,w:58,h:56},{k:'rwr',x:124,y:164,r:28},{k:'clock',x:52,y:160,r:24},
 ...bank(36,82,48,15,1,[['FIRE',RED],['CAUTION',AMB],['HYD',AMB]]),...bank(716,186,40,15,2,[['A / B',GRN,'ab'],['BRAKE',GRN,'brk']])]},

// ---------------------------------------------------------------- YF-12A
yf12:{units:'imp',fid:'partial',basis:'YF-12A 前舱：三倍音速试验机，三合一显示（TDI：空速、高度、马赫数字窗）是这一族独有的；进气锥和旁通门左右各一对指示表，双发两列表，没有瞄准具，前风挡是中间一根梁的 V 形',
 src:['CIA FOIA：A-12 Flight Manual（同族仪表名称）','English Wikipedia: Lockheed YF-12','YF-12A 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#4c5355','#212628'],grain:'crinkle'},
 shape:{outline:[[[10,34],[40,12],[824,12],[854,34],[854,214],[690,230],[660,284],[204,284],[174,230],[10,214]]],crest:{line:[[-8,-34],[36,-6],[300,2],[432,10],[564,2],[828,-6],[872,-34]],over:66,mid:84,thick:19}},
 inst:[
 gau(60,67,29.4,'fix',0,30,10,'SPIKE  L·R',{fix:4,unit:'IN AFT'}),gau(60,139,29.4,'fix',0,100,25,'FWD BYPASS',{fix:12}),gau(131,66,29.4,'fix',0,40,10,'CIP  PSI',{fix:14}),{k:'mech',x:106,y:110,w:52,h:54},
 {k:'asi',x:216,y:72,r:42,max:500},gau(216,164,38,'mach',0,3.5,.5,'MACH',{from:-150,sweep:300,sub:5,zones:[[3.2,3.5,R]]}),
 {k:'adi',x:330,y:82,r:54},{k:'hsi',x:330,y:201,r:42.9},
 {k:'lcd',x:404,y:40,w:74,h:24,src:'spd',color:'#ffd27a'},{k:'lcd',x:404,y:78,w:74,h:24,src:'alt',color:'#ffd27a'},{k:'lcd',x:404,y:116,w:74,h:24,src:'mach',color:'#ffd27a'},plate(441,152,'T D I',7),
 {k:'mfd',x:404,y:170,w:102,h:96,page:'scope',mono:'#9cff7a',keys:'none'},
 {k:'alt',x:532,y:74,r:42,style:'3hand'},gau(561,176,34.4,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),
 gau(621,62,27.4,'rpm',0,10000,2000,'L RPM',{div:1000}),gau(689,62,27.4,'rpm',0,110,20,'R RPM',{div:10,sub:4,e:1}),gau(639,130,27.4,'egt',200,1000,200,'L EGT',{div:100}),gau(707,130,27.4,'egt',200,1000,200,'R EGT',{div:100,e:1}),
 gau(636,198,28,'noz',0,100,25,'L E N P'),gau(702,196,26,'noz',0,100,25,'R E N P',{e:1}),gau(758,66,31,'fuelLb',0,80000,20000,'FUEL LBS',{div:1000}),gau(769,138,22.1,'fix',-10,10,5,'C G %',{fix:2}),
 ...bank(798,34,46,16,1,[['L FIRE',RED],['R FIRE',RED],['UNSTART',RED],['A / B',GRN,'ab'],['TEB 16',GRN]]),{k:'clock',x:130,y:204,r:22},...bank(216,252,44,15,2,[['SAS',GRN],['A/P',GRN]])]},

// ---------------------------------------------------------------- YF-23
yf23:{units:'imp',fid:'inferred',basis:'YF-23：原型机座舱借了 F-15E 的显示器和部件，几乎没有公开清晰照片；按三块显示器加前方控制面板推断，试飞记录灯在右侧，照实标成推断',
 src:['English Wikipedia: Northrop YF-23（沿用 F-15E 座舱部件）'],
 theme:{panel:['#2a2f31','#101315'],grain:'matte'},
 shape:{outline:[[[8,84],[110,30],[310,10],[554,10],[754,30],[856,84],[856,234],[740,284],[124,284],[8,234]]],crest:{line:[[-8,-84],[106,-22],[300,2],[330,16],[534,16],[564,2],[758,-22],[872,-84]],over:84,mid:106,thick:20}},
 inst:[
 {k:'mfd',x:150,y:64,w:156,h:146,page:'pfd'},{k:'mfd',x:558,y:64,w:156,h:146,page:'scope'},{k:'mfd',x:368,y:142,w:130,h:122,page:'hsi'},
 {k:'pages',x:360,y:28,w:144,h:36,kind:'ded'},{k:'keypad',x:372,y:82,cols:6,rows:2,kw:17,kh:14,labels:'123456789*0#'},
 {k:'edp',x:768,y:84,w:72,h:104,title:'ENG'},{k:'mech',x:58,y:100,w:58,h:58},...bank(40,172,42,15,2,[['FIRE',RED],['CAUTION',AMB],['BAY',AMB],['FLCS',AMB]]),
 ...bank(160,232,44,15,3,[['APU',GRN],['A / B',GRN,'ab'],['BRAKE',GRN,'brk']]),{k:'asi',x:328,y:250,r:16.1,max:900},{k:'alt',x:539,y:250,r:15.5,style:'drum'},...bank(570,232,44,15,3,[['FTI REC',GRN],['SPIN CHT',AMB],['TM',GRN]])]},

// ---------------------------------------------------------------- F-117A
f117:{units:'imp',fid:'photo',basis:'F-117A：正中一块红外瞄准系统（IRADS）显示器，左右各一块从 F/A-18 来的彩色多功能显示器，平显在上、前方控制面板和数据输入在下；不带雷达（中屏给红外画面），备用圆表一排在最下面',
 src:['English Wikipedia: Lockheed F-117 Nighthawk（F/A-18、F-16 等机的部件）','airforce-technology.com: F-117A','F-117A 座舱公开照片（美国空军博物馆）'],
 theme:{panel:['#33383a','#131617'],grain:'matte'},
 shape:{outline:[[[30,112],[200,30],[320,12],[544,12],[664,30],[834,112],[834,246],[760,284],[104,284],[30,246]]],crest:{line:[[-8,-136],[30,-106],[196,-22],[316,0],[344,14],[520,14],[548,0],[668,-22],[834,-106],[872,-136]],over:70,mid:86,thick:20}},
 inst:[
 {k:'mfd',x:352,y:38,w:160,h:130,page:'tv',mono:'#9dffb0',keys:'side'},{k:'mfd',x:178,y:76,w:130,h:120,page:'pfd'},{k:'mfd',x:556,y:76,w:130,h:126,page:'chart'},
 {k:'keypad',x:354,y:196,cols:7,rows:2,kw:17,kh:14,labels:'1234567890NSEW'},{k:'pages',x:358,y:240,w:148,h:34,kind:'ded'},
 {k:'adi',x:284,y:249,r:25.1},{k:'asi',x:214,y:254,r:22,max:700},{k:'alt',x:582,y:254,r:24,style:'drum'},{k:'aoa',x:650,y:252,r:22,max:30,mode:'deg',on:10},
 gau(744,125,27.4,'rpm',0,110,20,'RPM L·R',{div:10,sub:4,e:1}),gau(744,193,27.4,'egt',200,1000,200,'EGT L·R',{div:100}),gau(798,160,24,'fuelLb',0,20000,5000,'FUEL',{div:1000}),
 {k:'mech',x:96,y:112,w:54,h:54},...bank(54,182,44,15,2,[['L FIRE',RED],['R FIRE',RED],['CAUTION',AMB],['BAY DOOR',AMB],['ANT RET',GRN],['GEAR',GRN,'gear']]),{k:'clock',x:720,y:252,r:20}]},

// ---------------------------------------------------------------- AV-8B
av8b:{units:'imp',fid:'partial',basis:'AV-8B：左右两块多用途彩色显示器，中间上方前方控制面板和选项窗，中间下方一小片备用仪表，右下一块发动机显示面板（转速、喷管温度、喷口角、燃油流量都在一处），再下是油量板和襟翼／喷水板',
 src:['DCS: AV-8B N/A Pocket Guide（MPCD、UFC、ODU、EDP、油量板名称）','AV-8B 座舱公开照片'],
 theme:{panel:['#363c3f','#14181a'],grain:'matte'},
 shape:{outline:[[[20,70],[120,20],[744,20],[844,70],[844,236],[776,284],[88,284],[20,236]]],crest:{line:[[-8,-78],[116,-12],[320,0],[346,14],[518,14],[544,0],[748,-12],[872,-78]],over:74,mid:92,thick:20}},
 inst:[
 {k:'mfd',x:130,y:60,w:154,h:146,page:'hsi'},{k:'mfd',x:580,y:60,w:154,h:142,page:'scope'},
 {k:'pages',x:330,y:34,w:80,h:30,kind:'ded'},{k:'keypad',x:330,y:80,cols:4,rows:4,kw:16,kh:13,labels:'123A456N789B-0.Y'},{k:'pages',x:430,y:34,w:106,h:112,kind:'icaws'},
 {k:'adi',x:432,y:196,r:36},{k:'asi',x:346,y:192,r:28,max:700},{k:'alt',x:518,y:192,r:28,style:'drum'},gau(388,252,22,'fpm',-6000,6000,2000,'V/S',{rate:true,div:1000,sub:2}),{k:'aoa',x:466,y:254,r:22,max:30,mode:'deg',on:11},
 {k:'edp',x:584,y:226,w:84,h:50,title:'E D P'},gau(706,251,22.7,'fix',0,120,30,'NOZZLE °',{fix:0,col:'#ffd27a'}),gau(786,110,30,'fuelLb',0,8000,2000,'FUEL LBS',{div:1000,count:4}),
 {k:'mech',x:46,y:86,w:58,h:58},...bank(36,160,38,15,2,[['FIRE',RED],['CAUTION',AMB],['15 SEC',AMB],['OT',RED],['H2O',GRN],['GEAR',GRN,'gear']]),...bank(762,158,34,15,2,[['FLAPS',GRN],['CRUISE',GRN],['STOL',GRN],['BRAKE',GRN,'brk']]),sw(150,247,4,24),knb(262,240,2,30,9)]},

// ---------------------------------------------------------------- Tornado IDS
tornado:{units:'imp',fid:'partial',basis:'狂风 IDS 前舱：飞行员正中是圆形雷达重复显示加投影地图的 CRPMD，左边一块细长的 E 显示器看地形跟踪，飞行表左右分开摆，右边发动机中央显示一列；座舱是英国式灰色',
 src:['English Wikipedia: Panavia Tornado（CRPMD）','狂风 IDS/GR.1 座舱公开照片'],
 theme:{panel:['#6a7477','#353d40'],grain:'matte'},
 shape:{outline:[[[10,44],[50,18],[814,18],[854,44],[854,246],[800,276],[64,276],[10,246]]],crest:{line:[[-8,-44],[46,-12],[290,0],[330,12],[534,12],[574,0],[818,-12],[872,-44]],over:70,mid:86,thick:20}},
 inst:[
 {k:'mfd',x:360,y:115,w:148,h:135,page:'chart',title:'C R P M D'},{k:'mfd',x:276,y:40,w:52,h:110,page:'scope',mono:'#9cff7a',keys:'none'},
 {k:'asi',x:64,y:86,r:38,max:800,machWin:true},{k:'aoa',x:64,y:172,r:32,max:30,mode:'deg',on:12},{k:'adi',x:166,y:88,r:50},{k:'hsi',x:166,y:204,r:48},
 {k:'alt',x:402,y:64,r:25.5,style:'drum'},gau(470,64,25.5,'fpm',-6000,6000,1000,'V / S',{rate:true,div:1000,sub:2}),gau(262,203,23.5,'ralt',0,5000,1000,'RAD ALT',{div:1000,pow:.55,from:0,sweep:320}),{k:'gm',x:60,y:236,r:22,min:-3,max:8,limit:7.5},
 gau(561,68,28.4,'rpm',0,110,20,'L NH %',{div:10,sub:4,zones:[[65,98,G]]}),gau(631,68,28.4,'rpm',0,110,20,'R NH %',{div:10,sub:4,e:1,zones:[[65,98,G]]}),gau(561,138,28.4,'egt',200,1000,200,'L TBT',{div:100}),gau(631,138,28.4,'egt',200,1000,200,'R TBT',{div:100,e:1}),
 gau(562,206,29,'noz',0,100,25,'L NOZ'),gau(630,206,29,'noz',0,100,25,'R NOZ',{e:1}),gau(701,76,30.4,'sweep',25,67,6,'WING SWEEP',{from:-150,sweep:210,col:'#ffd27a'}),gau(700,152,32,'fuelLb',0,14000,2000,'FUEL LBS',{div:1000}),{k:'rwr',x:702,y:224,r:28},
 ...bank(744,46,42,16,2,[['L FIRE',RED],['R FIRE',RED],['L OVHT',RED],['R OVHT',RED],['HYD',AMB],['GEN',AMB],['FUEL',AMB],['OBOGS',AMB],['REHEAT',GRN,'ab'],['BRAKE',GRN,'brk'],['LIFT D',GRN],['HOOK',GRN]]),{k:'mech',x:758,y:170,w:60,h:58}]},

// ---------------------------------------------------------------- AJS 37 Viggen
viggen:{units:'met',fid:'partial',basis:'AJS 37：正中央一块中央指示器 CI（雷达），平显在它正上方，左边速度马赫、姿态仪，右边高度、航向距离，右侧一列发动机压比、转速、排温、油量（百分数）；公制单位、瑞典文标注；漆是蓝灰绿',
 src:['flightgear wiki: Saab 37 Viggen（公制表、瑞典文标注、雷达与告警指示）','AJS 37 座舱公开照片（瑞典空军博物馆）'],
 theme:{panel:['#6f8a8c','#3c5254'],grain:'enamel',label:'#f4f1e4'},
 shape:{outline:[[[12,54],[80,18],[784,18],[852,54],[852,206],[640,226],[610,284],[254,284],[224,226],[12,206]]],crest:{line:[[-8,-56],[76,-12],[300,0],[330,14],[534,14],[564,0],[788,-12],[872,-56]],over:72,mid:88,thick:20}},
 inst:[
 {k:'mfd',x:356,y:58,w:150,h:150,page:'scope',mono:'#7dff9a',keys:'none',title:'C I'},
 gau(205,78,34.5,'ias',0,1500,300,'FART',{div:100,sub:3,from:0,sweep:336,unit:'KM/H ×100',pow:.86}),{k:'adi',x:294,y:84,r:40.8},gau(206,168,37,'mach',.4,2.2,.2,'MACH',{from:-150,sweep:300}),{k:'aoa',x:290,y:176,r:32,max:30,mode:'deg',on:15.5},
 {k:'gm',x:125,y:86,r:28.7,min:-3,max:8,limit:7},{k:'clock',x:126,y:159,r:26.4},{k:'mech',x:34,y:64,w:50,h:54},...bank(32,138,60,15,1,[['LANDSTÄLL',GRN,'gear'],['REVERSER',AMB],['BROMS',GRN,'brk']]),
 gau(567,80,40.4,'alt',0,10000,1000,'HÖJD',{div:1000,sub:5,from:0,sweep:360,count:5,unit:'KM'}),{k:'hsi',x:567,y:178,r:40.4},
 gau(652,75,30.7,'fix',0,3,.5,'E P R',{fix:2}),gau(652,149,29.7,'rpm',0,110,20,'VARV %',{div:10,sub:4,zones:[[65,98,G]]}),gau(723,80,29.1,'egt',200,1000,200,'UTLOPP °C',{div:100}),gau(723,150,28.7,'fix',0,120,20,'BRÄNSLE %',{fix:84,zones:[[0,24,R]]}),
 ...bank(764,62,38,16,2,[['BRAND',RED],['VARNING',RED],['OLJA',AMB],['HYDR 1',AMB],['HYDR 2',AMB],['GEN',AMB],['EBK',GRN,'ab'],['TRANS',AMB],['SPAK',GRN],['ATT',GRN]]),
 gau(317,246,23.4,'vs',-200,200,100,'STIG',{rate:true,div:10}),...bank(372,246,38,15,3,[['RB 04',GRN],['RB 05',GRN],['RB 75',GRN],['AKAN',GRN],['ARAK',GRN],['BOMB',GRN]]),gau(548,251,21.4,'ralt',0,600,200,'RHM',{div:100,from:0,sweep:320})]},

// ---------------------------------------------------------------- Mirage IIIC
mirage3c:{units:'imp',fid:'partial',basis:'幻影 IIIC：「西拉诺」雷达显示管在瞄准具下面正中、向飞行员伸出来，带橡胶罩；它下面是球形姿态仪；左边速度马赫，右边高度、升降；法文标注，进气锥（souris）位置和尾喷口指示是幻影独有的；深灰漆',
 src:['secretprojects.co.uk「Cyrano Radar Family」「Israeli Mirage IIICJ Avionics of the 1960s」','幻影 IIIC 座舱公开照片（法国航空航天博物馆）'],
 theme:{panel:['#3e4547','#1a1e20'],grain:'crinkle',lang:'fr'},
 shape:{outline:[[[18,76],[96,30],[310,22],[340,4],[524,4],[554,22],[768,30],[846,76],[846,226],[740,254],[640,258],[610,284],[254,284],[224,244],[18,214]]],crest:{line:[[-8,-80],[92,-24],[304,-12],[344,14],[520,14],[560,-12],[772,-24],[872,-80]],over:60,mid:92,thick:18}},
 inst:[
 {k:'mfd',x:368,y:26,w:128,h:106,page:'scope',mono:'#b8ffce',keys:'none'},{k:'adi',x:432,y:206,r:52},
 {k:'asi',x:213,y:84,r:40.7,max:800,machWin:true},{k:'alt',x:307,y:86,r:37.7,style:'3hand'},gau(214,176,36,'mach',.5,2.3,.3,'MACH',{from:-150,sweep:300,sub:3}),{k:'hsi',x:316,y:190,r:44},
 {k:'aoa',x:133,y:100,r:29.1,max:25,mode:'deg',on:14},{k:'gm',x:133,y:174,r:29.1,min:-3,max:8,limit:6.7},{k:'mech',x:42,y:94,w:42,h:56},{k:'clock',x:66,y:184,r:24},
 gau(556,88,38,'fpm',-6000,6000,1000,'VARIO',{rate:true,div:1000,sub:2}),{k:'turn',x:540,y:178,r:32},
 gau(638,80,34,'rpm',0,9000,1000,'TOURS',{div:1000,from:-150,sweep:300}),gau(714,86,32,'egt',200,900,100,'T4 °C',{div:100,nums:.17,zones:[[700,900,R]]}),gau(622,162,31,'fuel',0,3000,500,'CARBURANT',{div:100,from:-130,sweep:260,zones:[[0,500,R]]}),gau(692,160,24.8,'fix',0,100,25,'SOURIS %',{fix:10}),
 gau(751,168,22.4,'noz',0,100,25,'TUYÈRE'),gau(616,234,25,'hydPsi',0,4000,1000,'HYDR',{div:1000}),
 ...bank(766,82,34,15,2,[['FEU',RED],['PANNE',RED],['HUILE',AMB],['CARB',AMB],['PC',GRN,'ab'],['AF',GRN,'brk']]),...bank(660,206,44,15,3,[['RADAR',GRN],['MATRA',GRN],['CANON',GRN],['FUSÉE',AMB],['TRAIN',GRN,'gear'],['ARMÉ',RED]]),sw(300,264,2,20)]},

// ---------------------------------------------------------------- Meteor F.8
meteorf8:{units:'imp',fid:'photo',basis:'流星 F.8：皇家空军标准盲飞板六表（上排空速、地平仪、升降速度，下排高度、方向陀螺、转弯侧滑）单独装在一块减震小板上，其余表散在左右；双发转速、喷管温度、油压左右成对；英文标注；早期陀螺瞄准具',
 src:['English Wikipedia: Gloster Meteor','流星 F.8 座舱公开照片（英国多家博物馆）'],
 theme:{panel:['#26292a','#0f1112'],grain:'crinkle'},
 shape:{outline:[[[20,80],[110,30],[280,16],[584,16],[754,30],[844,80],[844,216],[720,252],[690,284],[174,284],[144,252],[20,216]]],crest:{line:[[-8,-86],[106,-26],[276,-8],[588,-8],[758,-26],[872,-86]],over:52,mid:58,thick:15}},
 inst:[
 {k:'asi',x:312,y:84,r:46,max:600},{k:'adi',x:424,y:84,r:48},gau(534,84,45,'fpm',-4000,4000,1000,'CLIMB',{rate:true,div:1000,sub:5,unit:'1000 FT/MIN'}),
 {k:'alt',x:312,y:200,r:46,style:'3hand'},{k:'hsi',x:424,y:202,r:46},{k:'turn',x:534,y:200,r:44},
 gau(223,80,30.4,'rpm',0,110,10,'PORT RPM',{div:10,from:-150,sweep:300}),gau(222,154,30,'egt',0,900,100,'PORT JPT',{div:100,nums:.17}),gau(622,80,32,'rpm',0,110,10,'STBD RPM',{div:10,from:-150,sweep:300,e:1}),gau(622,154,30,'egt',0,900,100,'STBD JPT',{div:100,e:1,nums:.17}),
 {k:'mech',x:128,y:64,w:50,h:60},gau(152,164,28,'fix',0,20,5,'BRAKE PSI',{fix:11}),gau(82,118,28,'fix',0,100,25,'OXYGEN',{fix:80}),{k:'clock',x:84,y:184,r:26},gau(226,222,27,'cabin',0,45,15,'CABIN ALT'),
 gau(696,88,28,'psi',0,60,20,'PORT OIL'),gau(760,112,28,'psi',0,60,20,'STBD OIL'),gau(690,156,28,'fuelLb',0,1800,600,'MAIN FUEL',{div:100}),gau(754,180,28,'fuelLb',0,900,300,'VENTRAL',{div:100}),
 ...bank(606,214,44,15,3,[['FIRE P',RED],['FIRE S',RED],['GEN',AMB],['LP FUEL',AMB],['GUNS',GRN],['AIRBRAKE',GRN,'brk']]),lamp(118,222,3,20,6,'rgg'),sw(246,277,2,20)]},
};
