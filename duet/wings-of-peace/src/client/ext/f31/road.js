import {both,pi,cos,sin,black,tire,hub,silver,brass,bone,red,wood,ply,pane,tint} from './geometry.js';
import {bales} from './cargo.js';
import {wheels,fenders,lamps,grille,bed,chassis,bumper,stack,windows,windshield,cabin,bonnet} from './trim.js';

// A sagged, open-ended canvas hood. The rear opening shows the hay and tailgate.
function tarp(g){
 const canvas=0xb7a578,edge=0x786842;
 const rings=[];
 const segments=g.count(6,2,1),steps=g.count(14,8,4);
 for(let j=0;j<=4*segments;j++){
  const z=-3.05+2.97*j/(4*segments),k=sin(pi*(j%segments)/segments);
  const profile=[[-1.076,1.692+.046*k,z]];
  for(let i=0;i<=steps;i++){
   const t=pi*(1-i/steps);
   profile.push([(1.079-.034*k)*cos(t),2.125+(.656-.075*k)*sin(t)-k*.025,z]);
  }
  profile.push([1.076,1.692+.046*k,z]);
  rings.push(profile);
  if(g.mid&&j%segments===0){
   for(let i=1;i<profile.length;i++)g.rod(profile[i-1],profile[i],.022,edge,5);
   for(const s of both){
    g.box(1.074*s,1.73,z,.059,.196,.052,edge);
    if(g.near){
     g.disc(0,1.11*s,1.71,z,.039,.03,brass,8);
     for(const d of both)if(j+d>=0&&j+d<=4*segments)
      g.rod([s*1.112,1.713,z],[s*1.116,1.32,z+d*.37],.014,bone,5);
    }
   }
  }
 }
 for(let j=1;j<rings.length;j++)for(let i=1;i<rings[j].length;i++){
  const a=rings[j-1][i-1],b=rings[j-1][i],c=rings[j][i],d=rings[j][i-1];
  g.quad(d,c,b,a,canvas,3);g.quad(a,b,c,d,edge,3);
 }
 g.cap(rings.at(-1),canvas,true,3);
}
export function hayrick(g){
 const green=0x59735e,wing=0x31483b;
 chassis(g,0,5.93);bed(g,-1.55,2.155,3.07,1.18,wood);
 wheels(g,.925,2.078,.534,.315,green);wheels(g,.89,-1.98,.534,.414,green);
 fenders(g,.936,2.078,.534,.49,wing);cabin(g,.629,1.32,1.941,green,wing);
 bonnet(g,1.275,2.831,1.651,1.267,green);
 bumper(g,2.941,.619,2.188,hub);lamps(g,.763,1.315,2.54,.131);
 for(const s of both){
  g.box(s*.717,1.17,2.509,.168,.25,.107,wing,.036);
  for(let i=0;i<3;i++)g.box(1.038*s,1.27+i*.179,-1.553,.086,.159,3.02,i===1?0x94643d:0xad7f4c);
  if(g.mid){
   for(let j=0;j<5;j++)g.box(s*1.09,1.436,-3.05+j*.7425,.059,.7,.066,green);
   g.box(s*.91,.99,-1.95,.424,.097,1.284,black);
   g.box(s*.911,.682,-2.573,.429,.736,.075,tire);
   if(g.near){
    for(let j=0;j<5;j++)for(const y of [1.27,1.623])g.disc(0,s*1.124,y,-3.05+j*.7425,.019,.022,brass,6);
    g.box(s*.657,1.345,-3.137,.064,.277,.043,hub);
    g.box(s*.657,1.244,-3.162,.152,.036,.031,silver);
   }
  }
 }
 for(let i=0;i<2;i++)g.box(0,1.26+i*.168,-3.071,2.08,.154,.108,wood);
 if(g.near)g.part(bales,0,1.195,-2.086,1,.804,1.12,1.14);
 else g.box(0,1.704,-2.08,1.79,1.044,1.744,0xc7a259,.123);
 tarp(g);lamps(g,.86,.98,-3.095,.083,true);
}

// Oval rolled-metal dairy body with collars, top hatches and a short forward cab.
function oval(g,z,ey,s=1){
 const row=[];const n=g.count(36,20,10);
 for(let i=0;i<n;i++){const a=2*pi*i/n;row.push([1.078*s*cos(a),ey+.84*s*sin(a),z])}
 return row;
}
export function milk(g){
 const enamel=0x933730,ivory=0xf1e1b6;
 chassis(g,.025,5.744,.684,.695);
 cabin(g,1.981,1.687,2.146,enamel,ivory,.669,2.495,false);
 for(const z of [1.937,-1.508,-2.503])wheels(g,.955,z,.456,.309,enamel,true);
 fenders(g,.982,1.937,.456,.45,ivory,.456,1.228);
 bed(g,-.981,2.224,3.963,1.146,enamel);
 grille(g,1.298,2.861,1.116,.658,silver,false);
 bumper(g,2.94,.564,2.278);lamps(g,.827,1.231,2.884,.136);
 const h=1.98;
 g.loft([[-2.99,.52],[-2.918,.86],[-2.744,1],[.723,1],[.891,.87],[.95,.54]].map(([z,k])=>oval(g,z,h,k)),ivory,true,0);
 for(const z of [-2.68,-1.591,-.42,.668]){
  g.loft([oval(g,z-.049,h,1.014),oval(g,z+.049,h,1.014)],silver,false,1);
 }
 for(const s of both){
  g.box(s*1.084,h,-1.011,.021,.19,3.554,enamel);
  g.box(s*1.057,h-.211,-1.011,.032,.051,3.534,brass);
  if(g.mid){
   g.disc(0,s*1.105,h,-1.006,.379,.069,enamel,24);
   g.disc(0,s*1.145,h,-1.006,.32,.02,bone,24);
   g.box(s*1.158,h-.048,-1.006,.024,.274,.2,enamel,.011);
   g.box(s*1.158,h+.136,-1.006,.024,.124,.113,enamel);
   g.box(s*1.158,h+.199,-1.006,.03,.041,.146,enamel);
   g.box(.975*s,.927,-2.004,.43,.064,2.11,hub);
   g.box(.972*s,.61,.081,.316,.413,1.451,enamel,.067);
   g.box(1.135*s,.632,.081,.045,.081,1.34,ivory);
  }
 }
 for(const z of [-1.928,-.128]){
  g.disc(1,0,2.821,z,.332,.151,hub,16);
  g.disc(1,0,2.914,z,.371,.075,silver,16);
  if(g.near){
   g.box(0,2.973,z,.164,.052,.087,hub);
   for(let i=0;i<8;i++)g.disc(1,.29*cos(i*pi/4),2.957,z+.29*sin(i*pi/4),.021,.025,brass,6);
  }
 }
 if(g.mid){
  for(const s of both)for(const y of [1.21,2.73])g.box(s*.233,y,-2.947,.059,.047,.277,hub);
  for(const s of both)g.rod([s*.233,1,-3.079],[s*.233,2.796,-3.046],.031,hub,7);
  for(let j=0;j<7;j++)g.box(0,1.143+j*.257,-3.078+j*.0045,.5,.047,.055,silver);
 }
 lamps(g,.863,.902,-2.984,.09,true);
}

// Wooden station wagon. Timber stiles and luggage crossbars replace a metal van silhouette.
export function estate(g){
 const c=0x284d53,oak=0xce9151;
 chassis(g,-.012,4.618,.67,.46);
 for(const z of [1.467,-1.551]){
  wheels(g,.792,z,.408,.224,c,true);fenders(g,.795,z,.408,.42,c);
 }
 g.body([[-2.33,.948,1.676,.648,.127],[-2.212,.944,1.79,.709,.14],[.629,.949,1.803,.732,.152],[.911,.926,1.62,.67,.14]],wood);
 g.body([[-2.285,1.49,1.474,.613,.123],[-2.096,1.53,1.671,.74,.138],[.584,1.53,1.67,.742,.142],[.779,1.473,1.562,.677,.091]],c);
 g.box(0,1.923,-.766,1.82,.133,3.182,c,.064,3);
 g.box(0,2.002,-.766,1.537,.074,2.996,c,.035);
 windshield(g,1.564,.777,1.505,.559,oak);
 g.box(0,1.564,-2.298,1.321,.536,.049,pane,.09);
 bonnet(g,.731,2.266,1.319,1.217,c);
 for(const s of both){
  for(let i=0;i<3;i++){
   const z=-1.728+i*.931;
   windows(g,s,.84,1.547,z,.61,.97,oak);
   g.box(s*.906,.983,z,.056,.497,.945,oak);
   g.box(s*.932,.983,z,.028,.388,.819,i===1?0x945632:0x82432b);
   if(g.near){
    g.box(s*.951,1.114,z-.283,.028,.034,.161,silver);
    for(const side of both)for(const y of [.786,1.167])g.disc(0,s*.957,y,z+side*.436,.014,.018,brass,6);
    for(let j=0;j<3;j++)g.box(s*.95,.857+.082*j,z,.014,.009,.79,0xa66b45);
   }
  }
  g.box(s*.894,1.264,-.745,.098,.067,2.97,ply);
  g.box(s*.862,.547,-.01,.21,.08,2.014,black);
  g.box(s*.709,.991,1.973,.219,.227,.277,c,.076);
  g.box(s*.629,2.142,-1.047,.053,.072,1.908,hub);
 }
 bumper(g,2.361,.473,1.973);bumper(g,-2.398,.473,1.971);
 lamps(g,.723,1.045,2.106,.12);lamps(g,.726,.881,-2.328,.073,true);
 for(let i=0;i<4;i++)g.box(0,2.071,-1.918+i*.575,1.311,.063,.072,hub);
 for(const [x,z,w,d,col] of [[-.19,-1.488,.741,.585,0x91432e],[.344,-.721,.471,.838,0xaa723b],[-.265,-.674,.591,.756,0x958261]]){
  g.box(x,2.267,z,w,.323,d,col,.063);
  if(g.mid)for(const s of both)g.box(x+s*w*.273,2.267,z,.047,.336,d+.02,0x44342b);
 }
 if(g.mid){
  g.disc(2,0,1.015,-2.419,.38,.174,tire);
  g.disc(2,0,1.015,-2.518,.24,.047,bone);
  g.disc(2,0,1.015,-2.546,.186,.045,c);
 }
}

// Mobile bakery, parked with a striped side awning and loaves on the display ledge.
export function bakery(g){
 const c=0x28706c,top=0xdac29b,cream=0xffebbf;
 chassis(g,.024,5.09);bed(g,-.781,2.104,3.688,1.119,c);
 wheels(g,.868,1.788,.479,.32,c);wheels(g,.88,-1.792,.479,.316,c);
  fenders(g,.928,-1.792,.479,.39,c,.479,1.064);
 cabin(g,1.768,1.341,1.936,c,top,.73,2.318,false);
 grille(g,1.217,2.481,1.05,.553,brass);lamps(g,.743,1.221,2.483,.119);
 fenders(g,.866,1.788,.48,.486,top,.48,1.109);
 bumper(g,2.546,.601,2.044,hub);
 g.box(0,1.847,-.789,2.049,1.607,3.641,cream,.112);
 g.box(0,1.286,-.789,2.088,.566,3.664,c,.063);
 g.box(0,2.683,-.792,2.201,.27,3.774,c,.12,4);
 g.box(0,2.833,-.792,1.949,.112,3.691,top,.048);
 if(g.mid){
  g.box(0,2.916,-.256,.97,.119,1.137,c,.056);
  g.box(0,2.975,-.256,.853,.043,1.056,hub,.017);
  if(g.near)for(let j=0;j<7;j++)g.box(0,3.011,-.676+j*.143,.818,.036,.049,top,.017);
  for(const z of [-2.385,-1.617,.731])g.box(0,2.893,z,1.804,.027,.035,brass);
 }
 stack(g,-.643,2.848,-1.979,.62);g.disc(1,-.643,3.477,-1.979,.165,.077,hub,12);
 for(const s of both){
  g.box(s*1.057,1.482,-.782,.045,.057,3.683,brass);
  if(g.mid)for(let j=0;j<8;j++)g.box(s*1.027,2.009,-2.481+j*.481,.045,1.021,.032,top);
 }
 g.box(1.062,2.013,-.72,.056,.921,2.832,wood);
 g.box(1.099,2.009,-.72,.026,.799,2.697,0x403228);
 g.box(1.279,1.61,-.718,.608,.109,2.997,ply,.02);
 if(g.near){
  g.box(1.591,1.61,-.718,.026,.056,2.993,brass);
  for(let j=0;j<7;j++)g.box(1.053,1.263,-1.966+j*.414,.053,.276,.326,0x215750);
  for(const z of [-2.206,.753])g.box(1.136,2.08,z,.148,.917,.069,brass);
 }
 g.box(1.202,1.978,-.716,.299,.053,2.676,ply);
 for(let i=0;i<11;i++){
  const z=-2.041+i*.264,colour=i%2===0?red:cream;
  g.rod([1.014,2.599,z],[1.966,2.351,z],.1319,colour,4,.032);
  g.box(1.957,2.294,z,.082,.171,.264,colour,.022);
 }
 for(const s of both){
  g.rod([1.081,1.582,-.723+s*1.377],[1.931,2.335,-.723+s*1.377],.026,hub,6);
  g.box(s*.454,1.892,-2.63,.84,1.378,.064,wood);
  g.box(s*.453,1.912,-2.664,.731,1.241,.02,top);
  g.box(s*.456,2.176,-2.68,.632,.456,.033,pane,.036);
 }
 lamps(g,.885,1.079,-2.658,.087,true);
 if(!g.mid)return;
 for(const y of [1.771,2.109])for(let j=0;j<7;j++){
  const z=-1.812+.358*j,x=y<2?1.318:1.2;
  g.box(x,y,z,.318,.194,.29,(j%2===0?0xce883d:0xe1a04d),.087,3);
  if(g.near)for(const k of [-1,0,1])
   g.rod([x-.073,y+.096,z+k*.062-.022],[x+.071,y+.096,z+k*.062+.022],.012,bone,4);
 }
 for(let j=0;j<3;j++)g.box(-1.049,2.004,-1.71+j*.942,.062,.673,.695,pane);
 for(const z of [-2.192,.764])g.rod([1.086,1.319,z],[1.551,1.561,z],.021,black,6);
}
