/** Instrument layouts for every jet in the game, arranged after each type's real
 * front panel as shown in public photographs, flight manual figures and type
 * articles (sources per type in `src`). The artwork itself is drawn from scratch
 * by galleryCabinFaces.ts; no third-party model, texture or screenshot is copied.
 * Face coordinates are artwork pixels on the 864×288 panel (see galleryCabinFaces W/H).
 *
 * `fid` says how close the arrangement is to the real panel:
 *  'photo'  = arrangement follows public cockpit photos / manual figures;
 *  'partial'= main displays known (count, rough size), detail filled in;
 *  'inferred' = no clear public photo; arrangement inferred from what is published.
 * Readouts come from the game only (avionics.ts): no target, sensor or weapon page. */
import type {Inst} from './galleryCabinFaces';

export type Fid='photo'|'partial'|'inferred';
/** Solid-panel shape (galleryPanel3d.ts): `outline` = panel polygons in artwork px ('plates' = one per sub-plate),
 * `coaming` = glare-shield overhang and thickness in px over the top polygon, `lip` the same for lower side plates. */
export type Shape3d={outline:'plates'|[number,number][][];coaming?:[number,number];lip?:[number,number];
 /** own glare-shield top line, [x, y] px with y up from the panel top, overhang and thickness in px */ crest?:{line:[number,number][];over:number;mid?:number;thick:number}};
export type Layout={units:'imp'|'met';fid:Fid;basis:string;src:string[];plates?:[number,number,number,number][];inst:Inst[];shape?:Shape3d};

// --- compact constructors ---
const asi=(x:number,y:number,r:number,max:number,machWin?:boolean):Inst=>({k:'asi',x,y,r,max,machWin});
const alt=(x:number,y:number,r:number,style:'3hand'|'drum'|'1hand'='drum'):Inst=>({k:'alt',x,y,r,style});
const adi=(x:number,y:number,r:number,outside?:boolean):Inst=>({k:'adi',x,y,r,outside});
const hsi=(x:number,y:number,r:number):Inst=>({k:'hsi',x,y,r});
const vsi=(x:number,y:number,r:number,max?:number):Inst=>({k:'vsi',x,y,r,max});
const turn=(x:number,y:number,r:number):Inst=>({k:'turn',x,y,r});
const mach=(x:number,y:number,r:number):Inst=>({k:'mach',x,y,r});
const clk=(x:number,y:number,r:number):Inst=>({k:'clock',x,y,r});
const eng=(x:number,y:number,r:number,src:'rpm'|'egt'|'noz'|'ff'|'oil'|'hyd'|'fuel',o:{e?:number;dual?:boolean;digits?:boolean;label?:string}={}):Inst=>({k:'eng',x,y,r,src,...o});
const aoa=(x:number,y:number,r:number,max:number,mode:'units'|'deg',on?:number):Inst=>({k:'aoa',x,y,r,max,mode,on});
const gm=(x:number,y:number,r:number,limit=9,min=-4,max=10):Inst=>({k:'gm',x,y,r,limit,min,max});
const uap=(x:number,y:number,r:number,amax=40,gmax=10):Inst=>({k:'uap',x,y,r,amax,gmax});
const kus=(x:number,y:number,r:number,max=2500):Inst=>({k:'kus',x,y,r,max});
const fuel=(x:number,y:number,r:number):Inst=>({k:'fuelq',x,y,r});
const idx=(x:number,y:number,on:number):Inst=>({k:'aoaIdx',x,y,on});
/** Screens are given by their OUTER footprint (bezel, soft keys and caption included). */
const mfd=(x:number,y:number,w:number,h:number,page:any,o:{keys?:'osb'|'side'|'top'|'none';mono?:string;title?:string}={}):Inst=>{
 const k=o.keys??'osb',p=k==='none'?9:18,t=o.title?16:0;
 return {k:'mfd',x:x+p,y:y+p,w:Math.max(20,w-2*p),h:Math.max(16,h-2*p-t),page,...o};};
const wide=(x:number,y:number,w:number,h:number,panes:any[],o:{tabs?:boolean;title?:string}={}):Inst=>{
 const t=o.tabs||o.title?12:0;return {k:'wide',x:x+9,y:y+9,w:w-18,h:h-18-t,panes,...o};};
const edp=(x:number,y:number,w:number,h:number,title?:string):Inst=>({k:'edp',x,y,w,h,title});
const lcd=(x:number,y:number,w:number,h:number,src:'spd'|'alt'|'hdg'|'mach'|'vs'):Inst=>({k:'lcd',x,y,w,h,src});
const txt=(x:number,y:number,w:number,h:number,color?:string):Inst=>({k:'text',x,y,w,h,color});
const keys=(x:number,y:number,cols:number,rows:number,kw=18,kh=14,labels?:string):Inst=>({k:'keypad',x,y,cols,rows,kw,kh,labels});
const ann=(x:number,y:number,cols:number,rows:number,labels:string[],cw=30,ch=13):Inst=>({k:'annun',x,y,cols,rows,cw,ch,labels});
const gear=(x:number,y:number,hook?:boolean):Inst=>({k:'gearLamp',x,y,hook});
const sw=(x:number,y:number,n:number,dx=18,guard?:boolean):Inst=>({k:'switches',x,y,n,dx,guard});
const knb=(x:number,y:number,n:number,dx=26,r=8):Inst=>({k:'knobs',x,y,n,dx,r});
const plate=(x:number,y:number,text:string,size=11,align?:CanvasTextAlign):Inst=>({k:'plate',x,y,text,size,align});
const mini=(x:number,y:number,r:number,label:string,src:'thr'|'fuel'|'oil'|'hyd'|'fix',v?:number):Inst=>({k:'mini',x,y,r,label,src,v});
const lamps=(x:number,y:number,n:number,dx:number,r:number,colors:string,label?:string):Inst=>({k:'lamps',x,y,n,dx,r,colors,label});
const tape=(x:number,y:number,w:number,h:number,src:'spd'|'alt'|'thr'):Inst=>({k:'tape',x,y,w,h,src});
const W=(t:string)=>'W:'+t;  // English Wikipedia article title

const US_ANN=['MASTER CAUT','FIRE','ENG','HYD','FUEL','OXY','GEN','CANOPY'];
const RU_ANN=['ПОЖАР','ОТКАЗ','ГИДР','МАСЛО','ТОПЛ','ГЕН','ФОНАРЬ','КИСЛ'];
const ZH_ANN=['主告警','火警','液压','滑油','燃油','发电','座舱盖','氧气'];

export const LAYOUTS:Record<string,Layout>={
// ================================================================ USA — glass
f22:{units:'imp',fid:'photo',basis:'六块彩色液晶：中央 8×8 英寸主显示器、左右两块 6.25 英寸副显示器、上方两块小前视显示器夹着综合控制面板；无传统表',
 src:[W('Lockheed Martin F-22 Raptor'),'F-22 座舱公开照片（洛马/美国空军）'],plates:[[22,6,820,276]],inst:[
 txt(40,14,176,50,'#5fe3c8'),keys(352,10,8,2,16,14,'1234567890ABCDEF'),txt(648,14,176,50,'#5fe3c8'),
 mfd(334,72,196,196,'hsi',{title:'PMFD'}),mfd(84,100,160,160,'pfd',{title:'SMFD L'}),mfd(620,100,160,160,'eng',{title:'SMFD R'}),
 ann(262,110,1,6,['M CAUT','FIRE','ENG','HYD','FUEL','OXY'],46,14),gear(286,236),plate(432,62,'ICP',9)]},
f35a:{units:'imp',fid:'photo',basis:'一整块 20×8 英寸全景座舱显示器（左右两半、可分窗）；下方小型综合备份显示器；没有平显，飞行符号在头盔上',
 src:[W('Lockheed Martin F-35 Lightning II'),'洛马 F-35 座舱公开照片'],plates:[[14,6,836,276]],inst:[
 wide(36,24,792,196,['pfd','chart','hsi','eng'],{tabs:true,title:'PCD'}),
 mfd(384,240,96,40,'adi',{keys:'none'}),lcd(204,244,120,32,'spd'),lcd(540,244,120,32,'alt'),gear(120,256),sw(700,262,5,20)]},
f15ex:{units:'imp',fid:'photo',basis:'中央 10×19 英寸大面积显示器，上方前方控制面板，左侧小型备份姿态显示器',
 src:[W('Boeing F-15EX Eagle II'),'波音 F-15EX 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 keys(318,8,12,1,16,14,'123456789ABC'),wide(166,32,532,206,['pfd','hsi'],{title:'LAD'}),
 mfd(48,58,94,94,'adi',{keys:'none',title:'SAI'}),gear(96,206),edp(716,40,128,124,'EMD'),
 ann(716,180,2,4,['M CAUT','FIRE','ENG','HYD','FUEL','OXY','GEN','CANOPY'],60,14),idx(150,250,22)]},
f15e:{units:'imp',fid:'photo',basis:'前舱三块多功能显示器（左右单色、中间彩色）加前方控制面板，下方保留小型模拟备份表；后舱另有四块',
 src:[W('McDonnell Douglas F-15E Strike Eagle'),'F-15E 前舱公开照片'],plates:[[16,6,832,276]],inst:[
 keys(332,8,10,2,18,14),txt(356,54,152,30),mfd(54,70,150,150,'adi',{mono:'#9cff7a',title:'MPD L'}),mfd(340,98,184,160,'hsi',{title:'MPCD'}),
 mfd(660,70,150,150,'eng',{mono:'#9cff7a',title:'MPD R'}),asi(270,120,30,900,true),alt(594,120,30),adi(270,214,28),gm(594,214,28,9),idx(240,40,22)]},
f16c:{units:'imp',fid:'photo',basis:'Block 50：左右两块 4×4 英寸多功能显示器，正中前方控制面板和数据输入显示，下方模拟姿态仪与水平状态仪，两侧空速/高度/升降速度，右侧发动机表组与油量表',
 src:[W('General Dynamics F-16 Fighting Falcon'),'F-16C 飞行手册座舱图（公开版）','Hoggit Wiki「Instrument Panel」（F-16C 前面板各部件位置）'],plates:[[22,20,186,262],[220,6,424,276],[656,20,186,262]],inst:[
 mfd(40,118,150,150,'chart',{title:'MFD L'}),mfd(674,118,150,150,'hsi',{title:'MFD R'}),
 // above the left MFD: threat-warning azimuth scope (shown with nothing detected) and the threat-warning prime lamps;
 // above the right MFD: standby attitude indicator and fuel-flow counter
 {k:'rwr',x:78,y:62,r:34},ann(130,30,1,4,['HANDOFF','LAUNCH','PRI MODE','SYS TEST'],62,14),
 adi(712,64,32),eng(800,64,24,'ff',{digits:true}),
 keys(346,10,6,2,22,15,'1234567890↑↓'),txt(312,58,240,34),idx(250,42,13),
 adi(432,150,44),hsi(432,246,30),asi(296,152,30,800,true),alt(568,152,30),vsi(296,242,24),
 eng(612,30,18,'rpm',{digits:true}),eng(612,76,18,'egt',{label:'FTIT'}),eng(622,242,18,'noz'),fuel(568,242,24),lamps(232,272,2,14,5,'gy')],
 // T-shaped panel: tall centre pedestal (ICP/DED under the HUD, flight instruments, engine column) with the two MFD
 // side panels set lower; the glare shield covers only the centre pedestal
 shape:{outline:'plates',coaming:[70,16],lip:[22,8]}},
f16d:{units:'imp',fid:'photo',basis:'同 F-16C Block 50/52 前舱（双座教练型前舱与单座基本相同）',src:[W('General Dynamics F-16 Fighting Falcon')],plates:[[22,96,186,186],[220,6,424,276],[656,96,186,186]],inst:[
 mfd(40,118,150,150,'chart',{title:'MFD L'}),mfd(674,118,150,150,'hsi',{title:'MFD R'}),
 keys(346,10,6,2,22,15,'1234567890↑↓'),txt(312,58,240,34),idx(250,42,13),
 adi(432,150,44),hsi(432,246,30),asi(296,152,30,800,true),alt(568,152,30),vsi(296,242,24),
 eng(612,30,18,'rpm',{digits:true}),eng(612,76,18,'egt',{label:'FTIT'}),eng(622,242,18,'noz'),fuel(568,242,24)]},
fa18e:{units:'imp',fid:'photo',basis:'左右数字显示指示器（DDI）、正上方触摸式前方控制显示器、中央 8×10 英寸多用途彩色显示器、右下发动机燃油显示器、左下综合备份表',
 src:[W('Boeing F/A-18E/F Super Hornet'),'超级大黄蜂座舱公开照片'],plates:[[20,6,824,276]],inst:[
 mfd(44,40,160,160,'pfd',{title:'L DDI'}),mfd(660,40,160,160,'hsi',{title:'R DDI'}),mfd(332,8,200,96,'data',{keys:'top',title:'UFCD'}),
 mfd(336,110,192,170,'chart',{title:'MPCD'}),edp(672,210,164,72,'EFD'),mfd(240,214,74,64,'adi',{keys:'none'}),idx(252,96,8.1),
 gear(574,150,true),ann(560,212,2,3,['L BLEED','R BLEED','HOOK','FIRE','APU','SPD BRK'],46,13)]},
f14d:{units:'imp',fid:'photo',basis:'F-14D：中间竖向显示器与水平状态显示器换成多功能显示器；左侧空速马赫、迎角表、高度、升降速度、加速度表；右侧发动机转速、排温、燃油流量、喷口表',
 src:[W('Grumman F-14 Tomcat'),'NATOPS F-14D 座舱图（公开版）'],plates:[[16,6,236,276],[256,6,352,276],[612,6,236,276]],inst:[
 asi(70,64,40,900,true),aoa(176,64,34,30,'units',15),alt(70,176,38),vsi(176,174,32),gm(70,256,24,6.5,-2,8),
 mfd(332,20,200,150,'pfd',{title:'MFD (VDI)'}),mfd(352,190,160,90,'hsi',{keys:'side',title:'MFD (HSD)'}),idx(286,60,15),gear(286,214,true),
 eng(660,60,30,'rpm',{e:0}),eng(756,60,30,'rpm',{e:1}),eng(660,160,30,'egt',{e:0,label:'TIT'}),eng(756,160,30,'egt',{e:1,label:'TIT'}),
 eng(660,250,24,'ff',{e:0}),eng(756,250,24,'ff',{e:1})]},
a10:{units:'imp',fid:'photo',basis:'A-10C：左右两块 5×5 英寸多功能彩色显示器，中央姿态指引与水平状态仪，左上空速/高度/升降速度，右侧一列发动机表（风扇、核心转速、涡轮间温度、燃油流量、滑油）和油量表',
 src:[W('Fairchild Republic A-10 Thunderbolt II'),'A-10C 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,120,140,140,'chart',{title:'MFCD L'}),mfd(520,120,140,140,'hsi',{title:'MFCD R'}),
 adi(350,120,46),hsi(350,236,34),asi(232,74,30,500),alt(232,166,30),vsi(232,250,24),idx(470,60,15),
 eng(712,40,22,'rpm',{e:0,label:'FAN %'}),eng(786,40,22,'rpm',{e:1,label:'FAN %'}),eng(712,104,22,'egt',{e:0,label:'ITT'}),eng(786,104,22,'egt',{e:1,label:'ITT'}),
 eng(712,168,22,'ff',{e:0}),eng(786,168,22,'ff',{e:1}),eng(712,234,22,'oil',{e:0}),fuel(786,234,26),keys(510,14,8,2,16,13)]},
av8b:{units:'imp',fid:'photo',basis:'AV-8B（夜攻/II+）：左右两块多用途彩色显示器，正上方前方控制面板，中间备份姿态仪/空速/高度，右侧发动机转速、喷管温度、喷口角度、燃油流量和油量',
 src:[W('McDonnell Douglas AV-8B Harrier II'),'AV-8B 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,60,156,156,'pfd',{title:'MPCD L'}),mfd(470,60,156,156,'hsi',{title:'MPCD R'}),keys(300,10,8,2,18,14),txt(306,52,156,30),
 adi(384,148,38),asi(274,140,28,600),alt(274,232,28),vsi(384,240,26),idx(258,58,12),
 eng(704,52,26,'rpm',{digits:true}),eng(792,52,26,'egt',{label:'JPT'}),
 eng(704,146,26,'oil'),eng(792,146,26,'ff'),fuel(704,238,28),gear(792,232)]},
f117:{units:'imp',fid:'photo',basis:'两侧两块彩色多功能显示器夹中央大地图显示器，下面一排模拟备份表（空速、姿态、高度），右侧发动机表',
 src:[W('Lockheed F-117 Nighthawk'),'F-117 座舱公开照片（美国空军博物馆）'],plates:[[16,6,832,276]],inst:[
 mfd(40,30,170,160,'pfd',{title:'MFD L'}),mfd(312,20,240,180,'chart',{title:'MAP'}),mfd(654,30,170,160,'eng',{title:'MFD R'}),
 asi(256,244,30,700,true),adi(432,244,32),alt(608,244,30),eng(108,248,24,'rpm',{dual:true}),eng(756,248,24,'egt',{dual:true}),idx(250,90,12)]},
kf21:{units:'imp',fid:'partial',basis:'公开资料：整面板触摸大屏（一块大面积显示器）与广角平显、头盔联动；下方小备份显示器为推断',
 src:[W('KAI KF-21 Boramae'),'FlightGlobal ADEX 2017 KF-X 座舱样机报道'],plates:[[14,6,836,276]],inst:[
 wide(40,24,784,200,['pfd','chart','hsi','eng'],{tabs:true,title:'LAD'}),mfd(384,238,96,44,'adi',{keys:'none'}),
 lcd(204,244,120,32,'spd'),lcd(540,244,120,32,'alt'),gear(120,256),sw(700,262,5,20)]},
b2:{units:'imp',fid:'photo',basis:'每个机组位四块彩色多功能显示器排一行，中间前方控制面板，下方模拟备份表',src:[W('Northrop B-2 Spirit'),'B-2 座舱公开照片'],plates:[[14,6,836,276]],inst:[
 mfd(36,30,168,158,'pfd'),mfd(240,30,168,158,'hsi'),mfd(456,30,168,158,'eng'),mfd(660,30,168,158,'sys'),
 asi(96,246,28,500),adi(196,246,28),alt(296,246,28),keys(380,232,10,2,18,13),gear(648,250),edp(700,226,136,56)]},
b21:{units:'imp',fid:'inferred',basis:'公开资料几乎没有座舱照片，只知道是大屏玻璃座舱；这里按两块大屏推断，照实标注',src:[W('Northrop Grumman B-21 Raider')],plates:[],inst:[
 mfd(40,24,380,200,'pfd',{keys:'none'}),mfd(444,24,380,200,'chart',{keys:'none'}),
 lcd(60,244,110,32,'hdg'),edp(200,234,200,48),keys(560,248,8,1,26,16,'ABCDEFGH'),gear(470,258)]},
// ================================================================ USA — analog / early glass
f16a:{units:'imp',fid:'photo',basis:'F-16A Block 15：左侧雷达/光电显示器（单色），中间姿态仪和水平状态仪，左右空速马赫与高度，右侧发动机表组；没有多功能彩色屏',
 src:[W('General Dynamics F-16 Fighting Falcon'),'F-16A 座舱公开照片'],plates:[[22,96,186,186],[220,6,424,276],[656,96,186,186]],inst:[
 mfd(40,118,150,150,'chart',{mono:'#8cf98c',title:'RADAR/EO'}),
 keys(372,12,4,2,26,15,'1234ABCD'),idx(250,42,13),adi(432,140,46),hsi(432,244,32),asi(296,150,32,800,true),alt(568,150,32,'drum'),vsi(296,242,24),
 eng(694,124,24,'rpm',{digits:true}),eng(780,124,24,'egt',{label:'FTIT'}),eng(694,212,24,'noz'),eng(780,212,24,'oil'),fuel(568,244,24),gear(612,40)]},
f16b:{units:'imp',fid:'photo',basis:'同 F-16A Block 15 前舱（双座型）',src:[W('General Dynamics F-16 Fighting Falcon')],plates:[[22,96,186,186],[220,6,424,276],[656,96,186,186]],inst:[
 mfd(40,118,150,150,'chart',{mono:'#ffcb74',title:'RADAR/EO'}),
 keys(372,12,4,2,26,15,'1234ABCD'),idx(250,42,13),adi(432,140,46),hsi(432,244,32),asi(296,150,32,800,true),alt(568,150,32,'drum'),vsi(296,242,24),
 eng(694,124,24,'rpm',{digits:true}),eng(780,124,24,'egt',{label:'FTIT'}),eng(694,212,24,'noz'),eng(780,212,24,'oil'),fuel(568,244,24),gear(612,40)]},
f15a:{units:'imp',fid:'photo',basis:'F-15A：左上竖向状况显示器（雷达，单色），中间姿态指引与水平状态仪，左侧迎角/空速马赫，右侧高度/升降速度/加速度表，最右一组双发转速、涡轮温度、燃油流量、喷口位置',
 src:[W('McDonnell Douglas F-15 Eagle'),'F-15A/C 飞行手册座舱图（公开版）'],plates:[[16,6,832,276]],inst:[
 mfd(40,20,130,124,'adi',{mono:'#9cff7a',title:'VSD'}),aoa(80,212,30,45,'units',22),asi(214,96,34,900,true),gm(214,212,28,7.33),
 adi(310,100,46),hsi(310,224,40),alt(430,96,34),vsi(430,212,30),clk(518,40,20),
 eng(580,50,22,'rpm',{e:0}),eng(650,50,22,'rpm',{e:1}),eng(580,114,22,'egt',{e:0,label:'FTIT'}),eng(650,114,22,'egt',{e:1,label:'FTIT'}),
 eng(580,178,22,'ff',{e:0}),eng(650,178,22,'ff',{e:1}),eng(580,242,22,'noz',{e:0}),eng(650,242,22,'noz',{e:1}),
 fuel(760,90,34),gear(760,194),ann(712,236,3,2,['FIRE','ENG','HYD','FUEL','OXY','GEN'],40,14)]},
f15c:{units:'imp',fid:'photo',basis:'F-15C（MSIP 前）：同 F-15A，左上竖向状况显示器，双发表组在右',src:[W('McDonnell Douglas F-15 Eagle')],plates:[[16,6,832,276]],inst:[
 mfd(40,20,130,124,'adi',{mono:'#ffd36c',title:'VSD'}),aoa(80,212,30,45,'units',22),asi(214,96,34,900,true),gm(214,212,28,7.33),
 adi(310,100,46),hsi(310,224,40),alt(430,96,34),vsi(430,212,30),clk(518,40,20),
 eng(580,50,22,'rpm',{e:0}),eng(650,50,22,'rpm',{e:1}),eng(580,114,22,'egt',{e:0,label:'FTIT'}),eng(650,114,22,'egt',{e:1,label:'FTIT'}),
 eng(580,178,22,'ff',{e:0}),eng(650,178,22,'ff',{e:1}),eng(580,242,22,'noz',{e:0}),eng(650,242,22,'noz',{e:1}),
 fuel(760,90,34),gear(760,194),ann(712,236,3,2,['FIRE','ENG','HYD','FUEL','OXY','GEN'],40,14)]},
f4e:{units:'imp',fid:'photo',basis:'F-4E：中间雷达显示器在瞄准具下方，左侧空速马赫与迎角表，中间姿态指引仪和方位指示器，右侧高度、升降速度、加速度表，右下双发转速、排温、燃油流量、喷口',
 src:[W('McDonnell Douglas F-4 Phantom II'),'F-4E 飞行手册座舱图（公开版）'],plates:[[16,6,832,276]],inst:[
 mfd(352,14,160,110,'scope',{mono:'#9cff7a',keys:'none',title:'RADAR'}),
 asi(92,72,38,800,true),aoa(92,190,32,30,'units',19.1),adi(252,94,44),hsi(252,220,40),alt(612,72,36,'drum'),vsi(612,184,30),gm(520,214,28,7.33),
 eng(720,46,22,'rpm',{e:0}),eng(796,46,22,'rpm',{e:1}),eng(720,110,22,'egt',{e:0}),eng(796,110,22,'egt',{e:1}),
 eng(720,174,22,'ff',{e:0}),eng(796,174,22,'ff',{e:1}),eng(720,238,22,'noz',{e:0}),eng(796,238,22,'noz',{e:1}),
 fuel(432,206,34),gear(160,256),clk(540,140,20),
 // secondary units on the real panel: oxygen and cabin pressure, flap lamps, hydraulic/oil, caution lamps
 mini(170,60,18,'OXY','fix',.8),mini(170,130,18,'CAB','fix',.25),lamps(156,196,3,14,5,'ryg','FLAPS'),sw(60,272,3,22),
 mini(345,180,20,'HYD','hyd'),mini(345,245,20,'OIL','oil'),ann(360,138,4,1,US_ANN,36,13),lamps(580,262,5,16,5,'yyrwg'),mini(540,62,18,'LOX','fix',.7)]},
f5e:{units:'imp',fid:'photo',basis:'F-5E：标准 T 型排列（空速马赫、姿态指引、高度在上，迎角、水平状态、升降速度在下），右侧双发转速、排温、喷口、燃油流量与油量，加速度表在左上',
 src:[W('Northrop F-5'),'F-5E 飞行手册座舱图（公开版）'],plates:[[16,6,832,276]],inst:[
 gm(64,64,26,7.33),asi(174,82,38,800,true),adi(316,96,48),alt(458,82,38,'drum'),
 aoa(64,190,28,30,'units',18),hsi(316,226,38),vsi(458,200,32),clk(174,206,24),
 eng(580,50,22,'rpm',{e:0}),eng(656,50,22,'rpm',{e:1}),eng(580,116,22,'egt',{e:0}),eng(656,116,22,'egt',{e:1}),
 eng(580,182,22,'noz',{e:0}),eng(656,182,22,'noz',{e:1}),eng(618,248,22,'ff'),fuel(776,100,34),gear(776,206),ann(724,250,3,1,['FIRE','HYD','FUEL'],34,14)]},
b1b:{units:'imp',fid:'photo',basis:'B-1B 前座：竖向带式空速/马赫与高度表、中间竖向状况显示器（姿态）与水平状况显示器，右侧四发发动机竖条表',
 src:[W('Rockwell B-1 Lancer'),'B-1B 座舱公开照片'],plates:[[14,6,836,276]],inst:[
 tape(36,30,40,200,'spd'),tape(92,30,40,200,'alt'),mfd(176,24,200,170,'adi',{keys:'side',title:'VSD'}),mfd(420,24,180,170,'hsi',{keys:'side',title:'HSD'}),
 eng(668,52,24,'rpm',{dual:true,label:'RPM 1/2'}),eng(764,52,24,'rpm',{dual:true,label:'RPM 3/4'}),eng(668,140,24,'egt',{dual:true}),eng(764,140,24,'egt',{dual:true}),
 gm(272,248,26,3),fuel(668,234,30),gear(764,232),keys(360,226,10,2,18,13)]},
// ================================================================ Europe
typhoon:{units:'imp',fid:'photo',basis:'台风：三块 6.25 英寸彩色多功能平视下显示器排一行，上方平显控制面板，左下备份姿态/空速/高度显示，无传统发动机表（在显示器页上）',
 src:[W('Eurofighter Typhoon'),'台风座舱公开照片'],plates:[[22,6,820,276]],inst:[
 mfd(60,48,156,156,'hsi',{title:'MHDD L'}),mfd(354,48,156,156,'pfd',{title:'MHDD C'}),mfd(648,48,156,156,'eng',{title:'MHDD R'}),
 keys(348,8,10,1,16,14,'1234567890'),mfd(250,226,96,54,'adi',{keys:'none'}),lcd(374,236,116,32,'alt'),
 ann(30,236,5,2,['FIRE','ENG','HYD','FUEL','OXY','GEN','CANOPY','AB','DOOR','BATT'],36,14),gear(770,250)]},
rafale:{units:'imp',fid:'photo',basis:'阵风：平显下方一块宽视场准直平视高度显示器（中央），左右两块触摸式侧显示器，下方备份显示与起落架',
 src:[W('Dassault Rafale'),'阵风座舱公开照片'],plates:[[22,6,820,276]],inst:[
 mfd(330,14,204,150,'pfd',{keys:'none',title:'HLD'}),mfd(70,70,170,170,'hsi',{title:'LLD'}),mfd(624,70,170,170,'eng',{title:'RLD'}),
 mfd(380,186,104,80,'adi',{keys:'none'}),gear(286,236),ann(510,190,2,4,['FEU','MOT','HYD','CARB','OXY','GEN','VERR','FREIN'],44,14)]},
gripen:{units:'imp',fid:'photo',basis:'鹰狮 C/D：三块 6×8 英寸彩色多功能显示器排一行（左飞行、中地图、右系统），广角平显，下方备份姿态',
 src:[W('Saab JAS 39 Gripen'),'鹰狮 C 座舱公开照片'],plates:[[22,6,820,276]],inst:[
 mfd(56,40,166,200,'pfd',{title:'MFD L'}),mfd(348,40,168,200,'chart',{title:'MFD C'}),mfd(642,40,166,200,'eng',{title:'MFD R'}),
 mfd(264,232,70,48,'adi',{keys:'none'}),gear(560,252),keys(390,250,6,1,14,13,'123456')]},
m2000:{units:'imp',fid:'photo',basis:'幻影 2000-5：平显下方准直平视高度显示器，左右两块侧显示器，下方模拟备份姿态、空速马赫、高度，右侧发动机转速/排温',
 src:[W('Dassault Mirage 2000'),'幻影 2000-5 座舱公开照片'],plates:[[22,6,820,276]],inst:[
 mfd(336,12,192,130,'pfd',{keys:'none',title:'VTH'}),mfd(70,40,170,150,'chart',{title:'VTL G'}),mfd(624,40,170,150,'eng',{title:'VTL D'}),
 asi(320,214,30,800,true),adi(432,210,38),alt(544,214,30),eng(110,240,24,'rpm',{digits:true}),eng(196,240,24,'egt'),fuel(668,240,26),gear(760,240)]},
mirage3c:{units:'imp',fid:'photo',basis:'幻影 IIIC：中间雷达显示器在瞄准具下，左侧空速马赫，中间姿态仪和方位，右侧高度与升降速度，右下发动机转速、排温与油量',
 src:[W('Dassault Mirage III'),'幻影 IIIC 座舱公开照片（博物馆）'],plates:[[16,6,832,276]],inst:[
 mfd(354,16,156,110,'chart',{mono:'#b8e3ce',keys:'none',title:'RADAR'}),
 asi(118,82,40,800,true),adi(268,110,44),hsi(268,232,34),alt(596,82,38,'3hand'),vsi(596,198,30),mach(118,206,32),
 eng(720,60,26,'rpm',{digits:true}),eng(800,60,26,'egt'),fuel(720,160,30),eng(800,160,26,'oil'),gear(432,232),clk(760,248,22)]},
tornado:{units:'imp',fid:'photo',basis:'狂风 IDS 前舱：中央雷达/投影地图组合显示器在平显下，左侧空速马赫、迎角，中间姿态指引与水平状态，右侧高度、升降速度，右边双发转速/涡轮温度，翼后掠指示',
 src:[W('Panavia Tornado'),'狂风 IDS 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(352,14,160,150,'chart',{title:'CRPMD'}),asi(92,70,34,800,true),aoa(92,180,30,30,'deg',12),adi(240,96,42),hsi(240,222,38),
 alt(612,70,34,'drum'),vsi(612,180,28),clk(430,226,26),
 eng(720,48,22,'rpm',{e:0}),eng(796,48,22,'rpm',{e:1}),eng(720,112,22,'egt',{e:0,label:'TIT'}),eng(796,112,22,'egt',{e:1,label:'TIT'}),
 fuel(758,196,30),gear(530,240),gm(92,258,22,7.5)]},
viggen:{units:'met',fid:'photo',basis:'AJ 37：平显（瞄准显示），中央雷达显示器，左侧速度马赫和迎角，中间姿态与水平状态，右侧高度、升降速度、加速度、转速与排温（公制）',
 src:[W('Saab 37 Viggen'),'AJ 37 座舱公开照片（瑞典空军博物馆）'],plates:[[16,6,832,276]],inst:[
 mfd(352,16,160,140,'chart',{mono:'#7dff9a',keys:'none',title:'CI'}),asi(90,74,36,1600,true),aoa(90,190,30,30,'deg',15.5),
 adi(240,100,44),hsi(240,226,36),alt(612,74,34,'1hand'),vsi(612,190,28,100),gm(432,222,28,7),
 eng(720,58,24,'rpm',{digits:true}),eng(796,58,24,'egt'),fuel(758,170,30),gear(758,250)]},
meteorf8:{units:'imp',fid:'photo',basis:'英国皇家空军标准盲飞仪表板（六表：空速、人工地平仪、升降速度、高度、方向仪、转弯侧滑），两侧双发转速、喷气管温度、油量',
 src:[W('Gloster Meteor'),'Meteor F.8 座舱公开照片（博物馆）'],plates:[[200,10,464,268]],inst:[
 asi(296,82,48,600),adi(432,82,48),vsi(568,82,48,40),alt(296,210,48,'3hand'),{k:'hsi',x:432,y:210,r:48},turn(568,210,48),
 eng(64,64,32,'rpm',{e:0}),eng(140,64,32,'rpm',{e:1}),eng(64,170,30,'egt',{e:0,label:'JPT °C'}),eng(140,170,30,'egt',{e:1,label:'JPT °C'}),
 fuel(102,254,26),eng(728,64,32,'oil',{e:0}),eng(806,64,32,'oil',{e:1}),gear(766,170),clk(766,250,26)]},
// ================================================================ USSR / Russia
su27:{units:'met',fid:'photo',basis:'苏-27S：右上雷达/光电显示器（ИЛС 下方偏右），左侧 УАП 迎角过载表、КУС 速度表、高度表，中间 ПКП 指引地平仪与 ПНП 航向仪，右侧升降速度，右下双针转速、排温与油量',
 src:[W('Sukhoi Su-27'),'苏-27 座舱公开照片与飞行手册图'],plates:[[16,6,832,276]],inst:[
 uap(70,70,36,40,9),kus(170,70,36,2500),alt(70,190,34,'1hand'),mach(170,190,30),
 adi(320,96,48,true),hsi(320,226,38),vsi(450,96,32,150),mfd(500,16,150,130,'chart',{mono:'#9cf6b8',keys:'none',title:'ИЛС-31 / ИПВ'}),
 eng(700,58,30,'rpm',{dual:true}),eng(790,58,30,'egt',{dual:true}),fuel(700,170,32),eng(790,170,28,'noz',{dual:true}),gear(560,226),
 ann(632,236,4,2,RU_ANN,48,14),clk(450,226,24)]},
su27ub:{units:'met',fid:'photo',basis:'同苏-27S 前舱（双座教练型），无独立雷达显示器位置换成备份表',src:[W('Sukhoi Su-27')],plates:[[16,6,832,276]],inst:[
 uap(70,70,36,40,9),kus(170,70,36,2500),alt(70,190,34,'1hand'),mach(170,190,30),
 adi(320,96,48,true),hsi(320,226,38),vsi(450,96,32,150),mfd(500,16,150,130,'chart',{mono:'#9cf6b8',keys:'none',title:'ИЛС-31'}),
 eng(700,58,30,'rpm',{dual:true}),eng(790,58,30,'egt',{dual:true}),fuel(700,170,32),eng(790,170,28,'noz',{dual:true}),gear(560,226),
 ann(632,236,4,2,RU_ANN,48,14),clk(450,226,24)]},
su33:{units:'met',fid:'photo',basis:'苏-33：基本同苏-27 的模拟仪表板，加着舰用迎角指示和尾钩灯',src:[W('Sukhoi Su-33')],plates:[[16,6,832,276]],inst:[
 uap(70,70,36,40,9),kus(170,70,36,2500),alt(70,190,34,'1hand'),mach(170,190,30),idx(246,60,10),
 adi(320,96,48,true),hsi(320,226,38),vsi(450,96,32,150),mfd(500,16,150,130,'chart',{mono:'#9cf6b8',keys:'none',title:'ИЛС'}),
 eng(700,58,30,'rpm',{dual:true}),eng(790,58,30,'egt',{dual:true}),fuel(700,170,32),eng(790,170,28,'noz',{dual:true}),gear(560,226,true),
 ann(632,236,4,2,RU_ANN,48,14),clk(450,226,24)]},
su30sm:{units:'met',fid:'photo',basis:'苏-30SM 前舱：两块彩色多功能显示器（左右），中间保留模拟备份表（УАП、速度、地平仪、高度），右侧双针转速与排温',
 src:[W('Sukhoi Su-30MKI'),W('Sukhoi Su-30SM'),'苏-30SM 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,40,170,170,'pfd',{title:'МФИ'}),mfd(654,40,170,170,'chart',{title:'МФИ'}),
 uap(282,70,32,40,9),kus(282,180,32,2500),adi(432,96,44,true),hsi(432,220,32),alt(582,70,32,'1hand'),vsi(582,180,28,150),
 eng(120,250,26,'rpm',{dual:true}),eng(744,250,26,'egt',{dual:true}),gear(300,256),ann(500,250,4,2,RU_ANN,36,13)]},
su35:{units:'met',fid:'photo',basis:'苏-35S：两块 15 英寸 МФИ-35 彩色多功能显示器并排几乎占满面板，两屏之间上方多功能控制面板，下方小型备份显示器；平显视场 20×30°',
 src:[W('Sukhoi Su-35'),'globalsecurity.org Su-35BM avionics','苏-35S 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(30,36,350,236,'pfd',{title:'МФИ-35'}),mfd(484,36,350,236,'chart',{title:'МФИ-35'}),
 keys(388,14,4,3,19,13,'123456789ABC'),mfd(392,70,80,80,'adi',{keys:'none'}),edp(388,162,88,70,'ДВИГ'),gear(432,262),ann(200,277,4,1,RU_ANN,26,9)],
 // wide panel filled by the two screens, outer shoulders sloping down to the side consoles; deep glare shield carrying the wide-angle HUD
 shape:{outline:[[[16,40],[50,6],[814,6],[848,40],[848,288],[16,288]]],coaming:[126,30]}},
su57:{units:'met',fid:'photo',basis:'苏-57：两块大尺寸彩色多功能显示器并排，下方两块小控制显示器夹中间备份显示；广角平显',
 src:[W('Sukhoi Su-57'),'苏-57 座舱公开照片（2025 年公开视频截图描述）'],plates:[[16,6,832,276]],inst:[
 mfd(60,20,300,200,'pfd',{title:'МФИ'}),mfd(504,20,300,200,'chart',{title:'МФИ'}),
 mfd(200,232,140,48,'data',{keys:'none'}),mfd(392,228,80,56,'adi',{keys:'none'}),edp(524,232,140,48,'ДВИГ'),gear(432,140)]},
su34:{units:'met',fid:'photo',basis:'苏-34 并列双座：每侧一块多功能显示器（飞行员侧飞行页，领航员侧地图），中间台发动机与备份表，飞行员前方保留 УАП/速度/高度',
 src:[W('Sukhoi Su-34'),'苏-34 座舱公开照片'],plates:[[16,6,410,276],[438,6,410,276]],inst:[
 mfd(60,30,170,150,'pfd',{title:'МФИ'}),uap(290,60,30,30,7),kus(290,160,30,2000),adi(370,110,30,true),alt(290,250,28,'1hand'),
 mfd(610,30,170,150,'chart',{title:'МФИ'}),eng(480,60,28,'rpm',{dual:true}),eng(480,160,28,'egt',{dual:true}),fuel(480,250,28),
 hsi(140,236,34),gear(370,226),ann(560,224,4,2,RU_ANN,48,14)]},
mig31:{units:'met',fid:'photo',basis:'米格-31BM：前舱换装彩色多功能显示器（左右各一），中间保留 УАП、КУС 速度表、地平仪、高度表等模拟表，右侧双针转速与排温',
 src:[W('Mikoyan MiG-31'),'米格-31BM 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,50,160,150,'pfd',{title:'МФИ'}),mfd(664,50,160,150,'chart',{title:'МФИ'}),
 uap(268,70,32,30,5),kus(268,184,32,3000),adi(410,96,42,true),hsi(410,224,32),alt(552,70,32,'1hand'),vsi(552,184,28,150),
 eng(120,246,28,'rpm',{dual:true}),eng(744,246,28,'egt',{dual:true}),gear(300,256)]},
mig29:{units:'met',fid:'photo',basis:'米格-29（9.12）：右上雷达/光电显示器，左侧 УАП 迎角过载表与 КУС 速度表，中间 ПКП 地平仪和 ПНП 航向仪，右侧高度与升降速度，右下双针转速、排温和油量',
 src:[W('Mikoyan MiG-29'),'米格-29 9.12 座舱公开照片与飞行手册图'],plates:[[16,6,832,276]],inst:[
 uap(74,70,36,30,9),kus(74,192,36,2500),adi(220,96,46,true),hsi(220,226,36),alt(358,70,34,'1hand'),vsi(358,190,30,150),
 mfd(436,16,150,120,'chart',{mono:'#a8f7c4',keys:'none',title:'ИЛС / ИПВ'}),mach(470,214,28),
 eng(660,58,30,'rpm',{dual:true}),eng(764,58,30,'egt',{dual:true}),fuel(660,176,32),eng(764,176,28,'noz',{dual:true}),gear(560,226),clk(764,256,22)]},
mig21:{units:'met',fid:'photo',basis:'米格-21bis：中央 РП-22 雷达显示器在 АСП 瞄准具下，左侧 КУС 速度表、УАП 迎角过载表、马赫表，中间 КПП 地平仪和 НПП 航向仪，右侧高度表、升降速度表，右下转速、排温、燃油百分比',
 src:[W('Mikoyan-Gurevich MiG-21'),'米格-21bis 座舱公开照片与飞行手册图'],plates:[[16,6,832,276]],inst:[
 mfd(352,14,160,110,'scope',{mono:'#c9f5a0',keys:'none',title:'РП-22'}),
 kus(84,76,38,2500),uap(84,196,32,30,8.5),mach(184,196,28),adi(262,112,42,true),hsi(262,232,32),
 alt(600,76,36,'1hand'),vsi(600,192,30,300),eng(712,60,28,'rpm',{dual:true,label:'ОБ % (2 вала)'}),eng(800,60,28,'egt'),
 fuel(712,172,30),eng(800,172,26,'noz'),gear(432,226),clk(500,232,22),
 // secondary units seen on the real panel (gear lamps, hydraulic and oxygen gauges, caution lamps, guarded switches)
 lamps(150,26,3,16,6,'ggg','ШАССИ'),mini(184,96,20,'ГИДР','hyd'),
 mini(52,262,17,'КИСЛ','fix',.72),mini(100,262,17,'В','fix',.55),sw(140,270,3,20),
 ann(352,150,4,2,RU_ANN,36,14),sw(340,262,3,22,true),lamps(560,262,4,16,6,'ryyw'),
 lamps(690,115,5,18,5,'ywwwr'),mini(712,246,20,'МАСЛ','oil'),mini(800,246,20,'ТОРМ','fix',.62)]},
su25:{units:'met',fid:'photo',basis:'苏-25：АСП-17 瞄准具下没有雷达屏，左侧速度表、УАП，中间地平仪与航向仪，右侧高度与升降速度，右边双针转速、排温和油量',
 src:[W('Sukhoi Su-25'),'苏-25 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 kus(84,76,38,1100),uap(84,196,32,25,6.5),adi(240,100,46,true),hsi(240,226,36),alt(400,76,36,'1hand'),vsi(400,194,30,150),
 clk(510,64,24),eng(620,64,30,'rpm',{dual:true}),eng(724,64,30,'egt',{dual:true}),fuel(620,182,32),gear(724,182),
 ann(560,238,6,2,['ПОЖАР','ОТКАЗ','ГИДР','МАСЛО','ТОПЛ','ГЕН','ФОНАРЬ','КИСЛ','ШАССИ','ЗАКР','ТОРМ','ИЗД'],42,14)]},
t4:{units:'met',fid:'photo',basis:'苏霍伊 T-4：并列双座，中间潜望镜显示屏（机头放下前向前看不到），两侧各一组模拟飞行表（速度、地平仪、高度），中央台四发转速与排温',
 src:[W('Sukhoi T-4'),'T-4 座舱公开照片（莫尼诺博物馆）'],plates:[[16,6,832,276]],inst:[
 kus(80,80,36,3500),adi(190,96,40,true),alt(300,80,34,'1hand'),hsi(190,222,32),vsi(80,200,28,150),
 mfd(352,30,160,150,'periscope',{keys:'none',title:'ПЕРИСКОП'}),
 kus(564,80,36,3500),adi(674,96,40,true),alt(784,80,34,'1hand'),uap(784,200,28,20,3),
 eng(380,240,24,'rpm',{dual:true,label:'ОБ 1/2'}),eng(484,240,24,'rpm',{dual:true,label:'ОБ 3/4'}),gear(300,216)]},
tu22m:{units:'met',fid:'photo',basis:'图-22M3：并列双座模拟仪表，两侧各一组飞行表（速度、地平仪、航向、高度、升降速度、迎角过载），中间台双发转速、排温和油量',
 src:[W('Tupolev Tu-22M'),'图-22M3 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 kus(70,80,34,2500),adi(170,96,40,true),alt(270,80,32,'1hand'),uap(70,200,28,20,3),hsi(170,220,32),vsi(270,200,28,100),
 eng(380,60,28,'rpm',{dual:true}),eng(484,60,28,'egt',{dual:true}),fuel(432,170,32),gear(432,252),
 kus(594,80,34,2500),adi(694,96,40,true),alt(794,80,32,'1hand'),hsi(694,220,32),vsi(794,200,28,100),uap(594,200,28,20,3)]},
// ================================================================ China
j10c:{units:'met',fid:'partial',basis:'歼-10C：三块彩色液晶多功能显示器（左右两块小、中间偏下一块大），全息平显，平显下前方控制面板；具体尺寸未公开',
 src:[W('Chengdu J-10'),'歼-10C 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 keys(352,8,10,2,16,13),mfd(60,60,170,170,'pfd',{title:'MFD 左'}),mfd(332,74,200,200,'chart',{title:'MFD 中'}),mfd(634,60,170,170,'eng',{title:'MFD 右'}),
 mfd(258,226,58,52,'adi',{keys:'none'}),gear(560,254),ann(570,24,2,2,ZH_ANN,40,13)]},
j11b:{units:'met',fid:'partial',basis:'歼-11B：由苏-27 模拟仪表板改为四块液晶多功能显示器加备份表（公开照片可见），排列为推断',
 src:[W('Shenyang J-11'),'歼-11B 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,40,160,160,'pfd',{title:'MFD'}),mfd(232,40,160,160,'hsi',{title:'MFD'}),mfd(472,40,160,160,'chart',{title:'MFD'}),mfd(664,40,160,160,'eng',{title:'MFD'}),
 uap(80,250,26,30,9),adi(432,250,28,true),alt(780,250,26,'1hand'),gear(620,250)]},
j15:{units:'met',fid:'partial',basis:'歼-15：玻璃座舱，多块液晶多功能显示器与备份表，着舰迎角指示；排列为推断',src:[W('Shenyang J-15'),'歼-15 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,40,160,160,'pfd',{title:'MFD'}),mfd(232,40,160,160,'hsi',{title:'MFD'}),mfd(472,40,160,160,'chart',{title:'MFD'}),mfd(664,40,160,160,'eng',{title:'MFD'}),
 idx(432,60,10),uap(80,250,26,30,9),adi(432,250,28,true),alt(780,250,26,'1hand'),gear(620,244,true)]},
j16:{units:'met',fid:'partial',basis:'歼-16：大尺寸彩色液晶多功能显示器为主（公开照片可见三块大屏加小屏），全息平显；排列为推断',src:[W('Shenyang J-16'),'歼-16 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(40,40,230,200,'pfd',{title:'MFD 左'}),mfd(317,40,230,200,'chart',{title:'MFD 中'}),mfd(594,40,230,200,'eng',{title:'MFD 右'}),
 mfd(392,250,80,34,'data',{keys:'none'}),gear(120,262),ann(640,256,4,1,ZH_ANN,40,13)]},
j20:{units:'met',fid:'partial',basis:'歼-20：一块 24×9 英寸主液晶触摸大屏加三块小辅助显示器，广角全息平显',
 src:[W('Chengdu J-20'),'歼-20 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 wide(52,18,760,190,['pfd','chart','eng'],{tabs:true,title:'主显示器'}),
 mfd(140,226,140,54,'data',{keys:'none'}),mfd(362,226,140,54,'adi',{keys:'none'}),mfd(584,226,140,54,'hsi',{keys:'none'}),gear(780,250)]},
j35:{units:'met',fid:'inferred',basis:'歼-35：公开座舱照片很少；按同代国产隐身机的大屏布局（一块全景大屏加小备份屏）推断，照实标注',src:[W('Shenyang J-35')],plates:[[16,6,832,276]],inst:[
 wide(44,22,776,194,['pfd','chart','hsi','eng'],{tabs:true,title:'全景显示器'}),
 mfd(384,232,96,50,'adi',{keys:'none'}),lcd(204,242,120,32,'spd'),lcd(540,242,120,32,'alt'),gear(120,244,true)]},
h6k:{units:'met',fid:'partial',basis:'轰-6K：换装玻璃座舱，每侧两块液晶显示器加中间发动机显示，保留少量备份表；排列按公开照片推断',src:[W('Xian H-6'),'轰-6K 座舱公开照片'],plates:[[16,6,832,276]],inst:[
 mfd(30,30,170,150,'pfd',{title:'MFD'}),mfd(214,30,170,150,'hsi',{title:'MFD'}),edp(398,30,68,150,'发动机'),mfd(480,30,170,150,'chart',{title:'MFD'}),mfd(664,30,170,150,'pfd',{title:'MFD'}),
 adi(120,240,30,true),alt(220,240,28,'1hand'),gear(432,240),adi(644,240,30,true),alt(744,240,28,'1hand')]},
h6n:{units:'met',fid:'partial',basis:'轰-6N：同轰-6K 的玻璃座舱（加装空中加油相关控制）；排列按公开照片推断',src:[W('Xian H-6')],plates:[[16,6,832,276]],inst:[
 mfd(30,30,170,150,'pfd',{title:'MFD'}),mfd(214,30,170,150,'hsi',{title:'MFD'}),edp(398,30,68,150,'发动机'),mfd(480,30,170,150,'chart',{title:'MFD'}),mfd(664,30,170,150,'pfd',{title:'MFD'}),
 adi(120,240,30,true),alt(220,240,28,'1hand'),gear(432,240),adi(644,240,30,true),alt(744,240,28,'1hand')]},
};

/** Real-panel arrangement sources, for the roster. */
export const layoutOf=(id:string)=>LAYOUTS[id];
