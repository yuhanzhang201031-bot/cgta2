
import {HERITAGE_BASE} from './heritageCabins';/** Per-aircraft cockpit interior data for the local first-person seat (built by
 * cockpitInterior.ts). Each entry follows the layout of the real cockpit as shown
 * in public photographs and manuals: which ejection seat, how far it reclines,
 * which side consoles carry which control panels (front to back), the head-up
 * display, rear-view mirrors and, for two-seaters, the rear cockpit. Sizes are
 * estimates in metres from those public sources, not measured drawings, and all
 * geometry is original game modelling. Panels carry only switch and knob shapes;
 * nothing here reads or exposes weapon, sensor or target data.
 *
 * Seat-node frame (same as galleryCabin): +Z forward, +Y up, +X the pilot's left,
 * the eye about 0.038 m above the node. */

/** Ejection seat families. Only the ones in use so far are modelled in detail. */
export type SeatKind='aces2'|'k36'|'mk16'|'mk14'|'mk10'|'mk7'|'generic';
/** One control panel on a side console. len is its length along the console (m). */
export type ModuleKind='switch'|'knob'|'radio'|'mixed'|'lights'|'keypad'|'oxy'|'fuel'|'guard'|'blank'|'throttle'|'stick'|'trim'|'display';
export type Module={len:number;kind:ModuleKind;name:string};
export type Hud={
 /** combiner glass width and height (m) and its tilt back from vertical (rad) */
 w:number;h:number;tilt:number;
 /** number of combiner panes (the wide-angle F-16C HUD has one, older types two) */
 panes:1|2;
 /** housing on the glare shield: width, height, depth (m) */
 base:[number,number,number];
 /** frame style around the glass */
 frame:'posts'|'arch'|'box';
 /** height of the glass centre above the glare shield (m) */
 lift:number;
};
export type Mirror={x:number;y:number;z:number;w:number;h:number;yaw:number;pitch:number;canopy:boolean};
export type Palette={tub:number;console:number;plate:number;legend:number;sill:number;seatFrame:number;cushion:number;floor:number};
export type Interior={
 id:string;
 seat:SeatKind;
 /** seat back angle from vertical (rad): about 30 degrees in the F-16, 13 to 17 in most others */
 recline:number;
 left:Module[];right:Module[];
 hud?:Hud;
 mirrors:Mirror[];
 palette:Palette;
 /** height of the console tops below the eye (m) and their inboard edge from the centre line */
 consoleY:number;consoleIn:number;
 /** two-seat trainers and strike types: what the rear cockpit holds */
 rear?:{panel:'trainer'|'wso';screens:number};
 /** the canopy frame carries a bow with a grab handle in front of the pilot */
 bowHandle?:boolean;
 /** where galleryControls puts the throttle quadrant along the console (default 0.12 m; 0.3 on centre pedestals) */
 throttleZ?:number;
 /** side-by-side types: a static copy of the flight control in front of the other seat */
 otherControl?:'yoke'|'stick';
 basis:string;
};

const DEG=Math.PI/180;
/** US grey cockpits: dark gull grey consoles, black panels, white legends. */
const US:Palette={tub:0x5d6264,console:0x55595b,plate:0x1c1e1f,legend:0xe4e2d6,sill:0x2a2c2d,seatFrame:0x2b2d2e,cushion:0x4f5643,floor:0x3c3f40};
const m=(len:number,kind:ModuleKind,name:string):Module=>({len,kind,name});

/* ---------- F-16: 30 degree ACES II, side stick on the right console ---------- */
// Left console, front to back (F-16C Block 40/50 arrangement): TEST, FLCS, manual trim,
// fuel, external lighting, EPU, electrical, audio and the throttle beside the forward panels.
const F16_LEFT=[m(.105,'switch','TEST'),m(.25,'throttle','THROTTLE'),m(.075,'guard','FLCS'),m(.07,'trim','MANUAL TRIM'),
 m(.075,'fuel','FUEL'),m(.07,'knob','EXT LIGHTING'),m(.07,'guard','EPU'),m(.06,'switch','ELEC'),m(.085,'radio','AUDIO / UHF BACKUP')];
// Right console: side stick and arm rest forward, then sensor power, HUD, interior lights,
// air conditioning, avionics power and the oxygen regulator at the back.
const F16_RIGHT=[m(.3,'stick','SIDE STICK'),m(.065,'switch','SNSR PWR'),m(.065,'switch','HUD'),m(.07,'lights','INTR LIGHTING'),
 m(.075,'knob','AIR COND'),m(.08,'mixed','AVIONICS POWER'),m(.085,'oxy','OXYGEN REGULATOR')];
// The F-16A/B carry the older UHF radio set and fewer avionics panels on the same consoles.
const F16A_LEFT=[m(.105,'switch','TEST'),m(.25,'throttle','THROTTLE'),m(.075,'guard','FLCS'),m(.07,'trim','MANUAL TRIM'),
 m(.075,'fuel','FUEL'),m(.07,'knob','EXT LIGHTING'),m(.07,'guard','EPU'),m(.06,'switch','ELEC'),m(.1,'radio','UHF RADIO')];
const F16A_RIGHT=[m(.3,'stick','SIDE STICK'),m(.07,'knob','IFF'),m(.07,'lights','INTR LIGHTING'),m(.075,'knob','AIR COND'),
 m(.07,'switch','INS / NAV'),m(.085,'oxy','OXYGEN REGULATOR')];
const F16_HUD_C:Hud={w:.21,h:.165,tilt:28*DEG,panes:1,base:[.19,.05,.12],frame:'arch',lift:.085};
const F16_HUD_A:Hud={w:.155,h:.13,tilt:24*DEG,panes:2,base:[.16,.055,.11],frame:'posts',lift:.08};
// Rear-view mirrors on the canopy frame: one each side at the forward end of the canopy
// sill and a centre mirror on the arch over the head.
const F16_MIRRORS:Mirror[]=[
 {x:.31,y:.02,z:.2,w:.09,h:.045,yaw:.55,pitch:.05,canopy:true},
 {x:-.31,y:.02,z:.2,w:.09,h:.045,yaw:-.55,pitch:.05,canopy:true},
 {x:0,y:.2,z:-.06,w:.12,h:.04,yaw:0,pitch:.35,canopy:true}];
const f16=(id:string,c:boolean,rear?:Interior['rear']):Interior=>({id,seat:'aces2',recline:30*DEG,
 left:c?F16_LEFT:F16A_LEFT,right:c?F16_RIGHT:F16A_RIGHT,hud:c?F16_HUD_C:F16_HUD_A,mirrors:F16_MIRRORS,palette:US,
 consoleY:-.47,consoleIn:.215,rear,
 basis:'F-16A/C 公开座舱照片与飞行手册的布局（左侧台 TEST→音频、右侧台侧杆→氧气调节器；ACES II 座椅 30° 后倾）；尺寸为估计值'});

/* ---------- F-15: 13 degree ACES II, centre stick, twin throttles on the left console ---------- */
// Left console, front to back: throttles, miscellaneous controls, fuel control, external
// lights, IFF, UHF radios and the anti-g / communication panels.
const F15_LEFT=[m(.27,'throttle','THROTTLES'),m(.06,'switch','MISC'),m(.075,'fuel','FUEL CONTROL'),m(.07,'knob','EXT LIGHTS'),
 m(.075,'knob','IFF'),m(.09,'radio','UHF 1'),m(.09,'radio','UHF 2')];
// Right console: engine control, air conditioning, interior lights, compass/INS, oxygen.
const F15_RIGHT=[m(.075,'guard','ENGINE CONTROL'),m(.07,'switch','ELEC'),m(.08,'knob','AIR COND'),m(.07,'lights','INTR LIGHTS'),
 m(.08,'mixed','NAV / INS'),m(.08,'display','CIPHER / KY'),m(.09,'oxy','OXYGEN')];
const F15E_LEFT=[m(.27,'throttle','THROTTLES'),m(.06,'switch','MISC'),m(.075,'fuel','FUEL CONTROL'),m(.07,'knob','EXT LIGHTS'),
 m(.08,'keypad','UFC BACKUP'),m(.09,'radio','UHF / VHF'),m(.08,'guard','ARM SAFETY')];
const F15_HUD:Hud={w:.17,h:.14,tilt:22*DEG,panes:2,base:[.2,.06,.13],frame:'posts',lift:.08};
const F15E_HUD:Hud={w:.2,h:.16,tilt:25*DEG,panes:1,base:[.21,.06,.14],frame:'box',lift:.088};
// F-15: three mirrors on the windscreen arch in front of the pilot (fixed, not on the canopy).
const F15_MIRRORS:Mirror[]=[
 {x:.27,y:.16,z:.42,w:.085,h:.05,yaw:.35,pitch:-.12,canopy:false},
 {x:0,y:.215,z:.43,w:.12,h:.045,yaw:0,pitch:-.2,canopy:false},
 {x:-.27,y:.16,z:.42,w:.085,h:.05,yaw:-.35,pitch:-.12,canopy:false}];
const f15=(id:string,e:boolean,rear?:Interior['rear']):Interior=>({id,seat:'aces2',recline:13*DEG,
 left:e?F15E_LEFT:F15_LEFT,right:F15_RIGHT,hud:e?F15E_HUD:F15_HUD,mirrors:F15_MIRRORS,palette:US,
 consoleY:-.47,consoleIn:.225,rear,bowHandle:true,
 basis:'F-15A/C/E 公开座舱照片与飞行手册的布局（左侧台油门→UHF、右侧台发动机控制→氧气；ACES II 座椅；风挡框三面后视镜）；尺寸为估计值'});

/* ---------- Flanker family: K-36D seat, centre stick, twin throttles on the left console ---------- */
/** Soviet-era Su-27 cockpits: blue-green enamel consoles and tub, black-faced panels with white legends. */
const SOV:Palette={tub:0x4f9a98,console:0x3f8784,plate:0x2c6a67,legend:0xf0eee2,sill:0x23302f,seatFrame:0x2c302e,cushion:0x55614c,floor:0x37514f};
/** Su-35S / Su-30SM: black glass-cockpit fit with grey consoles. */
const RUSNEW:Palette={tub:0x4a5154,console:0x34393c,plate:0x1d2022,legend:0xe8e6da,sill:0x1f2223,seatFrame:0x272a2b,cushion:0x4b5560,floor:0x34383a};
/** Chinese Flankers (J-11B, J-15, J-16): light grey consoles, dark grey panels. */
const PLA:Palette={tub:0x6b7174,console:0x585e61,plate:0x2b2f31,legend:0xe9e7dc,sill:0x2a2d2e,seatFrame:0x2d3031,cushion:0x56604f,floor:0x3d4143};
// Left console, front to back: twin throttles (РУД), engine panel, fuel system, R-800 radio,
// lighting; right console: nav complex (ПНК), IFF, RSBN short-range nav, electrical, air
// conditioning and the oxygen regulator aft.
const SU27_LEFT=[m(.08,'switch','ДВИГАТЕЛИ'),m(.28,'throttle','РУД'),m(.075,'fuel','ТОПЛИВО'),m(.09,'radio','Р-800'),m(.07,'lights','ОСВЕЩЕНИЕ'),m(.07,'guard','АВАР.')];
const SU27_RIGHT=[m(.085,'mixed','ПНК'),m(.075,'knob','СРО (IFF)'),m(.09,'radio','РСБН'),m(.07,'guard','ЭЛЕКТРО'),m(.075,'knob','КОНДИЦ.'),m(.09,'oxy','КИСЛОРОД')];
const NEW_LEFT=[m(.08,'keypad','ПУИ'),m(.28,'throttle','РУД'),m(.075,'fuel','ТОПЛИВО'),m(.09,'display','СВЯЗЬ'),m(.07,'lights','ОСВЕЩЕНИЕ'),m(.07,'guard','АВАР.')];
const NEW_RIGHT=[m(.09,'display','ПНК'),m(.075,'knob','СРО (IFF)'),m(.07,'switch','ЭЛЕКТРО'),m(.075,'knob','КОНДИЦ.'),m(.07,'guard','ЗАПУСК'),m(.09,'oxy','КИСЛОРОД')];
// Su-27 ILS-31 head-up display: one large combiner on a tall projector housing.
const ILS31:Hud={w:.19,h:.17,tilt:30*DEG,panes:1,base:[.22,.085,.16],frame:'box',lift:.1};
// Su-35S IKSh-1M and the Chinese wide-angle HUDs: wider glass on a lower housing.
const WIDE:Hud={w:.23,h:.16,tilt:28*DEG,panes:1,base:[.24,.07,.16],frame:'arch',lift:.092};
// One rear-view mirror on the canopy roof just behind the windscreen arch, plus a small one each
// side on the arch.
const FLANKER_MIRRORS:Mirror[]=[
 {x:0,y:.23,z:.2,w:.15,h:.045,yaw:0,pitch:-.25,canopy:true},
 {x:.2,y:.16,z:.36,w:.07,h:.04,yaw:.4,pitch:-.1,canopy:false},
 {x:-.2,y:.16,z:.36,w:.07,h:.04,yaw:-.4,pitch:-.1,canopy:false}];
const flanker=(id:string,pal:Palette,glass:boolean,rear?:Interior['rear'],basis=''):Interior=>({id,seat:'k36',recline:17*DEG,
 left:glass?NEW_LEFT:SU27_LEFT,right:glass?NEW_RIGHT:SU27_RIGHT,hud:glass?WIDE:ILS31,mirrors:FLANKER_MIRRORS,palette:pal,
 consoleY:-.46,consoleIn:.235,rear,
 basis:'苏-27 系列公开座舱照片与资料的布局（K-36D 弹射座椅约 17° 后倾、中置驾驶杆、左侧台双油门、ILS-31 平显、蓝绿色漆面）'+basis+'；尺寸为估计值'});

/* ---------- Day 3: US Navy, stealth and attack types ---------- */
const NAVY:Palette={...US,console:0x4a4f52,tub:0x5a6063,cushion:0x515a48};
const STEALTH:Palette={tub:0x3e4346,console:0x2d3134,plate:0x191b1d,legend:0xe2e0d6,sill:0x1f2122,seatFrame:0x26292a,cushion:0x3f4549,floor:0x303436};
const A10P:Palette={...US,tub:0x666b6d,console:0x5c6163,cushion:0x56604c};
const hud=(w:number,h:number,tilt:number,panes:1|2,frame:Hud['frame'],base:[number,number,number],lift:number):Hud=>({w,h,tilt:tilt*DEG,panes,frame,base,lift});
const arch=(x:number,y:number,z:number,w=.08,h=.045):Mirror[]=>[
 {x,y,z,w,h,yaw:.35,pitch:-.1,canopy:false},{x:0,y:y+.05,z:z+.01,w:w*1.4,h:h*.9,yaw:0,pitch:-.2,canopy:false},{x:-x,y,z,w,h,yaw:-.35,pitch:-.1,canopy:false}];
const BASIS3=(t:string)=>t+'；尺寸为估计值';
const DAY3:Interior[]=[
 // F/A-18E: SJU-17 NACES seat, twin throttles left, FCS / fuel / lights panels; right: ECS, lights, sensors
 {id:'fa18e',seat:'mk14',recline:18*DEG,palette:NAVY,consoleY:-.47,consoleIn:.225,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'guard','FCS'),m(.075,'fuel','FUEL'),m(.07,'knob','EXT LT'),m(.09,'radio','COMM'),m(.07,'guard','APU / ENG CRANK')],
  right:[m(.075,'switch','ELEC'),m(.08,'knob','ECS'),m(.07,'lights','INTR LT'),m(.07,'switch','SNSR'),m(.08,'display','KY-58'),m(.07,'knob','DEFOG')],
  hud:hud(.17,.15,24,1,'box',[.19,.065,.14],.085),mirrors:arch(.25,.16,.42),bowHandle:true,
  basis:BASIS3('F/A-18E/F 公开座舱照片与飞行手册（SJU-17 NACES 座椅、左侧台双油门、右侧台环控与灯光、风挡框三面后视镜）')},
 // F-14D: NACES seat, RIO behind with the large tactical display
 {id:'f14d',seat:'mk14',recline:17*DEG,palette:NAVY,consoleY:-.47,consoleIn:.23,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'switch','WING SWEEP'),m(.075,'fuel','FUEL'),m(.07,'knob','EXT LT'),m(.09,'radio','UHF')],
  right:[m(.08,'guard','ELEC / ENG'),m(.08,'knob','AIR COND'),m(.07,'lights','INTR LT'),m(.07,'switch','NAV'),m(.09,'oxy','OXYGEN')],
  hud:hud(.16,.14,22,1,'posts',[.18,.06,.13],.082),mirrors:arch(.26,.16,.42),rear:{panel:'wso',screens:1},
  basis:BASIS3('F-14D 公开座舱照片（NACES 座椅、左侧台油门与机翼后掠面板、后舱雷达截击员大显示屏）')},
 // F-4E: Martin-Baker Mk H7 with the face-curtain handle, WSO behind with the radar scope
 {id:'f4e',seat:'mk7',recline:15*DEG,palette:{...US,console:0x5b5f61,plate:0x222425,cushion:0x5a5c46},consoleY:-.46,consoleIn:.22,
  left:[m(.26,'throttle','THROTTLES'),m(.07,'switch','FLAPS / SPDBRK'),m(.075,'fuel','FUEL'),m(.08,'knob','EXT LT'),m(.09,'radio','UHF')],
  right:[m(.075,'knob','NAV'),m(.075,'knob','IFF'),m(.07,'lights','INTR LT'),m(.07,'guard','GEN'),m(.09,'oxy','OXYGEN')],
  hud:hud(.1,.09,18,1,'posts',[.15,.07,.15],.075),mirrors:arch(.24,.15,.4),rear:{panel:'wso',screens:1},
  basis:BASIS3('F-4E 公开座舱照片（马丁-贝克 Mk H7 座椅，头顶面帘拉环；前舱为光学瞄准具而非平显；后舱武器系统官的雷达显示器）')},
 // F-22A: ACES II, side stick right, throttles left, wide-angle HUD, sparse glass-cockpit consoles
 {id:'f22',seat:'aces2',recline:20*DEG,palette:STEALTH,consoleY:-.47,consoleIn:.225,
  left:[m(.06,'switch','LDG / MISC'),m(.27,'throttle','THROTTLES'),m(.07,'guard','FUEL / ENG'),m(.08,'display','COMM'),m(.07,'lights','LT')],
  right:[m(.3,'stick','SIDE STICK'),m(.07,'switch','ECS'),m(.07,'knob','OXYGEN'),m(.07,'blank','')],
  hud:hud(.22,.16,28,1,'arch',[.22,.055,.13],.088),mirrors:[],
  basis:BASIS3('F-22A 公开座舱照片（ACES II 座椅、右侧侧杆、左侧双油门、宽视场平显、侧台很简洁）')},
 // F-35A: US16E seat, no HUD (helmet display), side stick right, throttle left, nearly bare consoles
 {id:'f35a',seat:'mk16',recline:18*DEG,palette:STEALTH,consoleY:-.47,consoleIn:.23,
  left:[m(.05,'blank',''),m(.27,'throttle','THROTTLE'),m(.06,'switch','LDG / EMER'),m(.07,'blank','')],
  right:[m(.3,'stick','SIDE STICK'),m(.06,'switch','ECS'),m(.07,'blank','')],
  mirrors:[],
  basis:BASIS3('F-35A 公开座舱照片（马丁-贝克 US16E 座椅、没有平显只用头盔显示、右侧侧杆、左侧油门、侧台几乎没有开关）')},
 // A-10C: ACES II in the titanium tub, twin throttles left, SAS / lights / fuel / radios
 {id:'a10',seat:'aces2',recline:13*DEG,palette:A10P,consoleY:-.47,consoleIn:.22,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'guard','SAS'),m(.07,'lights','LT'),m(.075,'fuel','FUEL'),m(.09,'radio','UHF'),m(.09,'radio','VHF')],
  right:[m(.08,'guard','ELEC'),m(.08,'knob','ENVIRO'),m(.07,'lights','LT'),m(.08,'display','CDU'),m(.09,'oxy','OXYGEN')],
  hud:hud(.15,.13,20,1,'posts',[.17,.07,.14],.082),mirrors:arch(.25,.17,.4),
  basis:BASIS3('A-10C 公开座舱照片（ACES II 座椅、钛合金装甲浴盆舱、左侧双油门、增稳与无线电面板、右侧环控与氧气）')},
 // AV-8B: throttle and nozzle lever on the left, Smiths HUD
 {id:'av8b',seat:'mk14',recline:16*DEG,palette:{...US,console:0x505558},consoleY:-.47,consoleIn:.22,
  left:[m(.27,'throttle','THROTTLE / NOZZLE'),m(.07,'switch','FLAPS'),m(.075,'fuel','FUEL'),m(.09,'radio','COMM')],
  right:[m(.075,'switch','ELEC'),m(.08,'knob','ECS'),m(.07,'lights','LT'),m(.09,'oxy','OXYGEN')],
  hud:hud(.15,.13,22,1,'box',[.17,.065,.13],.082),mirrors:arch(.22,.15,.4),
  basis:BASIS3('AV-8B 公开座舱照片（左侧油门加喷口转向杆、史密斯平显；座椅按中央拉环式外形，原机为 Stencel SJU-4 系列）')},
 // F-117A: ACES II, twin throttles left, HUD and the large central display
 {id:'f117',seat:'aces2',recline:15*DEG,palette:STEALTH,consoleY:-.47,consoleIn:.22,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'switch','MISC'),m(.075,'fuel','FUEL'),m(.08,'radio','UHF')],
  right:[m(.075,'guard','ELEC'),m(.08,'knob','ECS'),m(.07,'lights','LT'),m(.09,'oxy','OXYGEN')],
  hud:hud(.15,.13,22,1,'posts',[.17,.06,.13],.082),mirrors:[],
  basis:BASIS3('F-117A 公开座舱照片（ACES II 座椅、左侧双油门、平显、侧台为常规开关面板）')},
];

/* ---------- Day 4: European types and the two heritage jets ---------- */
const EURO:Palette={tub:0x474c4f,console:0x34393c,plate:0x1c1e20,legend:0xe6e4d8,sill:0x202224,seatFrame:0x2a2d2e,cushion:0x47504f,floor:0x33373a};
const FR:Palette={...EURO,console:0x2c2f31,plate:0x17191a,tub:0x3f4447,cushion:0x4a4c44};
const GREYEU:Palette={...US,console:0x585d5f,plate:0x232526,cushion:0x55594a};
const METEOR:Palette={tub:0x55584e,console:0x2c2b28,plate:0x1a1918,legend:0xe8e0c8,sill:0x3a2e22,seatFrame:0x2e2d2a,cushion:0x5c513c,floor:0x3a3a34};
const one=(y:number,z:number,w=.14,canopy=false):Mirror[]=>[{x:0,y,z,w,h:.045,yaw:0,pitch:-.22,canopy}];
const B4=(t:string)=>t+'；尺寸为估计值';
const DAY4:Interior[]=[
 {id:'typhoon',seat:'mk16',recline:18*DEG,palette:EURO,consoleY:-.47,consoleIn:.225,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'switch','LDG / MISC'),m(.075,'fuel','FUEL'),m(.08,'display','COMMS'),m(.07,'lights','LT')],
  right:[m(.08,'guard','ENG START'),m(.08,'knob','ECS'),m(.07,'lights','LT'),m(.07,'switch','MISC'),m(.09,'oxy','OBOGS')],
  hud:hud(.2,.16,26,1,'box',[.21,.06,.14],.088),mirrors:arch(.24,.16,.42),
  basis:B4('欧洲台风公开座舱照片（马丁-贝克 Mk16A 座椅、中置杆、左侧双油门、宽视场平显）')},
 {id:'rafale',seat:'mk16',recline:29*DEG,palette:FR,consoleY:-.47,consoleIn:.225,
  left:[m(.06,'switch','MISC'),m(.27,'throttle','THROTTLES'),m(.075,'fuel','CARBURANT'),m(.08,'display','RADIO'),m(.07,'lights','ECLAIRAGE')],
  right:[m(.3,'stick','MINI-MANCHE'),m(.08,'knob','CONDITIONNEMENT'),m(.07,'switch','ELEC'),m(.09,'oxy','OXYGENE')],
  hud:hud(.22,.15,28,1,'arch',[.22,.055,.13],.09),mirrors:arch(.24,.15,.4),
  basis:B4('阵风公开座舱照片（马丁-贝克 Mk16F 座椅约 29° 后倾、右侧小侧杆、左侧双油门、宽视场平显）')},
 {id:'gripen',seat:'mk10',recline:28*DEG,palette:EURO,consoleY:-.47,consoleIn:.22,
  left:[m(.27,'throttle','THROTTLE'),m(.07,'switch','LANDSTÄLL / DIV'),m(.075,'fuel','BRÄNSLE'),m(.08,'display','RADIO'),m(.07,'lights','BELYSNING')],
  right:[m(.08,'guard','ELVERK'),m(.08,'knob','KLIMAT'),m(.07,'switch','DIV'),m(.09,'oxy','SYRGAS')],
  hud:hud(.2,.15,26,1,'box',[.2,.055,.13],.086),mirrors:arch(.22,.15,.4),
  basis:B4('JAS 39 鹰狮公开座舱照片（马丁-贝克 Mk10LS 座椅、中置杆、左侧单油门、宽视场平显）')},
 {id:'m2000',seat:'mk10',recline:16*DEG,palette:FR,consoleY:-.46,consoleIn:.22,
  left:[m(.27,'throttle','MANETTE'),m(.07,'switch','DIVERS'),m(.075,'fuel','CARBURANT'),m(.09,'radio','UHF / VHF'),m(.07,'lights','ECLAIRAGE')],
  right:[m(.08,'guard','DEMARRAGE'),m(.08,'knob','CONDITIONNEMENT'),m(.075,'knob','NAVIGATION'),m(.09,'oxy','OXYGENE')],
  hud:hud(.15,.13,22,1,'posts',[.17,.06,.13],.082),mirrors:arch(.23,.15,.4),
  basis:B4('幻影 2000-5 公开座舱照片（马丁-贝克 Mk10 座椅、中置杆、左侧单油门、VE-130 平显）')},
 {id:'mirage3c',seat:'mk7',recline:15*DEG,palette:FR,consoleY:-.45,consoleIn:.21,
  left:[m(.26,'throttle','MANETTE'),m(.07,'switch','DIVERS'),m(.075,'fuel','CARBURANT'),m(.09,'radio','UHF')],
  right:[m(.08,'guard','DEMARRAGE'),m(.08,'knob','CONDITIONNEMENT'),m(.07,'lights','ECLAIRAGE'),m(.09,'oxy','OXYGENE')],
  hud:hud(.1,.09,18,1,'posts',[.15,.07,.15],.075),mirrors:one(.17,.38,.12,true),
  basis:B4('幻影 IIIC 公开座舱照片（早期马丁-贝克座椅，头顶面帘拉环，外形按 Mk 4/7 一系；光学瞄准具）')},
 {id:'tornado',seat:'mk10',recline:16*DEG,palette:GREYEU,consoleY:-.46,consoleIn:.22,
  left:[m(.27,'throttle','THROTTLES'),m(.07,'switch','WING SWEEP'),m(.075,'fuel','FUEL'),m(.08,'knob','EXT LT'),m(.09,'radio','UHF')],
  right:[m(.08,'guard','ENG START'),m(.08,'knob','AIR COND'),m(.07,'lights','INT LT'),m(.09,'oxy','OXYGEN')],
  hud:hud(.15,.13,22,1,'posts',[.17,.065,.13],.082),mirrors:arch(.23,.15,.4),rear:{panel:'wso',screens:3},
  basis:B4('狂风 IDS 公开座舱照片（马丁-贝克 Mk10A 座椅、左侧双油门与机翼后掠手柄、后舱领航员三块显示器）')},
 {id:'viggen',seat:'generic',recline:16*DEG,palette:GREYEU,consoleY:-.46,consoleIn:.22,
  left:[m(.26,'throttle','GASREGLAGE'),m(.07,'switch','DIV'),m(.075,'fuel','BRÄNSLE'),m(.09,'radio','RADIO')],
  right:[m(.08,'guard','ELVERK'),m(.08,'knob','KLIMAT'),m(.07,'lights','BELYSNING'),m(.09,'oxy','SYRGAS')],
  hud:hud(.15,.13,22,1,'posts',[.17,.065,.13],.082),mirrors:arch(.22,.15,.4),
  basis:B4('Saab 37 Viggen 公开座舱照片（萨博 73SE-F 座椅按通用外形、中置杆、左侧单油门、平显）')},
 {id:'meteorf8',seat:'mk7',recline:12*DEG,palette:METEOR,consoleY:-.44,consoleIn:.2,
  left:[m(.26,'throttle','THROTTLES'),m(.07,'trim','TRIM'),m(.08,'radio','VHF R/T'),m(.07,'switch','MISC')],
  right:[m(.08,'switch','ELEC'),m(.08,'knob','OXYGEN'),m(.08,'guard','STARTER')],
  hud:hud(.09,.08,15,1,'posts',[.13,.08,.15],.075),mirrors:one(.18,.36,.12,true),
  basis:B4('格洛斯特流星 F.8 公开座舱照片（早期马丁-贝克座椅，头顶面帘拉环；铲形握把驾驶杆；陀螺光学瞄准具；外形按 Mk 7 一系近似）')},
];

/* ---------- Day 5: MiG and Sukhoi types ---------- */
const MIG21P:Palette={...SOV,tub:0x5f7c74,console:0x4d6a63,plate:0x263431,cushion:0x5b5a45};
const ARMOR:Palette={...SOV,tub:0x5e8f8b,console:0x467e7a};
const periscope=(z=.15):Mirror[]=>[{x:0,y:.24,z,w:.16,h:.05,yaw:0,pitch:-.28,canopy:true}];
const B5=(t:string)=>t+'；尺寸为估计值';
const SOV_LEFT=(thr:number)=>[m(.07,'switch','ДВИГАТЕЛЬ'),m(thr,'throttle','РУД'),m(.075,'fuel','ТОПЛИВО'),m(.09,'radio','РАДИО'),m(.07,'lights','ОСВЕЩЕНИЕ')];
const SOV_RIGHT=[m(.08,'mixed','НАВИГАЦИЯ'),m(.075,'knob','СРО'),m(.07,'guard','ЭЛЕКТРО'),m(.075,'knob','КОНДИЦ.'),m(.09,'oxy','КИСЛОРОД')];
const DAY5:Interior[]=[
 {id:'mig29',seat:'k36',recline:16*DEG,palette:SOV,consoleY:-.46,consoleIn:.225,left:SOV_LEFT(.27),right:SOV_RIGHT,
  hud:hud(.16,.14,26,1,'box',[.19,.075,.15],.09),mirrors:periscope(),
  basis:B5('米格-29 公开座舱照片（K-36DM 座椅、中置杆、左侧双油门、蓝绿漆面、座舱盖顶部后视潜望镜）')},
 {id:'mig21',seat:'generic',recline:14*DEG,palette:MIG21P,consoleY:-.45,consoleIn:.2,left:SOV_LEFT(.24),right:SOV_RIGHT.slice(0,4),
  hud:hud(.1,.09,18,1,'posts',[.14,.08,.15],.075),mirrors:periscope(.12),
  basis:B5('米格-21bis 公开座舱照片（KM-1M 座椅按通用外形、ASP-PFD 光学瞄准具、左侧单油门、座舱盖顶部后视潜望镜）')},
 {id:'su25',seat:'k36',recline:15*DEG,palette:ARMOR,consoleY:-.46,consoleIn:.22,left:SOV_LEFT(.27),right:SOV_RIGHT,
  hud:hud(.12,.1,20,1,'posts',[.16,.08,.15],.08),mirrors:periscope(),
  basis:B5('苏-25 公开座舱照片（K-36L 座椅、钛合金装甲座舱、ASP-17 瞄准具、左侧双油门、座舱盖顶部潜望镜）')},
 {id:'mig31',seat:'k36',recline:16*DEG,palette:SOV,consoleY:-.46,consoleIn:.225,left:SOV_LEFT(.27),right:SOV_RIGHT,
  hud:hud(.14,.12,22,1,'posts',[.18,.075,.15],.085),mirrors:periscope(),rear:{panel:'wso',screens:3},
  basis:B5('米格-31BM 公开座舱照片（K-36DM 座椅、前舱中置杆与双油门、后舱领航员三块多功能显示器）')},
 {id:'su34',seat:'k36',recline:16*DEG,palette:SOV,consoleY:-.46,consoleIn:.235,left:SOV_LEFT(.27),right:SOV_RIGHT,
  hud:hud(.18,.15,26,1,'box',[.2,.07,.15],.09),mirrors:[],rear:{panel:'wso',screens:2},
  basis:B5('苏-34 公开座舱照片（并排双座、K-36DM 座椅、飞行员在左、两座之间是中央台、右座领航员两块显示器）')},
 {id:'su57',seat:'k36',recline:18*DEG,palette:RUSNEW,consoleY:-.47,consoleIn:.225,left:NEW_LEFT,right:NEW_RIGHT,
  hud:hud(.22,.15,28,1,'arch',[.22,.055,.14],.09),mirrors:periscope(.18),
  basis:B5('苏-57 公开座舱照片（K-36D-5 座椅、两块大屏玻璃座舱、宽视场平显、中置杆、左侧双油门）')},
 {id:'t4',seat:'k36',recline:16*DEG,palette:SOV,consoleY:-.46,consoleIn:.235,left:SOV_LEFT(.2).filter(x=>x.kind!=='throttle'),right:SOV_RIGHT,
  mirrors:[],rear:{panel:'wso',screens:2},
  basis:B5('苏霍伊 T-4 原型机资料（K-36 系座椅、机头下垂时用潜望镜前视、没有平显）。注意：真机是前后串列双座，游戏里的外形是并排双座，座舱内部按游戏外形做')},
];

/* ---------- Day 6: Chinese and Asian types, F-5E, H-6 ---------- */
const PLADARK:Palette={...PLA,tub:0x4e5457,console:0x3a3f42,plate:0x1f2224,cushion:0x4d5656};
const B6=(t:string)=>t+'；尺寸为估计值';
const CN_LEFT=[m(.27,'throttle','油门'),m(.07,'switch','起落 / 杂项'),m(.075,'fuel','燃油'),m(.08,'display','通信'),m(.07,'lights','照明')];
const CN_RIGHT=[m(.08,'guard','电源 / 起动'),m(.08,'knob','环控'),m(.07,'switch','导航'),m(.09,'oxy','供氧')];
const SEATNOTE='；座椅型号公开资料不一，按 K-36 系外形';
const DAY6:Interior[]=[
 {id:'j10c',seat:'k36',recline:20*DEG,palette:PLA,consoleY:-.47,consoleIn:.22,left:CN_LEFT,right:CN_RIGHT,
  hud:hud(.2,.15,26,1,'box',[.2,.06,.14],.088),mirrors:arch(.22,.15,.4),
  basis:B6('歼-10C 公开座舱照片（中置杆、左侧单油门、三块多功能显示器、宽视场平显、风挡框后视镜）'+SEATNOTE)},
 {id:'j20',seat:'k36',recline:20*DEG,palette:PLADARK,consoleY:-.47,consoleIn:.225,left:CN_LEFT,right:CN_RIGHT,
  hud:hud(.22,.15,28,1,'arch',[.22,.055,.14],.09),mirrors:[],
  basis:B6('歼-20 公开座舱照片（大尺寸一体显示屏、宽视场平显、左侧双油门、侧台简洁）'+SEATNOTE)},
 {id:'j35',seat:'k36',recline:20*DEG,palette:PLADARK,consoleY:-.47,consoleIn:.225,left:CN_LEFT,right:CN_RIGHT,
  hud:hud(.22,.15,28,1,'arch',[.22,.055,.14],.09),mirrors:[],
  basis:B6('歼-35 公开资料有限，座舱按同代歼-20 的布局推测（大屏、宽视场平显、左侧双油门）'+SEATNOTE)},
 {id:'kf21',seat:'mk16',recline:22*DEG,palette:EURO,consoleY:-.47,consoleIn:.225,
  left:[m(.06,'switch','LDG / MISC'),m(.27,'throttle','THROTTLES'),m(.075,'fuel','FUEL'),m(.08,'display','COMM'),m(.07,'lights','LT')],
  right:[m(.3,'stick','SIDE STICK'),m(.08,'knob','ECS'),m(.07,'switch','ELEC'),m(.09,'oxy','OBOGS')],
  hud:hud(.21,.15,27,1,'box',[.21,.055,.14],.088),mirrors:arch(.23,.15,.4),
  basis:B6('KF-21 公开座舱照片（马丁-贝克 Mk16 座椅、右侧侧杆、左侧双油门、大屏玻璃座舱、宽视场平显）')},
 {id:'f5e',seat:'generic',recline:15*DEG,palette:{...US,console:0x5a5e60,plate:0x202223},consoleY:-.45,consoleIn:.2,
  left:[m(.25,'throttle','THROTTLES'),m(.07,'switch','FLAPS'),m(.075,'fuel','FUEL'),m(.09,'radio','UHF')],
  right:[m(.075,'guard','ELEC'),m(.08,'knob','AIR COND'),m(.07,'lights','INTR LT'),m(.09,'oxy','OXYGEN')],
  hud:hud(.1,.09,18,1,'posts',[.14,.075,.14],.075),mirrors:arch(.2,.14,.38),
  basis:B6('F-5E 公开座舱照片（诺斯罗普座椅按通用外形、中置杆、左侧双油门、AN/ASG-31 光学瞄准具）')},
];
const h6=(id:string,basis:string):Interior=>({id,seat:'generic',recline:10*DEG,palette:{...PLA,cushion:0x5b5f49},consoleY:-.44,consoleIn:.24,
 left:[m(.08,'switch','照明'),m(.09,'radio','通信'),m(.075,'knob','导航'),m(.075,'switch','杂项')],
 right:[m(.24,'throttle','油门台'),m(.08,'fuel','燃油'),m(.08,'guard','发动机起动')],
 throttleZ:.3,mirrors:[],rear:{panel:'wso',screens:2},otherControl:'yoke',
 basis:B6(basis+'（并排双座、正副驾驶各一个驾驶盘、两座之间的中央油门台；乘员座椅按通用外形）')});
DAY6.push(h6('h6k','轰-6K 公开座舱照片'),h6('h6n','轰-6N 公开座舱照片，与轰-6K 相近'));

/* ---------- Day 7: heavy bombers ---------- */
const B7=(t:string)=>t+'；尺寸为估计值';
const BOMBER_LEFT=[m(.08,'switch','LIGHTS'),m(.09,'radio','COMM'),m(.08,'knob','NAV'),m(.08,'mixed','MISC'),m(.09,'oxy','OXYGEN')];
const DAY7:Interior[]=[
 {id:'tu22m',seat:'generic',recline:12*DEG,palette:SOV,consoleY:-.44,consoleIn:.24,
  left:[m(.08,'switch','ОСВЕЩЕНИЕ'),m(.09,'radio','СВЯЗЬ'),m(.08,'knob','НАВИГАЦИЯ'),m(.08,'switch','КРЫЛО'),m(.09,'oxy','КИСЛОРОД')],
  right:[m(.26,'throttle','РУД'),m(.08,'fuel','ТОПЛИВО'),m(.08,'guard','ЗАПУСК')],
  throttleZ:.3,mirrors:[],rear:{panel:'wso',screens:2},otherControl:'yoke',
  basis:B7('图-22M3 公开座舱照片（并排双座、正副驾驶各一个驾驶盘、中央油门台、蓝绿漆面；乘员座椅按通用外形；领航员和武器员所在的后舱没做，游戏外形只有前舱）')},
 {id:'b1b',seat:'aces2',recline:13*DEG,palette:US,consoleY:-.45,consoleIn:.24,
  left:BOMBER_LEFT,right:[m(.28,'throttle','THROTTLES'),m(.08,'switch','WING SWEEP'),m(.08,'fuel','FUEL'),m(.08,'guard','ENG START')],
  throttleZ:.3,mirrors:[],rear:{panel:'wso',screens:2},otherControl:'stick',
  basis:B7('B-1B 公开座舱照片（并排双座 ACES II、正副驾驶各一根战斗机式驾驶杆、中央台四杆油门与机翼后掠手柄；后舱两名武器系统官没做，游戏外形只有前舱）')},
 {id:'b2',seat:'aces2',recline:13*DEG,palette:STEALTH,consoleY:-.45,consoleIn:.24,
  left:BOMBER_LEFT,right:[m(.28,'throttle','THROTTLES'),m(.08,'display','CDU'),m(.08,'guard','ENG START')],
  throttleZ:.3,mirrors:[],rear:{panel:'wso',screens:4},otherControl:'stick',
  basis:B7('B-2 公开座舱照片（并排双座 ACES II、各一根中置驾驶杆、中央台四杆油门、黑色玻璃座舱，右座四块显示器）')},
 {id:'b21',seat:'aces2',recline:15*DEG,palette:STEALTH,consoleY:-.45,consoleIn:.24,
  left:[m(.06,'blank',''),m(.27,'throttle','THROTTLE'),m(.08,'display','COMM'),m(.08,'switch','MISC')],
  right:[m(.3,'stick','SIDE STICK'),m(.08,'display','CDU'),m(.08,'blank','')],
  mirrors:[],rear:{panel:'wso',screens:2},
  basis:B7('B-21 座舱没有公开照片，按并排双座、ACES 5 系座椅、侧杆与大屏玻璃座舱推测，可信度最低')},
];

/* ---------- Cold War batch 1: Soviet types, MiG 1.44 and Su-47 ---------- */
const EARLYSOV:Palette={tub:0x55574f,console:0x2f302c,plate:0x1d1e1b,legend:0xe6e0c8,sill:0x2a2620,seatFrame:0x2e2f2b,cushion:0x5e5642,floor:0x3b3c36};
const CW=(t:string)=>t+'；尺寸为估计值';
const sight=(lift=.07):Hud=>hud(.08,.07,15,1,'posts',[.12,.08,.14],lift);
const OLD_LEFT=(thr:number)=>[m(thr,'throttle','РУД'),m(.07,'switch','ЗАПУСК'),m(.075,'fuel','ТОПЛИВО'),m(.08,'radio','РСИУ')];
const OLD_RIGHT=[m(.075,'guard','ГЕНЕРАТОР'),m(.07,'switch','АЗС'),m(.07,'knob','ОСВЕЩЕНИЕ'),m(.08,'oxy','КИСЛОРОД')];
const CW1:Interior[]=[
 {id:'mig15',seat:'generic',recline:12*DEG,palette:EARLYSOV,consoleY:-.44,consoleIn:.19,left:OLD_LEFT(.24),right:OLD_RIGHT,hud:sight(),mirrors:periscope(.12),
  basis:CW('米格-15bis 公开座舱照片（早期苏式弹射座椅按通用外形、黑灰面板、ASP-3N 陀螺瞄准具、左侧单油门）')},
 {id:'mig17',seat:'generic',recline:12*DEG,palette:EARLYSOV,consoleY:-.44,consoleIn:.19,left:OLD_LEFT(.24),right:OLD_RIGHT,hud:sight(),mirrors:periscope(.12),
  basis:CW('米格-17F 公开座舱照片（早期苏式弹射座椅、黑灰面板、ASP-4N 瞄准具、左侧单油门）')},
 {id:'mig19',seat:'generic',recline:13*DEG,palette:EARLYSOV,consoleY:-.44,consoleIn:.19,left:OLD_LEFT(.25),right:OLD_RIGHT,hud:sight(),mirrors:periscope(.13),
  basis:CW('米格-19S 公开座舱照片（苏式弹射座椅、ASP-5N 瞄准具、左侧双发油门）')},
 {id:'mig23',seat:'generic',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.2,left:[...SOV_LEFT(.25),m(.07,'switch','СТРЕЛОВИДНОСТЬ')].slice(0,5),right:SOV_RIGHT,hud:sight(.078),mirrors:periscope(),
  basis:CW('米格-23ML 公开座舱照片（KM-1M 座椅按通用外形、左侧单油门与机翼后掠手柄、蓝绿漆面）')},
 {id:'mig25',seat:'generic',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.21,left:SOV_LEFT(.27),right:SOV_RIGHT,hud:sight(.08),mirrors:periscope(),
  basis:CW('米格-25PD 公开座舱照片（KM-1M 座椅按通用外形、左侧双油门、蓝绿漆面、窄小的座舱盖）')},
 {id:'mig27',seat:'generic',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.2,left:[...SOV_LEFT(.25)],right:SOV_RIGHT,hud:hud(.12,.1,20,1,'posts',[.15,.075,.14],.08),mirrors:periscope(),
  basis:CW('米格-27K 公开座舱照片（KM-1M 座椅、对地攻击瞄准具、左侧单油门与机翼后掠手柄）')},
 {id:'su15',seat:'generic',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.21,left:SOV_LEFT(.27),right:SOV_RIGHT,hud:sight(.08),mirrors:periscope(),
  basis:CW('苏-15TM 公开座舱照片（KS-4 座椅按通用外形、左侧双油门、蓝绿漆面）')},
 {id:'su24',seat:'k36',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.235,left:[...SOV_LEFT(.27)],right:SOV_RIGHT,hud:hud(.14,.12,22,1,'posts',[.17,.075,.15],.085),mirrors:[],rear:{panel:'wso',screens:1},
  basis:CW('苏-24M 公开座舱照片（并排双座 K-36D、飞行员在左、两座之间的中央台、右座领航员的显示器）')},
 {id:'yak38',seat:'k36',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.21,left:[m(.26,'throttle','РУД / СОПЛО'),m(.07,'switch','ПОДЪЕМНЫЕ ДВ.'),m(.075,'fuel','ТОПЛИВО'),m(.08,'radio','РАДИО')],right:SOV_RIGHT,hud:sight(.08),mirrors:periscope(),
  basis:CW('雅克-38 公开座舱照片（K-36VM 自动弹射座椅、左侧油门加喷口偏转杆、升力发动机面板）')},
 {id:'mig144',seat:'k36',recline:20*DEG,palette:RUSNEW,consoleY:-.47,consoleIn:.225,left:NEW_LEFT,right:NEW_RIGHT,hud:hud(.2,.15,26,1,'box',[.2,.06,.14],.088),mirrors:periscope(.18),
  basis:CW('米格 1.44 原型机资料（座舱照片很少，按同期苏-27/苏-35 系的 K-36 座椅和玻璃化座舱推测）')},
 {id:'su47',seat:'k36',recline:25*DEG,palette:RUSNEW,consoleY:-.47,consoleIn:.225,left:NEW_LEFT,right:NEW_RIGHT,hud:hud(.2,.15,26,1,'box',[.2,.06,.14],.088),mirrors:periscope(.18),
  basis:CW('苏-47 金雕原型机公开资料（K-36 系座椅大角度后倾、玻璃化座舱、中置杆、左侧双油门；照片很少，部分为推测）')},
];

// Cold War batch 2: US types. Centre stick for all but the YF-23 (side stick, like the F-22).
const OLDUS:Palette={...US,tub:0x2f3233,console:0x2b2e2f,plate:0x141516,cushion:0x56533f,floor:0x2a2c2d};
const US_LEFT=(thr:number,extra?:Module)=>[m(thr,'throttle','THROTTLE'),...(extra?[extra]:[]),m(.075,'fuel','FUEL'),m(.08,'radio','UHF'),m(.07,'switch','EXT LT')].slice(0,5);
const US_RIGHT=[m(.075,'guard','GEN / BATT'),m(.075,'knob','CABIN PRESS'),m(.07,'lights','INTR LT'),m(.07,'switch','IFF'),m(.085,'oxy','OXYGEN')];
const NAVYOLD_RIGHT=[m(.075,'guard','ELEC'),m(.075,'knob','AIR COND'),m(.07,'lights','INTR LT'),m(.07,'knob','TACAN'),m(.085,'oxy','OXYGEN')];
const gun=(lift=.075):Hud=>hud(.09,.08,16,1,'posts',[.13,.075,.14],lift);
const CW2:Interior[]=[
 {id:'f86',seat:'generic',recline:11*DEG,palette:OLDUS,consoleY:-.44,consoleIn:.19,left:US_LEFT(.24,m(.07,'switch','SPEED BRAKE')),right:US_RIGHT,hud:gun(),mirrors:one(.22,.1,.12,true),
  basis:CW('F-86F 公开座舱照片（北美弹射座椅按通用外形、A-4 陀螺瞄准具、左侧单油门与减速板开关、黑色侧台）')},
 {id:'f100',seat:'generic',recline:12*DEG,palette:OLDUS,consoleY:-.44,consoleIn:.2,left:US_LEFT(.25,m(.07,'switch','LANDING GEAR')),right:US_RIGHT,hud:gun(.078),mirrors:one(.22,.11,.13,true),
  basis:CW('F-100D 公开座舱照片（弹射座椅按通用外形、A-4 瞄准具、左侧单油门、黑色侧台）')},
 {id:'f101',seat:'generic',recline:13*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.2,left:US_LEFT(.26),right:US_RIGHT,hud:gun(.08),mirrors:one(.22,.11,.13,true),rear:{panel:'wso',screens:1},
  basis:CW('F-101B 公开座舱照片（串列双座、前舱左侧双发油门、后舱雷达截击员的 MG-13 雷达显示器）')},
 {id:'f102',seat:'generic',recline:13*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.2,left:US_LEFT(.25),right:US_RIGHT,hud:gun(.08),mirrors:one(.22,.11,.13,true),
  basis:CW('F-102A 公开座舱照片（弹射座椅按通用外形、MG-10 火控、左侧单油门；雷达显示器在仪表板上，前面板归仪表任务）')},
 {id:'f104',seat:'generic',recline:13*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.19,left:US_LEFT(.25,m(.065,'switch','FLAPS')),right:US_RIGHT,hud:gun(.08),mirrors:one(.21,.1,.12,true),
  basis:CW('F-104G 公开座舱照片（座舱很窄，C-2 座椅按通用外形、左侧单油门与襟翼开关、反射式瞄准具）')},
 {id:'f105',seat:'generic',recline:14*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.21,left:US_LEFT(.26,m(.07,'guard','BOMB BAY')),right:US_RIGHT,hud:gun(.082),mirrors:one(.22,.11,.13,true),
  basis:CW('F-105D 公开座舱照片（弹射座椅按通用外形、左侧单油门、弹舱控制、座舱盖顶后视镜）')},
 {id:'f106',seat:'generic',recline:14*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.21,left:US_LEFT(.26),right:US_RIGHT,hud:gun(.08),mirrors:one(.22,.11,.13,true),
  basis:CW('F-106A 公开座舱照片（韦伯座椅按通用外形、MA-1 火控、左侧单油门；右手边的雷达控制杆简化为开关台）')},
 {id:'f111',seat:'generic',recline:10*DEG,palette:OLDUS,consoleY:-.45,consoleIn:.235,left:US_LEFT(.27,m(.07,'switch','WING SWEEP')),right:US_RIGHT,hud:gun(.085),mirrors:[],rear:{panel:'wso',screens:1},
  basis:CW('F-111F 公开座舱照片（并排双座，真机是整体弹射乘员舱、没有单独弹射座椅，这里座椅按通用外形；左侧油门与机翼后掠手柄，右座武器系统官雷达）')},
 {id:'f8',seat:'mk7',recline:13*DEG,palette:NAVY,consoleY:-.45,consoleIn:.2,left:US_LEFT(.25,m(.07,'switch','WING INCIDENCE')),right:NAVYOLD_RIGHT,hud:gun(.08),mirrors:one(.22,.11,.13,true),
  basis:CW('F-8E 公开座舱照片（马丁-贝克 Mk F5 座椅、头顶面帘拉环、左侧油门与可变安装角机翼手柄）')},
 {id:'a4',seat:'generic',recline:13*DEG,palette:NAVY,consoleY:-.44,consoleIn:.19,left:US_LEFT(.24,m(.07,'switch','SPOILERS')),right:NAVYOLD_RIGHT,hud:gun(.078),mirrors:one(.21,.1,.12,true),
  basis:CW('A-4E/F 公开座舱照片（座舱很小，ESCAPAC 座椅按通用外形、左侧单油门、军械面板在仪表板下方）')},
 {id:'a6',seat:'mk7',recline:12*DEG,palette:NAVY,consoleY:-.45,consoleIn:.235,left:US_LEFT(.27),right:NAVYOLD_RIGHT,hud:hud(.13,.11,18,1,'posts',[.15,.07,.14],.082),mirrors:[],rear:{panel:'wso',screens:1},
  basis:CW('A-6E 公开座舱照片（并排双座、马丁-贝克 GRU-7 座椅面帘拉环、飞行员竖向显示指示器、右座轰炸领航员雷达；真机右座略靠后靠下，这里并齐）')},
 {id:'a7',seat:'generic',recline:15*DEG,palette:NAVY,consoleY:-.46,consoleIn:.21,left:US_LEFT(.26),right:NAVYOLD_RIGHT,hud:hud(.13,.11,20,1,'posts',[.16,.07,.14],.083),mirrors:one(.22,.11,.13,true),
  basis:CW('A-7E 公开座舱照片（ESCAPAC 座椅按通用外形、美军第一种量产平显 AN/AVQ-7、左侧单油门、投影地图）')},
 {id:'yf12',seat:'generic',recline:14*DEG,palette:{...OLDUS,cushion:0x5d5d58},consoleY:-.45,consoleIn:.2,left:US_LEFT(.26),right:US_RIGHT,mirrors:[],rear:{panel:'wso',screens:1},
  basis:CW('YF-12A 原型机公开资料（洛克希德 SR-1 座椅按通用外形、前舱没有瞄准具、左侧双油门、后舱火控官的 ASG-18 大雷达显示器）')},
 {id:'yf23',seat:'aces2',recline:20*DEG,palette:STEALTH,consoleY:-.47,consoleIn:.225,
  left:[m(.06,'switch','LDG / MISC'),m(.27,'throttle','THROTTLES'),m(.07,'guard','FUEL / ENG'),m(.08,'display','COMM'),m(.07,'lights','LT')],
  right:[m(.3,'stick','SIDE STICK'),m(.07,'switch','ECS'),m(.07,'knob','OXYGEN'),m(.07,'blank','')],
  hud:hud(.2,.15,26,1,'arch',[.21,.055,.13],.087),mirrors:[],
  basis:CW('YF-23 原型机公开资料（ACES II 座椅、右侧侧杆、左侧双油门、宽视场平显；座舱照片很少，按同期 YF-22 推测）')},
 {id:'f20',seat:'generic',recline:15*DEG,palette:US,consoleY:-.46,consoleIn:.2,left:US_LEFT(.25),right:US_RIGHT,hud:hud(.15,.13,22,1,'box',[.17,.065,.14],.084),mirrors:one(.22,.11,.13,true),
  basis:CW('F-20 虎鲨原型机公开资料（弹射座椅按通用外形、宽视场平显、两块单色显示器、左侧单油门）')},
];

// Cold War batch 3: the four shapes reworked last
const CW3:Interior[]=[
 {id:'su7',seat:'generic',recline:13*DEG,palette:EARLYSOV,consoleY:-.45,consoleIn:.2,left:OLD_LEFT(.26),right:OLD_RIGHT,hud:sight(.08),mirrors:periscope(.13),
  basis:CW('苏-7BKL 公开座舱照片（KS-4 座椅按通用外形、ASP-5ND 瞄准具、左侧单油门、灰黑色面板）')},
 {id:'su9',seat:'generic',recline:13*DEG,palette:EARLYSOV,consoleY:-.45,consoleIn:.2,left:OLD_LEFT(.26),right:OLD_RIGHT,hud:sight(.08),mirrors:periscope(.13),
  basis:CW('苏-9 公开座舱照片（KS-2 座椅按通用外形、左侧单油门、雷达瞄准显示器在仪表板上）')},
 {id:'su17',seat:'k36',recline:15*DEG,palette:SOV,consoleY:-.45,consoleIn:.21,left:[...SOV_LEFT(.26),m(.07,'switch','СТРЕЛОВИДНОСТЬ')].slice(0,5),right:SOV_RIGHT,hud:hud(.12,.1,20,1,'posts',[.15,.075,.14],.08),mirrors:periscope(),
  basis:CW('苏-17M4 公开座舱照片（K-36DM 座椅、ASP-17 瞄准具、左侧油门与机翼后掠手柄、蓝绿漆面）')},
 {id:'tu128',seat:'generic',recline:12*DEG,palette:SOV,consoleY:-.45,consoleIn:.21,left:SOV_LEFT(.27),right:SOV_RIGHT,mirrors:periscope(),rear:{panel:'wso',screens:1},
  basis:CW('图-128M 公开资料（串列双座、KT-1 座椅按通用外形、前舱没有瞄准具、左侧双油门、后舱领航员的雷达显示器；座舱照片很少）')},
];

const TABLE:Interior[]=[
 f16('f16a',false),f16('f16b',false,{panel:'trainer',screens:0}),f16('f16c',true),f16('f16d',true,{panel:'trainer',screens:2}),
 f15('f15a',false),f15('f15c',false),f15('f15e',true,{panel:'wso',screens:4}),f15('f15ex',true,{panel:'wso',screens:2}),
 flanker('su27',SOV,false),flanker('su27ub',SOV,false,{panel:'trainer',screens:0},'；后舱为教练员座位'),
 flanker('su33',SOV,false,undefined,'；舰载型，多了尾钩控制'),
 flanker('su35',RUSNEW,true,undefined,'；苏-35S 为黑色玻璃座舱、IKSh-1M 宽视场平显'),
 flanker('su30sm',RUSNEW,true,{panel:'wso',screens:2},'；后舱为武器系统官座位'),
 flanker('j11b',PLA,true,undefined,'；歼-11B 座椅型号公开资料不一，按 K-36 系列外形'),
 flanker('j15',PLA,true,undefined,'；舰载型；座椅型号公开资料不一，按 K-36 系列外形'),
 flanker('j16',PLA,true,{panel:'wso',screens:3},'；后舱为武器系统官座位；座椅型号公开资料不一，按 K-36 系列外形'),
 ...DAY3,
 ...DAY4,
 ...DAY5,
 ...DAY6,
 ...DAY7,
 ...CW1,
 ...CW2,
 ...CW3,
];
const BY=new Map(TABLE.map(t=>[t.id,t]));
/** Detailed interior for this aircraft id, or undefined while it still uses the generic tub. */
const HERITAGE_PALETTE:Record<string,Palette>={il28:EARLYSOV,tu16:EARLYSOV,ar234b2:{...EARLYSOV,tub:0x4a4f50,console:0x2c3031,legend:0xeae6da},canberrab2:OLDUS,lightningf6:EURO,jaguargr1:EURO};
export const interiorOf=(id:string):Interior|undefined=>{const own=BY.get(id),base=own?undefined:BY.get(HERITAGE_BASE[id]??'');return own??(base&&{...base,id,palette:HERITAGE_PALETTE[id]??base.palette,otherControl:id==='strike88'?'stick':base.otherControl});};
/** Ids finished so far, in the order they were done (one weekly batch per day). */
export const INTERIOR_IDS=TABLE.map(t=>t.id);
