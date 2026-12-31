/** Original exterior studies based on public museum photos, not measured drawings.
 * Coordinates are hand-composed scene units, with no payload attachments. */
import type {AirSpec,Ctx} from './models_air';
import type {HeritageId} from '../heritageCatalog';
import {st,pfPoint,ringPoint,sampleStation,type Planform} from './airkit';
import {Brushwork,dot,type Brush} from './studioBrush';
import {Part} from './kit';

// Rounded forebody, spanning wing pods, narrow tail boom, high crossbar.
const meteor:AirSpec={
  L:13.2,insignia:'eu',pitot:0,hp:[],
  body:st([[0,.043,.055,.047,2,-.124],[.014,.281,.261,.22,2,-.085],
    [.047,.429,.398,.351,2,-.038],[.091,.485,.50,.45,2,-.02],[.156,.584,.61,.59,2,0],
    [.24,.625,.65,.645,2.05,.014],[.31,.64,.75,.685,2.12,.027],[.40,.624,.77,.665,2.1,.045],
    [.51,.581,.696,.602,2.08,.062],[.62,.542,.555,.523,2.02,.108],
    [.73,.412,.409,.406,2,.186],[.84,.267,.305,.27,2,.263],
    [.923,.165,.23,.208,2,.293],[.991,.084,.118,.104,2,.303],[1,.013,.016,.014,2,.306]]),
  intakes:[{rows:[[.232,2.645,-.126,.448,.46,.46,2],[.266,2.645,-.116,.554,.565,.565,2],
    [.321,2.645,-.112,.626,.626,.62,2],[.38,2.645,-.114,.657,.647,.64,2],
    [.474,2.645,-.112,.628,.613,.61,2],[.543,2.645,-.12,.546,.526,.532,2],
    [.628,2.645,-.127,.398,.386,.389,2],[.669,2.645,-.13,.34,.34,.34,2]]}],
  wings:[{x0:.273,x1:5.93,le0:4.04,le1:5.11,c0:3.4,c1:1.18,
    y0:-.241,y1:-.018,tc:.108,tcTip:.089,
    kinks:[[.37,4.18,3.02],[.52,4.32,2.665],[.93,4.88,1.61]],
    ail:[.573,.962,.727],flap:[.085,.278,.738]}],
  stab:{x0:.048,x1:2.458,le0:10.84,le1:11.69,c0:1.923,c1:.864,y0:1.468,y1:1.55,tc:.092},
  fins:[{x:0,y:.321,le0:9.557,le1:11.73,c0:3.46,c1:1.042,h:2.264,cant:0,tc:.102,rud:[.105,.928,.685]}],
  noz:[{x:2.645,y:-.13,zf:8.827,r:.321,len:.267,kind:'round'}],
  canopy:{zf0:1.938,zf1:4.296,w:.459,h:.642,bows:[.755],seats:1},
  gear:{nose:{zf:2.105,r:.228},main:{x:1.516,zf:6.233,r:.338,mode:'in'}}
};
// Needle-like dark nose, paired curved cheek motifs, waisted fuselage and
// broad unbroken delta. Not a reskin of the existing Mirage 2000.
const mirage:AirSpec={
  L:14.4,insignia:'fra',pitot:.61,hp:[],
  body:st([[0,.031,.028,.03,2,-.153],[.037,.191,.176,.188,2,-.126],
    [.084,.312,.304,.312,2,-.077],[.139,.417,.408,.412,2,-.048],
    [.174,.452,.451,.462,2,-.021],[.229,.558,.523,.547,2.1,.019],
    [.278,.598,.623,.592,2.11,.032],[.322,.642,.724,.612,2.21,.046],
    [.379,.695,.776,.636,2.22,.039],[.458,.742,.782,.67,2.16,.018],
    [.575,.686,.704,.639,2.16,-.006],[.68,.64,.662,.625,2.06,-.019],
    [.769,.703,.711,.666,2.05,-.014],[.86,.737,.719,.702,2.01,-.008],
    [.923,.704,.682,.66,2,-.007],[.99,.619,.594,.596,2,0],[1,.581,.582,.58,2,0]]),
  intakes:[{rows:[[.298,.712,-.015,.46,.593,.598,2],[.338,.797,-.03,.54,.643,.627,2],
    [.397,.799,-.041,.575,.649,.625,2],[.50,.713,-.035,.535,.582,.59,2],
    [.608,.561,-.027,.489,.527,.524,2],[.72,.329,-.015,.424,.489,.502,2],[.786,.16,-.005,.42,.461,.469,2]]}],
  wings:[{x0:.497,x1:4.286,le0:4.589,le1:11.342,c0:7.842,c1:.936,
    y0:-.204,y1:-.285,tc:.049,tcTip:.057,elevon:[[.113,.471,.801],[.477,.964,.755]]}],
  fins:[{x:0,y:.591,le0:8.783,le1:12.144,c0:5.023,c1:1.264,h:2.697,cant:0,tc:.072,rud:[.201,.867,.717]}],
  noz:[{x:0,y:0,zf:14.4,r:.582,len:.743,kind:'round'}],
  canopy:{zf0:2.219,zf1:4.611,w:.419,h:.616,bows:[],seats:1},
  gear:{nose:{zf:3.088,r:.243},main:{x:1.614,zf:9.334,r:.347,mode:'in'}}
};
export const heritageModels:Record<HeritageId,AirSpec>={meteorf8:meteor,mirage3c:mirage};

const blue=0x1b3961,ivory=0xe6e8df,red=0xb33b34,ink=0x364956,seam=0x839199;
// Rings share the same mapped boundaries, with no overlapping discs/depth flicker.
function roundel(b:Brushwork,place:Brush,colors:number[]){
  const p=(angle:number,r:number)=>place(Math.cos(angle)*r,Math.sin(angle)*r);
  const zero=place(0,0),n=24;
  for(let i=0;i<n;i++){
    const a=i*2*Math.PI/n,v=(i+1)*2*Math.PI/n;
    b.tri(zero,p(a,.326),p(v,.326),colors[2]);
    b.quad(p(a,.326),p(a,.648),p(v,.648),p(v,.326),colors[1]);
    b.quad(p(a,.648),p(a,1),p(v,1),p(v,.648),colors[0]);
  }
}
/** Conforming paint for static panels. Avoid moving flaps and the cockpit. */
export function heritageFinish(c:Ctx,id:HeritageId,wing:Planform){
  const b=new Brushwork(),p=new Part(.2),vintage=id==='meteorf8';
  const color=vintage?[blue,ivory,red]:[red,ivory,blue];
  const skin=(f:number,a:number,pad=.011)=>{
    const u=sampleStation(c.s.body,f),q=ringPoint(u,a);
    q.z=c.zN-f*c.Lb;
    q.x+=Math.cos(a)*pad;q.y+=Math.sin(a)*pad;
    return q;
  };
  if(!vintage){
    // Continuous graphite paint laid over the long front taper.
    b.patch((f,a)=>skin(f,a,.009),.0002,0,.143,Math.PI*2,0x27333d,16,28,0x1f2b33);
    b.patch((f,a)=>skin(f,a,.012),.143,0,.147,Math.PI*2,0x566471,1,28);
  }
  for(const f of (vintage?[.061,.136,.335,.425,.584,.764,.889]:[.182,.34,.483,.593,.826,.881,.942])){
    b.patch((f,a)=>skin(f,a,.007),f,0,f+.00082,Math.PI*2,seam,1,32);
  }
  for(const side of [-1,1]){
    const flank=(f:number,a:number)=>skin(f,side>0?a:Math.PI-a,.017);
    const fp=c.s.fins[0],tail:Planform={rootX:0,tipX:fp.h,rootLE:c.zN-fp.le0*c.k,
      tipLE:c.zN-fp.le1*c.k,rootC:fp.c0*c.k,tipC:fp.c1*c.k,tc:fp.tc};
    const fin=(u:number,v:number)=>{const q=pfPoint(tail,v,u,1);return dot(side*(q.y+.009),fp.y+q.x,q.z)};
    const base=vintage?.637:.409;
    const flash=vintage?[red,ivory,blue]:[blue,ivory,red];
    for(let k=0;k<3;k++)b.patch(fin,.174+.14*k,base,.314+.14*k,base+.207,flash[k],3,3);
    b.patch(fin,.014,.939,.976,.994,vintage?ink:0x465d70,11);
    b.patch(fin,.069,.92,.93,.934,vintage?ivory:red,10);
    // Give the body an optically narrower spine. On both sides the
    // seams run with the curved paint rather than clipping through it.
    const panel=(u0:number,v0:number,u1:number,v1:number)=>{
      b.patch(flank,u0,v0,u0+.00092,v1,ink,1,5);
      b.patch(flank,u1,v0,u1+.00092,v1,ink,1,5);
      b.patch(flank,u0,v0,u1,v0+.017,ink,5,1);
      b.patch(flank,u0,v1,u1,v1+.017,ink,5,1);
    };
    for(const start of vintage?[.088,.128,.346,.393]:[.186,.819,.86,.907]){
      panel(start,-.611,start+.028,-.302);
      for(let j=0;j<4;j++)b.patch(flank,start+.002+j*.007,-.533,start+.0031+j*.007,-.421,seam);
    }
    for(const start of vintage?[.391,.447,.503,.559]:[.365,.432,.499,.566,.633]){
      panel(start,1.1,start+.042,1.32);
      b.patch(flank,start+.021,1.143,start+.029,1.178,ink);
    }
    b.patch(flank,vintage?.382:.381,1.426,vintage?.713:.72,1.447,seam,18);
    for(let i=0;i<33;i++)b.patch(flank,.381+i*.01,1.361,.3825+i*.01,1.382,0x667989);
    // Make ID bands read in both profile views, tangent to the curved surface.
    if(vintage){
      roundel(b,(a,v)=>flank(.685+side*a*.0233,.15+v*.682),color);
      b.patch(flank,.714,-.205,.73,.49,0xe8bd51,2,4);
      b.patch(flank,.623,-.218,.637,.402,0xe8bd51,2,4);
      b.label((a,v)=>flank(.551+side*(a-.5)*.072,v*.34+.002),'F-8',0,0,1,1,ink);
    }else{
      roundel(b,(a,v)=>flank(.826+side*a*.0191,.291+v*.389),color);
      b.label((a,v)=>flank(.237+side*(a-.5)*.082,.417*v-.118),'3-C',0,0,1,1,ink);
      b.patch(flank,.178,.478,.276,.547,0xd5a554,10);
      b.patch(flank,.284,.523,.289,.776,red,2,2);
    }
    const top=(u:number,v:number)=>{
      const q=pfPoint(wing,u,v,1);q.x*=side;q.y+=.009;return q;
    };
    // Map a circle in the wing's projected plane, not a stretched UV ellipse.
    const span=vintage?.799:.55,r=vintage?.415:.429,z=top(span,.389).z;
    roundel(b,(a,v)=>{
      const u=span+a*r/(wing.tipX-wing.rootX);
      const A=top(u,0).z,B=top(u,1).z;
      return top(u,(A-z-r*v)/(A-B));
    },color);
    // Softly scuffed walks, flush access-cover outlines and alternating
    // rivet dots. Everything stays in the same rigid trim batch.
    if(vintage){
      b.patch(top,.087,.16,.146,.681,0x6d7c80,3,9,0x596b72);
      for(let i=0;i<9;i++)b.patch(top,.092,.193+.052*i,.14,.199+.052*i,0x889397);
    }else{
      b.patch(top,.227,.31,.258,.721,0x526473,1,9,0x81919a);
      for(let i=0;i<7;i++)b.patch(top,.233,.329+i*.055,.25,.335+i*.055,0xb5c2c6);
    }
    const edge=vintage?.579:.362,tip=vintage?.612:.413;
    b.edge(top,[[edge,.434],[tip,.434],[tip,.591],[edge,.591],[edge,.434]],.003,0x536875,3);
    for(let i=0;i<11;i++)b.patch(top,.554+.036*i,.654,.558+.036*i,.662,0x607581);
    // Lines end before a moving surface. They never bridge a hinge.
    const start=vintage?.519:.27;
    for(const s of [start,vintage?.632:.803,.917])
      b.patch(top,s,.114,s+.0026,.683,seam,1,7);
    for(const f of [.088,.704])b.patch(top,start,f,.966,f+.005,seam,13);
    if(vintage){
      b.patch(top,.956,.019,.991,.706,0xd5a554,2,8);
      b.patch(top,.946,.034,.951,.708,ink,1,7);
    }else{
      b.patch(top,.313,.044,.942,.063,red,15);
      b.patch(top,.162,.355,.194,.683,0x657885,2,5);
    }
  }
  b.bake(p);p.build(c.near,false);
  // Keep the dark nose in the distant silhouette, too.
  if(!vintage){
    const far=new Brushwork(),palette=new Part(.2);
    far.patch((f,a)=>skin(f,a,.021),0,0,.147,Math.PI*2,0x23313d,5,12);
    far.bake(palette);palette.build(c.far,false);
  }
}
