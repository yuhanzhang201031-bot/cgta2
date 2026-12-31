// E1 · imaginary decorative silhouettes. All coordinates below are normalized
// illustration coordinates. The only varying input is the local preview dial.
import * as T from 'three';
import {Mosaic} from './enamel.js';

const full=2*Math.PI;
const mix=(a,b,v)=>a+(b-a)*v;
const seq=n=>Array.from({length:n+1},(_,i)=>i/n);
const fog=0x101321, night=0x080d17, pewter=0xbdc3c4, pearl=0xe2dfcb;
const themes={
  f14d:{n:18,base:[0x9b8775,0x747889,0xada598,0x9c8f82],coal:0x282736,fire:0xd75524,light:0xff9f55},
  su35:{n:22,base:[0x8899ae,0xc2a789,0x9b8a83,0x8999a2],coal:0x242232,fire:0xc94b30,light:0xff8964},
  av8b:{n:14,base:[0x756753,0xa0a4a3,0x848387,0x706f70],coal:0x28283a,fire:0xc06431,light:0xfda761},
  mig21:{n:16,base:[0x956d4e,0x8a8375,0x898483,0x7a7771],coal:0x2f282c,fire:0xda562a,light:0xff924c},
  f117:{n:9,base:[0x515868,0x636576,0x4a5261,0x606477],coal:0x171825,fire:0x7c292f,light:0xf07b5c}
};
const hot=(on,a,b)=>on?b:a;
const triangle=x=>1-Math.abs(x*2-1);
const raised=u=>u===0||u===1?0:u===.5?1:.54;

function medallion(id,lod,q){
  const shell=new Mosaic(),inner=new Mosaic(),t=themes[id],fine=lod===0,far=lod===2;
  const shark=id==='su35',spin=id==='av8b',plain=id==='mig21';
  const n=far?12:t.n;
  const radius=plain?.907:spin?.84:shark?.755+.149*q:.696+.241*q;
  const crown=shark?.145:plain?0:spin?.045:.029;
  const ink=hot(q,t.coal,t.fire), highlight=hot(q,0x686571,t.light);
  const grid=far?[0,.5,1]:fine?[0,.055,.133,.5,.872,.95,1]:[0,.14,.5,.86,1];
  const ring=(a,r,z,col,tint=1)=>{
    const th=a*full/n;
    return [r*Math.cos(th),r*Math.sin(th),-z,a*3/n,z,col,tint];
  };
  const stripe=(mesh,i,rows,u=[0,.5,1])=>{
    mesh.patch((x,k)=>{
      const [r,z,color,v]=rows[k];
      return ring(i+x,r,z,color,v);
    },u,rows.map((_,j)=>j));
  };
  for(let i=0;i<n;i++){
    const pat=t.base[(i*3+Math.floor(i/3))%4], shade=.92+.07*Math.sin(23*i);
    const end=u=>1-crown*(1-triangle(u));
    const rad=y=>plain?.93:spin?mix(.97,.84,y):mix(.974,radius,y);
    const tone=(a,b)=>hot(q,a,b);
    // A continuous recessed underpaint is visible only between individual leaves.
    if(plain&&!far){
      stripe(shell,i,[[.938,-.044,0x4a4241],[.949,.61,0x171923],[.937,.95,0x2e2936]]);
    }else stripe(shell,i,far?[[.991,-.055,0x555965],[.991,.18,0x393745],[radius-.03,1-crown,0x23212a]]:[
      [.98,-.079,0x343d4a],[1.015,-.008,pewter],[1.022,.026,0x65616a],
      [1.019,.054,0x30384a],[1.013,.086,0xbcbab4],[1.004,.16,pat],
      [1.002,.179,0x333440],[.971,.195,0x151b26],[radius-.032,1-crown-.017,0x191725]
    ]);
    const blade=(u,y,d,col,bright=1)=>{
      const x=mix(.021,.979,u);
      const z=mix(.168,end(x),y);
      const camber=(plain?.006:.026)*raised(u);
      return ring(i+x,rad(y)+camber+d,z,col,shade*bright);
    };
    if(!far){
      const layers=plain?[
        [0,.008,0x272d3b],[.21,.008,pat],[.33,.015,0x725f56],
        [.355,.016,0xdbc5a9],[.37,.012,0x3c404c],[.4,.012,0x556275],
        [.6,.012,0x927759],[.705,.012,0x69494b],[.756,.012,0x5b5763],
        [.868,.012,0x555875],[.912,.017,0x353a42],[.929,.016,pewter],
        [.976,.009,0x766549],[1,-.022,pearl]
      ]:fine?[
        [0,.014,0x393a43],[.038,.032,pewter],[.07,.029,0x5a6572],
        [.104,.037,pat],[.137,.036,pat],[.156,.034,0x5b5860],
        [.195,.03,pat],[.456,.018,pat],[.622,.015,plain?0x93745e:0xac927a],
        [.736,.013,0x72657a],[.829,.01,0x4b5974],[.888,.008,0x4d4447],
        [.924,.008,0x807570],[.957,.009,0xc3b39a],[.986,.013,0x928e8b],[1,0,pearl]
      ]:[[0,.015,pewter],[.094,.034,pat],[.58,.024,pat],[.8,.008,0x585672],[.933,.01,0x725b51],[1,0,pearl]];
      const begin=shell.ix.length;
      shell.patch((x,k)=>{
        const [y,d,color]=layers[k];
        const edge=x===0||x===1;
        return blade(x,y,edge?-.02:d,color,edge?.38:x===.5?1.1:1);
      },grid,layers.map((_,j)=>j));
      // The rim folds inward as a graphic border, leaving an actual gap at both sides.
      shell.band((x,v)=>v?ring(i+mix(.021,.979,x),radius-.052,end(mix(.021,.979,x))-.008,0x756663)
        :blade(x,1,plain?-.022:0,pearl),grid);
      if(fine&&!plain){
        // A narrow inset, bevel catchlights, paired graphic punch marks and serial stripes.
        for(const [u,v,d,c] of [[.177,.211,.042,0x353a46],[.211,.224,.044,pewter],
          [.785,.817,.044,0x45414a],[.817,.83,.044,0xb7ac9e]]){
          shell.band((x,y)=>blade(mix(u,v,x),mix(.205,.722,y),d-.026*y,c));
        }
        for(const x of [.281,.701]){
          shell.band((u,y)=>blade(x+.087*u,.115+y*.037,.046,y?0x313b48:pearl));
          shell.band((u,y)=>blade(x+.086*u,.775+y*.026,.024,y?0xb29d7f:0x353346));
        }
        if(i%3===1)for(let j=0;j<3;j++)
          shell.band((u,y)=>blade(.349+u*(j===1?.26:.158),.241+.029*j+.012*y,.049,0xeadab3,.79));
      }
      if(begin===shell.ix.length)throw Error('Missing relief island');
    }else{
      shell.patch((x,y)=>ring(i+x,y?radius:.969,y?end(x):.17,y?0x89848b:pat,
          (.34+.22*Math.sin((i+x)*full/n))*(x===.5?1:.72)),[0,.5,1],[0,1]);
    }
    if(plain&&!far){
      stripe(shell,i,[[.954,.425,0x2a2d31],[.964,.449,0xd3b892],[.964,.48,0x645e5d],
        [.954,.494,0x171720]]);
      stripe(shell,i,[[.954,.832,0x373340],[.967,.851,pewter],[.966,.889,0x5c494a],[.954,.901,fog]]);
      if(fine)for(const off of [.12,.82])
        shell.band((x,y)=>ring(i+off+.069*x,.967,.521+.04*y,y?0x3d3032:pearl));
    }
    // Graduated inner recess. Imaginary light seeps between staggered enamel ribs.
    const rows=far?[[radius,1,0x71665d],[radius-.063,.872,0x443a3a],[.57,.58,night],[.43,.49,ink],[.33,.48,tone(0x494852,t.light)],[.25,.41,night],[0,.426,0x171724]]:
      [[radius-.002,1,0xb2a18c],[radius-.047,.992,0x776e66],
       [radius-.071,.958,0x2c2b36],[radius-.074,.908,tone(0x4a4448,0x5e4446)],
       [radius-.075,.874,0x24222c],[radius-.093,.844,tone(0x665854,0x825642)],
       [.642,.587,tone(0x1f202b,0x321c23)],[.617,.557,0x110f18],
       [.603,.544,tone(0x5a4d50,0x974938)],[.584,.504,tone(0x332c34,0x572c2a)],
       [.56,.464,tone(night,0x431e22)],[.544,.41,fog]];
    inner.patch((x,j)=>{
      const [r,z,color]=rows[j];
      return ring(i+x,r,z-(j<(far?2:6)?1:0)*(1-end(x)),color,(x===0||x===1)?.51:1);
    },far?[0,.5,1]:[0,.083,.5,.92,1],rows.map((_,j)=>j));
    if(far){
      if(spin&&i===0)for(const y of [-.52,-.26,0,.26,.52]){
        const wide=Math.sqrt(.69*.69-y*y);
        inner.band((u,v)=>[(2*u-1)*wide,y+.123*v,-.78,u,v,v?0x958479:0x2e343b]);
      }
      continue;
    }
    if(fine){
      for(const off of [.036,.53])inner.patch((x,y)=>{
        const a=x*.12+off, endZ=.858-(1-end(a));
        return ring(i+a,mix(.603,radius-.112,y),mix(.564,endZ,y),x===.5?0x8e7b6b:0x292830,.37+.38*y);
      },[0,.5,1],[0,1]);
    }
    if(spin){
      stripe(inner,i,[[.56,.46,0x171924],[.002,.45,night]]);
      if(i===0){
        // A rotating badge with parallel stripes recalls the original side motif.
        for(let row=-3;row<=3;row++){
          const y=row*.187;
          const strip=[[-.069,.74,night],[-.043,.78,0x42435a],[-.015,.796,0xbab09e],
            [.009,.784,0x67564f],[.051,.744,0x443947],[.065,.706,0x262331]];
          shell.patch((u,k)=>{
            const [off,z,c]=strip[k],v=y+off;
            const x=(u*2-1)*Math.sqrt(.715*.715-v*v);
            return [x,v,-z,2*u,v,c,.5+Math.sin(Math.PI*u)*.46];
          },seq(12),strip.map((_,k)=>k));
          inner.band((u,v)=>{
            const yy=y-.096+v*.035;
            return [(u*2-1)*Math.sqrt(.67*.67-yy*yy),yy,-.696,u,yy,v?ink:highlight,
              .18+.65*Math.sin(Math.PI*u)];
          },seq(10));
        }
      }
      continue;
    }
    // Stacked, slightly offset arcs form a painted rosette deep in the opening.
    const recess=[
      [.55,.429,0x171825],[.515,.408,ink],[.492,.421,highlight],
      [.48,.427,tone(0x5d4541,t.fire)],[.46,.382,0x251921],
      [.431,.38,0x12131c],[.404,.39,tone(0x373544,0x994632)],
      [.331,.411,tone(0x171823,0x441d22)],[.304,.431,ink],
      [.283,.44,tone(0x716064,0xd6884d)],[.27,.424,night],[.204,.407,tone(0x111523,0x321d24)],
      [.174,.41,tone(0x454454,0xa85d3c)],[.165,.42,night],[.11,.431,0x131a23],[.077,.447,0x4a5367],[.042,.454,0x151b27],[0,.456,0x393844]];
    stripe(inner,i,recess,[0,.25,.5,.75,1]);
    for(let j=0;j<(fine&&!shark?2:1);j++){
      const unit=fine&&!shark?.5:1;
      inner.patch((x,y)=>ring(i+unit*(j+.078+.78*x+(shark?-1:1)*y*y*1.14),mix(.307,.458,y),.447,
        x===0?0x131622:x===1?ink:highlight,(x===.35?.83:.23)*(i%3===0?.87:1)),[0,.35,1],seq(fine?4:2));
    }
    if(fine&&i<n*.62)inner.band((x,y)=>ring(i+x,.102+y*.016,.452,y?0xe0b899:0x675243));
    if(fine)inner.band((x,y)=>ring(i+.07+x*.78,mix(.202,.247,y),.445,
      y?highlight:0x0a0c17,i%2?.7:.4));
  }
  return {shell,inner};
}

function slit(lod,q){
  const shell=new Mosaic(),inner=new Mosaic(),t=themes.f117;
  const n=lod===0?t.n:lod===1?9:3;
  const bias=(q-.5)*.52;
  const tint=hot(q,t.coal,t.fire);
  const face=(i,x,y,z,c,v=1)=>[-1+2*(i+x)/n,y,-z,(i+x)/n*4,z,c,v];
  for(let i=0;i<n;i++){
    const pat=t.base[(i+1)%4];
    for(const side of [-1,1]){
      const line=side*(.49+q*.176)+bias;
      const rows=lod===2?[[side,1.006,pat],[line,1.038,pewter],[line,.455,fog]]:
        [[side*1.055,.966,0x141a23],[side*1.056,1.02,pat],
         [side*.955,1.042,0x767c83],[line+side*.093,1.075,pat],
         [line+side*.029,1.098,0xa69882],[line,1.097,0x5e5459],
         [line*.994,.96,0x242635],[line*.92,.61,tint],[line*.89,.421,night]];
      shell.patch((x,j)=>{
        const [h,z,c]=rows[j],edge=x===0||x===1;
        return face(i,x,h,z+(edge?-.028:.008),c,edge?.32:1);
      },lod===2?[0,1]:[0,.054,.5,.943,1],rows.map((_,j)=>j));
      const rows2=[[0,.32,night],[.12,.34,tint],[.195,.36,hot(q,0x56576b,t.light)],
        [.28,.38,tint],[.45,.47,0x16131d],[.7,.56,0x211c24],[1,.64,fog]];
      inner.patch((x,j)=>{
        const [h,z,c]=rows2[j];
        return face(i,x,mix(bias,line,h),z,c,(x===0||x===1)?.27:1);
      },[0,.105,.87,1],rows2.map((_,j)=>j));
      if(!lod){
        shell.band((x,y)=>face(i,.19+.61*x,mix(line+side*.095,side*.944,.4+y*.13),1.098,y?0x292838:0x827e78));
        inner.band((x,y)=>face(i,.056+.028*x,mix(bias,line,y),.685,y?0x796150:0x211f2c));
      }
    }
  }
  return {shell,inner};
}

// Only the art-viewer uses this module. No global registry or engine bindings.
export function ornament(id,anchors,materials){
  if(!Object.hasOwn(themes,id))throw Error('Unknown E1 portrait');
  const root=new T.Group(),levels=[];
  root.name='E1 · '+id;
  for(let lod=0;lod<3;lod++){
    const group=new T.Group();root.add(group);
    const make=q=>id==='f117'?slit(lod,q):medallion(id,lod,q);
    const before=make(0),after=make(1);
    const batches=['shell','inner'].map(k=>before[k].bake(after[k],lod===2?materials.distant:k==='shell'?materials.metal:materials.shade));
    const pieces=anchors.map((anchor,index)=>{
      const frame=new T.Group();
      frame.position.copy(anchor.origin);frame.quaternion.copy(anchor.rotation);
      frame.scale.set(anchor.r,anchor.h,anchor.depth);
      // Keep the side artwork attached at the v0 origin. The painted face
      // clears the surrounding low-poly skin without translating the root.
      if(id==='av8b'&&index<2){
        frame.updateMatrix();frame.matrixAutoUpdate=false;
        frame.matrix.multiply(new T.Matrix4().makeShear(0,0,0,0,-.65*Math.sign(frame.position.x),0));
      }
      frame.name='E1 · '+id+' / '+index;
      const insert=new T.Group();
      for(const draw of batches)insert.add(draw.mesh.clone());
      frame.add(insert);group.add(frame);return insert;
    });
    levels.push({batches,pieces,group});
  }
  function show(lod,q){
    const v=Number.isFinite(q)?T.MathUtils.clamp(q,0,1):0;
    levels.forEach(({group},i)=>group.visible=i===lod);
    const {batches,pieces}=levels[lod];
    batches.forEach(b=>b.pose(v));
    pieces.forEach((insert,i)=>{
      if(id==='av8b')insert.rotation.z=full*(i%2?1:-1)*v*.284;
      for(const mesh of insert.children)mesh.morphTargetInfluences[0]=v;
    });
  }
  function dispose(){
    root.removeFromParent();
    for(const level of levels)for(const b of level.batches)b.mesh.geometry.dispose();
  }
  return {root,show,dispose};
}
