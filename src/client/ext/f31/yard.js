import {both,pi,cos,sin,black,tire,hub,silver,brass,bone,red,wood,ply,pane,tint} from './geometry.js';
import {wood as logs,reel} from './cargo.js';
import {wheels,fenders,lamps,grille,bed,chassis,bumper,stack,seat,canopy,windows,windshield} from './trim.js';

export function crawler(g){
 const c=0xda9534,d=0x985027;
 chassis(g,-.255,3.227,.759,.674);
 for(const s of both){
  const x=s*.926,shoe=0x3d403c;
  g.cheek(x,.449,[[.031,-1.516],[.284,-1.889],[.787,-1.874],[1.028,-1.56],[1.028,1.125],[.752,1.413],[.284,1.425],[.031,1.104]],tire);
  g.box(x,1.092,-.23,.56,.133,3.235,c,.048);
  const n=g.count(22,12,4);
  for(const b of both)for(let j=0;j<n;j++){
   g.box(x,b>0?1.027:.047,-1.568+(j+.5)*2.712/n,.556,.094,2.59/n,shoe);
   if(g.near&&b<0)g.box(x+.283*s,.068,-1.568+(j+.5)*2.712/n,.033,.091,.036,hub);
  }
  for(const z of [-1.409,.943]){
   g.disc(0,s*1.183,.551,z,.426,.174,d,g.count(24,14,8));
   if(!g.mid)continue;
   g.disc(0,s*1.284,.551,z,.359,.079,c,18);
   g.disc(0,s*1.331,.551,z,.126,.071,hub,12);
   if(g.near)for(let i=0;i<8;i++)
    g.disc(0,s*1.333,.551+.25*sin(i*pi/4),z+.25*cos(i*pi/4),.058,.04,d,8);
  }
  if(g.mid){
   for(let i=0;i<4;i++){
    const z=-.916+i*.449;
    g.disc(0,s*1.177,.351,z,.214,.093,hub,12);g.disc(0,s*1.24,.351,z,.148,.065,c,10);
   }
   g.box(1.194*s,.765,-.203,.123,.211,1.806,d,.035);
  }
  g.rod([s*1.334,.445,-.703],[s*1.342,.496,1.891],.069,c,4,.097);
  g.rod([s*1.081,1.103,.571],[s*1.344,.487,1.898],.056,hub,6);
 }
 g.box(0,1.303,.454,1.289,.988,1.952,c,.139);
 g.box(0,1.811,.454,1.352,.133,1.974,0xecac4d,.064);
 grille(g,1.396,1.437,.991,.799,d);
 lamps(g,.537,1.779,1.545,.111);
 g.box(0,1.21,-1.567,1.554,.613,.47,c,.08);
 seat(g,0,1.333,-1.12);canopy(g,0,2.472,-1.103,1.811,1.602,bone,1.04);
 stack(g,-.418,1.847,.631,.873);
 g.disc(1,.372,1.946,.641,.144,.275,hub,12);
 if(g.mid)for(const s of both){
  for(let j=0;j<9;j++)g.box(s*.646,1.478,j*.108+.094,.023,.435,.045,0x67432b);
  g.box(s*.653,1.288,-1.079,.167,.29,.841,c,.041);
  g.rod([s*.283,1.196,-.686],[s*.283,1.789,-.827],.023,hub,6);
 }
 // A rolled scoop, with alternating edges so it reads clearly from the rear too.
 const rows=g.count(9,4,2);
 for(let j=0;j<rows;j++){
  const p=(k,o)=>[.118+1.155*k/rows,2.16+.861*(k/rows-.55)**2+o];
  g.cheek(0,3.074,[p(j,-.12),p(j+1,-.12),p(j+1,0),p(j,0)],c);
 }
 g.box(0,.137,2.394,3.133,.129,.222,hub,.022);
 if(g.near){
  g.box(0,.095,2.501,3.122,.032,.038,silver);
  for(const s of both){
   g.box(.565*s,1.258,-1.814,.141,.115,.034,red,.044);
   g.box(.64*s,1.265,-1.565,.058,.603,.521,d);
   for(let k=0;k<7;k++)g.box(.769*s,1.239,-1.724+k*.041,.058,.023,.019,bone);
   for(let j=0;j<7;j++)g.disc(0,1.266*s,.766,-.891+j*.226,.031,.063,hub,8);
  }
 }
 g.box(0,1.286,2.295,3.142,.103,.134,d,.02);
 if(g.near)for(let i=-7;i<=7;i++)g.disc(2,i*.199,.141,2.511,.023,.023,silver,6);
}

export function tipper(g){
 const c=0xbf502e,ochre=0xe89436;
 chassis(g,-.128,2.921,.569,.546);
 wheels(g,.633,-1.118,.353,.229,ochre);wheels(g,.813,.74,.518,.368,ochre);
 g.box(0,.919,-1.201,1.321,.691,.628,c,.101);
 g.box(0,1.299,-1.204,1.363,.108,.674,ochre,.046);
 g.box(0,.739,-.576,1.246,.144,.739,hub);
 g.box(-.324,1.041,-.693,.547,.414,.456,c,.063);
 seat(g,.28,.995,-.837);
 stack(g,-.434,1.223,-1.13,.56);
 for(const s of both){
  g.box(s*.679,.789,-.948,.275,.089,1.173,c,.021);
  g.rod([s*.671,.51,.031],[s*.628,1.137,.755],.08,ochre,4,.111);
 }
 // Four-sided flared steel skip. An inset ochre lip frames the dark rubble.
 const contours=[
  [[-.617,.817,.257],[-.617,.798,1.103],[.617,.798,1.103],[.617,.817,.257]],
  [[-.956,1.678,-.156],[-.956,1.441,1.786],[.956,1.441,1.786],[.956,1.678,-.156]],
  [[-.881,1.669,-.08],[-.881,1.437,1.712],[.881,1.437,1.712],[.881,1.669,-.08]],
  [[-.56,.93,.254],[-.56,.931,1.048],[.56,.931,1.048],[.56,.93,.254]]
 ];
 g.bridge(contours[0],contours[1],c);g.cap(contours[0],c,true);
 g.bridge(contours[1],contours[2],ochre);g.bridge(contours[2],contours[3],0x77462c);
 g.cap(contours[3],hub);
 for(let i=0;i<4;i++)g.rod(contours[1][i],contours[1][(i+1)%4],.036,ochre,5);
 const slab=(x,y,z,w,h,d,col)=>g.body([[z-d/2,y,w*.611,h*.82,.02,x+.032],[z,y,w,h,.039,x],[z+d/2,y-.035,w*.773,h*.783,.046,x-.037]],col,1);
 slab(0,1.347,.769,1.352,.388,1.181,0x796956);
 if(g.mid){
  for(let j=0;j<4;j++)for(let i=0;i<4;i++){
   const n=j*4+i;
   slab((i-1.5)*.342+.023*sin(n),1.548+.064*cos(n)-j*.033,.288+j*.321,.341,.214+sin(n*9)*.081,.331,
    [0x9b886d,0xa49b82,0x797264,0xc2a985,0x756861][n%5]);
  }
  for(const s of both){
   for(const f of [.13,.51,.9])g.rod([s*.624,.84,.257+.846*f],[s*.959,1.68-.239*f,-.159+1.942*f],.031,ochre,5);
   g.disc(0,s*.73,.793,.29,.164,.163,hub,12);
  }
  for(const s of both)for(let i=0;i<5;i++)g.disc(0,s*.682,1.118,-1.364+i*.089,.027,.043,hub,7);
  for(let i=0;i<7;i++)g.box(0,.803+.052*i,-1.519,.977,.022,.032,black);
  g.rod([.278,.733,-.302],[.278,1.298,-.434],.035,hub,7);
  g.disc(1,.278,1.308,-.434,.156,.047,black,12);
 }
}

export function wire(g){
 const c=0x98392a;
 chassis(g,1.549,2.93,.476,.564);
 wheels(g,.753,.748,.723,.366,bone);
 wheels(g,.669,2.621,.381,.249,bone);
 fenders(g,.749,.748,.723,.46,c,.723,1.034);
 g.box(0,.819,1.697,.956,.372,2.741,c,.069);
 g.body([[1.346,1.246,.884,.735,.142],[1.73,1.26,.945,.771,.164],[2.863,1.191,.924,.766,.174],[3.05,1.173,.795,.696,.12]],c);
 grille(g,1.164,3.061,.726,.669,brass,false);
 lamps(g,.506,1.338,2.722,.101);
 seat(g,0,1.068,.663);
 stack(g,.278,1.594,2.287,.722);
 if(g.mid){
  for(const s of both){
   g.box(s*.482,1.343,2.263,.059,.057,1.145,bone);
   for(let i=0;i<9;i++)g.box(s*.465,1.186,1.897+i*.103,.044,.195,.032,0x4b2b29);
   g.box(s*.482,1.289,2.679,.103,.068,.121,hub);
  }
  g.rod([0,1.304,1.388],[0,1.577,1.092],.042,black,8);
  const p=t=>[.24*cos(t),1.577+.18*sin(t),1.092+.18*sin(t)];
  for(let j=0;j<16;j++)g.rod(p(j*pi/8),p((j+1)*pi/8),.019,tire,6);
 }
 // Small two-wheel cart. Only the reel itself comes from the licensed mesh.
 const z=-1.863;
 g.box(0,.532,z,1.376,.192,2.072,0x536961,.057);
 if(g.mid){
  g.box(0,.531,z-1.073,1.472,.139,.086,hub,.034);
  lamps(g,.592,.569,z-1.127,.067,true);
  for(const s of both){
   g.box(.614*s,.613,z-.956,.101,.053,.139,brass);
   g.box(.449*s,1.036,1.171,.208,.065,.544,hub);
  }
 }
 for(const s of both){
  g.rod([s*.584,.548,z+.96],[s*.125,.562,.241],.061,hub,4,.054);
  for(const t of both)g.rod([s*.614,.617,z+.818*t],[s*.602,1.59,z],.056,0x48695c,4,.063);
  g.disc(0,s*.634,1.574,z,.148,.154,brass,12);
 }
 wheels(g,.828,z,.405,.255,c);fenders(g,.816,z,.405,.355,0x476358,.405,1.257);
 if(g.mid){
  g.part(reel,0,1.574,z,.558,.558,.558,1.23);
  for(const s of both){
   g.disc(0,s*.485,1.574,z,.973,.022,0x993f26,20);
   if(g.near)for(let j=0;j<8;j++)
    g.disc(0,s*.524,1.574+.814*cos(j*pi/4),z+.814*sin(j*pi/4),.031,.027,brass,7);
  }
 }
 else {
  g.disc(0,0,1.574,z,.838,.98,tire,12);
  for(const s of both)g.disc(0,s*.51,1.574,z,.978,.088,0xc05f37,12);
 }
}

// High cab and open centre span over the load, with timber showing at both ends.
export function trestle(g){
 const c=0xbc7531,green=0x415c56;
 for(const z of [-1.341,1.341]){
  wheels(g,1.054,z,.521,.326,green);
  for(const s of both){
   g.box(s*.868,1.268,z,.267,1.752,.323,c,.052);
   g.box(s*.868,.631,z,.306,.428,.379,hub);
   g.box(s*1.009,1.201,z,.412,.136,1.095,c,.035);
   g.rod([s*.868,.856,z],[s*.868,2.069,z*.41],.057,green,4,.068);
   if(g.mid)g.box(s*.876,1.597,z,.286,.117,.337,bone);
  }
  g.box(0,2.029,z,2.057,.226,.338,c,.039);
  g.box(0,.373,z,1.728,.157,.133,hub);
 }
 if(g.mid)g.part(logs,0,.442,0,1.435,1.766,1.847,1.249);
 else g.box(0,.772,0,1.372,.651,4.761,wood);
 for(const s of both){
  g.box(.87*s,2.074,0,.357,.238,3.873,green,.036);
  g.box(.891*s,.552,0,.139,.171,3.379,green);
  g.box(0,.391,s*1.957,1.632,.119,.116,wood);
  for(const t of both)g.rod([s*.736,.377,1.957*t],[s*.941,2.046,1.761*t],.036,black,6);
  if(g.mid)g.box(s*1.058,2.073,0,.022,.045,3.702,bone);
 }
 bed(g,0,2.131,3.559,2.262,c);
 g.box(-.191,2.585,-.903,1.205,.688,1.391,green,.103);
 g.box(-.191,2.968,-.903,1.255,.087,1.471,c,.029);
 stack(g,-.502,3.011,-1.285,.579);
 g.box(.314,2.469,.912,1.288,.477,1.488,c,.073);
 g.box(.314,2.975,.912,1.191,.735,1.346,pane,.061);
 windshield(g,3.036,1.6,1.19,.779,bone,.314);
 for(const s of both){
  const x=.314+s*.588;
  for(const t of both)g.box(x,3.082,.919+t*.65,.067,.868,.082,bone);
  if(g.mid){
   g.box(x,2.722,.912,.083,.087,1.357,bone);
   g.box(x,3.066,.998,.053,.691,.055,bone);
   for(let i=0;i<7;i++)g.box(-.194+s*.608,2.662,-1.351+i*.133,.035,.411,.064,black);
  }
 }
 g.box(.314,3.495,.936,1.457,.172,1.652,green,.081);
 lamps(g,.829,2.329,1.808,.121);
 if(g.mid){
  for(const z of [-1.384,1.384])for(const s of both)g.box(s*1.063,1.289,z,.127,.082,.321,bone);
  if(g.near){
   for(const s of both)for(let i=0;i<7;i++)g.disc(0,1.072*s,2.122,-1.557+i*.519,.025,.026,brass,7);
   g.box(.934,2.485,.91,.093,.156,1.211,wood);
   g.box(.988,2.497,.602,.026,.043,.191,silver);
   for(const f of [-.661,-.414,-.167,.08,.327,.574])g.box(.314+f,3.593,.925,.029,.031,1.425,0x567663);
  }
  for(const f of [-.436,.016])g.box(1.096,1.541,f,.064,1.896,.047,hub);
  for(let j=0;j<7;j++)g.box(1.102,.698+j*.268,-.206,.067,.068,.493,silver);
  for(const s of both)g.rod([s*.843,2.262,-1.616],[s*.843,2.751,-1.616],.028,hub,6);
  g.box(0,2.751,-1.616,1.733,.055,.055,hub);
 }
}
