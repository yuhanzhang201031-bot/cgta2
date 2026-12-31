import {Studio} from './studio';

export function flanker(a:Studio){
  a.slab(7,8,105,272);a.slab(121,8,736,272,6);
  a.badge(18,20,84,'СУ-27С','СЕРИЯ   027');
  a.knob(59,77,19,.83,'СВЕТ',true);
  a.rolls(26,118,67,106,'ДАТА',3);
  a.rack(20,241,79,'ТОН',4,5);
  for(let i=0;i<2;i++){
    const X=182+i*97;
    a.dial(X,77,43,i?'ДЕНЬ':'ЧАСЫ',i?.39:1.59,i?'roller':'time',true);
    a.dial(X,186,43,i?'ТОН':'ФОН',i?.72:.37,i?'split':'scale',true);
  }
  a.vent(144,242,169,23,4);
  a.dial(402,88,65,'НЕБО',.2,'sky',true);
  a.dial(402,213,48,'КРУГ',-.24,'wheel',true);
  a.window(488,22,186,132,'tide','ВОЛНА',2);
  a.dial(530,211,42,'СВЕТ',.48,'drum',true);
  a.dial(630,211,42,'ЛУНА',2.02,'lunar',true);
  a.dial(731,65,39,'ТЕНЬ',.58,'scale');
  a.knob(807,64,17,-.69,'ОКНО');
  a.keys(693,121,142,'КАБИНА',6);
  a.rolls(696,169,90,92,'ДНИ',1);
  a.knob(816,190,14,.59,'ТОН',true);a.knob(816,238,14,-.51,'ФОН');
}
export function felon(a:Studio){
  a.slab(7,8,363,272,9);a.slab(375,8,114,272,5);a.slab(494,8,363,272,9);
  for(const x of [7,494]){
    const L=x<20;
    a.window(x+15,22,333,179,L?'aurora':'lattice',L?'ПОЛЯРНАЯ НОЧЬ':'ОТТЕНКИ',L?7:3);
    a.knob(x+42,236,15,L?.83:-.72,L?'СВЕТ':'ТЕНЬ',L);
    a.vent(x+79,221,61,30);
    a.keys(x+159,218,118,L?'ФОН':'ЛАМПЫ',6);
    a.knob(x+313,236,15,-.65,'ТОН',!L);
  }
  a.badge(390,19,84,'СУ-57','СЕРИЯ  057');
  a.dial(432,90,40,'НЕБО',-.16,'sky');
  a.dial(432,182,39,'ДЕНЬ',.87,'roller');
  a.rack(390,237,84,'КАБИНА',4,9);
}
export function rafale(a:Studio){
  a.slab(7,9,315,270,10);a.slab(330,9,272,270,8);a.slab(610,9,247,270,10);
  a.knob(47,62,18,.67,'ÉCLAT',true);a.knob(47,128,18,-.56,'NUIT');
  a.vent(26,168,43,48,8);
  a.window(85,45,220,174,'hours','HEURE',4);
  a.rack(91,233,157,'CABINE',7,15);
  a.knob(280,242,13,.78,'TON');
  a.vent(89,19,211,18,3);
  a.window(343,22,246,140,'copper','AUBE',5);
  a.dial(384,217,41,'JOUR',.63,'roller',true);
  a.dial(548,217,41,'CIEL',.15,'sky',true);
  a.knob(466,197,15,-.66,'TEINTE',true);
  a.badge(430,238,72,'RAFALE M','SÉRIE   04');
  a.vent(631,20,204,18,3);
  a.window(622,45,221,174,'pulse','ÉCHO',7);
  a.keys(643,231,175,'LUMIÈRE',7);
}
export function gripen(a:Studio){
  a.slab(8,8,332,272,6);a.slab(348,8,168,272,4);a.slab(524,8,332,272,6);
  for(const x of [8,524]){
    const L=x===8;
    a.window(x+(L?100:14),30,218,193,L?'lanterns':'glass',L?'FÄRG':'GLÖD',L?2:7);
    a.rack(x+(L?118:33),236,174,L?'LJUS':'SKEN',8,L?41:147);
    const X=x+(L?54:279);
    a.dial(X,64,32,L?'TID':'DAG',L?1.58:.48,L?'time':'roller',true);
    a.knob(X,132,16,-.41,'TON',L);
    a.vent(X-28,169,56,30);
    a.knob(X,232,15,.73,'LJUS');
  }
  a.badge(374,20,116,'GRIPEN','NR  039');
  a.window(357,50,150,157,'aurora','NORRSKEN',8);
  a.keys(366,224,132,'HYTT',6);
}
