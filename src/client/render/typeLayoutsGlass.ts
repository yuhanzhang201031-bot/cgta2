/** Front panels built round screens, one aircraft at a time. Same rules as typeLayouts.ts: own outline, own screens in their
 * real number and proportion, own standby set; positions follow published photographs and are approximate. */
import {G,R,gau,slab,plate,sw,knb,bank,type TypeLayout} from './typeParts';

export const GLASS_LAYOUTS:Record<string,TypeLayout>={
// ---------------------------------------------------------------- Su-35S
su35:{units:'met',fid:'photo',basis:'苏-35С：两块 9×12 英寸（对角 15 英寸）МФИ-35 竖缝并排占满仪表板，中间上方是带按键阵列的多功能控制面板，下面一块小备用显示器，宽视场平显；中间两列告警灯和发动机小屏位置按公开照片近似',
 src:['GlobalSecurity「Su-35BM Avionics」（两块 МФИ 的尺寸、多功能面板、20×30° 平显）','苏-35С 座舱公开照片'],
 theme:{panel:['#34383b','#15181a'],grain:'matte',ink:'#86e9ff'},
 shape:{outline:[[[8,52],[44,12],[330,8],[340,0],[524,0],[534,8],[820,12],[856,52],[856,284],[8,284]]],crest:{line:[[-8,-50],[40,-8],[324,2],[346,14],[518,14],[540,2],[824,-8],[872,-50]],over:92,mid:110,thick:22}},
 inst:[
 {k:'mfd',x:44,y:40,w:304,h:216,page:'pfd'},{k:'mfd',x:516,y:40,w:304,h:216,page:'chart'},
 {k:'keypad',x:392,y:18,cols:4,rows:3,kw:16,kh:13,labels:'123456789*0#'},
 {k:'pages',x:386,y:82,w:92,h:62,kind:'stby'},...bank(380,160,50,15,2,[['ПОЖАР','#ff5a45'],['ОТКАЗ','#ff5a45'],['ГИДРО','#ffc14a'],['ТОПЛ','#ffc14a'],['ФОРСАЖ','#8fe08a','ab'],['ТОРМОЗ','#8fe08a','brk']]),
 {k:'mech',x:396,y:222,w:72,h:54}]},

// ---------------------------------------------------------------- Su-57
su57:{units:'met',fid:'photo',basis:'苏-57：两块大尺寸彩色多功能显示器并排，屏下没有圆表；中间上方是飞行控制与通信面板，中间是备用仪表小屏，下面三块小控制屏；广角平显',
 src:['苏-57 座舱公开照片与公开视频画面','English Wikipedia: Sukhoi Su-57'],
 theme:{panel:['#2c3033','#111416'],grain:'matte',ink:'#8fd8ff'},
 shape:{outline:[[[8,88],[70,34],[250,16],[300,0],[564,0],[614,16],[794,34],[856,88],[856,270],[800,284],[64,284],[8,270]]],crest:{line:[[-8,-86],[66,-30],[244,-6],[306,14],[558,14],[620,-6],[798,-30],[872,-86]],over:86,mid:112,thick:21}},
 inst:[
 {k:'mfd',x:82,y:56,w:262,h:168,page:'pfd'},{k:'mfd',x:520,y:56,w:262,h:168,page:'chart'},
 {k:'pages',x:376,y:18,w:112,h:46,kind:'comm'},{k:'keypad',x:380,y:82,cols:5,rows:3,kw:17,kh:13,labels:'1234567890АБВГД'},
 {k:'pages',x:384,y:146,w:96,h:62,kind:'stby'},
 {k:'pages',x:150,y:252,w:130,h:26,kind:'fuel'},{k:'pages',x:584,y:252,w:130,h:26,kind:'comm'},
 {k:'gearLamp',x:432,y:248},...bank(334,246,54,15,1,[['ФОРСАЖ','#8fe08a','ab'],['ОТСЕК ЗАКР','#8fe08a']]),...bank(478,246,54,15,1,[['ТОРМОЗ','#8fe08a','brk'],['ПОЖАР','#ff5a45']]),
 slab(26,112,38,16,'ГЛАВН','#ff6a4a'),slab(26,132,38,16,'САУ','#8fe08a'),knb(45,178,1,20,11),knb(820,178,1,20,11),slab(802,112,38,16,'ОРУЖИЕ','#ff6a4a'),slab(802,132,38,16,'РЭБ','#8fe08a')]},

// ---------------------------------------------------------------- Su-30SM
su30sm:{units:'met',fid:'photo',basis:'苏-30СМ 前舱：左右各一块大彩屏、中间下方一块稍小的彩屏，屏间保留 УАП、速度、地平仪、高度和升降速度备用圆表，右侧一列双发转速和温度；颜色是灰蓝',
 src:['苏-30СМ／苏-30МКИ 前舱公开照片'],
 theme:{panel:['#57737c','#2b3d44'],grain:'enamel',ink:'#8fe4ff',label:'#f0eee2'},
 shape:{outline:[[[8,54],[48,16],[316,4],[548,4],[816,16],[856,54],[856,270],[820,284],[44,284],[8,270]]],crest:{line:[[-8,-52],[44,-12],[310,4],[330,12],[534,12],[554,4],[820,-12],[872,-52]],over:72,mid:88,thick:19}},
 inst:[
 {k:'mfd',x:42,y:44,w:166,h:150,page:'pfd'},{k:'mfd',x:596,y:44,w:152,h:150,page:'chart'},{k:'mfd',x:350,y:158,w:134,h:104,page:'hsi'},
 {k:'uap',x:272,y:66,r:34,amax:40,gmax:9},{k:'kus',x:272,y:148,r:35,max:2500},{k:'adi',x:382,y:84,r:45,outside:true},{k:'pages',x:440,y:42,w:54,h:78,kind:'comm'},
 {k:'alt',x:539,y:66,r:31,style:'1hand'},gau(539,144,30,'vs',-200,200,50,'ВАР',{rate:true,div:10,unit:'М/СЕК ×10'}),
 gau(806,80,27,'rpm',0,110,20,'ОБОРОТЫ',{div:10}),gau(806,146,27,'egt',200,1000,200,'Т°С Л',{div:100}),gau(806,212,27,'egt',200,1000,200,'Т°С П',{div:100,e:1}),
 ...bank(32,222,46,15,4,[['ПОЖАР Л','#ff5a45'],['ПОЖАР П','#ff5a45'],['ГИДРО','#ffc14a'],['ГЕН','#ffc14a'],['ФОРСАЖ','#8fe08a','ab'],['ТОРМОЗ','#8fe08a','brk'],['КИСЛ','#ffc14a'],['ФОНАРЬ','#ffc14a']]),
 {k:'clock',x:272,y:222,r:25},{k:'mech',x:560,y:220,w:66,h:54},sw(662,262,4,22)]},

// ---------------------------------------------------------------- Typhoon
typhoon:{units:'imp',fid:'photo',basis:'台风：三块 6.25 英寸多功能下视显示器排一行，左遮光罩下是手动数据输入面板（12 个页面键对 12 个软键，上沿是自动驾驶键），右遮光罩下是返航备用仪表和数据链读数，平显下方是平显控制面板；没有发动机圆表',
 src:['FlightGear Wiki「Eurofighter Typhoon: Flight Manual」（手动数据输入面板的位置与按键）','台风座舱公开照片（BAE／欧洲战斗机公司）'],
 theme:{panel:['#3d4245','#1b1f21'],grain:'matte',ink:'#a6f0c8'},
 shape:{outline:[[[8,58],[30,30],[290,24],[330,2],[534,2],[574,24],[834,30],[856,58],[856,262],[660,284],[204,284],[8,262]]],crest:{line:[[-8,-56],[26,-24],[284,-14],[338,12],[526,12],[580,-14],[838,-24],[872,-56]],over:90,mid:96,thick:22}},
 inst:[
 {k:'keypad',x:62,y:42,cols:6,rows:2,kw:18,kh:12,labels:'RADAIDCOMNAVIFF'},{k:'keypad',x:200,y:42,cols:3,rows:2,kw:18,kh:12,labels:'123456'},
 {k:'keypad',x:352,y:16,cols:8,rows:1,kw:16,kh:13,labels:'HUDMODE1'},{k:'pages',x:372,y:42,w:120,h:36,kind:'comm'},
 {k:'pages',x:600,y:42,w:78,h:36,kind:'stby'},{k:'pages',x:704,y:42,w:106,h:36,kind:'fuel'},
 {k:'mfd',x:92,y:110,w:158,h:132,page:'hsi'},{k:'mfd',x:353,y:110,w:158,h:132,page:'pfd'},{k:'mfd',x:614,y:110,w:158,h:132,page:'eng'},
 {k:'gearLamp',x:302,y:134},...bank(276,166,52,15,1,[['ATTENTION','#ffc14a'],['HOOK','#ffb347'],['L FIRE','#ff5a45'],['R FIRE','#ff5a45']]),
 ...bank(536,118,52,15,1,[['MASTER ARM','#ff6a4a'],['LATE ARM','#ffc14a'],['AIRBRAKE','#8fe08a','brk'],['REHEAT','#8fe08a','ab'],['GEAR','#8fe08a','gear']]),knb(562,232,1,20,9),
 sw(36,140,2,20),knb(46,190,1,20,10),sw(806,140,2,20),knb(820,190,1,20,10)]},

// ---------------------------------------------------------------- Rafale
rafale:{units:'imp',fid:'photo',basis:'阵风：平显正下方是准直的中央平视高度显示器，左右各一块触摸式侧显示器，平显控制面板在中央屏上沿；中央屏下方是备用仪表，标注用法文；左右窄条是起落架、发动机火警和主告警',
 src:['Airforce Technology「Rafale」（准直多图像平视高度显示器、两块触摸侧显示器）','阵风座舱公开照片（达索）'],
 theme:{panel:['#2f3335','#121516'],grain:'matte',ink:'#8ff0b0',lang:'fr'},
 shape:{outline:[[[8,96],[52,66],[250,60],[300,0],[564,0],[614,60],[812,66],[856,96],[856,252],[780,284],[84,284],[8,252]]],crest:{line:[[-8,-94],[48,-60],[240,-50],[308,14],[556,14],[624,-50],[816,-60],[872,-94]],over:74,mid:104,thick:20}},
 inst:[
 {k:'keypad',x:352,y:16,cols:8,rows:1,kw:16,kh:12,labels:'VTHNAVAA'},{k:'mfd',x:330,y:46,w:204,h:128,page:'pfd',keys:'none'},
 {k:'mfd',x:102,y:88,w:172,h:156,page:'chart',keys:'none'},{k:'mfd',x:590,y:88,w:172,h:156,page:'eng',keys:'none'},
 {k:'adi',x:374,y:230,r:33},gau(446,230,28,'iasKt',0,800,200,'BADIN',{div:100,sub:4,from:0,sweep:330,unit:'KT ×100'}),{k:'alt',x:512,y:230,r:28,style:'drum'},
 ...bank(284,186,46,14,1,[['PANNE','#ffc14a'],['ALARME','#ff5a45'],['FEU G','#ff5a45'],['FEU D','#ff5a45'],['TRAIN','#8fe08a','gear']]),...bank(550,186,30,14,1,[['PC','#8fe08a','ab'],['AF','#8fe08a','brk'],['CARB','#ffc14a'],['HYD','#ffc14a'],['ELEC','#ffc14a']]),
 {k:'gearLamp',x:50,y:136},knb(50,196,1,20,10),sw(800,150,2,20),knb(810,196,1,20,10)]},

// ---------------------------------------------------------------- Gripen C
gripen:{units:'imp',fid:'photo',basis:'鹰狮 C：三块竖长 6×8 英寸彩色多功能显示器排一行，左飞行、中地图、右目标与系统，广角衍射平显下是前上方控制面板，屏下一排备用表和瑞典文标注',
 src:['Airforce Technology「Gripen」（EP-17 三块显示器的用途、22×28° 平显）','鹰狮 C 座舱公开照片（萨博）'],
 theme:{panel:['#45525a','#1e262b'],grain:'matte',ink:'#ffe08f',lang:'sv'},
 shape:{outline:[[[8,40],[50,14],[306,10],[334,0],[530,0],[558,10],[814,14],[856,40],[856,284],[8,284]]],crest:{line:[[-8,-38],[46,-8],[300,-2],[342,13],[522,13],[564,-2],[818,-8],[872,-38]],over:80,mid:98,thick:21}},
 inst:[
 {k:'keypad',x:362,y:14,cols:7,rows:1,kw:16,kh:13,labels:'1234567'},
 {k:'mfd',x:100,y:38,w:150,h:174,page:'pfd'},{k:'mfd',x:357,y:52,w:150,h:160,page:'chart'},{k:'mfd',x:614,y:38,w:150,h:174,page:'eng'},
 {k:'adi',x:380,y:258,r:24},gau(440,258,23,'ias',0,1500,500,'FART',{div:100,sub:5,from:0,sweep:330}),{k:'alt',x:500,y:258,r:23,style:'drum'},
 {k:'mech',x:274,y:60,w:54,h:58},...bank(274,132,54,15,1,[['HUVUDVARN','#ff5a45'],['BRAND','#ff5a45'],['STÄLL','#8fe08a','gear'],['EBK','#8fe08a','ab']]),
 ...bank(536,60,54,15,1,[['VAPEN','#ff6a4a'],['LUFTBROMS','#8fe08a','brk'],['HYDR','#ffc14a'],['BRÄNSLE','#ffc14a'],['ELVERK','#ffc14a'],['SYRGAS','#ffc14a']]),knb(563,192,1,20,10),
 sw(48,120,2,18),knb(56,170,1,20,10),knb(810,120,1,20,10),sw(802,176,2,18),{k:'pages',x:130,y:252,w:100,h:26,kind:'fuel'},{k:'pages',x:640,y:252,w:100,h:26,kind:'comm'}]},

// ---------------------------------------------------------------- Mirage 2000-5
m2000:{units:'imp',fid:'photo',basis:'幻影 2000-5：平显下的准直平视高度显示器在上，下面是大彩屏，左右两块侧彩屏；左下留空速马赫、备用地平仪，右侧是发动机转速、排温和油量表，标注用法文',
 src:['幻影 2000-5 座舱公开照片','English Wikipedia: Advanced Mirage 2000 interceptor variants（四块显示器的座舱）'],
 theme:{panel:['#33383a','#15191a'],grain:'crinkle',ink:'#9cf0b0',lang:'fr'},
 shape:{outline:[[[8,78],[80,40],[270,34],[312,0],[552,0],[594,34],[784,40],[856,78],[856,246],[740,284],[124,284],[8,246]]],crest:{line:[[-8,-76],[76,-34],[262,-24],[320,14],[544,14],[602,-24],[788,-34],[872,-76]],over:70,mid:96,thick:19}},
 inst:[
 {k:'mfd',x:352,y:18,w:160,h:84,page:'pfd',keys:'none'},{k:'mfd',x:356,y:138,w:152,h:118,page:'chart'},
 {k:'mfd',x:176,y:66,w:128,h:118,page:'hsi'},{k:'mfd',x:560,y:66,w:128,h:118,page:'eng'},
 gau(114,92,34,'iasKt',0,800,100,'BADIN',{div:100,sub:4,from:0,sweep:344,unit:'KT ×100'}),{k:'alt',x:114,y:170,r:34,style:'drum'},{k:'adi',x:206,y:238,r:28},gau(276,240,26,'fpm',-6000,6000,2000,'VARIO',{rate:true,div:1000}),
 {k:'gm',x:114,y:243,r:25,limit:9},{k:'mech',x:24,y:116,w:46,h:54},...bank(22,184,50,15,1,[['PANNE','#ffc14a'],['FEU','#ff5a45'],['TRAIN','#8fe08a','gear']]),
 gau(748,90,32,'rpm',0,110,10,'N %',{div:10,sub:2}),gau(748,166,31,'egt',0,1000,200,'T7 °C',{div:100}),gau(590,240,27,'fuelLb',0,8000,2000,'CARBU LB',{div:1000,sub:4,zones:[[0,900,R]]}),gau(656,240,27,'noz',0,100,20,'TUYÈRE'),gau(722,236,25,'hydPsi',0,4000,1000,'HYDR',{div:1000}),
 ...bank(790,108,46,15,1,[['PC','#8fe08a','ab'],['AÉROFREIN','#8fe08a','brk'],['HUILE','#ffc14a'],['ALTERN','#ffc14a'],['CABINE','#ffc14a'],['OXY','#ffc14a']])]},

// ---------------------------------------------------------------- F-35A
f35a:{units:'imp',fid:'photo',basis:'F-35A：一整块 20×8 英寸全景显示器，可分成多窗，上沿是一排状态条；下方正中小备用显示器，左右是起落架、应急和发动机开关；没有平显',
 src:['English Wikipedia: Lockheed Martin F-35 Lightning II（20×8 英寸全景显示器、无平显）','F-35 座舱公开照片（洛马）'],
 theme:{panel:['#2f3438','#13171a'],grain:'matte',ink:'#86dcff'},
 shape:{outline:[[[8,34],[34,4],[830,4],[856,34],[856,264],[700,284],[164,284],[8,264]]],crest:{line:[[-8,-32],[30,2],[250,10],[614,10],[834,2],[872,-32]],over:78,thick:20}},
 inst:[
 {k:'wide',x:38,y:20,w:788,h:190,panes:['pfd','chart','hsi','eng'],tabs:true},
 {k:'pages',x:384,y:242,w:96,h:32,kind:'stby'},{k:'gearLamp',x:214,y:258},...bank(250,240,54,15,2,[['FIRE','#ff5a45'],['MASTER CAUT','#ffc14a'],['EMER JETT','#ffc14a'],['HOOK','#ffb347']]),...bank(504,240,54,15,2,[['ENG START','#8fe08a'],['IPP','#8fe08a'],['A/B','#8fe08a','ab'],['BATT','#8fe08a']]),sw(640,268,3,20)]},

// ---------------------------------------------------------------- KF-21
kf21:{units:'imp',fid:'partial',basis:'KF-21：一块大面积触摸显示器加广角平显，前上方控制面板在平显下；分窗和备用小屏位置按公开样机照片推断',
 src:['FlightGlobal ADEX 2017 KF-X 座舱样机报道','English Wikipedia: KAI KF-21 Boramae'],
 theme:{panel:['#3c4143','#1a1e20'],grain:'matte',ink:'#8fe0ff'},
 shape:{outline:[[[8,64],[60,38],[300,34],[330,2],[534,2],[564,34],[804,38],[856,64],[856,276],[820,284],[44,284],[8,276]]],crest:{line:[[-8,-62],[56,-32],[292,-24],[338,13],[526,13],[572,-24],[808,-32],[872,-62]],over:78,mid:98,thick:21}},
 inst:[
 {k:'keypad',x:352,y:14,cols:8,rows:1,kw:16,kh:13,labels:'12345678'},
 {k:'wide',x:66,y:48,w:732,h:170,panes:['pfd','chart','eng'],tabs:true},
 {k:'pages',x:388,y:254,w:88,h:24,kind:'stby'},{k:'gearLamp',x:100,y:262},...bank(142,252,56,15,3,[['MASTER CAUT','#ffc14a'],['L FIRE','#ff5a45'],['R FIRE','#ff5a45']]),...bank(520,252,56,15,3,[['A/B','#8fe08a','ab'],['SPD BRK','#8fe08a','brk'],['EMER JETT','#ffc14a']]),sw(740,268,3,20)]},

// ---------------------------------------------------------------- F-15E
f15e:{units:'imp',fid:'photo',basis:'F-15E 前舱：左右两块 6×6 英寸单色多用途显示器，中间下方一块 5×5 英寸彩色显示器，平显下是前上方控制器（六行字符加键盘），下方留备用空速、姿态、高度、升降速度表，右下油量表和发动机监视小屏',
 src:['F-15E 前舱公开照片（美国空军）','English Wikipedia: McDonnell Douglas F-15E Strike Eagle'],
 theme:{panel:['#484d50','#24282a'],grain:'matte',ink:'#9cff7a'},
 shape:{outline:[[[8,60],[36,18],[300,10],[330,2],[534,2],[564,10],[828,18],[856,60],[856,268],[826,284],[38,284],[8,268]]],crest:{line:[[-8,-58],[32,-14],[296,-2],[334,12],[530,12],[568,-2],[832,-14],[872,-58]],over:84,mid:98,thick:21}},
 inst:[
 {k:'mfd',x:110,y:42,w:164,h:150,page:'adi',mono:'#9cff7a'},{k:'mfd',x:590,y:42,w:164,h:150,page:'scope',mono:'#9cff7a'},{k:'mfd',x:368,y:160,w:128,h:102,page:'hsi'},
 {k:'pages',x:336,y:22,w:98,h:78,kind:'ded'},{k:'keypad',x:452,y:20,cols:4,rows:5,kw:17,kh:12,labels:'A1NB2WM3E4567890CLSDM'},
 {k:'adi',x:316,y:248,r:28},gau(250,248,27,'iasKt',0,1000,200,'AIRSPEED',{div:100,sub:4,from:0,sweep:330}),{k:'alt',x:547,y:248,r:27,style:'drum'},gau(610,248,26,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000}),
 gau(676,246,28,'fuelLb',0,14000,2000,'FUEL LBS',{div:1000,count:5}),{k:'edp',x:726,y:222,w:78,h:54,title:'EMD'},
 {k:'mech',x:30,y:86,w:48,h:56},...bank(26,156,56,15,1,[['MASTER CAUT','#ffc14a'],['L FIRE','#ff5a45'],['R FIRE','#ff5a45'],['EMER JETT','#ffc14a']]),sw(130,262,4,22),...bank(786,84,48,15,1,[['SAM','#ff6a4a'],['LOCK','#8fe08a'],['A/B','#8fe08a','ab'],['SPD BRK','#8fe08a','brk'],['CANOPY','#ffc14a'],['HOOK','#ffb347']]),{k:'clock',x:186,y:248,r:20}].filter(i=>!(i.k==='switches'&&i.x===130)) as TypeLayout['inst']},

// ---------------------------------------------------------------- F-15EX
f15ex:{units:'imp',fid:'photo',basis:'F-15EX：一块 10×19 英寸大面积显示器占满中间，平显下是低矮的前上方控制面板，左侧备用姿态显示器和起落架，右侧发动机监视小屏',
 src:['English Wikipedia: Boeing F-15EX Eagle II（10×19 英寸显示器）','F-15EX 座舱公开照片（波音）'],
 theme:{panel:['#414649','#1f2325'],grain:'matte',ink:'#8ef0ff'},
 shape:{outline:[[[8,60],[36,16],[300,8],[330,2],[534,2],[564,8],[828,16],[856,60],[856,268],[826,284],[38,284],[8,268]]],crest:{line:[[-8,-58],[32,-12],[296,0],[334,12],[530,12],[568,0],[832,-12],[872,-58]],over:84,mid:98,thick:21}},
 inst:[
 {k:'keypad',x:334,y:14,cols:10,rows:1,kw:16,kh:12,labels:'1234567890'},{k:'wide',x:148,y:42,w:568,h:222,panes:['pfd','chart','hsi'],tabs:true},
 {k:'pages',x:36,y:66,w:84,h:64,kind:'stby'},{k:'mech',x:44,y:150,w:68,h:62},...bank(38,228,40,15,2,[['L FIRE','#ff5a45'],['R FIRE','#ff5a45'],['CAUT','#ffc14a'],['JETT','#ffc14a']]),
 {k:'edp',x:746,y:62,w:86,h:112,title:'EMD'},...bank(744,192,42,15,2,[['A/B','#8fe08a','ab'],['BRAKE','#8fe08a','brk'],['HOOK','#ffb347'],['EPAWSS','#8fe08a']]),sw(760,254,4,20)]},

// ---------------------------------------------------------------- A-10C
a10:{units:'imp',fid:'photo',basis:'A-10C：左右各一块 5×5 英寸彩色多功能显示器，中间姿态指引仪在上、水平状态仪在下，左边一列空速、迎角，右边一列高度、升降速度，右上角发动机表三排两列（涡轮间温度、核心转速、燃油流量）加风扇转速、滑油和油量表，左上是告警接收机和前上方控制器',
 src:['A-10C 座舱公开照片（美国空军）','English Wikipedia: Fairchild Republic A-10 Thunderbolt II'],
 theme:{panel:['#4a5052','#25292a'],grain:'crinkle',ink:'#9cf5a0'},
 shape:{outline:[[[8,30],[30,8],[834,8],[856,30],[856,266],[836,284],[28,284],[8,266]]],crest:{line:[[-8,-28],[26,-2],[300,6],[564,6],[838,-2],[872,-28]],over:70,mid:74,thick:20}},
 inst:[
 {k:'rwr',x:64,y:62,r:34},{k:'mfd',x:44,y:132,w:132,h:124,page:'chart'},...bank(112,30,52,16,1,[['MASTER CAUT','#ffc14a'],['MISSILE','#ff6a4a'],['PRIORITY','#8fe08a'],['GUN READY','#8fe08a']]),
 gau(232,68,36,'iasKt',50,550,50,'AIRSPEED',{div:10,sub:5,from:0,sweep:330,unit:'KNOTS ×10',nums:.16}),{k:'aoa',x:232,y:150,r:32,max:30,mode:'units',on:20},{k:'gm',x:232,y:226,r:31,limit:7.3,max:10,min:-5},
 {k:'adi',x:344,y:104,r:54},{k:'hsi',x:344,y:226,r:48},
 {k:'alt',x:452,y:68,r:37,style:'drum'},gau(452,150,32,'fpm',-6000,6000,2000,'VERT VEL',{rate:true,div:1000,sub:4}),{k:'clock',x:452,y:226,r:28},
 {k:'mfd',x:512,y:132,w:132,h:124,page:'hsi'},{k:'pages',x:508,y:34,w:74,h:56,kind:'comm'},{k:'adi',x:626,y:64,r:31},
 gau(692,48,24,'egt',0,1200,300,'L ITT',{div:100}),gau(752,48,24,'egt',0,1200,300,'R ITT',{div:100,e:1}),gau(692,106,24,'rpm',0,100,20,'L CORE',{div:10}),gau(752,106,24,'rpm',0,100,20,'R CORE',{div:10,e:1}),
 gau(692,164,24,'pph',0,5000,1000,'L FUEL FLOW',{div:1000}),gau(752,164,24,'pph',0,5000,1000,'R FUEL FLOW',{div:1000,e:1}),gau(692,222,24,'psi',0,100,25,'L OIL'),gau(752,222,24,'psi',0,100,25,'R OIL',{e:1}),
 gau(814,56,26,'rpm',0,110,20,'FAN %',{div:10,e:0}),gau(814,122,28,'fuelLb',0,12000,2000,'FUEL LBS',{div:1000,count:5}),gau(814,188,25,'hydPsi',0,4000,1000,'HYD',{div:1000}),{k:'gearLamp',x:814,y:248}]},

// ---------------------------------------------------------------- F-16A Block 15
f16a:{units:'imp',fid:'photo',basis:'F-16A Block 15：只有一块单色雷达／光电显示器，装在中央底座上（两膝之间），左面板是武器控制面板，右面板留圆表；姿态仪左右是竖带式迎角和升降速度表，右侧一列发动机表',
 src:['F-16A 座舱公开照片','Hoggit Wiki「Instrument Panel」（F-16 各部件相对位置）'],plates:[[14,26,204,256],[222,4,420,280],[646,26,204,256]],
 theme:{panel:['#42474a','#212527'],grain:'crinkle',ink:'#8cf98c'},
 shape:{outline:[[[14,40],[30,26],[218,26],[218,270],[14,270]],[[222,4],[642,4],[642,284],[222,284]],[[646,26],[834,26],[850,40],[850,270],[646,270]]],coaming:[92,22],lip:[34,12]},
 inst:[
 {k:'rwr',x:66,y:72,r:33},...bank(112,38,46,17,2,[['HANDOFF','#8fe08a'],['LAUNCH','#ff6a4a'],['PRI MODE','#8fe08a'],['UNKNOWN','#8fe08a'],['SYS TEST','#8fe08a'],['T','#8fe08a']]),
 plate(116,124,'STORES CONTROL PANEL',7),{k:'pages',x:38,y:140,w:154,h:44,kind:'fuel',col:'#8cf98c'},{k:'keypad',x:42,y:200,cols:7,rows:3,kw:17,kh:14,labels:'A/AGUNNAVA/GSMSJETTSTA12'},
 {k:'keypad',x:376,y:14,cols:5,rows:2,kw:17,kh:13,labels:'1234567890'},...bank(232,14,46,17,2,[['MASTER CAUTION','#ffc14a'],['DUAL FC','#ff5a45'],['ENG FIRE','#ff5a45'],['HYD/OIL','#ff5a45']]),...bank(506,14,46,17,2,[['FLCS','#ff5a45'],['CANOPY','#ff5a45'],['TO/LDG\nCONFIG','#ff5a45','gear'],['OXY LOW','#ff5a45']]),
 gau(278,96,38,'iasKt',0,800,100,'AIRSPEED',{div:100,sub:5,from:0,sweep:344,unit:'KNOTS ×100',pow:.86}),{k:'alt',x:566,y:96,r:38,style:'drum'},
 {k:'adi',x:422,y:106,r:46},{k:'vtape',x:334,y:62,w:26,h:84,v:'aoa',step:5,span:24,label:'AOA',zones:[[-10,0,'#b5301f'],[11,15,'#3f9a4c'],[20,40,'#b5301f']]},{k:'vtape',x:484,y:62,w:26,h:84,v:'fpm',step:1000,span:5200,label:'VVI'},
 {k:'mfd',x:368,y:184,w:108,h:82,page:'scope',mono:'#8cf98c'},{k:'hsi',x:290,y:214,r:44},{k:'clock',x:564,y:176,r:26},gau(564,244,28,'fuelLb',0,8000,2000,'FUEL LBS',{div:1000,count:4}),
 gau(700,70,30,'rpm',0,110,10,'RPM %',{div:10,zones:[[70,101,G]]}),gau(772,70,30,'egt',200,1200,200,'FTIT',{div:100,zones:[[1000,1040,R]]}),gau(700,146,30,'noz',0,100,20,'NOZ POS'),gau(772,146,30,'psi',0,100,20,'OIL PSI'),
 {k:'adi',x:700,y:220,r:30},gau(772,220,30,'pph',0,60000,20000,'FUEL FLOW',{div:1000,sub:4}),...bank(810,100,32,15,1,[['LEF','#ffc14a'],['EPU','#ffc14a'],['ELEC','#ffc14a'],['OXY','#ffc14a'],['A/B','#8fe08a','ab']])]},

// ---------------------------------------------------------------- J-16
j16:{units:'met',fid:'partial',basis:'歼-16 前舱：三块大彩屏（左右竖长、中间偏下），广角平显下是前上方控制面板，中间两侧窄条放起落架和告警；屏幕尺寸未公开，按公开照片推断',
 src:['新华网 2025-01-03「战机座舱演变史」（一平三下布局）','歼-16 座舱公开画面'],
 theme:{panel:['#3d4346','#1a1e20'],grain:'matte',ink:'#ffc46a',label:'#d4dad6'},
 shape:{outline:[[[8,54],[48,16],[316,4],[548,4],[816,16],[856,54],[856,270],[820,284],[44,284],[8,270]]],crest:{line:[[-8,-52],[44,-12],[310,4],[330,13],[534,13],[554,4],[820,-12],[872,-52]],over:72,mid:92,thick:20}},
 inst:[
 {k:'keypad',x:362,y:14,cols:7,rows:2,kw:16,kh:12,labels:'1234567890*#↑↓'},
 {k:'mfd',x:56,y:42,w:196,h:190,page:'pfd'},{k:'mfd',x:338,y:78,w:188,h:184,page:'chart'},{k:'mfd',x:612,y:42,w:196,h:190,page:'eng'},
 {k:'mech',x:276,y:60,w:40,h:50},...bank(274,124,42,15,1,[['主告警','#ffc14a'],['左火警','#ff5a45'],['右火警','#ff5a45'],['液压','#ffc14a'],['燃油','#ffc14a']]),...bank(548,60,42,15,1,[['加力','#8fe08a','ab'],['减速板','#8fe08a','brk'],['起落架','#8fe08a','gear'],['发电','#ffc14a'],['氧气','#ffc14a'],['防冰','#8fe08a']]),knb(569,196,1,20,10),
 {k:'pages',x:110,y:260,w:88,h:18,kind:'stby'},sw(680,274,3,22)]},

// ---------------------------------------------------------------- J-11B
j11b:{units:'met',fid:'partial',basis:'歼-11B：苏-27 的板面外形，换成四块中等彩屏（左右各一、中间上下两块），保留迎角过载表、地平仪、高度表等备用圆表；排列按公开照片推断',
 src:['歼-11B 座舱公开照片','English Wikipedia: Shenyang J-11'],
 theme:{panel:['#454b4e','#202426'],grain:'crinkle',ink:'#a8f59a',label:'#d8dcd4'},
 shape:{outline:[[[8,50],[46,14],[316,2],[548,2],[818,14],[856,50],[856,270],[820,284],[44,284],[8,270]]],crest:{line:[[-8,-48],[44,-10],[200,4],[300,12],[564,12],[664,4],[820,-10],[872,-48]],over:70,mid:84,thick:18}},
 inst:[
 {k:'mfd',x:60,y:40,w:136,h:118,page:'pfd'},{k:'mfd',x:364,y:34,w:136,h:96,page:'hsi'},{k:'mfd',x:364,y:174,w:136,h:88,page:'eng'},{k:'mfd',x:650,y:40,w:136,h:118,page:'chart'},
 {k:'uap',x:258,y:66,r:37,amax:30,gmax:9},gau(258,154,38,'ias',0,1500,300,'速度',{div:100,sub:3,from:0,sweep:336,unit:'km/h ×100'}),{k:'adi',x:266,y:238,r:35,outside:true},
 {k:'alt',x:588,y:66,r:37,style:'1hand'},gau(588,154,37,'vs',-200,200,50,'升降',{rate:true,div:10,unit:'m/s ×10'}),{k:'clock',x:566,y:238,r:28},
 {k:'mech',x:40,y:198,w:58,h:66},...bank(112,196,36,15,3,[['主告警','#ffc14a'],['左火警','#ff5a45'],['右火警','#ff5a45'],['液压','#ffc14a'],['滑油','#ffc14a'],['发电','#ffc14a'],['加力','#8fe08a','ab'],['减速板','#8fe08a','brk'],['起落架','#8fe08a','gear']]),sw(128,270,3,24),
 {k:'spo',x:644,y:196,w:96,h:72},knb(776,216,1,20,11),knb(812,216,1,20,11),sw(770,266,3,20)]},

// ---------------------------------------------------------------- J-15
j15:{units:'met',fid:'partial',basis:'歼-15：三块彩屏加一列备用圆表，左侧有着舰迎角指示和拦阻钩灯，平显下是前上方控制面板；排列按公开照片推断',
 src:['歼-15 座舱公开照片（央视画面）','English Wikipedia: Shenyang J-15'],
 theme:{panel:['#4a5358','#22292c'],grain:'matte',ink:'#a4e6ff',label:'#d8dcd4'},
 shape:{outline:[[[8,58],[60,18],[310,10],[336,0],[528,0],[554,10],[804,18],[856,58],[856,262],[810,284],[54,284],[8,262]]],crest:{line:[[-8,-56],[56,-14],[304,-2],[344,13],[520,13],[560,-2],[808,-14],[872,-56]],over:74,mid:90,thick:19}},
 inst:[
 {k:'keypad',x:362,y:14,cols:7,rows:1,kw:16,kh:13,labels:'1234567'},
 {k:'mfd',x:118,y:44,w:158,h:144,page:'pfd'},{k:'mfd',x:346,y:50,w:172,h:132,page:'chart'},{k:'mfd',x:588,y:44,w:158,h:144,page:'eng'},
 {k:'aoaIdx',x:311,y:92,on:10},...bank(294,136,34,15,1,[['尾钩','#ffb347'],['着舰','#8fe08a','gear'],['复飞','#ffc14a']]),{k:'mech',x:36,y:84,w:58,h:62},...bank(36,160,58,15,1,[['主告警','#ffc14a'],['火警','#ff5a45']]),
 {k:'uap',x:160,y:242,r:29,amax:30,gmax:9},gau(230,242,28,'ias',0,1500,500,'速度',{div:100,sub:5,from:0,sweep:330}),{k:'adi',x:376,y:240,r:33,outside:true},{k:'hsi',x:456,y:240,r:33},{k:'alt',x:528,y:240,r:28,style:'1hand'},gau(596,242,27,'vs',-200,200,100,'升降',{rate:true,div:10}),{k:'clock',x:660,y:242,r:25},gau(724,240,26,'fuel',0,10000,2000,'燃油',{div:1000}),
 ...bank(774,84,54,15,1,[['加力','#8fe08a','ab'],['减速板','#8fe08a','brk'],['机翼展开','#8fe08a'],['液压','#ffc14a'],['发电','#ffc14a'],['氧气','#ffc14a']]),sw(786,232,3,20)]},

// ---------------------------------------------------------------- J-35
j35:{units:'met',fid:'inferred',basis:'歼-35：央视画面能看到一体化大屏和广角平显；分窗、下方小屏和开关位置没有公开，按推断做',
 src:['香港01「央视首曝歼-35AE 座舱一体大屏」','English Wikipedia: Shenyang J-35'],
 theme:{panel:['#353a3e','#171b1d'],grain:'matte',ink:'#8ed4ff',label:'#cfd6d3'},
 shape:{outline:[[[8,70],[70,20],[300,8],[564,8],[794,20],[856,70],[856,258],[800,284],[64,284],[8,258]]],crest:{line:[[-8,-68],[66,-16],[290,2],[336,15],[528,15],[574,2],[798,-16],[872,-68]],over:82,mid:106,thick:20}},
 inst:[
 {k:'wide',x:76,y:34,w:712,h:176,panes:['pfd','chart','eng'],tabs:true},
 {k:'pages',x:352,y:246,w:72,h:30,kind:'stby'},{k:'pages',x:444,y:246,w:72,h:30,kind:'fuel'},{k:'gearLamp',x:104,y:254},...bank(146,244,42,15,4,[['主告警','#ffc14a'],['左火警','#ff5a45'],['右火警','#ff5a45'],['尾钩','#ffb347'],['液压','#ffc14a'],['发电','#ffc14a'],['氧气','#ffc14a'],['机翼','#8fe08a']]),...bank(544,244,42,15,3,[['加力','#8fe08a','ab'],['减速板','#8fe08a','brk'],['弹舱','#8fe08a'],['防冰','#8fe08a'],['除雾','#8fe08a'],['数据链','#8fe08a']]),sw(710,266,3,20)]},
};
GLASS_LAYOUTS.f16b={...GLASS_LAYOUTS.f16a!,basis:'F-16B Block 15 前舱：仪表板与 F-16A Block 15 相同'};
