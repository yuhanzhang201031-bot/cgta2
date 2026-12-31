import * as T from 'three';

export const styles = {
  f14d:  { name:'F-14D',     label:'变后掠翼 · 双饰板 · 后缘襟翼', edge:'#bac4c9', panel:'#7f8d98', ribs:[.09,.27,.43,.56,.74,.9], cap:.87, accent:'#bc6d42' },
  su35:  { name:'Su-35S',    label:'前缘缝翼 · 冷蓝蒙皮 · 浮雕盖板', edge:'#c4d8e4', panel:'#7991a9', ribs:[.12,.24,.38,.53,.71,.9], cap:.94, accent:'#a04e3d' },
  av8b:  { name:'AV-8B',     label:'分片包边 · 灰绿饰面 · 双排紧固件', edge:'#b1b8ad', panel:'#6d776f', ribs:[.11,.29,.52,.64,.81,.94], cap:.91, accent:'#c39b53' },
  f117:  { name:'F-117A',    label:'石墨折面 · 低反差折线 · 双后缘面', edge:'#454e59', panel:'#272f38', ribs:[.13,.32,.46,.62,.77,.9], cap:.86, accent:'#737a7d' },
  mig21: { name:'MiG-21bis', label:'银灰拼板 · 检修口 · 三角翼收边', edge:'#d9dbd6', panel:'#909da4', ribs:[.12,.26,.4,.58,.7,.87], cap:.83, accent:'#b75639' }
} as const;
export type ModelId = keyof typeof styles;
export type Cut={ kind:string; start:number; end:number; front:number; back:number };

// Draw at texture resolution. Coordinates here are fractions of the local sheet.
// Diffuse and height share linework, so none of the hairlines are floating quads.
export function skin(id:ModelId,cuts:Cut[]){
  const art=styles[id], stealth=id==='f117', silver=id==='mig21';
  const page=document.createElement('canvas');page.width=2048;page.height=1024;
  const ctx=page.getContext('2d')!;
  const x=(n:number)=>n*page.width,y=(n:number)=>n*page.height;
  const bright=stealth?'#ffffff':'#f9faf9', ink=stealth?'#171c24':'#374450';
  const fill=(a:number,b:number,c:number,d:number,col:string,alpha=1)=>{
    ctx.globalAlpha=alpha;ctx.fillStyle=col;ctx.fillRect(x(a),y(b),x(c-a),y(d-b));
  };
  function line(v:number[],w=2,col=ink,alpha=.72,off=0){
    ctx.beginPath();ctx.strokeStyle=col;ctx.lineWidth=w;ctx.globalAlpha=alpha;
    for(let i=0;i<v.length;i+=2){
      const px=x(v[i])+off,py=y(v[i+1])+off;
      if(i===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
    }ctx.stroke();
  }
  function seam(path:number[],w=2.45){
    line(path,w+4,ink,.12);line(path,w+1,'white',.92,w*.67);
    line(path,w,ink,stealth?.85:.67);
  }
  function stud(u:number,v:number,r=2.1){
    for(const [ox,oy,rr,paint] of [[1,1,r+1,'white'],[0,0,r,ink],[-.28,-.25,r*.45,'#c8d1d1']] as const){
      ctx.beginPath();ctx.arc(x(u)+ox,y(v)+oy,rr,0,Math.PI*2);
      ctx.fillStyle=paint;ctx.globalAlpha=.78;ctx.fill();
    }
  }
  function hatch(u:number,v:number,w:number,h:number){
    const k=w*.17,t=h*.2;
    const shape=[u+k,v,u+w-k,v,u+w,v+t,u+w,v+h-t,u+w-k,v+h,u+k,v+h,u,v+h-t,u,v+t,u+k,v];
    seam(shape,3.1);
    if(!stealth)for(const a of [.19,.81])for(const b of [.18,.82])stud(u+a*w,v+b*h,2.8);
    line([u+.37*w,v+.5*h,u+.62*w,v+.5*h],4,ink,.85);
  }
  fill(0,0,1,1,bright);
  const ribs=[0,...art.ribs,1];
  for(let i=1;i<ribs.length;i++){
    const a=ribs[i-1],b=ribs[i];
    fill(a,.018,b,.98,['#c2d2dd','#eee4d7','#b4c0c4'][i%3],stealth?.24:i%2?.23:.11);
    if(stealth){
      seam([b,.04,b-.04,.3,b+.016,.61,b,.74],3);
    }else{
      seam([b,.055,b,.337,b-.011,.37,b-.011,.554,b,.59,b,.71]);
      for(let j=0;j<15;j++){
        const h=.082+j*.043;
        if(h<.30||h>.605)stud(b-.005,h);
      }
    }
    if(silver)fill(a,.385,b,.554,'#b6c8d0',i%2?.23:.04);
  }
  const fold=stealth?[.02,.22,.14,.38,.37,.23,.55,.36,.72,.26,.95,.45]:[.019,.333,.27,.331,.47,.354,.91,.354,.977,.33];
  seam(fold,stealth?4:2.2);
  seam(stealth?[.08,.52,.37,.47,.51,.65,.8,.57,.943,.65]:[.035,.56,.23,.56,.27,.587,.53,.587,.56,.563,.96,.563]);
  if(!stealth)for(let i=1;i<93;i++)stud(.03+i*.0099,.576,1.8);
  fill(0,0,1,.042,art.edge,.45);seam([0,.045,.985,.045],3);
  fill(.959,.052,1,.992,art.panel,.42);seam([.958,.045,.958,.99],3);
  if(!stealth){
    hatch(.147,.189,.07,.092);
    hatch(.316,.39,.055,.105);
    hatch(.785,.175,.083,.11);
    if(id==='f14d'){
      hatch(.46,.186,.062,.115);
      for(const u of [.117,.889]){
        for(let j=0;j<11;j++)line([u+j*.004,.469,u+j*.004,.506],3.5,ink);
        line([u-.003,.46,u+.047,.46],2.1,ink);
        for(const v of [.454,.53]){
          stud(u-.003,v,3);stud(u+.046,v,3);
        }
      }
      for(const u of [.28,.557,.743])for(let j=0;j<10;j++)stud(u+.003,.159+j*.033,2.55);
    }
    for(const u of [.105,.233,.465,.605,.874]){
      line([u,.62,u,.68],6,ink,.72);
      line([u+.005,.62,u+.005,.68],3,bright);
      for(const v of [.614,.689])stud(u,v,2.7);
    }
    for(let i=0;i<4;i++)line([.035+i*.01,.25,.035+i*.01,.316],5,ink,.67);
    if(id==='av8b'||silver){
      for(const u of [.22,.235])for(let i=0;i<20;i++)stud(u,.255+i*.019,2.3);
      for(const u of [.43,.52]){
        for(const r of [26,19,4]){
          ctx.beginPath();ctx.arc(x(u),y(.449),r,0,Math.PI*2);
          ctx.globalAlpha=.82;ctx.strokeStyle=r===19?'#fff':ink;ctx.lineWidth=3;ctx.stroke();
        }
      }
    }
    for(let i=0;i<3;i++)fill(.936,.198+i*.024,.954,.21+i*.024,art.accent);
    fill(.985,.17,.995,.83,art.accent,.8);
  }else{
    hatch(.173,.344,.064,.089);
    seam([.06,.126,.234,.126,.277,.081,.837,.081,.876,.135,.957,.135],7);
    for(const j of [.45,.64,.84]){
      seam([j,.143,j-.032,.26,j+.032,.35,j-.006,.531,j+.032,.615],5);
    }
    line([.435,.42,.535,.42,.555,.47,.58,.42,.64,.42],7,ink,.9);
    for(let i=0;i<4;i++)line([.823+i*.016,.27,.815+i*.016,.335],5,ink);
    fill(.33,.018,.945,.048,'#758193',.69);
    line([.35,.71,.58,.71,.61,.666,.97,.666],9,ink,.94);
  }
  for(const {start:a,end:b,front:c,back:d,kind} of cuts){
    const back=kind==='spoiler'?d:1;
    fill(a,c,b,back,kind==='ail'?'#adbdc8':'#c5cbcc',.32);
    seam([a,back,a,c,b,c,b,back],5);
    seam([a,c+.025,b,c+.025],2);
    if(back<1)seam([a,d,b,d],3);
    for(const u of [.08,.34,.66,.92]){
      const h=a+(b-a)*u;
      line([h,c+.008,h,c+.052],8,ink,.73);
      line([h+.001,c+.008,h+.001,c+.05],3,'white');
      if(u>.15&&u<.89)seam([h,c+.054,h,back-.008],2);
    }
    if(!stealth)for(let i=0;i<32;i++)stud(a+(b-a)*(i+.5)/32,back-.031);
  }
  seam([0,.975,1,.975],3);
  const map=new T.CanvasTexture(page);
  map.name='E2/'+id+'/panel-ink';map.colorSpace=T.SRGBColorSpace;map.flipY=false;
  map.anisotropy=4;
  return map;
}
