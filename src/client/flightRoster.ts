import {studies} from './restoredJets';
import {heritage,heritageIds} from './heritageCatalog';
import {heavyAir,heavyIds} from './heavyCatalog';
import { AIRCRAFT, VEHICLES, type VehicleDef } from '../shared/vehicles';
import { syncAirSpeeds } from '../shared/physics';
import { BY_ID as ENGINE_DATA } from './ext/engines/engineData.js';
import { STALL } from './ext/engines/enginePerf.js';
import { glbNames, glbProps } from './render/glbCatalog';
import { SPECS as COLD_WAR_SPECS } from './ext/coldwar/specs.js';

// These local aircraft have separate identities and no weapons, sensors or match slots.
function trainer(base: string, id: string, name: string, kind: string, camo: string, size: number): VehicleDef {
  return {...VEHICLES[base],id,name,shape:{kind},camo,size,desc:'Solo flight practice',weapons:[],loadouts:[],radar:0,flares:0,stealth:0};
}
// One common arcade practice envelope for this collection. None of these
// models participates in match selection or exposes real aircraft performance.
const museum=Object.fromEntries(heavyIds.map(id=>{
  const a=heavyAir[id];
  const v:VehicleDef={...trainer('f16c',id,a.en,id,a.finish,a.artScale),role:'Unarmed museum flight',
    nation:'neutral',gearH:2.78,tvc:false,mach:undefined,maxSpeed:182,abSpeed:182,accel:17,stall:42};
  return [id,v];
}));
// The existing generic unarmed museum preset, with the wheel contact offset
// sized to the artwork. No new match identities or aircraft-specific tuning.
const historic=Object.fromEntries(heritageIds.map(id=>{
  const a=heritage[id];
  const d:VehicleDef={...museum.t4,id,name:a.en,shape:{kind:id},camo:a.finish,
    size:a.scale,gearH:1.69,weapons:[],loadouts:[],hitboxes:[]};
  return [id,d];
}));
// The 30 Cold War US/Soviet jets and prototypes (steel-horizon/coldwar-jets): own exterior, unarmed like the
// added jets above. Each borrows an arcade handling slot (pitch/roll feel) but gets its own performance from the
// published engine and weight data in ext/engines/engineData.js: static thrust-to-weight at gross weight, dry/wet
// ratio, g limit, stall speed and a top Mach compressed onto the game's scale (game Mach at 4 km = 1 + 0.65 x the
// listed supersonic margin, capped at 2.25 like the MiG-31), then syncAirSpeeds derives the level top speeds as for the
// other jets. gearH and height come from the exterior data.
const COLD_WAR_SLOT: Record<string,[string,string]> = {
  mig15:['gripen','russia'], mig17:['gripen','russia'], mig19:['m2000','russia'], mig23:['m2000','russia'], mig25:['mig31','russia'],
  mig27:['su34','russia'], su7:['su34','russia'], su9:['mig31','russia'], su15:['mig31','russia'], su17:['su34','russia'],
  su24:['su34','russia'], yak38:['f35a','russia'], tu128:['mig31','russia'], mig144:['su35','russia'], su47:['su35','russia'],
  f86:['gripen','usa'], f100:['f4e','usa'], f101:['f4e','usa'], f102:['f4e','usa'], f104:['m2000','usa'], f105:['su34','usa'],
  f106:['f4e','usa'], f111:['su34','usa'], f8:['f4e','usa'], a4:['f16c','usa'], a6:['su34','usa'], a7:['su34','usa'],
  yf12:['mig31','usa'], yf23:['f22','usa'], f20:['f16c','usa'],
};
const gameMach=(m:number)=>m<=1?Math.max(.8,m*.97):Math.min(2.25,1+(m-1)*.65);
const coldWar=Object.fromEntries(COLD_WAR_SPECS.map(sp=>{
  const [base,nation]=COLD_WAR_SLOT[sp.id] ?? ['f16c','usa'], e=ENGINE_DATA[sp.id];
  const thrust=(e.n ?? 1)*(e.ab ?? e.dry)*1000, mach=gameMach(e.mach);
  const v:VehicleDef={...trainer(base,sp.id,sp.name,sp.id,'grey',sp.L),nation,role:'Cold War airframe · unarmed practice',
    mach,tw:+(thrust/(e.gross*9.81)).toFixed(2),dry:e.ab?+(e.dry/e.ab).toFixed(2):1,gmax:e.g,wave:mach<1?1.3:1,
    stall:STALL[sp.id] ?? 60,height:sp.real.h,gearH:-sp.gear.ground,tvc:false};
  return [sp.id,v];
}));
syncAirSpeeds(Object.values(coldWar));
// restored historic airframes (GPT, hosting 175)
const restored=Object.fromEntries(studies.map(a=>{
  const d:VehicleDef={...museum.t4,id:a.id,name:a.name,shape:{kind:a.id},size:a.L,
    gearH:Math.abs(a.gear?.ground??-1.6),weapons:[],loadouts:[],hitboxes:[]};
  return [a.id,d];
}));
export const localAircraft: Readonly<Record<string,VehicleDef>> = {
  ...museum,
  ...historic,
  ...restored,
  manta:{...trainer('f16c','manta','Manta R-2 · Flying-wing research','manta','raptor',27),
    role:'Unarmed survey research',nation:'neutral',gearH:2.49,tvc:false,mach:undefined,maxSpeed:221,abSpeed:221,accel:19,stall:44},
  horizon:{...trainer('f16c','horizon','Horizon H-3 · Radome airframe','horizon','grey',39),
    role:'Unarmed sky survey',nation:'neutral',gearH:2.65,tvc:false,mach:undefined,maxSpeed:159,abSpeed:159,accel:16,stall:42},
  heron:{...trainer('f16c','heron','Heron T-4 · Four-prop transport','heron','navygrey',30),
    role:'Unarmed utility transport',nation:'neutral',gearH:2.24,tvc:false,mach:undefined,maxSpeed:120,abSpeed:120,accel:15,stall:39},
  swan: {...trainer('f15ex','swan','Swan H-1 · Heavy airframe study','swan','swanPorcelain',42),
    role:'Unarmed heavy airframe',nation:'neutral',gearH:3.25,tvc:false},
  j35: trainer('j20','j35','J-35','carrier35','navygrey',19),
  kestrel: trainer('f16c','kestrel','Kestrel T-1','kestrel','eagle',13.2),
  ternjet: trainer('fa18e','ternjet','Tern T-2','ternjet','navygrey',15.5),
  f16a: trainer('f16c','f16a','F-16A Fighting Falcon','f16a','grey',15),
  f16b: trainer('f16c','f16b','F-16B Fighting Falcon','f16b','navygrey',15),
  f16d: trainer('f16c','f16d','F-16D Fighting Falcon','f16d','raptor',15),
  f15a: trainer('f15ex','f15a','F-15A Eagle','f15a','grey',19.4),
  f15c: trainer('f15ex','f15c','F-15C Eagle','f15c','eagle',19.4),
  f15e: trainer('f15ex','f15e','F-15E Strike Eagle','f15e','navygrey',19.4),
  su27: trainer('j16','su27','Su-27S','su27','flanker',21.9),
  su27ub: trainer('j16','su27ub','Su-27UB','su27ub','flanker',21.9),
  su30sm: trainer('j16','su30sm','Su-30SM','su30sm','flanker',21.9),
  su33: trainer('j16','su33','Su-33','su33','navygrey',21.9),
  j11b: trainer('j16','j11b','J-11B','j11b','pla',21.9),
  j15: trainer('j16','j15','J-15','j15','plangrey',21.9),
  // The ten added jets (steel-horizon/new-jets): own exterior and cockpit panel, borrowing an existing arcade
  // handling slot like the other added looks. gearH: wheel contact below the origin, from each exterior's data.
  mig29: {...trainer('typhoon','mig29','MiG-29 Fulcrum','mig29','grey',17.3),gearH:2.05},
  mig21: {...trainer('m2000','mig21','MiG-21bis Fishbed','mig21','grey',14.7),gearH:1.55},
  su25: {...trainer('su34','su25','Su-25 Frogfoot','su25','grey',15.5),gearH:1.45},
  a10: {...trainer('su34','a10','A-10C Thunderbolt II','a10','grey',16.3),gearH:1.92},
  av8b: {...trainer('f35a','av8b','AV-8B Harrier II','av8b','grey',14.1),gearH:1.55},
  tornado: {...trainer('f14d','tornado','Tornado IDS','tornado','grey',16.7),gearH:2.05},
  f117: {...trainer('f35a','f117','F-117A Nighthawk','f117','grey',20.1),gearH:1.26},
  f5e: {...trainer('gripen','f5e','F-5E Tiger II','f5e','grey',14.5),gearH:1.5},
  viggen: {...trainer('m2000','viggen','Saab AJ 37 Viggen','viggen','grey',16.4),gearH:2.1},
  kf21: {...trainer('f16c','kf21','KF-21 Boramae','kf21','grey',16.9),gearH:1.91},
  ...coldWar,
  // Exteriors loaded from GLB files (render/glbJets.ts): outside view only, on an existing arcade handling slot.
  j10a: {...trainer('j10c','j10a','J-10A','j10a','pla',16.8),gearH:2.95},
  tejas: {...trainer('m2000','tejas','HAL Tejas','tejas','grey',13.2),nation:'neutral',gearH:2.6},
  f35c: {...trainer('f35a','f35c','F-35C Lightning II','f35c','grey',15.7),gearH:2.75},
  b52h: {...museum.h6k,id:'b52h',name:'B-52H Stratofortress',shape:{kind:'b52h'},camo:'grey',size:48.5,nation:'usa',gearH:5.6},
  // Second World War aircraft (ext/ww2air, ext/pacificair): same arrangement, propeller speeds
  ...Object.fromEntries(Object.entries(glbProps).map(([id,p])=>[id,{...trainer('f16c',id,glbNames[id]!.en,id,'grey',p.L),nation:'neutral',role:'Second World War airframe · unarmed practice',
    gearH:p.gearH,tvc:false,mach:undefined,maxSpeed:p.max,abSpeed:p.max,accel:p.heavy?11:15,stall:p.stall} as VehicleDef])),
  xb70: {...museum.t4,id:'xb70',name:'XB-70 Valkyrie',shape:{kind:'xb70'},camo:'grey',size:56.4,nation:'usa',gearH:6.0},

};
export const practiceAircraft = [...AIRCRAFT,...Object.values(localAircraft)];
export const deckReady = (id:string) => ['j35','f14d','fa18e','ternjet','j15','su33'].includes(id);
