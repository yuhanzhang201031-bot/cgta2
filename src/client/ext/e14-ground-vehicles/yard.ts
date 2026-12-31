import {Shell,both,cream,ink,gold,red,rim,rubber,satin,steel} from './surface';
import {chevrons,emblem,grille,lamp,wheel} from './trim';

function beacon(g:Shell,y:number,z:number,x:number){
 if(!g.mid)return;
 g.box(x,y,z,.184,.082,.184,ink,.061);
 g.box(x,y+.112,z,.129,.167,.129,0xff8921,.051);
 if(g.near)g.box(x,y+.192,z,.084,.025,.084,0xffcf61,.01);
}
export function roller(g:Shell){
 const orange=0xe67a20;
 g.box(0,1.174,0,1.686,.629,1.582,ink,.089);
 g.box(0,1.495,0,1.817,.232,2.004,orange,.075);
 g.box(0,.898,0,1.471,.342,1.163,steel);
 for(const t of both){
  const z=t*1.581;
  g.lathe(.753,z,[[-.86,0],[-.86,.714],[-.828,.753],[.828,.753],[.86,.714],[.86,0]],
   [steel,satin,0x91a0a5,satin,steel],g.near?48:g.mid?20:12);
  g.box(0,1.584,z,1.98,.157,1.366,orange,.052);
  g.box(0,1.291,t*2.256,1.874,.119,.124,ink);
  for(const s of both){
   const p=g.side(s,.862,.753,z);
   p.disk(0,0,.633,ink,.004,g.near?32:12);
   p.disk(0,0,.571,steel,.011,g.near?32:12);
   const q=g.side(s,1.012,.753,z);
   g.box(.946*s,.782,z,.155,.742,.687,orange,.116);
   g.bar([.946*s,1.463,z+t*.53],[.946*s,.72,z+.208*t],.148,orange,.206);
   g.bar([.946*s,.982,z],[.946*s,1.39,z-t*.767],.149,orange,.308);
   q.disk(0,0,.33,ink,.023,20);q.disk(0,0,.277,orange,.027,20);
   if(!g.mid)continue;
   q.disk(0,0,.193,steel,.031,16);q.disk(0,0,.144,rim,.036,16);
   g.bar([.932*s,1.271,z+.614*t],[.932*s,1.56,z+.614*t],.071,steel);
   if(g.near)for(let j=0;j<10;j++){
    const a=j*Math.PI*.2;
    q.disk(.235*Math.cos(a),.235*Math.sin(a),.022,ink,.035,6);
    p.disk(.523*Math.cos(a),.523*Math.sin(a),.023,satin,.017,6);
   }
  }
  chevrons(g.end(t,t*2.264,1.584),0,0,1.84,.114,13);
  g.box(0,1.774,t*1.483,1.752,.33,1.037,orange,.117);
  const f=g.end(t,2.002*t,1.78);
  grille(f,0,0,.918,.178,3);
  for(const s of both)lamp(f,s*.633,0,.253,.139,t<0);
  for(const s of both){
   const p=g.side(s,.876,1.77,1.483*t);
   grille(p,0,0,.741,.199,4);
   if(g.near)g.box(.692*s,1.939,1.43*t,.061,.029,.803,rim);
  }
 }
 g.box(0,2.408,0,1.395,1.662,1.524,ink,.075);
 g.box(0,3.239,0,1.632,.135,1.785,orange,.074);
 g.box(0,3.333,-.181,1.141,.133,.911,satin,.053);
 beacon(g,3.333,-.489,.653);
 for(const s of both){
  g.end(s,s*.762,2.529).pane(0,0,1.27,1.291);
  const p=g.side(s,.698,2.451,0);
  p.pane(0,.114,1.408,1.217);
  if(!g.mid)continue;
  p.rect(.396,.1,.043,1.181,ink,.028);
  p.rect(0,-.67,1.289,.268,orange,.007);
  p.label('R 08',0,-.67,.168,ink,.017);
  for(let i=0;i<3;i++)g.box(.916*s,.52+i*.291,0,.311,.059,.843,steel);
  for(const t of both){
   g.bar([s*.921,.473,t*.453],[s*.921,1.419,t*.453],.06,ink);
   g.bar([s*.902,1.591,t*.613],[s*.822,2.649,t*.688],.036,gold);
   g.bar([s*.822,2.649,t*.688],[s*.68,2.649,t*.688],.036,gold);
   g.box(.597*s,3.127,t*.858,.196,.134,.143,ink,.024);
   lamp(g.end(t,t*.93,3.127,s*.597),0,0,.178,.127);
  }
 }
}
export function forklift(g:Shell){
 // The forks, guard and cage are a single static mesh. No rig or behaviour.
 const teal=0x138277,orange=0xf3ae2d;
 g.hull([[.204,.934,-1.759,.34,.128],[.426,1.193,-1.842,.467,.167],
  [.775,1.214,-1.844,.469,.129],[.884,1.147,-1.778,.411,.152]],
  [ink,teal,teal]);
 g.box(0,.923,-1.476,1.108,.253,.64,ink,.101);
 g.box(0,.986,-.694,.901,.242,.867,teal,.056);
 g.box(0,1.179,-.766,.544,.144,.612,rubber,.075);
 g.box(0,1.374,-1.028,.557,.501,.122,ink,.063);
 g.box(0,1.107,.082,.782,.475,.332,ink,.06);
 g.box(0,2.156,-.709,1.143,.113,1.571,teal,.042);
 for(const s of both){
  wheel(g,s,.664,-1.344,.276,.235);
  wheel(g,s,.672,.106,.366,.238);
  g.bar([.506*s,.809,-1.482],[.506*s,2.14,-1.33],.079,ink);
  g.bar([.506*s,.818,.201],[.506*s,2.14,-.033],.077,ink);
  g.box(.479*s,1.104,.531,.098,2.003,.164,steel);
  g.box(.39*s,1.111,.559,.071,1.963,.126,ink);
  g.box(.338*s,.437,.729,.127,.647,.113,steel);
  g.box(.338*s,.132,1.352,.143,.067,1.314,steel);
  if(!g.mid)continue;
  const p=g.side(s,.609,.643,-.681);
  emblem(p,-.223,.02,.343,cream,gold);
  p.label('14',.159,.021,.155,cream);
  g.box(.607*s,.283,-.661,.139,.062,.736,satin);
  g.box(.506*s,1.773,-1.328,.176,.115,.161,red,.024);
  g.box(.415*s,2.039,.032,.224,.121,.119,ink,.028);
  lamp(g.end(1,.093,2.041,s*.415),0,0,.211,.113);
  g.box(.48*s,1.079,.626,.041,1.93,.017,rim);
  if(g.near){
   g.bar([s*.478,.776,-1.28],[s*.414,1.409,-1.23],.036,rim);
   g.bar([s*.561,1.021,-.102],[s*.561,1.66,-.143],.035,orange);
   g.bar([s*.561,1.66,-.143],[s*.491,1.66,.046],.035,orange);
   g.box(s*.319,1.314,-.838,.083,.086,.407,rubber,.031);
   g.box(s*.587,.751,.094,.21,.065,.724,ink,.019);
  }
 }
 g.box(0,2.054,.537,1.062,.117,.162,steel);
 g.box(0,.414,.643,1.157,.223,.094,ink);
 g.box(0,.904,.62,1.178,.089,.078,steel);
 chevrons(g.end(1,.691,.414),0,0,1.107,.151,10);
 chevrons(g.end(-1,-1.845,.611),0,0,.842,.12,8);
 if(g.mid){
  for(let i=-3;i<=3;i++){
   g.box(.14*i,.646,.616,.032,.504,.033,steel);
   g.roof(2.213,-.706).rect(.14*i,0,.097,1.29,ink);
  }
  g.box(0,1.011,.498,.106,1.798,.102,ink);
  for(const s of both)g.bar([s*.48,1.621,.538],[s*.44,.717,.197],.04,satin);
  grille(g.end(-1,-1.796,.968),0,0,.79,.134,3);
  beacon(g,2.233,-1.301,.323);
  if(g.near){
   g.bar([0,1.084,-.026],[0,1.435,-.223],.064,steel);
   for(let i=0;i<12;i++){
    const at=(a:number):[number,number,number]=>[Math.cos(a)*.161,1.434+.069*Math.sin(a),-.223+.145*Math.sin(a)];
    g.bar(at(i*Math.PI/6),at((i+1)*Math.PI/6),.027,rubber);
   }
   g.box(0,1.413,-.224,.309,.026,.033,ink);
  }
 }
}
