import {Panel} from './panel';
import type {Palette} from './workshop';

// The art values here have no units. They are fixed on purpose.
function tomcat(a:Panel){
  a.slab(7,6,239,276);a.slab(254,6,356,276);a.slab(618,6,239,276);
  a.badge(68,13,116,'F-14D','NO. 014    •    DECK');
  a.dial(70,86,46,'LIGHT',.27,'drum',true);
  a.dial(182,86,46,'COUNT',.22,'roller',true);
  a.dial(70,191,46,'HOURS',1.86,'time',true);
  a.dial(182,191,46,'TONE',.62,'split',true);
  a.rack(48,246,157,'CABIN',7,37);
  for(const x of [26,226])a.knob(x,256,10,-.72);
  a.screen(298,16,268,150,'ocean','SEA GLASS');
  for(const x of [277,587]){
    a.vent(x-12,25,24,48,8);a.knob(x,97,11,.85,'DIM',true);
    a.knob(x,139,11,-.43,'GLOW');
  }
  a.dial(326,222,46,'INDEX',.52,'wheel');
  a.dial(432,222,47,'CLOUD',.13,'sky');
  a.dial(538,222,46,'BAND',.42,'drum');
  a.rack(650,16,175,'PANEL LIGHTS',8,83,'#f6bb67');
  for(let i=0;i<2;i++){
    const x=680+i*111;
    a.dial(x,103,48,i?'SHADE':'TINT',i?.59:.46,'split',true);
    a.strips(x-46,164,92,58,i?'BLUE':'GREEN',4);
    a.knob(x-24,248,13,.55,i?'HALO':'BIAS',!i);
    a.knob(x+24,248,13,-.49,i?'FADE':'LAMP');
  }
}
function flanker(a:Panel){
  for(const x of [105,436])a.slab(x,10,323,208,6);
  a.screen(112,17,309,194,'alpine','СЕВЕР');
  a.screen(443,17,309,194,'prism','СПЕКТР');
  for(const x of [24,767]){
    a.slab(x,49,73,231,6);
    a.rack(x+8,61,57,'СВЕТ',3,5);
    a.knob(x+36.5,115,18,.76,'ТОН',x===24);
    a.vent(x+11,150,51,31);
    a.knob(x+36.5,214,17,-1.25,'ФОН');
    a.rack(x+8,245,57,'ТЕНЬ',3,2,'#fcb252');
  }
  a.slab(105,222,654,59,5);
  a.badge(120,240,87,'СУ-35С','СЕРИЯ  035');
  a.rack(221,239,104,'КАБИНА',5,18);
  a.dial(366,251,25,'ЧАСЫ',2.4,'time');
  a.dial(432,251,25,'НЕБО',-.13,'sky');
  a.dial(498,251,25,'СВЕТ',.58,'scale');
  a.rack(539,239,104,'ЦВЕТ',5,9);
  a.vent(658,237,84,27);
}
function harrier(a:Panel){
  a.slab(7,7,189,274);
  a.slab(204,7,548,274);
  a.slab(760,7,97,274);
  a.badge(44,15,115,'AV-8B','NO. 008    •    COAST');
  for(const i of [0,1]){
    a.dial(58+i*87,83,38,i?'TIME':'HUE',i?1.48:.41,i?'time':'scale',true);
    a.dial(58+i*87,170,38,i?'DAY':'TINT',i?.58:.68,i?'roller':'split',true);
  }
  a.strips(20,219,163,50,'AMBIENT',8);
  a.screen(215,48,194,177,'dawn','FIRST LIGHT');
  a.screen(547,48,194,177,'sound','HARMONY');
  for(const x of [312,644]){
    a.rack(x-64,15,128,'WINDOW',6,21);
    a.knob(x-73,249,12,-1.5,'HUE',true);
    a.knob(x+73,249,12,.68,'LUX');
    a.vent(x-45,238,90,27);
  }
  a.dial(478,81,58,'SKY',.26,'sky',true);
  a.dial(478,207,57,'CYCLE',-.29,'wheel',true);
  a.vent(773,22,71,32);
  a.knob(808,88,19,-.87,'WARM');
  a.rack(772,129,73,'CABIN',4,10,'#ffb356');
  a.knob(808,187,19,.97,'COOL',true);
  a.vent(773,228,71,36,6);
}
function night(a:Panel){
  for(const x of [8,560]){
    a.slab(x,8,296,272,12);
    a.vent(x+20,20,56,25);a.vent(x+220,20,56,25);
    a.rack(x+89,20,118,'SOFT LIGHT',6,x===8?34:18,'#ffad57');
    a.screen(x+40,55,216,140,x===8?'sound':'stars',x===8?'TIMBRE':'TWILIGHT');
    for(const u of [x+21,x+275]){
      a.knob(u,99,11,.4,'DIM');a.knob(u,156,11,-.59,'RIM');
    }
    a.dial(x+64,235,32,x===8?'HOURS':'GLOW',x===8?1.21:.43,x===8?'time':'split',true);
    a.dial(x+232,235,32,x===8?'HUE':'LEVEL',x===8?.71:.35,'scale',true);
    a.strips(x+109,207,78,55,'AMBER',4);
  }
  a.slab(312,8,240,272,9);
  a.screen(322,20,220,174,'dusk','NOCTURNE');
  a.badge(378,211,108,'F-117A','NO. 117   •   NIGHT');
  a.vent(378,240,108,23,4);
  a.knob(346,232,17,-.87,'FADE',true);a.knob(518,232,17,.64,'LIGHT');
}
function fulcrum(a:Panel){
  a.slab(8,9,108,271);a.slab(124,9,596,271,5);a.slab(728,9,128,271);
  a.badge(18,23,88,'МИГ-29','СЕРИЯ  029');
  a.dial(62,101,41,'ТЕНЬ',.63,'split',true);
  a.vent(26,155,72,30);
  a.knob(62,215,17,.69,'ФОН',true);
  a.rack(26,246,72,'ТОН',4,6);
  for(const j of [0,1]){
    const x=184+j*109;
    a.dial(x,75,48,j?'СВЕТ':'ЦВЕТ',j?.64:.29,j?'drum':'scale',true);
    a.dial(x,186,48,j?'ВРЕМЯ':'ПОЛЕ',j?1.8:.72,j?'time':'split',true);
  }
  a.vent(143,243,190,24,4);
  a.dial(418,85,64,'НЕБО',-.32,'sky',true);
  a.dial(418,213,53,'КРУГ',.47,'wheel',true);
  a.strips(497,25,58,123,'ПАРА',2);
  a.dial(634,86,64,'ЛУНА',1.78,'lunar',true);
  a.dial(544,211,47,'СВЕТ',.33,'drum',true);
  a.dial(650,211,47,'ТОН',.51,'split',true);
  a.rack(744,24,96,'КАБИНА',5,9);
  a.dial(792,112,49,'ОКНО',.43,'scale',true);
  a.knob(765,193,15,.91,'СВЕТ');
  a.knob(819,193,15,-1.21,'ТЕНЬ',true);
  a.vent(746,228,92,36,6);
}

const samples=new Map<string,[Palette,(art:Panel)=>void]>([
  ['f14d',[{top:'#697276',base:'#333d42',ink:'#f9f4db',accent:'#ebb66b',light:'#8aeab3',language:'en'},tomcat]],
  ['su35',[{top:'#4a5056',base:'#1f252a',ink:'#eef2ed',accent:'#ffc475',light:'#78e7fb',language:'ru'},flanker]],
  ['av8b',[{top:'#64716c',base:'#333e3f',ink:'#f0efdb',accent:'#ffa948',light:'#a5f0a2',language:'en'},harrier]],
  ['f117',[{top:'#373638',base:'#1a191b',ink:'#eee2c7',accent:'#ff8d47',light:'#ffbc67',language:'en'},night]],
  ['mig29',[{top:'#61a69c',base:'#2b6f69',ink:'#fcf6dd',accent:'#ff9965',light:'#9feeab',language:'ru'},fulcrum]],
]);

/** Preview content only. Unsupported types allocate nothing. The host owns the seat and fold. */
export function createE5Panel(id:string,make:()=>HTMLCanvasElement,detail:0|1=0){
  const sample=samples.get(id);
  if(!sample)return;
  const [palette,compose]=sample;
  const art=new Panel(id,palette,make(),detail===1);
  compose(art);
  return art.finish();
}
