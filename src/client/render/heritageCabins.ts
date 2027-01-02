/** Turns the rows of heritageRows.ts into full cockpit specs: themes by nation, dials lettered in the nation's own language
 * and units, engine figures, gunsight, seat and console set (borrowed from the nearest finished type). */
import type {Inst,Page,Theme} from './galleryCabinFaces';
import type {Spec,Cab} from './galleryCabinSpecs';
import type {Stick,Throttle} from './galleryControls';
import type {HudCfg,Sight} from './hudSymbology';
import type {Read} from './typeDials';
import {G,R,gau,bank,plate,sw} from './typeParts';
import {HERITAGE_ROWS} from './heritageRows';

type Nation='de'|'uk'|'us'|'fr'|'it'|'ja'|'sv'|'ru';
type Dial='ias'|'alt'|'mach'|'vs'|'rpm'|'egt'|'fuel'|'oil'|'hyd'|'ffl'|'noz'|'cab'|'oxy'|'ralt'|'brk'|'gas'|'swp'|'tri'|'afn'|'gyr'|'adf';
const WORDS:Record<Nation,Record<Dial,string>>={
 de:{ias:'FAHRT',alt:'HÖHE',mach:'MACH',vs:'STEIGEN',rpm:'DREHZAHL',egt:'ABGAS °C',fuel:'KRAFTSTOFF',oil:'SCHMIERDR.',hyd:'HYDRAULIK',ffl:'VERBRAUCH',noz:'DÜSE',cab:'KABINE',oxy:'SAUERSTOFF',ralt:'FUNKHÖHE',brk:'BREMSE',gas:'GASDRUCK',swp:'PFEILUNG',tri:'ÖL',afn:'AFN 2',gyr:'KOMPASS',adf:'FUNKPEIL'},
 uk:{ias:'AIRSPEED',alt:'HEIGHT',mach:'MACH',vs:'CLIMB',rpm:'R P M',egt:'J P T °C',fuel:'FUEL LB',oil:'OIL PSI',hyd:'HYD PSI',ffl:'FUEL FLOW',noz:'NOZZLE',cab:'CABIN ALT',oxy:'OXYGEN',ralt:'RADIO ALT',brk:'BRAKES',gas:'BURNER PSI',swp:'SWEEP',tri:'OIL',afn:'BEAM',gyr:'GYRO',adf:'RADIO COMP'},
 us:{ias:'AIRSPEED',alt:'ALT',mach:'MACH',vs:'V / S',rpm:'% RPM',egt:'EGT °C',fuel:'FUEL LBS',oil:'OIL PSI',hyd:'HYD PSI',ffl:'FUEL FLOW',noz:'NOZZLE %',cab:'CABIN ALT',oxy:'OXYGEN',ralt:'RADIO ALT',brk:'BRAKES',gas:'E P R',swp:'WING SWEEP',tri:'OIL',afn:'ILS',gyr:'GYRO',adf:'R M I'},
 fr:{ias:'BADIN',alt:'ALTITUDE',mach:'MACH',vs:'VARIO',rpm:'TOURS',egt:'T4 °C',fuel:'CARBURANT',oil:'HUILE',hyd:'HYDR',ffl:'DÉBIT',noz:'TUYÈRE',cab:'CABINE',oxy:'OXYGÈNE',ralt:'RADIO ALT',brk:'FREINS',gas:'PRESSION',swp:'FLÈCHE',tri:'HUILE',afn:'ILS',gyr:'GYRO',adf:'RADIO'},
 it:{ias:'VELOCITÀ',alt:'QUOTA',mach:'MACH',vs:'VARIO',rpm:'GIRI %',egt:'TEMP. SCAR.',fuel:'CARBURANTE',oil:'OLIO',hyd:'IDRAULICO',ffl:'FLUSSO',noz:'UGELLO',cab:'CABINA',oxy:'OSSIGENO',ralt:'RADIO ALT',brk:'FRENI',gas:'PRESSIONE',swp:'FRECCIA',tri:'OLIO',afn:'ILS',gyr:'GIRO',adf:'RADIO'},
 ja:{ias:'速度計',alt:'高度計',mach:'マッハ',vs:'昇降度計',rpm:'回転計',egt:'排気温度',fuel:'燃料計',oil:'油圧計',hyd:'作動油圧',ffl:'燃料流量',noz:'ノズル',cab:'客室高度',oxy:'酸素',ralt:'電波高度',brk:'制動圧',gas:'燃圧',swp:'後退角',tri:'油温',afn:'航法',gyr:'羅針儀',adf:'無線方位'},
 sv:{ias:'FART',alt:'HÖJD',mach:'MACH',vs:'STIG',rpm:'VARV %',egt:'UTLOPP °C',fuel:'BRÄNSLE',oil:'OLJETRYCK',hyd:'HYDR',ffl:'FÖRBRUKN.',noz:'UTLOPPSDYSA',cab:'KABINHÖJD',oxy:'SYRGAS',ralt:'RADARHÖJD',brk:'BROMS',gas:'TRYCK',swp:'SVEP',tri:'OLJA',afn:'NAV',gyr:'KURS',adf:'RADIO'},
 ru:{ias:'СКОРОСТЬ',alt:'ВЫСОТА',mach:'ЧИСЛО М',vs:'ВАРИОМЕТР',rpm:'ОБОРОТЫ',egt:'Т° ГАЗОВ',fuel:'КЕРОСИН',oil:'МАСЛО',hyd:'ГИДРО',ffl:'РАСХОД',noz:'СОПЛО',cab:'КАБИНА',oxy:'КИСЛОРОД',ralt:'РВ-2',brk:'ТОРМОЗА',gas:'ГАЗ КГ/СМ²',swp:'КРЫЛО',tri:'ТОПЛ·МАСЛО',afn:'НАВ',gyr:'ГИК-1',adf:'АРК-5'},
};
const BLACK_SKY:Partial<Theme>={sky:['#1c2022','#0e1011'],ground:['#2b2723','#171411']}; // gyro horizons of the 1940s: no colour
const THEME:Record<Nation,Partial<Theme>&Pick<Theme,'panel'|'lang'>>={
 de:{panel:['#43484a','#1f2425'],lang:'en',units:'met',grain:'matte',label:'#f0ede0',words:{gear:'FAHRWERK',turn:'WENDE',hdg:'KURS'}},
 uk:{panel:['#2a2d2f','#101213'],lang:'en',units:'imp',grain:'crinkle',words:{gear:'U / C'}},
 us:{panel:['#373c3e','#181b1d'],lang:'en',units:'imp',grain:'crinkle'},
 fr:{panel:['#3c4244','#191d1f'],lang:'fr',units:'imp',grain:'crinkle'},
 it:{panel:['#4a5153','#22282a'],lang:'en',units:'imp',grain:'matte',words:{gear:'CARRELLO',turn:'VIRATA'}},
 ja:{panel:['#454c4e','#1f2426'],lang:'en',units:'imp',grain:'matte',words:{gear:'脚',turn:'旋回計'}},
 sv:{panel:['#6c8486','#3a4f51'],lang:'sv',units:'met',grain:'enamel',label:'#f4f1e4'},
 ru:{panel:['#3d4546','#1a1f20'],lang:'ru',units:'met',grain:'crinkle'},
};
const LOOK:Record<string,Partial<Theme>>={
 wood:{panel:['#8a6a45','#4c3823'],grain:'smooth',...BLACK_SKY},split:BLACK_SKY,half:BLACK_SKY,plain:BLACK_SKY,early:BLACK_SKY,jgreen:{panel:['#3e4d3b','#1b261b'],units:'met',...BLACK_SKY},
 green:{panel:['#454e42','#1f261d']},grey:{panel:['#596164','#2a3032'],grain:'matte'},dgrey:{panel:['#474e50','#1f2425']},lgrey:{panel:['#727b7d','#3b4345'],grain:'matte',label:'#f6f3e8'},
 yak:{panel:['#5a696e','#2b363a']},mig:{panel:['#66716e','#333c3a']},lav:{panel:['#55615b','#28302c']},sage:{panel:['#6d8f88','#3a5651'],grain:'enamel',label:'#f4f1e4'},
 teal:{panel:['#74aba6','#42716e'],grain:'enamel',label:'#f4f1e4'},modern:{grain:'matte',panel:['#454c4f','#1e2325']},
};
const pts=(s:string)=>s.split(' ').map(p=>p.split(',').map(Number) as [number,number]);

/** Fuel gauge range: never less than full tanks, a whole number of numbered steps, at most seven of them. */
function fuelScale(full:number,met:boolean,asked:number){
 const want=Math.max(full,asked||(met?2000:4000)),step=(met?[500,1000,2000,5000,10000]:[1000,2000,3000,5000,10000]).find(s=>Math.ceil(want/s)<=7)??20000;
 return {max:Math.ceil(want/step)*step,step};
}
/** `full` = full tanks in kg */
function dial(tok:string,n:Nation,met:boolean,old:boolean,full:number):Inst[]{
 const a=tok.trim().split(/\s+/),k=a[0]!,x=+a[1]!,y=+a[2]!,r=+a[3]!,o=a[4]?+a[4]:0,w=WORDS[n],side=/[LR]$/.test(k)?k.slice(-1):'',e=side==='R'?1:0,key=side?k.slice(0,-1):k;
 const tag=side?' '+(n==='ru'?(side==='L'?'Л':'П'):n==='ja'?(side==='L'?'左':'右'):n==='fr'||n==='it'?(side==='L'?(n==='fr'?'G':'S'):'D'):side):'';
 const g=(v:Read,min:number,max:number,step:number,c:Parameters<typeof gau>[8]={})=>gau(x,y,r,v,min,max,step,w[key as Dial]+tag,{e,...c});
 switch(key){
  case 'ias':case 'asi':return met?[g('ias',0,o||1000,(o||1000)>1000?200:100,{div:100,sub:(o||1000)>1000?4:2,from:0,sweep:336,unit:n==='ru'?'КМ/ЧАС ×100':'KM/H ×100',pow:.9})]:[{k:'asi',x,y,r,max:o||700,machWin:(o||0)>=700}];
  case 'kus':return [{k:'kus',x,y,r,max:o||2000}];
  case 'mach':{const m=o||1.2;return [g('mach',m>1.4?.4:.3,m,m>1.8?.4:m>1.2?.2:.1,{from:-150,sweep:300,nums:.18,sub:m>1.8?4:2})];}
  case 'alt':return met?[g('alt',0,10000,1000,{div:1000,sub:5,from:0,sweep:360,count:5,unit:n==='ru'?'КМ':'KM'})]:[{k:'alt',x,y,r,style:old?'3hand':'3hand'}];
  case 'att':return [{k:'adi',x,y,r}];case 'atr':return [{k:'adi',x,y,r,outside:true}];
  case 'dir':return [{k:'hsi',x,y,r}];case 'gyr':return [{k:'comp',x,y,r,label:w.gyr}];case 'adf':return [{k:'comp',x,y,r,label:w.adf,radio:true}];
  case 'vs':return met?[g('vs',-150,150,50,{rate:true,sub:5,unit:n==='ru'?'М/СЕК':'M/S'})]:[g('fpm',-6000,6000,1000,{rate:true,div:1000,sub:2})];
  case 'turn':case 'comb':return [{k:'turn',x,y,r}];case 'clk':return [{k:'clock',x,y,r}];
  case 'gm':return [{k:'gm',x,y,r,min:-4,max:10,limit:7.33}];case 'uap':return [{k:'uap',x,y,r,amax:25,gmax:8}];
  case 'aoa':return [{k:'aoa',x,y,r,max:o||30,mode:o?'deg':'units',on:o?12:18}];
  case 'rpm':{if(o<=200)return [g('rpm',0,110,10,{div:10,sub:2,from:-150,sweep:300,zones:[[65,98,G],[101,104,R]]})];
   // scale in thousands of turns: numbered every 1, 2 or 3 thousand so that every numeral is a whole number
   const top=o/1000,every=[1,2,3,5].find(k=>top%k===0&&top/k<=9)??top;
   return [gau(x,y,r,'rpm',0,110,110*every/top,w.rpm+tag,{div:110/top,sub:every===3?3:2,e,from:-150,sweep:300,nums:.16,unit:'×1000',zones:[[65,98,G],[101,104,R]]})];}
  case 'egt':return [g('egt',200,1000,100,{div:100,nums:.17,zones:[[300,700,G],[820,1000,R]]})];
  case 'fuel':{const {max:m,step}=fuelScale(met?full:full*2.20462,met,o);return [met?g('fuel',0,m,step,{div:m>4000?1000:100,from:-130,sweep:260,zones:[[0,m*.15,R]]}):g('fuelLb',0,m,step,{div:1000,from:-130,sweep:260,zones:[[0,m*.15,R]]})];}
  case 'oil':return [met?g('oil',0,8,2,{sub:4,zones:[[2,5,G]]}):g('psi',0,100,25,{zones:[[25,60,G]]})];
  case 'hyd':return [met?g('hyd',0,300,100,{sub:5,zones:[[190,230,G]]}):g('hydPsi',0,4000,1000,{div:1000,zones:[[2800,3200,G]]})];
  case 'ffl':return [met?g('ff',0,6000,2000,{div:1000}):g('pph',0,12000,3000,{div:1000})];
  case 'noz':return [g('noz',0,100,25)];
  case 'cab':return [met?g('cabin',0,12,3,{sub:3,unit:n==='ru'?'КМ':'KM'}):g('cabin',0,15,5,{unit:'FT ×3000'})];
  case 'oxy':return [met?g('fix',0,160,40,{fix:122,zones:[[0,30,R]]}):g('fix',0,500,100,{div:100,fix:390,zones:[[0,100,R]]})];
  case 'ralt':return [g('ralt',0,o||600,(o||600)/3,{div:100,sub:4,from:0,sweep:320,pow:.75})];
  case 'brk':return [g('fix',0,20,5,{fix:11})];case 'gas':return [g('fix',0,1,.25,{fix:.55})];
  case 'swp':return [g('sweep',20,60,10,{from:-150,sweep:210,col:'#ffd27a'})];case 'tri':return [g('oil',0,8,2,{zones:[[2,5,G]]})];
  case 'afn':return [{k:'turn',x,y,r}];
  case 'mfd':return [{k:'mfd',x,y,w:r,h:o,page:a[5] as Page,mono:a[6]==='-'?undefined:a[6],keys:a[5]==='chart'?'side':'none'}];
  case 'key':return [{k:'keypad',x,y,cols:r,rows:o,kw:+a[5]!,kh:+a[6]!,labels:'1234567890ABCDEFGHIJ'}];
  case 'htp':case 'vtp':return [{k:'vtape',x,y,w:r,h:o,v:a[5] as Read,step:+a[6]!,span:+a[7]!,label:a.slice(8).join(' ')}];
  case 'sub':return [{k:'sub',x,y,w:r,h:o}];
  case 'sw':return [sw(x,y,r,o)];case 'txt':return [plate(x,y,a.slice(3).join(' '),7)];
  case 'bnk':{const items=a.slice(6).join(' ').split('|').map(s=>{const [t,lit]=s.split('~');const c=t![0];return [t!.replace(/^[!?]/,''),c==='!'?'#ff5a45':c==='?'?'#ffc14a':'#8fe08a',(lit||undefined) as 'gear'|'ab'|'brk'|undefined] as [string,string,('gear'|'ab'|'brk')?];});return bank(x,y,r,o,+a[5]!,items);}
 }
 throw new Error('heritage dial '+tok);
}

export const HERITAGE_BASE:Record<string,string>={},HERITAGE_ENGINES:Record<string,{n:number;cls:string;dry:number;ab:number|null;fuel:number;g:number}>={};
export const HERITAGE_HUDS:Record<string,HudCfg|null>={},HERITAGE_STICK:Partial<Record<Stick,string[]>>={center:[],yoke:[]},HERITAGE_THROTTLE:Partial<Record<Throttle,string[]>>={single:[],twin:[],pedestal2:[]};
const cab:Cab={depth:.5,shell:0x171c21,glare:0x24292c,alloy:0x7d8790,console:'knobs',hood:'flat',rivets:false};
export const HERITAGE_SPECS:Spec[]=Object.entries(HERITAGE_ROWS).map(([id,[nation,name,base,engine,sight,outline,crest,panel,basis,src,look,stick]])=>{
 const n=nation as Nation,[en,cls,dry,ab,fuel,g]=engine.split(','),theme:Theme={grain:'crinkle',bezel:'#2b3033',face:'#0b0d0e',mark:'#ece9dc',needle:'#f6f2e2',ink:'#7cf08a',screen:'#06100d',label:'#e4e0cf',accent:'#ffb347',sky:['#1d5f9e','#6fb3dd'],ground:['#8a5a32','#3c291b'],...THEME[n],...Object.assign({},...look.split(' ').map(k=>LOOK[k]??{}))};
 HERITAGE_BASE[id]=base;HERITAGE_ENGINES[id]={n:+en!,cls:cls!,dry:+dry!,ab:ab?+ab:null,fuel:+fuel!,g:+g!};
 HERITAGE_HUDS[id]=!sight?null:sight==='hud'?{family:'euro',fovH:20,fovV:15,color:'#64ff8a',units:theme.units!,lang:'en',basis:name+'：平显布局近似'} as HudCfg
  :{family:'sight',fovH:16,fovV:12,color:sight==='ggs'?'#ffb070':'#ff8a52',units:theme.units!,sight:sight as Sight,depress:2,basis:name+'：瞄准具（固定环）'} as HudCfg;
 HERITAGE_STICK[stick as Stick]!.push(id);HERITAGE_THROTTLE[stick==='yoke'?'pedestal2':+en!>1?'twin':'single']!.push(id);
 const met=theme.units==='met',inst=panel?panel.split('; ').flatMap(t=>dial(t,n,met,true,+fuel!)):[],line=crest?pts(crest):[];
 return {id,name,theme,cab,basis,fid:/推断/.test(basis)?'inferred':'partial',src:src.split('; '),plates:[],inst,
  shape:panel?{outline:[pts(outline)],crest:{line,over:56,mid:line.length>5?76:60,thick:18}}:undefined} as Spec;
});
// the later E.28/39 shares the first one's cockpit; the flight data is looked up under its own id
HERITAGE_BASE.e2839late=HERITAGE_BASE.e2839!;HERITAGE_ENGINES.e2839late=HERITAGE_ENGINES.e2839!;HERITAGE_HUDS.e2839late=HERITAGE_HUDS.e2839!;
