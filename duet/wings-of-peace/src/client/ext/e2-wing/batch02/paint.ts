import * as T from 'three';

type Technique='edge'|'silver'|'shadow'|'heritage';
type Plate=readonly [number,number,number,number,'seal'|'lid'|'badge'];
type Artwork={name:string;label:string;technique:Technique; accent:string;
  ribs:readonly number[];tracks:readonly number[];plates:readonly Plate[];camera:[number,number]};
// Locations are fractions of each visible paint sheet. No measurements or flight data.
export const styles={
  mig29:{name:'MiG-29',label:'蓝灰嵌线 · 折肩窄盖 · 后缘分色',technique:'edge',accent:'#8d4b45',
    ribs:[.08,.23,.34,.52,.65,.82,.928],tracks:[.124,.33,.57],
    plates:[[.125,.468,.078,.104,'lid'],[.274,.468,.082,.092,'lid'],[.399,.222,.042,.06,'seal'],[.872,.462,.052,.107,'badge']],camera:[3.58,.97]},
  su25:{name:'Su-25',label:'宽拼板 · 橄榄色收边 · 双列铆点',technique:'heritage',accent:'#724837',
    ribs:[.09,.26,.445,.564,.727,.87,.974],tracks:[.115,.29,.535],
    plates:[[.214,.45,.055,.087,'seal'],[.35,.447,.064,.083,'seal'],[.525,.444,.056,.087,'seal'],[.777,.215,.056,.084,'lid']],camera:[3.32,.98]},
  a10:{name:'A-10C',label:'长直分格 · 断续浅带 · 方圆盖组',technique:'edge',accent:'#916e36',
    ribs:[.095,.189,.313,.423,.548,.645,.75,.854,.952],tracks:[.087,.243,.51,.612],
    plates:[[.241,.455,.053,.1,'lid'],[.348,.455,.052,.1,'lid'],[.423,.455,.05,.1,'lid'],[.572,.455,.041,.1,'seal'],[.872,.455,.041,.1,'seal']],camera:[3.19,.99]},
  tornado:{name:'Tornado IDS',label:'扇形轮廓展示 · 分段饰带 · 襟翼细缝',technique:'shadow',accent:'#99523b',
    ribs:[.105,.29,.392,.581,.702,.835,.931],tracks:[.14,.277,.548,.647],
    plates:[[.252,.461,.082,.103,'lid'],[.365,.459,.065,.083,'seal'],[.423,.459,.04,.063,'seal'],[.874,.383,.066,.125,'badge']],camera:[3.47,.94]},
  f5e:{name:'F-5E',label:'细银滚边 · 短划标线 · 微型检修盖',technique:'edge',accent:'#a68539',
    ribs:[.117,.316,.451,.628,.85,.941],tracks:[.083,.248,.567],
    plates:[[.246,.475,.088,.115,'lid'],[.367,.476,.068,.101,'seal'],[.508,.472,.049,.076,'seal']],camera:[3.42,1.07]},
  viggen:{name:'AJ 37 Viggen',label:'折角分格 · 双后缘面 · 暗色嵌片',technique:'shadow',accent:'#b29944',
    ribs:[.087,.218,.417,.525,.624,.755,.89],tracks:[.122,.346,.55],
    plates:[[.133,.45,.062,.071,'lid'],[.34,.22,.099,.085,'badge'],[.402,.553,.052,.063,'seal'],[.875,.211,.061,.083,'lid']],camera:[3.91,1.05]},
  kf21:{name:'KF-21',label:'浅灰折线 · 错列盖片 · 细窄翼缘',technique:'shadow',accent:'#784743',
    ribs:[.124,.266,.388,.462,.594,.713,.916],tracks:[.081,.21,.38,.557],
    plates:[[.242,.472,.074,.072,'badge'],[.34,.474,.077,.069,'badge'],[.513,.222,.06,.072,'lid'],[.872,.202,.058,.052,'seal']],camera:[3.64,.96]},
  f104c:{name:'F-104C',label:'短翼金属分区 · 双圈扣盖 · 细密压边',technique:'silver',accent:'#9b4a3e',
    ribs:[.097,.267,.437,.632,.793,.91],tracks:[.091,.267,.591],
    plates:[[.239,.47,.069,.096,'seal'],[.357,.47,.069,.096,'seal'],[.874,.219,.056,.076,'lid']],camera:[3.33,1.02]},
  me262a:{name:'Me 262 A-1a',label:'旧漆窄缝 · 分片包边 · 外翼扣件',technique:'heritage',accent:'#9a7b38',
    ribs:[.121,.207,.354,.492,.583,.706,.815,.931],tracks:[.109,.32,.572],
    plates:[[.151,.463,.035,.086,'seal'],[.544,.433,.051,.135,'lid'],[.65,.433,.051,.135,'lid'],[.878,.202,.052,.104,'seal']],camera:[3.43,.91]},
  f86f30:{name:'F-86F-30',label:'缎银拼片 · 原翼刀留白 · 环形盖组',technique:'silver',accent:'#ba9635',
    ribs:[.148,.263,.367,.496,.624,.731,.855,.947],tracks:[.11,.236,.556],
    plates:[[.222,.463,.058,.09,'seal'],[.302,.463,.058,.09,'seal'],[.382,.463,.058,.09,'seal'],[.871,.46,.058,.097,'seal']],camera:[3.62,.89]},
  mig15bis:{name:'MiG-15bis',label:'铝灰压条 · 翼刀间拼缝 · 小盖板',technique:'silver',accent:'#a45848',
    ribs:[.093,.247,.311,.442,.637,.743,.845,.94],tracks:[.095,.282,.495,.606],
    plates:[[.239,.46,.072,.086,'lid'],[.375,.461,.056,.086,'seal'],[.539,.19,.068,.091,'lid']],camera:[3.75,1.04]},
  he162a2:{name:'He 162 A-2',label:'素色拼接 · 端部收边 · 低光饰件',technique:'heritage',accent:'#885142',
    ribs:[.15,.385,.53,.723,.912],tracks:[.157,.33,.594],
    plates:[[.281,.474,.09,.111,'lid'],[.503,.458,.057,.092,'seal'],[.781,.245,.064,.102,'seal']],camera:[3.27,1.14]},
  e2839:{name:'E.28/39',label:'弧端留白 · 铆线序列 · 暖色扣盖',technique:'heritage',accent:'#ac8134',
    ribs:[.093,.218,.321,.497,.607,.774,.89],tracks:[.114,.309,.576],
    plates:[[.232,.516,.05,.081,'seal'],[.335,.516,.05,.081,'seal'],[.371,.223,.086,.088,'lid']],camera:[3.19,.89]},
  mig17f:{name:'MiG-17F',label:'三道原翼刀 · 冷银饰边 · 不等宽铝板',technique:'silver',accent:'#9f4543',
    ribs:[.089,.186,.317,.431,.56,.715,.822,.924],tracks:[.113,.247,.531,.62],
    plates:[[.24,.471,.062,.096,'lid'],[.353,.471,.056,.092,'seal'],[.515,.216,.051,.076,'seal'],[.772,.184,.051,.079,'badge']],camera:[3.91,1.06]},
  f86d:{name:'F-86D',label:'原缝翼展示 · 双线包边 · 连排盖板',technique:'silver',accent:'#928047',
    ribs:[.137,.276,.408,.594,.705,.804,.905],tracks:[.185,.305,.558],
    plates:[[.23,.47,.061,.103,'lid'],[.312,.47,.064,.105,'lid'],[.403,.47,.067,.103,'lid'],[.862,.46,.047,.086,'seal']],camera:[3.71,.94]}
} as const satisfies Record<string,Artwork>;
export type ModelId=keyof typeof styles;
export type Cut={kind:string; start:number;end:number;front:number;back:number};

// Etch grooves and their soft bevels in UV space. The v0 factory decals sit above
// this layer and are never UV-remapped. All small marks recede with mip filtering.
export function skin(id:ModelId,cuts:Cut[]){
  const s=styles[id],silver=s.technique==='silver',sharp=s.technique==='shadow';
  const width=1536,height=1024;
  const sheet=document.createElement('canvas');sheet.width=width;sheet.height=height;
  const g=sheet.getContext('2d')!;
  g.fillStyle='#fff';g.fillRect(0,0,width,height);
  const ink=sharp?'#18232c':silver?'#344553':'#293542';
  const x=(u:number)=>width*u,y=(v:number)=>height*v;
  function path(p:number[],tone:string,w:number,opacity:number,dx=0,dy=0){
    g.strokeStyle=tone;g.lineWidth=w;g.globalAlpha=opacity;g.beginPath();
    for(let i=0;i<p.length;i+=2){
      const a=x(p[i])+dx,b=y(p[i+1])+dy;
      if(i===0)g.moveTo(a,b);else g.lineTo(a,b);
    }
    g.stroke();
  }
  function groove(p:number[],w=2.1){
    path(p,ink,w+4,.14);path(p,'#ffffff',w+2,.93,w*.56,w*.66);
    path(p,ink,w,sharp?.77:.66);
  }
  function stud(u:number,v:number,r=2){
    g.globalAlpha=.85;
    for(const [off,col,size] of [[1,'white',r+1],[0,ink,r],[-.23,'#d3dce2',r*.51]] as const){
      g.beginPath();g.fillStyle=col;g.arc(x(u)+off,y(v)+off,size,0,2*Math.PI);g.fill();
    }
  }
  const breaks=[0,...s.ribs,1];
  for(let i=1;i<breaks.length;i++){
    const a=breaks[i-1],b=breaks[i];
    const tint=g.createLinearGradient(x(a),0,x(b),0);
    tint.addColorStop(0,i%3?'#d0dbe1':'#e6dece');tint.addColorStop(.92,'#fafbfc');tint.addColorStop(1,'#bdc6cb');
    g.fillStyle=tint;g.globalAlpha=silver?.76:sharp?.6:.45;
    g.fillRect(x(a),0,x(b-a),height);
    const notch=sharp?.034:silver?.005:.014;
    groove([a,.057,a,.257,a+notch,.295,a+notch,.44,a,.478,a,.68],sharp?3.3:2.3);
    if(!sharp)for(let k=0;k<29;k++){
      const t=.092+k*.0193;
      if(t<.247||t>.486)stud(a+.006,t,silver?2.05:1.85);
    }
  }
  for(const [n,t] of s.tracks.entries()){
    const f=sharp?.049:.018;
    groove([.016,t,.245,t,.29,t+f,.51,t+f,.544,t,.815,t,.845,t-f,.967,t-f],n===0?3.4:2.3);
    if(!sharp&&n===0)for(let j=1;j<98;j++)stud(.012+j*.0096,t-.015+(j>=29&&j<53?f:j>87?-f:0),1.8);
  }
  groove([.02,.03,.879,.03,.938,.083,.938,.56,.962,.677,.962,.95],3.1);
  if(sharp){
    groove([.1,.505,.3,.505,.331,.461,.492,.461,.544,.538,.852,.538],3.8);
    groove([.456,.064,.491,.117,.684,.117,.723,.064,.912,.064],3.1);
  }
  // Each model's small covers have matching painted beds, still visible at mid LOD.
  for(const [u,v,w,h,k] of s.plates){
    const p:number[]=[];
    for(let j=0;j<=24;j++){
      const a=j*Math.PI/12;
      const round=(z:number)=>Math.sign(z)*Math.pow(Math.abs(z),k==='seal'?1:.42);
      p.push(u+.566*w*round(Math.cos(a)),v+.57*h*round(Math.sin(a)));
    }
    groove(p,2.7);
    path([u-w*.21,v,u+w*.21,v],ink,4,.7);
    for(const t of [-1,1])stud(u+t*.405*w,v,2.6);
  }
  // Fine register bars, not labels or operational markings.
  for(let j=0;j<3;j++){
    const u=.875+j*.01;
    path([u,.338,u,.405-j*.015],s.accent,6,.86);
  }
  for(let j=0;j<(sharp?4:7);j++){
    const u=.13+.006*j;
    path([u,.181,u,.226],ink,3.5,.7);
  }
  if(silver)for(let j=0;j<60;j++){
    const u=.008+j*.016;
    path([u,.59,u+.01,.7],ink,.9,.07);
  }
  for(const {kind,start:a,end:b,front:c,back:d} of cuts){
    const leading=kind==='slat',first=leading?d:c,sign=leading?-1:1;
    groove([a,leading?0:.99,a,first,b,first,b,leading?0:.99],5.2);
    groove([a,first+sign*.029,b,first+sign*.029],2.2);
    for(const t of [.1,.31,.68,.9]){
      const u=a+t*(b-a);
      path([u,first,u,first+sign*.06],ink,8,.75);
      path([u+.002,first+.004*sign,u+.002,first+sign*.049],'white',2,.88);
      if(!leading&&t>.2&&t<.8)groove([u,c+.06,u,.976]);
    }
    if(!sharp)for(let j=0;j<34;j++)stud(a+(b-a)*(j+.5)/34,leading?.021:.959,1.92);
  }
  groove([.018,.974,.969,.974],3.1);
  const map=new T.CanvasTexture(sheet);
  map.flipY=false;map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.name='E2B2/'+id;
  return map;
}
