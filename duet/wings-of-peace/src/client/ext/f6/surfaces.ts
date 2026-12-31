import { F6, type F6Id } from './palette'
import { Painter, blend, curve, lerp, type Chart } from './painter'

type Panel='main'|'tail'|'fin'|'root'
// span, front and back brush edges, rise, bevel depth
const designs:Record<F6Id,Record<Panel,number[][]>>={
  fa18c:{
    root:[[.32,-3.02,1.65,.168,.085],[.599,-2.42,1.68,.175,.077],[.837,-1.64,1.84,.189,.068],[1.02,-.736,1.88,.196,.059],[1.36,-.103,1.85,.179,.049],[1.78,.347,1.936,.166,.025]],
    main:[[.535,-.427,2.35,.128,.122],[1.51,.154,2.327,.151,.102],[2.974,1.047,2.399,.12,.078],[3.534,1.4,2.431,.098,.055],[3.73,1.556,2.37,.097,.032]],
    tail:[[.614,2.66,4.03,-.04,.085],[1.28,3.066,4.29,-.123,.063],[2.35,3.779,4.494,-.254,.032],[2.433,3.948,4.451,-.264,.021]],
    fin:[[.196,1.774,3.969,.713,.113],[.609,2.17,4.029,.87,.085],[1.761,3.276,4.203,1.254,.041],[1.868,3.494,4.151,1.309,.025]]
  },
  ea18g:{
    root:[[.384,-3.17,1.65,.18,.102],[.886,-2.31,1.968,.202,.094],[1.316,-1.264,2.06,.207,.086],[1.441,-.54,2.07,.208,.077],[1.743,-.08,2.199,.184,.068],[2.098,.348,2.27,.15,.027]],
    main:[[.884,-.686,2.47,.097,.148],[1.68,-.104,2.551,.126,.117],[2.174,.119,2.62,.122,.102],[3.604,1.066,2.536,.108,.076],[4.06,1.363,2.511,.114,.054],[4.215,1.246,2.59,.133,.04]],
    tail:[[.704,2.48,4.21,.002,.095],[1.48,2.973,4.383,-.092,.077],[2.793,3.827,4.728,-.211,.045],[2.817,4.113,4.704,-.22,.025]],
    fin:[[.201,1.34,4.05,.849,.12],[.76,1.986,4.149,1.022,.095],[1.997,3.071,4.37,1.421,.045],[2.083,3.156,4.388,1.45,.031]]
  },
  f16v:{
    root:[[.36,-2.61,1.56,.055,.086],[.689,-1.722,1.79,.1,.075],[.85,-.941,2.03,.11,.071],[1.29,-.408,2.159,.104,.044],[1.669,-.015,2.099,.084,.021]],
    main:[[.42,-1.316,2.464,.032,.13],[1.192,-.63,2.396,.066,.11],[2.19,.265,2.401,.057,.073],[3.125,1.112,2.397,.053,.054],[3.28,1.262,2.422,.054,.043]],
    tail:[[.417,2.33,3.67,-.074,.105],[.951,2.664,3.976,-.128,.078],[1.821,3.375,4.541,-.218,.042],[1.931,3.53,4.51,-.221,.024]],
    fin:[[.408,.474,3.948,0,.113],[.826,1.506,3.816,0,.08],[2.303,2.911,4.199,0,.041],[2.451,3.003,4.201,0,.025]]
  }
}

function blade(p:Painter,id:F6Id,kind:Panel,s:number){
  const c=F6[id], rows=designs[id][kind], fin=kind==='fin'
  const m=(rows.length-1)*p.steps(4,2,1), n=p.steps(8,5,3)
  // Two softly crowned sides and a closed edge strip.
  const side=(sign:number):Chart=>{
    return p.grid((u,v)=>{
      const [x,front,aft,rise,depth]=curve(rows,u*(rows.length-1),kind==='root')
      const y=rise+sign*depth*(.24+.76*Math.sin(v*Math.PI)**.7)
      return fin?[y*s,x,lerp(front,aft,v)]:[x*s,y,lerp(front,aft,v)]
    },m,n,(u,v)=>{
      const hue=fin?c.dark:sign<0?c.low:c.base
      return blend(hue,c.high,(v===0?.22:0)+.054*u)
    })
  }
  const a=side(1),b=side(-1)
  for(const e of [0,1])for(const end of [true,false]){
    p.grid((t,h)=>{
      const u=end?e:t,v=end?t:e
      const x=a(u,v),y=b(u,v)
      return [lerp(x[0],y[0],h),lerp(x[1],y[1],h),lerp(x[2],y[2],h)]
    },end?n:m,1,e===0?c.high:c.low)
  }
  for(const [i,f] of [a,b].entries()){
    const light=i===0?c.high:blend(c.low,c.high,.4)
    const seam=blend(c.ink,i===0?c.base:c.low,.55)
    if(fin){
      p.band(f,.8,1,0,1,c.stripe,p.steps(5,3,2),n)
      if(p.far)continue
      p.band(f,.762,.792,0,1,c.high,2,n)
      const side=((s>0)===(i===0))
      const face:Chart=(x,y)=>f(1-y,side?x:1-x)
      p.shape(face,[[.028,.577],[.61,.469],[.54,.533],[.018,.634]],c.stripe,8,2)
      p.shape(face,[[.096,.641],[.55,.56],[.439,.616],[.08,.668]],c.high,8,2)
      p.band(f,.119,.8,.787,.802,0x0e2432,12,1,'print')
      p.number(face,c.number,.248,.354,.183,id==='f16v'?.112:.135,c.high)
      if(p.near){
        p.band(f,.23,.272,.23,.78,c.low,2,7)
        p.band(f,.23,.272,.245,.576,c.high,1,6,'ink')
        for(let j=0;j<6;j++)p.band(f,.264,.767,.846+j*.018,.851+j*.018,blend(c.dark,c.low,.25),9,1,'print')
        for(const e of [.407,.641,.759])p.band(f,e,e+.004,.015,.976,c.low,1,9)
      }
    }else if(kind==='root'){
      if(p.far)continue
      p.band(f,.1,.949,.012,.069,c.dark,16,2)
      p.band(f,.15,.945,.069,.099,c.stripe,15,1)
      if(p.near){
        p.band(f,.215,.784,.142,.151,seam,16,1)
        p.band(f,.307,.314,.082,.65,seam,1,9)
      }
    }else{
      const wing=kind==='main',g=id==='ea18g',v=id==='f16v'
      const cut=wing?(g?.58:v?.622:.642):.694
      const a0=wing?(v?.15:g?.081:.062):.06
      const skew:Chart=(u,t)=>f(u+(1-u)*t*(v?.43:g?.14:.22),t)
      p.band(skew,cut,1,0,1,c.dark,p.steps(8,5,3),n)
      p.band(skew,cut-a0,cut,0,1,c.stripe,p.steps(4,2,1),n,'print')
      if(p.far)continue
      p.band(skew,cut-a0-.039,cut-a0-.013,0,1,light,2,n,'print')
      p.band(skew,cut+.031,cut+.06,0,1,c.high,2,n,'print')
      if(g&&wing)p.band(f,.759,.963,0,1,c.stripe,8,n,'print')
      if(v&&wing)p.shape(f,[[.34,.012],[.445,.012],[.382,.243],[.261,.372]],c.dark,8,5)
      p.band(f,.042,cut-a0-.053,.024,.065,c.low,m,2)
      const line=wing?.781:.728
      p.band(f,.05,.986,line,line+.012,c.ink,m,1,'ink')
      p.band(f,.085,.868,line+.015,line+.028,light,m,1,'ink')
      if(!p.near)continue
      for(const u of wing?[.223,.472,.693,.858]:[.365,.761]){
        p.band(f,u,u+.0026,.146,1,seam,1,n,'ink')
        p.band(f,u+.004,u+.0064,.146,1,light,1,n,'ink')
        p.band(f,u-.008,u+.013,line-.02,line+.055,c.ink,2,2,'ink')
      }
      p.band(f,.087,.986,.147,.153,seam,m,1,'ink')
      p.band(f,.086,.948,.626,.632,seam,m,1,'ink')
      if(wing){
        if(!v)p.band(f,.224,.325,.313,.444,blend(c.low,c.base,.56),4,3)
        for(let j=0;j<11;j++){
          const t=.159+j*.057
          p.band(f,t,t+.01,.733,.742,c.low,1,1,'ink')
        }
        // Abstract two-stroke gull mark.
        const e:Chart=(u,v)=>f(.366+u*.175,.422+v*.206)
        p.shape(e,[[.039,.02],[.5,.309],[.5,.684],[.021,.143]],c.dark,4,3,'ink')
        p.shape(e,[[.5,.309],[.966,.022],[.98,.157],[.5,.684]],c.dark,4,3,'ink')
        for(const x of [.172,.222,.272])p.band(f,x,x+.025,.502,.532,c.stripe,2,1,'ink')
        if(!g)p.number(skew,c.number,.748,.245,.081,.285,c.high)
      }
    }
  }
}
export function surfaces(p:Painter,id:F6Id){
  for(const s of [-1,1]){
    blade(p,id,'root',s)
    blade(p,id,'main',s)
    blade(p,id,'tail',s)
    if(id!=='f16v'||s===1)blade(p,id,'fin',s)
  }
}

