import {Studio} from './studio';

// All positions use the host's 864 × 288 art space. No readings or events.
export function f22(a:Studio){
  for(const x of [8,538]){
    const left=x===8;
    a.slab(x,8,318,272,8);
    a.rolls(x+(left?14:243),56,60,148,left?'HOURS':'DAYS',left?6:1);
    a.window(x+(left?82:14),54,222,168,left?'glass':'pulse',left?'HALO':'ECHO',left?4:8);
    a.rack(x+92,18,134,left?'LIGHT':'COLOR',6,left?22:41);
    a.keys(x+84,231,150,left?'SHADE':'GLOW',6);
    for(const X of [x+46,x+272])a.knob(X,242,14,left?-.63:.8,'',left===(X===x+46));
  }
  a.slab(334,8,196,272,5);
  a.badge(371,17,122,'F-22','NORTH   022');
  a.window(344,45,176,167,'frost','ICE CAP',3);
  a.dial(432,246,26,'TIME',1.21,'time');
  a.vent(349,227,44,34);a.vent(471,227,44,34);
}
export function f35a(a:Studio){
  a.slab(9,8,846,198,9);
  a.window(23,17,818,180,'coast','PACIFIC',10);
  a.slab(9,211,846,69,5);
  a.knob(44,242,17,-.97,'LIGHT',true);
  a.keys(83,228,151,'AMBIENT',7);
  a.vent(249,225,67,39,7);
  a.dial(359,245,27,'HUE',.65,'split');
  a.badge(397,235,97,'F-35A','GLASS   035');
  a.dial(532,245,27,'DAY',.2,'roller');
  a.vent(575,225,67,39,7);
  a.rack(662,233,117,'FROST',5,10);
  a.knob(817,242,17,.71,'FADE');
}
export function hornet(a:Studio){
  for(const x of [7,540]){
    const L=x===7;
    a.slab(x,8,317,272,5);
    a.window(x+(L?19:87),22,211,176,L?'tide':'lanterns',L?'TIDE':'PALETTE',L?5:3);
    const X=x+(L?271:46);
    a.dial(X,57,28,L?'TIME':'TONE',L?.31:.62,L?'time':'scale',true);
    a.vent(X-24,100,48,35);
    a.knob(X,163,16,.87,L?'LIGHT':'HUE',L);
    a.knob(x+43,235,15,-.51,'FADE');
    a.rack(x+84,223,148,L?'SEA GLASS':'MOONLIGHT',7,L?54:65);
    a.knob(x+270,235,15,.6,'GLOW',!L);
  }
  a.slab(332,8,200,272);
  a.badge(375,17,114,'F/A-18E','BAY   018');
  a.keys(351,45,162,'CABIN',7);
  a.window(344,89,176,128,'coast','SHORE',8);
  a.rack(356,236,152,'LIGHT',7,42);
}
export function phantom(a:Studio){
  a.slab(7,8,305,272,6);a.slab(320,8,440,272,5);a.slab(768,8,89,272);
  a.badge(96,16,126,'F-4E','NO.  004');
  for(const j of [0,1]){
    const X=72+j*99;
    a.dial(X,93,44,j?'DAY':'LIGHT',j?.44:.61,j?'roller':'split',true);
    a.dial(X,194,44,j?'MOON':'TIME',j?1.13:.34,j?'lunar':'time',true);
  }
  a.rolls(228,49,68,131,'MONTH',7);
  a.knob(262,208,16,-1.24,'SHADE',true);
  a.vent(32,248,254,19,3);
  a.window(335,22,182,113,'tide','BAY',6);
  a.dial(587,80,54,'CLOUD',-.18,'sky',true);
  a.dial(697,79,45,'LIGHT',.72,'drum',true);
  for(const j of [0,1,2,3])a.dial(385+j*103,201,45,['PHASE','HOUR','TINT','DAY'][j],
    [.62,1.2,.32,-.19][j],(['scale','time','split','wheel'] as const)[j],true);
  a.vent(341,256,396,12,2);
  a.knob(812,48,18,.62,'GLOW');
  a.rack(779,88,67,'LIGHT',3,5);
  a.rolls(779,126,66,90,'DAY',4);
  a.knob(812,243,13,-.8,'RIM',true);
}
