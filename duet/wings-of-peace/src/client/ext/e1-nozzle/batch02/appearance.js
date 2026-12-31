// E1/02. Hand-authored unit-space ornaments. The only animation input is the local swatch.
import * as T from 'three';
import {Mosaic} from './tessera.js';

const silver=[0x9fa9b3,0x7d838e,0x877964,0x515470,0xbbc1bd];
const plum=[0x8d7c7c,0x8b8d98,0xb09072,0x624d63,0xd3bea8];
const smoke=[0x697580,0x727077,0x927360,0x4f5a6e,0xb4af9f];
const copper=[0x9d8e80,0x7c6b62,0xb78355,0x715953,0xe0c499];
const ice=[0x7a8b9d,0x687484,0xb19679,0x485477,0xe1e0ce];
const ash=[0xb8b8b3,0x7e8686,0xa69378,0x616271,0xe3d6bd];
// Motif counts, tones and insets here are graphic choices unrelated to real equipment.
export const styles={
  mig29:{name:'MiG-29',caption:'双圆 · 银蓝细褶与斜刻线',n:23,c:silver,glow:0xff8c4b,mode:'pinstripe',tooth:.034,fold:.205},
  su25:{name:'Su-25',caption:'双直口 · 烟灰宽片与黄铜短线',n:12,c:smoke,glow:0xd57c44,mode:'band',fixed:true,tooth:0,fold:0},
  tornado:{name:'Tornado IDS',caption:'双圆 · 紫褐叠片与错色斑带',n:16,c:plum,glow:0xff673a,mode:'split',tooth:.067,fold:-.24,x:.46},
  f5e:{name:'F-5E',caption:'并列窄圈 · 冷银长楔与双划痕',n:19,c:ice,glow:0xffa857,mode:'wedge',tooth:.049,fold:.09},
  viggen:{name:'AJ 37',caption:'单圆 · 雾蓝宽脊与琥珀内圈',n:14,c:ice,glow:0xff9a44,mode:'shield',tooth:.085,fold:-.13,y:-.12},
  kf21:{name:'KF-21',caption:'双圆 · 石墨尖齿与浅银描边',n:17,c:smoke,glow:0xff6950,mode:'split',tooth:.149,fold:.04},
  f104c:{name:'F-104C',caption:'单圆 · 明银直纹与交替亮边',n:24,c:ash,glow:0xff9555,mode:'wedge',tooth:.028,fold:0,y:.07,x:.34},
  hunterf6:{name:'Hunter F.6',caption:'单直口 · 旧铜环与双排细点',n:15,c:copper,glow:0xed7f3d,mode:'dots',fixed:true,tooth:0,fold:0},
  canberrab2:{name:'Canberra B.2',caption:'分置双口 · 银灰压边与折线',n:18,c:ash,glow:0xe77e4a,mode:'shield',fixed:true,tooth:.008,fold:.055,wide:true},
  md450:{name:'MD.450B',caption:'单直口 · 青灰宽带与铜色窄环',n:10,c:silver,glow:0xeca457,mode:'band',fixed:true,tooth:0,fold:0},
  g91r3:{name:'G.91 R/3',caption:'单直口 · 暗紫细缝与短划纹',n:20,c:plum,glow:0xeb7149,mode:'pinstripe',fixed:true,tooth:.012,fold:-.07},
  j35f:{name:'J 35F',caption:'单圆 · 琥珀折面与深褐交错边',n:13,c:copper,glow:0xff7634,mode:'shield',tooth:.087,fold:.165}
};
const tau=Math.PI*2;
const mix=(a,b,q)=>a+(b-a)*q;
const seq=n=>Array.from({length:n+1},(_,i)=>i/n);
const ink=0x171b26,blue=0x252a39,black=0x0f131e;
function tiles(style,lod,warm){
  const {c,mode,glow,tooth,fixed,fold}=style;
  const fine=lod===0,far=lod===2;
  const n=far?Math.min(12,style.n):style.n;
  const outside=new Mosaic(),cavity=new Mosaic();
  const heat=(a,b)=>warm?b:a;
  const width=fixed?.866:mix(.758,.927,warm);
  const shade=mode==='band'?0x372d2a:mode==='shield'?0x37243b:mode==='wedge'?0x422c32:fixed?0x362c37:0x592d2a;
  const edgeInk=mode==='dots'?0x6f655a:mode==='wedge'?0x6d6463:fixed?0x4f4846:0x75483b;
  const uv=(a,r,z,col,v=1)=>{
    const t=a*tau/n;
    return [Math.cos(t)*r,Math.sin(t)*r,-z,a*5/n,z*1.27,col,v];
  };
  const sections=(mesh,i,rows,grid=[0,.5,1])=>{
    mesh.patch((u,j)=>{
      const [r,z,col,v]=rows[j];
      return uv(i+u,r,z,col,v);
    },grid,rows.map((_,j)=>j));
  };
  for(let i=0;i<n;i++){
    const alternate=i%2, metal=c[alternate], tint=.83+.13*Math.sin(i*21.6);
    const shift=(mode==='split'&&alternate)?.047:0;
    const tip=u=>1-tooth*Math.abs(2*u-1)-shift;
    const arc=(u,y)=>i+u+fold*y;
    if(far){
      const fill=.44+.18*Math.sin(tau*i/n);
      outside.patch((u,j)=>{
        const [r,z,k]=[[1,-.036,c[0]],[.966,.25,metal],[width,tip(u),c[4]]][j];
        return uv(i+u,r,z,k,(u===.5?1:.71)*fill);
      },[0,.5,1],[0,1,2]);
      cavity.patch((u,j)=>{
        const [r,z,k]=[[width,tip(u),0x79746f],[width-.081,.807,blue],[.662,.726,black],
          [.545,.745,heat(0x453a42,glow)],[.465,.71,black],[.232,.633,0x262938],[0,.644,black]][j];
        return uv(i+u,r,z,k);
      },[0,.5,1],[0,1,2,3,4,5,6]);
      continue;
    }
    // The base ring and exposed dark gaps are continuous. Each visible
    // painted leaf below has its own vertex island, bevels and tip border.
    const gapRadius=width-.012;
    sections(outside,i,[
      [.986,-.045,blue],[1.002,.011,c[4]],[1.006,.065,metal],[.993,.114,c[1]],
      [.999,.143,ink],[1,.16,c[4]],[.962,.206,ink],[gapRadius-.025,.958-tooth-shift,black]
    ]);
    function leaf(x,y,lift,col,v=1){
      const u=mix(.019,.981,x);
      const edge=Math.abs(x-.5)*2;
      const shoulder=(1-edge)*(fixed?.008:(mode==='shield'||mode==='wedge')?.049:.019);
      const relief=mode==='split'&&x<.46?.016:0;
      return uv(arc(u,y),mix(.958,width,y)+shoulder*(1-y*.57)+lift+relief,
        mix(.148,tip(u),y),col,v*tint);
    }
    const outer=fine?[
      [0,.021,0x494e59],[.034,.041,c[4]],[.061,.037,0x5c616c],
      [.102,.028,metal],[.172,.027,metal],[.188,.019,0x61575b],
      [.207,.025,c[0]],[.41,.021,metal],[.526,.021,c[2]],[.677,.019,c[3]],
      [.782,.013,0x4f4e5b],[.86,.011,c[2]],[.928,.008,0x585057],
      [.957,.01,c[4]],[.98,.012,c[4]],[1,0,0x84786b]
    ]:[[0,.029,c[4]],[.125,.027,metal],[.53,.019,c[2]],[.727,.013,c[3]],[.945,.012,c[1]],[1,0,c[4]]];
    const cuts=fine?[0,.06,.14,.376,.5,.728,.89,.952,1]:[0,.113,.5,.887,1];
    outside.patch((x,j)=>{
      const [y,h,k]=outer[j],edge=x===0||x===1;
      return leaf(x,y,edge?-.023:h,k,edge?(fixed?.46:.265):x===.5?1.14:1);
    },cuts,outer.map((_,j)=>j));
    outside.band((x,y)=>{
      const u=mix(.019,.981,x);
      return y?uv(arc(u,1),width-.037,tip(u)-.013,c[2]):leaf(x,1,0,c[4]);
    },cuts);
    if(fine){
      const stroke=(u,v,a,b,d,col)=>outside.band((x,y)=>leaf(mix(u,v,x)+y*d,mix(a,b,y),.044-y*.012,col));
      if(mode==='pinstripe'||mode==='wedge'){
        for(const u of [.17,.76]){
          const slope=mode==='wedge'?(u<.3?.19:-.19):.036;
          stroke(u,u+.047,.24,.808,slope,0x262634);
          stroke(u+.047,u+.062,.24,.808,slope,c[4]);
        }
      }
      if(mode==='shield'||mode==='split'){
        for(const sign of [-1,1]){
          const u=.5+.349*sign;
          stroke(u-.041,u+.041,.25,.595,-.273*sign,blue);
          stroke(u-.018,u+.019,.285,.609,-.273*sign,c[4]);
        }
      }
      if(mode==='dots'||mode==='band'||fixed){
        for(const y of mode==='band'?[.32,.58,.799]:[.43,.84]){
          const rr=mix(.96,width,y),z=mix(.148,1,y);
          sections(outside,i,[[rr+.006,z-.013,ink],[rr+.041,z,blue],
            [rr+.043,z+.013,c[4]],[rr+.04,z+.026,c[1]],[rr+.006,z+.029,blue]],seq(5));
        }
      }
      const count=mode==='dots'?4:2;
      for(const a of seq(count-1)){
        const u=.167+.582*a;
        stroke(u,u+.075,.093,.143,0,ink);
        stroke(u+.006,u+.071,.104,.118,0,c[4]);
        if(mode==='dots')stroke(u,u+.079,.643,.675,0,c[4]);
      }
      if((i+1)%4===0)for(let d=0;d<3;d++)
        stroke(.228,.228+(d===1?.18:.101),.69+.033*d,.708+.033*d,0,0xe6ce9f);
    }
    // Concentric textile-like lining sits in front of the static v0 print.
    // The cutout remains visible through the centre on the two detailed tiers.
    const inside=[
      [width,.001,c[4]],[width-.034,.013,0x8a7660],[width-.061,.038,blue],
      [width-.068,.06,heat(0x383343,edgeInk)],[width-.076,.08,0x252331],
      [.648,.24,heat(ink,shade)],[.617,.255,black],
      [.608,.246,heat(0x564657,glow)],[.591,.25,heat(0x5b5155,fixed?edgeInk:glow)],
      [.56,.256,ink],[.47,.274,black]
    ];
    const inward=(u,j)=>{
      const [r,d,col]=inside[j];
      const z=j<5?tip(u)-d*(1.02-tooth*2):1-d;
      return uv(arc(u,1),r,z,col,(u===0||u===1)?.44:1);
    };
    cavity.patch(inward,fine?[0,.072,.5,.905,1]:[0,.5,1],inside.map((_,j)=>j));
    if(fine){
      for(const a of [0,.5]){
        cavity.band((x,y)=>{
          const u=a+.055+.134*x;
          return uv(arc(u,1),mix(.642,width-.079,y),mix(.774,tip(u)-.065,y),
            x===.5?c[2]:0x282533,(.35+.31*y));
        },[0,.5,1]);
      }
    }
    if(mode==='dots'||mode==='band'){
      sections(cavity,i,[[.579,.749,ink],[.552,.754,c[1],.41],[.541,.76,heat(blue,glow),.41],
        [.525,.744,black],[.494,.74,blue],[.481,.76,heat(ink,glow),.48],[.457,.731,black]],seq(fine?5:2));
      if(mode==='dots')for(const offset of [.083,.414,.746])
        cavity.band((a,b)=>uv(i+offset+.143*a,.55+b*.022,.762,heat(c[1],glow),.83));
      continue;
    }
    const rays=mode==='pinstripe'||mode==='wedge'?2:1;
    for(let j=0;j<rays;j++)cavity.patch((x,y)=>{
      const u=(j+.082+x*.816)/rays;
      const corner=mode==='split'?(alternate?-1:1)*.21*y:mode==='shield'?.24*Math.abs(y-.5):mode==='wedge'?-.34*y*y:.05*y;
      return uv(arc(u,1)+corner,mix(.477,.553,y),.742+.014*Math.sin(Math.PI*y),
        x===0?black:x===1?c[2]:heat(0x423937,glow),x===.45?(fixed?.36:mode==='split'?.64:.76):.32);
    },[0,.45,1],fine?[0,.55,1]:[0,1]);
  }
  return {outside,cavity};
}

export function decorate(id,ends,materials){
  const style=styles[id];
  if(!style)throw Error('Unknown second-batch ID');
  const root=new T.Group(), levels=[];
  root.name='E1/02 · '+id;
  for(let lod=0;lod<3;lod++){
    const group=new T.Group();root.add(group);
    const cold=tiles(style,lod,0),warm=tiles(style,lod,1);
    const batches=['outside','cavity'].map(k=>cold[k].bake(warm[k],
      lod===2?materials.distant:k==='outside'?materials.metal:materials.shade));
    const pieces=ends.map((anchor,i)=>{
      const object=new T.Group();
      object.name=root.name+' / '+(i+1);
      object.position.copy(anchor.origin);
      object.quaternion.copy(anchor.orientation);
      object.scale.set(anchor.radius,anchor.radius,anchor.depth);
      for(const b of batches)object.add(b.mesh.clone());
      group.add(object);
      return object;
    });
    levels.push({group,batches,pieces});
  }
  function show(lod,value){
    const q=Number.isFinite(value)?T.MathUtils.clamp(value,0,1):0;
    levels.forEach((layer,i)=>layer.group.visible=i===lod);
    const {batches,pieces}=levels[lod];
    for(const b of batches)b.pose(q);
    for(const part of pieces)for(const mesh of part.children)mesh.morphTargetInfluences[0]=q;
  }
  function dispose(){
    root.removeFromParent();
    for(const l of levels)for(const b of l.batches)b.mesh.geometry.dispose();
  }
  return {root,show,dispose};
}
