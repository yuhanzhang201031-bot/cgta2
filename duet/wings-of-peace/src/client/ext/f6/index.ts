import { Group, LOD, Mesh } from 'three'
import { F6, F6_IDS, F6_TIERS, type F6Id, type F6Tier } from './palette'
import { Painter, blend, curve, pow, tau, type Chart } from './painter'
import { surfaces } from './surfaces'

export { F6, F6_IDS, F6_TIERS, type F6Id, type F6Tier }

// Longitudinal strokes in arbitrary illustration units. Rows describe the outside
// of the exhibit only. The painted dark ends are closed, solid surfaces.
type Lines = number[][]
const bodies:Record<F6Id,Lines>={
  fa18c:[
    [-5.3,0,-.15,.012,.012],[-5.03,0,-.115,.186,.145],[-4.36,0,-.064,.36,.31],
    [-3.45,0,.012,.444,.404],[-2.65,0,.057,.52,.454],[-1.55,0,.06,.68,.48],
    [-.8,0,.04,.88,.48],[.4,0,.02,1.06,.469],[1.67,0,.01,1.02,.439],
    [2.53,0,0,.92,.405],[3.55,0,-.04,.82,.347],[4.25,0,-.046,.69,.25]],
  ea18g:[
    [-5.48,0,-.12,.012,.012],[-5.21,0,-.067,.19,.151],[-4.13,0,.004,.435,.35],
    [-3.1,0,.05,.513,.442],[-2.3,0,.06,.58,.5],[-1.42,0,.06,.84,.515],
    [-.68,0,.035,1.196,.553],[.24,0,.02,1.258,.53],[1.39,0,0,1.225,.512],
    [2.84,0,-.006,1.094,.454],[3.94,0,-.035,.933,.368],[4.28,0,-.045,.715,.262]],
  f16v:[
    [-5.08,0,-.078,.014,.014],[-4.61,0,-.012,.24,.191],[-3.94,0,.036,.38,.308],
    [-3.18,0,.073,.477,.395],[-2.36,0,.067,.552,.432],[-1.58,0,.032,.62,.495],
    [-.86,0,0,.69,.566],[.33,0,-.029,.74,.633],[1.37,0,-.032,.698,.657],
    [2.58,0,-.015,.61,.61],[3.53,0,0,.517,.493],[4.16,0,0,.482,.46]]
}
const bubbles:Record<F6Id,Lines>={
  fa18c:[[-3.64,0,.29,.13,.052],[-3.37,0,.37,.26,.191],[-2.91,0,.45,.312,.296],[-2.39,0,.468,.31,.302],[-2.02,0,.481,.278,.225],[-1.65,0,.489,.148,.06]],
  ea18g:[[-3.92,0,.305,.135,.06],[-3.53,0,.415,.284,.237],[-3.06,0,.492,.357,.338],[-2.48,0,.51,.357,.319],[-1.77,0,.532,.363,.316],[-1.26,0,.538,.304,.235],[-.78,0,.536,.127,.055]],
  f16v:[[-3.82,0,.274,.133,.064],[-3.35,0,.411,.308,.27],[-2.68,0,.468,.393,.458],[-2.14,0,.481,.388,.43],[-1.78,0,.49,.331,.31],[-1.33,0,.491,.202,.065]]
}
function oval(p:Painter,rows:Lines,paint:number|((u:number,v:number)=>number),power=1,layer:'enamel'|'metal'|'glass'='enamel',ends?:[number,number],dense=false){
  const n=p.steps(dense?40:24,dense?20:14,dense?10:8)
  const m=p.steps(dense?5:3,2,1)*(rows.length-1)
  const f=p.grid((u,v)=>{
    const [d,x,y,w,h]=curve(rows,u*(rows.length-1))
    return [x+w*pow(Math.sin(v*tau),power),y+h*pow(Math.cos(v*tau),power),d]
  },m,n,paint,layer,true)
  const end=(u:number)=>typeof paint==='number'?paint:paint(u,0)
  p.cap(f,0,n,ends?.[0]??end(0),layer);p.cap(f,1,n,ends?.[1]??end(1),layer)
  return f
}
function shell(p:Painter,id:F6Id){
  const c=F6[id], v=id==='f16v',g=id==='ea18g'
  const shade=(a:number,t:number)=>blend(c.low,a,.35+.63*(.5+.5*Math.cos(t*tau)))
  const f=oval(p,bodies[id],(u,t)=>shade(u<.184?blend(c.low,c.ink,.15):c.base,t),v?.95:g?.744:.832,'enamel',undefined,true)
  if(!p.far){
    for(const u of [.182,.269,.454,.637,.817,.909])p.band(f,u-.00065,u+.00065,0,1,blend(c.base,c.ink,.53),1,p.steps(56,30,12),'ink')
    for(const s of [-1,1]){
      const side:Chart=(u,t)=>f(u,t*s)
      p.shape(side,[[.19,0],[.48,0],[.425,.115],[.253,.101]],c.dark,16,8,'foil')
      p.shape(side,[[.242,.095],[.47,.108],[.453,.128],[.27,.115]],c.stripe,15,3)
      if(p.near){
        p.bar(side,[.20,.222],[.423,.222],.0018,blend(c.ink,c.base,.55),21)
        for(let j=0;j<12;j++)p.band(side,.275+j*.0046,.2765+j*.0046,.218,.221,c.ink,1,1,'ink')
        p.number(side,c.number,s>0?.277:.349,.15,s>0?.029:-.029,.052,c.dark)
        p.band(side,.245,.257,.176,.187,c.stripe,2,2)
        p.band(side,.245,.257,.188,.195,c.dark,2,2)
        for(const u of [.52,.683,.854])for(let i=0;i<4;i++)
          p.band(side,u+i*.005,u+i*.005+.0026,.017,.072,c.low,1,5)
        for(const x of [.304,.436,.636,.776]){
          p.bar(side,[x,.355],[x+.044,.356],.002,c.ink,7)
          p.bar(side,[x,.355],[x,.41],.0012,c.low,7)
          p.bar(side,[x+.044,.356],[x+.044,.411],.0012,c.low,7)
          p.bar(side,[x,.41],[x+.044,.411],.002,c.ink,7)
        }
      }
    }
  }
  // Opaque enamel glazing with an illustrated sky reflection, no cabin inside.
  const gl=oval(p,bubbles[id],(u,t)=>{
    const y=Math.cos(t*tau)
    const sky=blend(0x0c2032,c.glass,Math.max(0,y-.08)**1.55)
    return blend(sky,0xe1f7ff,Math.pow(Math.max(0,Math.cos((t-.063)*tau)),16)*(.29+.12*Math.sin(u*5)))
  },1,'glass',undefined,true)
  if(!p.far){
    const bow=(u:number,w:number)=>{
      p.band(gl,u-w,u+w,-.25,.25,c.dark,3,36)
      p.band(gl,u-w*.69,u+w*.37,-.25,.25,c.base,2,36,'print')
    }
    bow(g?.302:v?.718:.339,.019)
    if(g)bow(.563,.024)
    for(const s of [-1,1]){
      p.band(gl,0,1,s*.211,s*.246,c.dark,32,3)
      if(p.near){
        p.band(gl,.19,.81,s*.137,s*.142,blend(c.glass,0xe6f6ff,.35),36,2)
        p.band(gl,.21,.76,s*.209,s*.215,c.high,27,2,'ink')
      }
    }
  }
}
function appendages(p:Painter,id:F6Id){
  const c=F6[id],v=id==='f16v',g=id==='ea18g'
  const sc=(a:number)=>blend(c.low,c.base,.48+.49*Math.cos(a*tau))
  if(v){
    const ch=oval(p,[[-2.27,0,-.513,.414,.233],[-2.17,0,-.514,.475,.284],[-1.71,0,-.49,.508,.327],[-.82,0,-.384,.562,.387],[.59,0,-.246,.576,.404],[1.82,0,-.133,.482,.349]],(u,t)=>sc(t),.81,'enamel',[0x132739,c.low])
    p.band(ch,0,.179,0,1,c.dark,3,32)
    if(!p.far)p.band(ch,.175,.232,0,1,c.stripe,2,32,'print')
    for(const s of [-1,1]){
      const shoulder=oval(p,[[-1.81,.43*s,.237,.1,.055],[-1.18,.508*s,.247,.232,.196],[-.3,.58*s,.256,.251,.258],[1.36,.576*s,.24,.237,.217],[2.28,.496*s,.189,.159,.158],[2.7,.426*s,.157,.081,.071]],(u,t)=>blend(c.base,c.dark,.25+.61*Math.cos(t*tau)),.79)
      if(!p.far){
        p.band(shoulder,.09,.874,.079*s,.118*s,c.stripe,28,3)
        for(const a of [.2,.405,.66,.807])p.band(shoulder,a,a+.004,-.23,.23,c.ink,1,19,'ink')
      }
      // Tiny underside silhouette strokes.
      oval(p,[[2,.35*s,-.383,.04,.064],[2.61,.363*s,-.455,.043,.198],[3.17,.365*s,-.49,.026,.232],[3.3,.365*s,-.451,.021,.132]],c.low)
    }
  }else{
    for(const s of [-1,1]){
      const a=g?.81:.706,h=g?.426:.353
      const contour:Lines=g?
        [[-1.64,a*s,-.169,.418,h],[-1.52,.847*s,-.166,.461,.45],[-.84,.87*s,-.15,.459,.457],[.17,.832*s,-.12,.443,.464],[1.46,.72*s,-.085,.51,.49],[2.54,.605*s,-.05,.547,.511],[3.92,.548*s,-.048,.431,.42],[4.27,.536*s,-.052,.393,.383]]:
        [[-1.46,a*s,-.142,.315,h],[-1.38,.725*s,-.138,.347,.379],[-.63,.729*s,-.13,.38,.415],[.41,.699*s,-.114,.404,.436],[1.46,.656*s,-.067,.437,.45],[2.66,.563*s,-.051,.464,.439],[3.734,.482*s,-.037,.399,.395],[4.28,.47*s,-.04,.35,.345]]
      const side=oval(p,contour,(u,t)=>sc(t),g?.557:.936,'enamel',[0x0e192a,c.low],true)
      p.band(side,0,.143,0,1,c.dark,3,p.steps(44,23,10))
      if(!p.far){
        p.band(side,.142,.164,0,1,c.stripe,2,44,'print')
        p.band(side,.166,.176,0,1,c.high,1,44)
        for(const u of [.304,.437,.713,.857])p.band(side,u-.001,u+.001,.08*s,.481*s,blend(c.low,c.ink,.45),1,26)
        if(p.near)for(let i=0;i<10;i++)p.band(side,.655+i*.009,.66+i*.009,s*.276,s*.32,c.ink,1,4,'ink')
      }
    }
  }
  for(const s of v?[0]:[-1,1]){
    const x=s*(g?.536:.47),y=v?0:g?-.052:-.04,r=v?.49:g?.394:.35,d=v?4.08:4.19
    const end=oval(p,[[d,x,y,r,r],[d+.11,x,y,r*1.059,r*1.059],[d+.17,x,y,r*.982,r*.982],[d+.494,x,y,r*.89,r*.89],[d+.525,x,y,r*.81,r*.81]],(u,t)=>blend(0x354152,0x91979d,(1+Math.cos(t*tau))*.37),1,'metal',[0x323e48,0x111c2b])
    if(!p.far){
      p.band(end,.18,.285,0,1,0x282e3a,3,32)
      const coin:Chart=(u,t)=>[x+r*u*Math.sin(t*tau),y+r*u*Math.cos(t*tau),d+.525]
      p.band(coin,.657,.705,0,1,0x3e4b5b,1,36)
      p.band(coin,.575,.587,0,1,0x897a68,1,36)
      p.band(coin,.019,.567,0,1,(u)=>blend(0x161923,0x27303a,u),2,36)
      p.band(end,.32,.361,0,1,0xc8bb9d,1,32)
      if(p.near)for(let i=0;i<24;i++)p.band(end,.47,.777,i/24,(i+.12)/24,0x384654,3,1,'ink')
    }
  }
  const back:Lines=v?[[.48,0,.499,.159,.07],[1.45,0,.55,.168,.176],[2.08,0,.56,.188,.22],[3.38,0,.419,.185,.213],[3.95,0,.439,.106,.093]]:
    g?[[-1.28,0,.456,.286,.169],[-.34,0,.46,.376,.264],[.8,0,.445,.37,.222],[2.05,0,.366,.272,.173],[3.55,0,.248,.116,.091]]:
    [[-2.03,0,.407,.211,.144],[-1.24,0,.437,.304,.198],[.63,0,.396,.32,.155],[2.35,0,.337,.213,.1],[3.61,0,.231,.133,.068]]
  const spine=oval(p,back,(u,t)=>blend(c.base,c.low,.35-.3*Math.cos(t*tau)))
  if(!p.far){
    p.band(spine,.17,.873,-.03,.03,c.dark,28,4)
    p.band(spine,.193,.782,-.011,.011,c.stripe,25,2,'print')
  }
}

export function makeF6Shell(id:F6Id, tier:F6Tier='near'):Group {
  if(!F6_IDS.includes(id)||!F6_TIERS.includes(tier))throw new RangeError('Unknown F6 exhibit or detail tier')
  const art=new Painter(tier)
  shell(art,id)
  appendages(art,id)
  surfaces(art,id)
  return art.finish('f6/'+id+'/'+tier)
}
export function makeF6Lod(id:F6Id):LOD{
  const view=new LOD()
  view.name='f6/'+id
  view.addLevel(makeF6Shell(id,'near'),0)
  view.addLevel(makeF6Shell(id,'mid'),26,.09)
  view.addLevel(makeF6Shell(id,'far'),60,.09)
  return view
}
/** Only dispose an exhibit you own. Separate calls never share GPU resources. */
export function releaseF6(root:Group | LOD){
  root.traverse(child=>{
    if(child instanceof Mesh){
      child.geometry.dispose()
      for(const m of [child.material].flat())m.dispose()
    }
  })
  root.removeFromParent()
}

