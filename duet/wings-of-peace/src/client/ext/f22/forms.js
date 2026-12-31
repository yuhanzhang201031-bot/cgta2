import {side,patch,glass,hatch,rail,vents,badge} from './surfaces.js';
import {skin,fold,paving,crest,necklace,brackets} from './hulls.js';

const common={
  keel:0xa14e3e,shadow:0x203343,deck:0x546473,trim:0x667789,skin:0x9babba,
  plate:0xc0ced9,rim:0xd3dedf,ink:0xf1eddf,glass:0x33859c,shine:0x86c5cb,gold:0xe8ad62
};
const fog={...common,deck:0x58697b,trim:0x65798b,skin:0x94aabc,plate:0xa6bbcd};
const west={...common,deck:0x485562,trim:0x73808c,skin:0xaeb9bc,plate:0xc9d2d2,glass:0x317782};
const surf={...common,deck:0x647381,skin:0xa4b5bc,trim:0x697f8a,plate:0xc1cccf,glass:0x367d9c};

function ledge(p,x,y,z,w,d,pal){
  p.slab(x,y,z,w,.028,d,pal.trim,.014,pal.rim);
  if(!p.detail)return;
  const a=x+Math.sign(x)*(w*.5-.02);
  rail(p,[a,y+.03,z-d*.46],[a,y+.03,z+d*.46],.079,pal.rim,.17);
  brackets(p,[a,y,z-d*.45],[a,y,z+d*.45],.118,w*.74,pal,Math.ceil(d/.18));
}
function panels(p,q,n,pal){
  if(!p.mid)return;
  q.tile(.023,.069,.954,.018,pal.trim);
  q.tile(.027,.089,.946,.007,pal.rim);
  for(let i=1;i<n;i++){
    q.tile(i/n-.002,.106,.003,.822,pal.trim);
    if(p.detail)q.tile(i/n+.001,.106,.002,.822,pal.rim,.004);
  }
}
function shutter(p,q,x,y,w,h,pal){
  q.tile(x,y,w,h,pal.shadow,.005);
  if(p.mid){
    q.tile(x+.012,y+.01,w-.024,h-.045,pal.trim,.007);
    if(p.detail)for(let i=0;i<10;i++)
      q.tile(x+.016,y+.02+(h-.08)*i/10,w-.032,(h-.08)*.072,pal.skin,.01,'coat',.62,1.13);
    for(const a of [x+.002,x+w-.012])q.tile(a,y+.05,.01,h-.03,pal.rim,.012);
  }
}
function frieze(p,q,pal,n=4){
  if(!p.mid)return;
  for(let i=0;i<n;i++){
    const u=(i+.5)/n;
    q.tile(u-.12/n,.38,.24/n,.45,pal.trim,.005);
    q.tile(u-.09/n,.403,.18/n,.33,pal.skin,.007);
    if(p.detail){
      q.tile(u-.125/n,.79,.25/n,.05,pal.rim,.009);
      q.tile(u-.035/n,.57,.07/n,.022,pal.shadow,.01);
      q.tile(u-.04/n,.835,.08/n,.04,pal.gold,.008,'glow');
    }
  }
}
function gallery(p,x,y,z,w,h,d,c,pal,count){
  const a=p.tray([[y,x,z,w,d,c],[y+h,x,z,w+.052,d+.046,c+.015]],pal.trim);
  for(let i=0;i<8;i++)glass(p,side(p,a,i),.018,.07,.964,.82,i%2?2:i===0||i===4?5:count,pal);
  p.slab(x,y+h,z,w+.09,.036,d+.1,pal.plate,c+.023,pal.rim);
}
function fret(p,x,y,z,w,d,pal){
  p.slab(x,y,z,w,.025,d,pal.trim,.033,pal.shadow);
  if(p.detail)for(let j=0;j<9;j++)
    p.slab(x,y+.024,z+d*(j-4)/10,w*.84,.012,d*.047,pal.skin,.004);
}

export function zumwalt(p){
  const t=fog;
  const stations=[
    [-6,.535,.60],[-5.48,.635,.65],[-4.44,.704,.67],[-3.36,.74,.67],
    [-2.26,.77,.67],[-.85,.785,.67],[.6,.77,.67],[1.36,.715,.67],
    [2.34,.626,.685],[3.25,.5,.723],[4.35,.307,.80,.307,.104],[5.52,.057,.89,.057,.331],[5.64,.009,.90,.009,.36]
  ];
  skin(p,stations,t,{number:'1'});
  const main=p.tray([[.649,0,-.575,1.46,4.20,.236],[1.708,0,-.56,.87,2.87,.19]],t.plate,t.trim);
  const lower=p.tray([[.652,0,-.59,1.49,4.23,.23],[.748,0,-.59,1.432,4.107,.23]],t.skin,t.trim);
  for(const i of [2,6]){
    const q=side(p,main,i), front=i===2?.716:.047;
    panels(p,q,9,t);
    q.tile(.03,.59,.94,.016,t.trim);
    glass(p,q,front,.81,.238,.11,6,t);
    if(p.mid){
      vents(p,q,i===2?.075:.745,.284,.18,.138,13,t);
      q.tile(.29,.27,.42,.015,t.rim);
      if(p.detail){
        for(let j=0;j<3;j++){
          const u=.317+.135*j;
          q.tile(u,.318,.103,.202,t.trim,.004);
          q.tile(u+.003,.323,.097,.19,t.plate,.006);
          q.tile(u+.004,.502,.095,.01,t.rim,.007);
        }
      }
      for(let j=0;j<6;j++)side(p,lower,i).tile(.04+j*.164,.46,.046,.113,t.shadow,.004);
    }
  }
  for(const i of [3,4,5])glass(p,side(p,main,i),.022,.812,.956,.108,i===4?6:2,t);
  shutter(p,side(p,main,0),.138,.048,.724,.413,t);
  if(p.detail){
    for(const i of [2,6]){
      const q=side(p,main,i);
      for(let j=0;j<9;j++){
        const x=(j+.5)/9;
        q.tile(x-.014,.628,.028,.014,t.shadow,.007);
        q.tile(x-.01,.633,.02,.006,j%4===0?t.gold:t.rim,.009,j%4===0?'glow':'coat');
      }
      for(let u of [.053,.892]){
        q.tile(u,.119,.057,.124,t.trim,.006);
        q.tile(u+.003,.125,.051,.112,t.plate,.008);
        q.tile(u+.008,.175,.016,.01,t.shadow,.01);
      }
    }
  }
  const spine=p.tray([[1.689,0,-.454,.811,2.48,.15],[1.995,0,-.53,.611,1.83,.117]],t.skin,t.trim);
  for(const i of [2,6]){
    const q=side(p,spine,i);
    panels(p,q,5,t);
    if(p.mid)vents(p,q,.31,.26,.36,.405,14,t);
  }
  p.tray([[1.98,0,-.16,.489,.76,.086],[2.285,0,-.19,.285,.385,.059]],t.plate,t.rim);
  p.slab(0,2.284,-.19,.293,.026,.396,t.trim,.058,t.skin);
  p.tray([[1.994,0,-1.07,.415,.463,.06],[2.112,0,-1.07,.343,.384,.066]],t.trim,t.shadow);
  if(p.mid){
    fret(p,0,2.108,-1.07,.3,.343,t);
    const nose=side(p,main,4);
    nose.tile(.088,.635,.824,.012,t.trim,.005);
    nose.tile(.088,.648,.824,.006,t.rim,.006);
    nose.tile(.404,.44,.192,.131,t.trim,.005);
    nose.tile(.419,.45,.162,.114,t.plate,.006);
    if(p.detail){
      for(const j of [0,1,2])nose.tile(.461+j*.031,.481,.014,.034,t.gold,.008,'glow');
      for(const i of [1,7]){
        const q=side(p,main,i);
        vents(p,q,.116,.53,.765,.12,7,t);
      }
      for(const z of [-.75,.204])fret(p,-.003,1.993,z,.214,.17,t);
    }
    p.slab(0,2.31,-.19,.192,.048,.208,t.plate,.033);
    if(p.detail){
      p.slab(0,2.357,-.19,.133,.01,.151,t.trim,.021,t.rim);
      p.slab(0,2.367,-.19,.081,.038,.073,t.plate,.016,t.rim);
      for(const a of [-1,1])p.edge([a*.119,2.309,-.281],[a*.119,2.459,-.281],.008,t.rim);
    }
    for(const s of [-1,1]){
      ledge(p,s*.717,.642,-3.058,.129,.463,t);
      p.slab(s*.53,.669,-3.817,.078,.061,.863,t.trim,.016,t.skin);
      for(let i=0;i<4;i++)p.slab(s*.534,.729,-4.12+i*.194,.055,.009,.071,t.rim,.012);
      p.edge([s*.618,.677,-4.398],[s*.618,.677,-2.59],.008,t.rim);
      p.edge([s*.445,.74,3.317],[s*.27,.818,4.31],.009,t.rim);
    }
    crest(p,0,.678,-3.99,.36,t);
    paving(p,0,.673,-3.62,1.12,1.68,t);
    // Raised cosmetic seam scallops following the forward sheer.
    for(let i=7;i<11;i++){
      const [a,w,h]=stations[i], [b,v,k]=stations[i+1];
      for(const s of [-1,1])necklace(p,[[s*w*.88,h+.008,a],[s*v*.88,k+.008,b]],t.trim,.011);
    }
    for(const i of [1.836,2.388,2.94]){
      const h=.669+Math.max(0,i-1.35)*.04;
      hatch(p,0,h,i,.617-i*.059,.36,t);
    }
    for(const s of [-1,1])for(const z of [-5.426,4.34]){
      const x=s*(z<0?.4:.145), y=z<0?.655:.812;
      p.slab(x,y,z,.096,.025,.121,t.trim);
      p.slab(x,y+.023,z,.047,.038,.063,t.rim);
    }
  }
}

export function america(p){
  const t=west;
  const stations=[
    [-5.84,.677,1.01,.51],[-5.38,.84,1.01,.682],[-4.55,.953,1.01,.774],
    [-3.02,.995,1.01,.82],[-1.52,1.002,1.01,.845],[.27,1.002,1.01,.845],
    [1.822,.99,1.01,.82],[3.21,.922,1.01,.757],[4.53,.734,1.01,.547],
    [5.44,.423,1.01,.245],[5.957,.042,1.01,.021]
  ];
  skin(p,stations,t,{style:'flare',number:'2',rails:false});
  // Long asymmetrical overhang. Deck decoration is an abstract block print.
  const deck=[
    [-5.984,.765,.975],[-5.72,1.01,1.09],[-4.46,1.166,1.11],
    [-3.414,1.166,1.11],[-2.95,1.048,1.11],[-1.89,1.048,1.21],
    [.28,1.048,1.21],[.99,1.048,1.117],[3.43,1.048,1.117],[4.79,.994,1.018],
    [5.611,.858,.952],[5.963,.611,.619]
  ];
  for(let i=0;i<deck.length-1;i++){
    const [z,a,b]=deck[i], [z1,c,d]=deck[i+1];
    for(const [y,col] of [[1.113,t.deck],[.974,t.shadow]]){
      const verts=[[-a,y,z],[-c,y,z1],[d,y,z1],[b,y,z]];
      p.face(y>1?verts:verts.reverse(),col);
    }
    for(const s of [-1,1]){
      const x=s<0?-a:b, x1=s<0?-c:d;
      const q=[[x,.974,z],[x,1.113,z],[x1,1.113,z1],[x1,.974,z1]];
      if(s<0)q.reverse();
      p.face(q,t.plate,'coat',[.43,1,1,.43]);
      if(p.mid){
        const r=patch(p,q);
        r.tile(0,.13,1,.35,t.trim);
        r.tile(0,.863,1,.13,t.rim);
        if(p.detail)for(let j=0;j<6;j++)r.tile((j+.44)/6,.21,.021,.21,t.shadow,.005);
        necklace(p,[[x*.969,1.119,z],[x1*.969,1.119,z1]],t.rim,.009);
        brackets(p,[x,.983,z],[x1,.983,z1],.182,.232,t,Math.max(2,Math.ceil((z1-z)/.195)));
      }
    }
  }
  for(const [z,l,r] of [deck[0],deck.at(-1)])p.face([[-l,.974,z],[-l,1.113,z],[r,1.113,z],[r,.974,z]],t.skin);
  for(const s of [-1,1]){
    for(const [z,len,x] of [[-4.11,1.364,.922],[-1.84,1.54,.98],[.483,1.499,.994],[2.787,1.369,.937]]){
      const g=p.slab(s*x,.493,z,.141,.368,len,t.trim,.035);
      const q=side(p,g,s>0?2:6);
      q.tile(.015,.135,.97,.678,t.shadow,.005);
      frieze(p,q,t,6);
      if(p.mid){
        ledge(p,s*(x+.062),.451,z,.158,len+.062,t);
        p.slab(s*(x+.02),.856,z,.138,.037,len+.06,t.plate,.034);
      }
    }
    if(p.mid)for(const [z,x] of [[-5.182,.846],[3.94,.833],[-2.958,.99]]){
      ledge(p,s*x,.715,z,.304,.556,t);
      const block=p.slab(s*x,.737,z,.202,.198,.43,t.skin,.04);
      vents(p,side(p,block,s>0?2:6),.076,.14,.84,.66,8,t);
    }
  }
  const island=p.tray([[1.101,.749,-.214,.583,3.39,.092],[1.743,.763,-.172,.502,3.155,.113]],t.plate,t.trim);
  for(const i of [2,6]){
    const q=side(p,island,i);
    panels(p,q,10,t);
    badge(p,q,.372,.227,.129,.585,'2',t);
    if(p.mid)for(const u of [.04,.66]){
      vents(p,q,u,.215,.237,.347,14,t);
      glass(p,q,u,.69,.24,.121,6,t);
    }
  }
  gallery(p,.773,1.655,.763,.645,.174,1.431,.145,t,11);
  gallery(p,.756,1.732,-1.292,.536,.158,.927,.113,t,7);
  p.slab(.735,1.851,.746,.4,.147,.762,t.skin,.064,t.rim);
  const fin=(z,h,w)=>{
    p.tray([[1.736,.743,z,.378,w,.063],[h,.717,z-.109,.249,w*.637,.042]],t.skin,t.trim);
    p.slab(.717,h,z-.109,.276,.077,w*.697,t.trim,.047,t.shadow);
    if(p.mid) fret(p,.717,h+.076,z-.109,.23,w*.618,t);
  };
  fin(-.505,2.258,.564);
  fin(.552,2.456,.384);
  if(p.mid){
    ledge(p,1.022,1.544,.859,.234,1.061,t);
    ledge(p,.474,1.574,-1.071,.152,1.012,t);
    ledge(p,.784,1.674,-1.895,.494,.177,t);
    for(const s of [-1,1]){
      const x=s*.677;
      for(const i of [-4.776,-3.584,2.654,3.968]){
        p.slab(x,1.115,i,.128,.003,.705,t.trim,.017);
        p.slab(x,1.119,i,.061,.002,.708,t.deck,.012);
      }
    }
    paving(p,0,1.115,-3.782,1.944,3.615,t,7);
    paving(p,-.319,1.115,-.092,1.273,3.752,t,4);
    paving(p,0,1.115,3.659,1.749,3.723,t,6);
    crest(p,-.115,1.123,4.891,.59,t);
    // Three staggered ribbons; deliberately no operational deck markings.
    for(let j=0;j<3;j++){
      const x=-.884+j*.125;
      p.face([[x,1.12,-5.31],[x,1.12,-2.743+j*.17],[x+.062,1.12,-2.636+j*.17],[x+.062,1.12,-5.22]],j===1?t.gold:t.trim);
    }
    for(const z of [-1.766,1.245])hatch(p,.222,1.116,z,.214,.306,t);
    for(let i=0;i<6;i++)p.slab(.331,1.118,-1.357+i*.336,.067,.015,.265,t.trim,.012);
    p.slab(.72,2.001,.969,.292,.038,.214,t.rim,.042);
    if(p.detail){
      for(const a of [-1,1]){
        const x=.773+a*.298;
        rail(p,[x,1.865,.21],[x,1.865,1.303],.069,t.rim,.136);
        const xf=.756+a*.246;
        rail(p,[xf,1.926,-1.632],[xf,1.926,-.974],.072,t.rim,.129);
        p.slab(xf,1.926,-1.33,.037,.057,.28,t.skin,.007,t.rim);
        for(const [z,h] of [[.548,2.58],[-.508,2.383]]){
          const dx=.717+a*.087;
          p.edge([dx,h-.038,z-.126],[dx,h+.169,z-.126],.012,t.rim);
          p.edge([dx,h+.164,z-.126],[dx,h+.207,z-.126],.011,t.gold,'glow');
        }
      }
      const hood=p.slab(.762,1.927,-1.237,.304,.096,.417,t.skin,.053,t.rim);
      vents(p,side(p,hood,2),.07,.16,.86,.625,8,t);
      fret(p,.736,1.999,.749,.248,.156,t);
      for(const z of [-4.41,-2.989,-1.23,.43,2.366,4.2]){
        const a=z>4?.991:1.036;
        for(const x of [a,-a]){
          p.slab(x,1.114,z,.028,.028,.114,t.trim,.007,t.rim);
          p.edge([x,1.144,z-.036],[x,1.144,z+.036],.009,t.gold,'glow');
        }
      }
    }
    ledge(p,.76,.832,-5.533,.407,.389,t);
    ledge(p,-.76,.832,-5.533,.407,.389,t);
  }
  const aft=p.slab(0,.351,-5.822,1.284,.533,.155,t.skin,.041);
  shutter(p,side(p,aft,0),.193,.089,.614,.743,t);
  if(p.mid){
    ledge(p,.008,.282,-5.947,1.283,.189,t);
    rail(p,[-.592,.316,-6.026],[.594,.316,-6.026],.083,t.rim);
  }
}


export function independence(p){
  const t=surf;
  skin(p,[[-5.93,.355,.643],[-5.26,.396,.652],[-3.994,.417,.652],[-2.259,.419,.652],
    [-.431,.469,.721],[1.652,.486,.854],[2.648,.412,.898],[3.67,.302,.909],
    [4.917,.162,.931],[6,.016,.968]],t,{style:'fine',rails:false,number:'3'});
  // Independent short floats leave two open, deeply shadowed arches at the back.
  for(const s of [-1,1]){
    skin(p,[[-5.972,.154,.622],[-5.452,.176,.677],[-4.673,.191,.692],
      [-3.101,.187,.692],[-1.889,.162,.703],[-.782,.113,.716,.113,-.22],[.326,.015,.789,.015,-.881]],
      t,{style:'fine',center:s*1.128,rails:false,decals:false});
  }
  const broad=fold(p,[[-5.977,.54,1.286,.894,1.291],[-5.316,.528,1.292,.931,1.318],
    [-4.416,.537,1.304,.931,1.32],[-3.237,.55,1.301,.931,1.319],
    [-2.198,.571,1.294,.931,1.287],[-1.016,.612,1.237,.931,1.136],
    [.146,.662,1.141,.931,.938],[1.351,.702,.83,.931,.691],
    [2.458,.765,.52,.93,.488],[3.411,.827,.335,.931,.343]],t);
  for(const [i,band] of broad.panels.entries()){
    for(const q of band){
      q.tile(.01,.041,.98,.157,t.trim);
      if(p.mid){
        q.tile(0,.847,1,.048,t.rim);
        if(i<5) vents(p,q,.109,.328,.766,.266,12,t);
        else glass(p,q,.138,.381,.723,.21,5,t);
      }
    }
  }
  const q=broad.ends[0];
  shutter(p,q,.353,.016,.294,.744,t);
  if(p.mid)for(const u of [.066,.736])vents(p,q,u,.22,.197,.427,7,t);
  const shell=fold(p,[[-2.312,.924,1.188,1.607,.764],[-1.637,.924,1.172,1.72,.72],
    [-.45,.924,1.039,1.777,.61],[.61,.924,.832,1.833,.47],
    [1.07,.924,.728,1.807,.398],[1.865,.924,.501,1.41,.246],
    [2.411,.924,.377,.969,.116]],t);
  for(const [i,band] of shell.panels.entries()){
    for(const q of band){
      if(i<5)panels(p,q,3,t);
      if(i===0||i===1){
        if(p.mid)vents(p,q,.126,.381,.745,.281,13,t);
        q.tile(.003,.138,.993,.127,t.trim,.005);
      }
      if(i===2)badge(p,q,.306,.262,.389,.291,'3',t);
      if(i===2||i===3)glass(p,q,.023,.692,.954,.203,i===2?7:3,t);
      if(i===4)glass(p,q,.022,.704,.957,.179,5,t);
    }
  }
  for(const u of [.059,.522])shutter(p,shell.ends[0],u,.055,.413,.765,t);
  p.tray([[1.745,0,.327,.816,1.173,.166],[1.916,0,.27,.668,.898,.118]],t.plate,t.trim);
  const fin=p.tray([[1.90,0,.241,.53,.713,.085],[2.321,0,.096,.22,.372,.06]],t.skin,t.plate);
  if(p.mid){
    for(const i of [2,6]){
      const q=side(p,fin,i);
      q.tile(.074,.121,.852,.053,t.trim);
      q.tile(.103,.184,.794,.029,t.rim);
      vents(p,q,.276,.52,.448,.229,8,t);
    }
    p.tray([[2.36,0,.092,.168,.24,.046],[2.487,0,.068,.076,.116,.02]],t.trim,t.rim);
    if(p.detail){
      p.edge([0,2.482,.061],[0,2.645,.061],.012,t.plate);
      p.edge([0,2.642,.061],[0,2.675,.061],.012,t.gold,'glow');
      for(const [j,q] of shell.panels[2].entries()){
        const x=j?.754:.114;
        q.tile(x,.113,.132,.386,t.trim,.004);
        q.tile(x+.009,.124,.114,.368,t.plate,.006);
        q.tile(x+.033,.341,.067,.077,t.shadow,.008);
        q.tile(x+.037,.353,.059,.061,t.glass,.009,'glass');
        q.tile(x+.028,.232,.037,.009,t.trim,.009);
      }
    }
  }
  p.slab(0,2.316,.096,.249,.045,.416,t.plate,.058,t.rim);
  if(p.mid){
    crest(p,0,.939,-4.078,.691,t);
    paving(p,0,.933,-3.864,2.492,2.755,t,8);
    for(const s of [-1,1]){
      ledge(p,s*1.262,.874,-2.992,.221,.557,t);
      rail(p,[s*1.294,.931,-5.301],[s*1.294,.931,-3.327],.086,t.rim);
      rail(p,[s*.821,.899,-5.947],[s*1.266,.899,-5.947],.086,t.rim);
      necklace(p,[[s*1.193,.937,-5.292],[s*1.197,.937,-2.58],[s*.981,.937,-2.35]],t.ink);
      necklace(p,[[s*.473,.939,2.414],[s*.324,.939,3.33],[s*.153,.945,4.847]],t.rim);
      fret(p,s*.381,1.745,-.949,.273,.792,t);
      ledge(p,s*1.154,.482,-5.959,.336,.224,t);
      if(p.detail){
        const dz=-6.027;
        rail(p,[s*1.01,.518,dz],[s*1.274,.518,dz],.081,t.rim);
        for(let i=0;i<4;i++){
          const z=-5.09+.243*i;
          p.slab(s*.995,.935,z,.146,.012,.086,t.trim,.011,t.plate);
        }
      }
      p.slab(s*.318,1.594,-2.196,.334,.063,.166,t.plate,.036);
    }
    hatch(p,0,.929,2.888,.459,.542,t);
    p.slab(0,.932,3.618,.343,.027,.31,t.trim,.059,t.plate);
    p.slab(0,.946,4.788,.11,.023,.247,t.trim,.023,t.rim);
  }
}

