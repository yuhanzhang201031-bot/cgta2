/** Fictional quayside and parcel liveries. The entire trailer is static scenery. */
import {Plate,Shell,both,cream,gold,ice,ink,red,rim,rubber,satin,sea,steel} from './surface';
import {cabinet,emblem,grille,lamp,mirror,plate,wheel} from './trim';

function cab(g:Shell,z:number,paint:number,port:boolean){
 const b=z-2.24;
 g.hull([[.91,2.1,b,z-.08,.16],[1.13,2.28,b,z,.155],[1.72,2.28,b,z,.155],
  [1.79,2.28,b,z,.155],[2.93,2.28,b,z-.253,.17],[3.09,2.22,b+.035,z-.308,.17],
  [3.18,1.97,b+.073,z-.405,.145]],[paint,paint,ink,paint,paint,paint]);
 g.box(0,.704,z-.18,2.34,.577,.425,paint,.105);
 g.box(0,.43,z-.185,2.24,.106,.416,ink,.035);
 g.box(0,.866,b+.116,2.25,.61,.278,ink,.055);
 if(g.near){
  const roof=g.roof(3.181,z-1.314);
  for(const s of both)roof.rect(s*.924,0,.036,1.475,satin);
  for(let j=0;j<5;j++)g.box((j-2)*.34,2.998,z-.168,.111,.041,.051,gold,.012);
 }
 const bumper=g.end(1,z+.033,.72),face=g.end(1,z,1.36);
 grille(bumper,0,.06,1.11,.23,3);plate(bumper,port?'Q-621':'B-225',-.122,.41);
 grille(face,0,-.058,1.27,.506,6);
 face.rect(0,.25,1.813,.067,rim,.013);
 emblem(face,0,.213,.236,cream,satin,.019);
 const screen=new Plate(g,[0,2.36,z-.126],[1,0,0],[0,1,-.222],[0,0,1]);
 screen.pane(0,0,1.98,1.134,.011);
 if(!g.mid&&!port)g.hull([[3.134,1.92,b+.025,z-.57,.12],[3.67,2.08,b+.041,b+.358,.11]],[paint]);
 if(g.mid){
  g.box(0,2.952,z-.211,2.11,.09,.24,ink,.04);
  for(const s of both){
   screen.line(s*.018,-.5,s*.83,-.298,.023,ink,.035);
   screen.line(s*.45,-.406,s*.38,-.553,.025,steel,.038);
  }
  if(port){
   g.box(0,3.231,z-1.45,1.66,.159,.884,satin,.053);
   const vents=g.roof(3.311,z-1.45);
   for(const s of both)grille(vents,s*.381,0,.63,.645,9);
  }else{
   g.hull([[3.13,1.84,b+.04,z-.57,.14],[3.25,2.01,b+.025,z-.62,.13],
    [3.679,2.13,b+.025,b+.362,.146],[3.71,2.11,b+.042,b+.298,.09]],[paint,paint,paint]);
  }
 }
 for(const s of both){
  lamp(bumper,s*.844,.02,.474,.255);
  wheel(g,s,1.185,z-1.08,.48,.316);
  g.box(s*.984,1.075,z-1.08,.408,.206,1.254,ink,.042);
  const door=g.side(s,1.14,1.37,z-1.22);
  door.pane(0,.971,1.49,1.04);
  if(!g.mid)continue;
  door.rect(-s*.44,.98,.033,.94,ink,.022);
  door.line(-s*.771,-.27,-s*.771,1.504,.017,ink);
  door.line(s*.777,-.27,s*.777,1.504,.017,ink);
  door.rect(s*.561,.176,.237,.098,ink,.006,.026);
  door.rect(s*.561,.192,.205,.028,rim,.011);
  door.rect(-s*.871,.212,.142,.074,gold);
  door.rect(-s*.883,-.08,.178,.255,ink,.003,.026);
  emblem(door,0,.036,.44,port?ink:cream,port?cream:gold);
  mirror(g,s,1.127,2.297,z-.536);
  g.box(.891*s,.678,z-1.951,.117,.574,.361,ink);
  for(const j of [0,1])g.box(s*1.018,.464+j*.219,z-1.951,.324,.068,.38,satin,.019);
  if(!g.near)continue;
  for(let k=0;k<5;k++){
   door.rect(s*.87,-.135+k*.071,.13,.031,steel,.012);
  }
  door.label(port?'621':'225',s*.479,-.035,.107,cream,.012);
  g.box(s*.802,.459,z-1.693,.476,.55,.046,rubber);
  face.rect(s*.814,-.03,.178,.38,ink,.016,.035);
  for(let j=0;j<3;j++)face.rect(s*.814,-.151+j*.116,.144,.034,steel,.021);
 }
}
function parcelBox(g:Shell){
 const z=-1.23;
 g.box(0,2.446,z,2.42,2.688,5.18,cream,.055);
 for(const s of both){
  const p=g.side(s,1.21,2.446,z);
  for(const t of both){
   g.box(s*1.203,2.446,z+t*2.545,.067,2.69,.098,satin);
   g.box(s*1.208,2.446+t*1.286,z,.069,.121,5.179,rim);
  }
  p.poly([[-2.48,-1.19],[2.48,-1.19],[2.48,-.956],[-2.48,-.744]],sea);
  p.poly([[-2.48,-.708],[2.48,-.922],[2.48,-.872],[-2.48,-.629]],gold);
  emblem(p,-1.54,.19,1.513,sea,0xdd682d);
  if(!g.mid)continue;
  p.label('BAY POST',.715,.299,.406,0x15515d);
  p.rect(.586,-.064,2.226,.033,gold);
  if(!g.near)continue;
  p.label('LOCAL  225',.425,-.274,.164,sea);
  for(let n=0;n<=23;n++)for(const t of both){
   const a=-2.395+n*.207;
   p.disk(a,t*1.281,.013,steel,.039,6);
   if(n%5===0&&t===-1)p.rect(a,-1.278,.15,.064,gold,.046);
  }
 }
 const roof=g.roof(3.79,z);
 if(g.mid)for(let i=-3;i<=3;i++)roof.rect(0,i*.651,2.32,.028,satin);
}
function container(g:Shell,start:number,end:number){
 const z=(start+end)/2,len=end-start,paint=0xa9472b;
 g.box(0,2.592,z,2.423,2.587,len,paint,.038);
 for(const s of both){
  const p=g.side(s,1.212,2.592,z);
  for(const t of both){
   g.box(1.212*s,2.592+1.235*t,z,.104,.137,len,0x803920);
   g.box(1.208*s,2.592,z+t*(len/2-.063),.125,2.599,.133,0xcf6745);
  }
  if(g.mid){
   const k=(len-.354)/38;
   for(let i=0;i<38;i++){
    const a=(i-18.5)*k;
    if(g.near){
     p.poly([[a-.121,-1.131],[a-.081,-1.131],[a-.081,1.131],[a-.121,1.131]],0x7e371e);
     p.rect(a+.103,0,.032,2.262,0xd06d49);
    }
    p.rect(a,0,.164,2.262,0x913e26);
    if(g.near)g.box(s*1.235,2.592,z-s*(a-.132),.056,2.296,.038,0xb95836);
   }
  }
  if(g.mid)g.box(1.267*s,2.811,z+s*1.768,.04,1.421,5.971,0x733724);
  p.rect(-1.768,.219,5.971,1.421,cream,g.mid?.079:.01,.077);
  emblem(p,-3.82,.199,1.466,paint,ink,g.mid?.087:.017);
  if(g.mid)p.label('QUAY',-.934,.205,.912,ink,.087);
  if(!g.near)continue;
  p.rect(4.37,.665,2.19,.599,paint,.058);
  p.label('QPA 002 14',4.36,.77,.203,cream,.065);
  p.label('HARBOR',4.13,.5,.137,cream,.065);
  p.rect(4.998,-.748,.448,.46,gold,.065);
  p.rect(4.998,-.748,.36,.371,ink,.069);
  emblem(p,4.998,-.744,.31,cream,cream,.073);
  for(let i=0;i<38;i++)g.roof(3.886,z).rect(.587*s,((len-.42)/38)*(i-18.5),1.141,.084,0x8c4029);
 }
}
export function freight(g:Shell,port:boolean){
 const back=port?-7.308:-3.82,front=port?7.389:3.762;
 const z=-1.23,frameZ=port?-.064:-.132;
 g.box(0,.778,frameZ,1.426,.35,front-back-.482,ink,.051);
 g.box(0,port?1.139:1.009,z,2.392,port?.317:.185,port?12.199:5.231,port?0x334857:steel,.048);
 cab(g,front,port?0xf2a233:0x157773,port);
 if(port)container(g,back,4.838);else parcelBox(g);
 const rear=g.end(-1,back,port?2.592:2.446);
 const bar=g.end(-1,back-.144,.779);
 g.box(0,.779,back-.054,2.32,.282,.178,ink,.038);
 plate(bar,port?'Q-621':'B-225',0);
 for(const s of both){
  lamp(bar,s*.839,.01,.539,.182,true);
  for(const axle of (port?[-6.295,-5.242,-4.189,3.628,4.711]:[-2.35])){
   wheel(g,s,1.193,axle,.474,.454);
   if(g.mid)g.box(1.036*s,.438,axle-.522,.386,.537,.054,ink);
  }
  if(port){
   if(g.mid)cabinet(g,.989*s,.61,2.032,.363,.596,1.233);
   for(const y of [.47,.72])g.box(s*1.124,y,-1.116,.074,.117,4.763,satin);
   for(const i of [-3,-1.243,.78])g.box(s*1.058,.757,i,.093,.687,.127,steel);
  }else{
   if(g.mid)cabinet(g,.954*s,.571,.58,.36,.563,1.252);
   for(const y of [.46,.72])g.box(s*1.124,y,-.953,.074,.111,1.637,satin);
   for(const i of [-1.58,-.312])g.box(s*1.069,.673,i,.096,.571,.107,steel);
  }
  rear.rect(s*.59,0,1.153,2.446,port?0x78381e:steel,.007);
  rear.rect(s*.59,0,1.087,2.383,port?0xaa4b29:cream,.012);
  if(!g.mid)continue;
  for(const i of [.381,.824]){
   g.box(s*i,port?2.592:2.446,back-.047,.048,2.459,.054,satin);
   rear.rect(s*i,-.658,.307,.057,ink,.079);
   if(g.near)for(const y of [-1.09,-.717,.112,1.09])rear.rect(s*i,y,.116,.083,steel,.078);
  }
  for(let j=0;j<4;j++)rear.rect(s*1.107,-1+j*.669,.19,.092,satin,.022);
  rear.rect(s*1.077,1.239,.176,.05,red,.018);
  if(g.near){
   rear.label(port?'QPA':'BAY',s*.592,.815,.118,port?cream:sea,.026);
   const p=g.side(s,1.196,port?1.139:1.009,z);
   for(let i=-2;i<=2;i++)p.rect(i*(port?2.52:1.13),0,.198,.059,gold,.012);
   g.box(s*.828,.563,back+.066,.109,.541,.113,steel);
  }
 }
 g.box(0,.323,back-.018,2.201,.109,.096,satin);
 if(g.near)for(const s of both)g.end(-1,back-.067,.323).rect(s*.88,0,.365,.073,red);
}
