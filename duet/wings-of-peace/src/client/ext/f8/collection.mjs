/**
 * Wings of Peace · F8. Original, deliberately stylised display miniatures.
 * Coordinates are arbitrary drawing units. All details are solid decoration.
 * Pass the host's Three.js namespace to createF8Shell. No registry side effects.
 */
export const f8Catalog = Object.freeze([
  {id:'f8-kfir', name:'幼狮', en:'Kfir', palette:'岩沙与鼠尾草', code:'01', tint:'#a46635', traits:'窄前身、小前翼、折线三角翼', related:'mirage3c · 幻影 IIIC'},
  {id:'f8-lavi', name:'狮', en:'Lavi', palette:'象牙白与朱红', code:'02', tint:'#be4233', traits:'圆弧舱盖、宽前翼、截尖主翼', related:'gripen · 鹰狮（名称近似）'},
  {id:'f8-gr3', name:'鹞 GR.3', en:'Harrier GR.3', palette:'苔绿与板岩灰', code:'03', tint:'#57694f', traits:'低舱线、深色长鼻、下折翼梢', related:'av8b · AV-8B 鹞 II'},
  {id:'f8-frs1', name:'海鹞', en:'Sea Harrier FRS.1', palette:'深海蓝与贝壳白', code:'04', tint:'#355d80', traits:'高舱线、圆钝鼻、后掠尾尖', related:'av8b · AV-8B 鹞 II'}
].map(Object.freeze));

const mix=(a,b,t)=>a+(b-a)*t;
const clip=a=>Math.min(1,Math.max(0,a));
const {sin,cos,PI}=Math;
const TAU=PI*2;
// Piecewise interpolation through a hand-drawn family of loops or ribs.
function curves(rows){
  return t=>{
    const s=clip(t)*(rows.length-1), i=Math.min(rows.length-2,Math.floor(s));
    return rows[i].map((x,k)=>mix(x,rows[i+1][k],s-i));
  };
}
const params=(rows,z)=>{
  const i=Math.max(1,rows.findIndex(v=>v[0]>=z));
  if(z>=rows.at(-1)[0])return 1;
  return (i-1+clip((z-rows[i-1][0])/(rows[i][0]-rows[i-1][0])))/(rows.length-1);
};
const schemes=[
  ['#d9b481','#97a67f','#ae7955','#bdcfd2','#393e3f','#f1ae3f','#495546'],
  ['#e8e9e5','#eeefe9','#f5f4ed','#bbcad2','#303e49','#df4538','#2d4c75'],
  ['#546650','#727979','#424e46','#89948e','#252e2e','#f6c84c','#c2c6b3'],
  ['#405971','#435e77','#354e69','#e3e3d7','#273747','#d84d42','#e8e6d9']
];
// z, half-width, half-height, vertical centre. These are art paths, not dimensions.
const bodies=[
  [[-4.75,.018,.018,-.13],[-4.53,.098,.1,-.1],[-4.04,.23,.238,-.065],[-3.5,.344,.343,-.02],[-2.94,.39,.4,.015],[-2.35,.425,.454,.043],[-1.83,.46,.49,.042],[-1.17,.52,.502,.035],[-.55,.582,.504,0],[.4,.568,.498,-.018],[1.34,.548,.49,-.025],[2.28,.52,.48,-.025],[3.05,.478,.45,-.02],[3.55,.427,.415,-.018],[3.92,.376,.365,-.048],[4.1,.35,.344,-.048]],
  [[-4.3,.018,.018,-.12],[-4.06,.149,.152,-.105],[-3.55,.328,.262,-.05],[-3.16,.402,.34,-.012],[-2.85,.453,.393,.022],[-2.3,.49,.432,.05],[-1.7,.545,.48,.064],[-.9,.635,.55,.036],[.25,.67,.57,.012],[1.36,.61,.54,0],[2.29,.548,.49,-.02],[3,.49,.462,-.038],[3.57,.39,.395,-.05],[3.88,.376,.361,-.05]],
  [[-4.1,.057,.064,-.21],[-4.01,.128,.12,-.205],[-3.73,.165,.157,-.19],[-3.5,.174,.167,-.15],[-3.12,.337,.324,-.09],[-2.7,.394,.4,-.004],[-2.24,.418,.47,.02],[-1.72,.472,.544,.04],[-1.1,.62,.624,.018],[-.3,.665,.629,.02],[.55,.62,.55,.078],[1.35,.494,.444,.145],[2.25,.315,.337,.222],[3.18,.222,.266,.279],[3.67,.161,.18,.312],[4.1,.087,.102,.371]],
  [[-4.32,.054,.066,-.04],[-4.22,.219,.21,-.044],[-4,.31,.3,-.012],[-3.66,.391,.371,.016],[-3.34,.413,.405,.05],[-3.01,.436,.454,.099],[-2.6,.44,.51,.141],[-2.1,.465,.58,.141],[-1.64,.502,.655,.102],[-1.07,.62,.665,.044],[-.29,.674,.653,.038],[.67,.63,.562,.066],[1.41,.497,.453,.135],[2.38,.31,.324,.198],[3.16,.234,.255,.252],[3.64,.167,.178,.28],[3.96,.079,.083,.285]]
];
// x, front, back, height, crown. The planforms and cranks are drawn separately.
const mainWings=[
  [[.26,-1.42,3.32,-.063,.155],[.87,-.83,3.31,-.073,.136],[1.65,.08,3.29,-.081,.108],[1.76,.21,3.27,-.085,.101],[1.79,.055,3.27,-.087,.095],[2.8,1.58,3.21,-.11,.065],[3.29,2.3,3.14,-.127,.044],[3.42,2.535,3.09,-.13,.028]],
  [[.3,-1.57,3.17,-.015,.17],[.94,-.99,3.09,.008,.154],[1.65,-.27,2.98,.018,.128],[2.65,.74,2.85,.036,.093],[3.55,1.51,2.7,.053,.061],[3.75,1.68,2.65,.066,.037]],
  [[.3,-1.17,1.88,.37,.16],[.97,-.77,1.85,.26,.146],[1.76,-.12,1.79,.108,.12],[2.48,.49,1.86,-.064,.081],[2.91,.765,1.91,-.18,.064],[3.02,.89,1.86,-.22,.046]],
  [[.29,-1.18,1.89,.39,.16],[1.07,-.7,1.85,.272,.144],[1.76,-.14,1.86,.128,.12],[2.51,.35,1.94,-.026,.089],[2.98,.692,2.02,-.149,.06],[3.11,.849,1.96,-.19,.042]]
];
const smallWings=[
 [[.4,-1.86,-.22,.244,.074],[.9,-1.344,-.329,.272,.056],[1.54,-.634,-.458,.321,.027]],
 [[.4,-2.12,-.168,.076,.084],[.95,-1.8,-.168,.087,.076],[1.79,-1.222,-.212,.123,.056],[1.98,-1.082,-.258,.139,.031]],
 [[.1,1.9,3.78,.301,.091],[.71,2.23,3.77,.18,.077],[1.57,2.94,3.82,-.052,.048],[1.72,3.107,3.748,-.094,.031]],
 [[.13,1.87,3.71,.29,.096],[.7,2.222,3.75,.17,.079],[1.63,2.98,3.831,-.081,.05],[1.74,3.108,3.79,-.1,.031]]
];
const fins=[
 [[.22,1.09,3.73,0,.109],[.55,1.74,3.68,0,.1],[1.74,3.02,3.86,0,.048],[1.88,3.17,3.87,0,.027]],
 [[.28,.85,3.41,0,.115],[.62,1.68,3.49,0,.093],[1.62,2.4,3.698,0,.055],[1.93,2.72,3.697,0,.027]],
 [[.399,1.37,3.57,0,.105],[.763,2.04,3.635,0,.095],[1.617,2.69,3.688,0,.054],[1.953,2.952,3.899,0,.032]],
 [[.36,1.36,3.49,0,.109],[.756,2.18,3.559,0,.091],[1.682,2.69,3.682,0,.05],[1.92,2.825,3.738,0,.031]]
];
const crowns=[
 [[-3.26,.05,.049,.255],[-3.033,.218,.219,.324],[-2.77,.283,.331,.386],[-2.47,.306,.365,.435],[-2.13,.306,.354,.45],[-1.85,.271,.282,.451],[-1.666,.22,.21,.433],[-1.41,.068,.078,.44]],
 [[-3.135,.073,.072,.274],[-2.91,.259,.273,.38],[-2.619,.34,.374,.469],[-2.253,.37,.422,.518],[-1.899,.367,.391,.534],[-1.529,.31,.307,.556],[-1.278,.228,.223,.56],[-1.057,.079,.072,.557]],
 [[-3.01,.052,.047,.256],[-2.717,.23,.231,.37],[-2.509,.279,.303,.423],[-2.197,.318,.321,.478],[-1.931,.306,.276,.522],[-1.677,.242,.187,.555],[-1.437,.06,.06,.589]],
 [[-3.17,.056,.062,.474],[-2.888,.237,.274,.568],[-2.634,.316,.354,.695],[-2.281,.354,.402,.757],[-1.979,.321,.364,.75],[-1.712,.297,.253,.747],[-1.54,.184,.172,.731],[-1.406,.084,.075,.694]]
];

export function createF8Shell(T, id, lod='near'){
  const k=f8Catalog.findIndex(d=>d.id===id);
  if(k<0 || !['near','far'].includes(lod)) throw new RangeError('Unknown F8 shell or LOD');
  const detail=lod==='near', har=k>=2;
  const root=new T.Group();
  root.name=id+'/'+lod;
  root.userData={artId:id,lod};
  const batches=new Map(), colors=new Map(), resources=[];
  const C=s=>{
    if(typeof s!=='string')return s;
    if(!colors.has(s))colors.set(s,new T.Color(s));
    return colors.get(s);
  };
  const [base,second,third,low,nose,accent,ink]=schemes[k].map(C);
  const pearl=C('#f3efe0'), dark=C('#26343a'), rubber=C('#17232b'), alloy=C('#9ba8a7');
  const scratch=new T.Color();
  function enamel([x,y,z]){
    const a=sin(2.35*z+1.25*x+.7*cos(x*3.78)+1.9*y), b=sin(2.6*x-1.76*z+.62*cos(2.33*z)+y*.82);
    const blend=k===1?.125:clip(.42+2.9*a+.76*b);
    scratch.copy(base).lerp(second,blend);
    if(k!==1)scratch.lerp(third,clip((b-.57-.31*a)*4.5));
    const line=(k===3?-.148:-.268)+sin(2.6*z+x)*.021;
    return scratch.lerp(low,clip((line-y)*19)).multiplyScalar(.971+.017*cos(x*34+z*5)+.013*sin(z*17+x*.54));
  }
  // One indexed batch per material. Interpolated normals are local to each patch.
  function field(point,nu,nv,color,reverse=false,material='enamel',radial=false){
    if(!batches.has(material))batches.set(material,{p:[],c:[],i:[]});
    const {p,c,i}=batches.get(material), start=p.length/3;
    for(let a=0;a<=nu;a++)for(let b=0;b<=nv;b++){
      const u=a/nu,v=b/nv,w=point(u,v);
      p.push(...w);
      const col=typeof color==='function'?color(w,u,v):C(color);
      c.push(col.r,col.g,col.b);
      if(a<nu&&b<nv){
        const j=start+a*(nv+1)+b, l=j+nv+1;
        // A radial patch needs one triangle per sector at its centre.
        if(!radial||b>0){
          if(reverse)i.push(j,j+1,l);else i.push(j,l,j+1);
        }
        if(reverse)i.push(j+1,l+1,l);else i.push(j+1,l,l+1);
      }
    }
  }
  function zone(f,u0,u1,v0,v1,nu,nv,color,flip,material,offset=0,axis=1){
    field((u,v)=>{const w=f(mix(u0,u1,u),mix(v0,v1,v));w[axis]+=offset;return w;},nu,nv,color,flip,material);
  }
  // Closed coloured forms, with no open ducts, moving parts or internals.
  function loft(rows,paint,opts={}){
    const line=curves(rows), n=opts.n??(detail?48:12), m=rows.length-1;
    const f=(a,t,r=0)=>{
      const [z,xh,yh,y,x=0]=line(t);
      return [x+(xh+r)*sin(a*TAU),y+(yh+r)*cos(a*TAU),z];
    };
    const mat=opts.mat||'enamel';
    field(f,n,m*(detail?opts.steps||5:1),paint,true,mat);
    for(const end of [0,1]){
      const [z,,,y,x=0]=line(end);
      field((a,r)=>{
        const p=f(a,end);return [mix(x,p[0],r),mix(y,p[1],r),z];
      },n,1,opts.cap||paint,!end,opts.cap?'matte':mat,true);
    }
    return (t0,t1,paint,a0=0,a1=1,r=.008,material='enamel',steps=1,shift=()=>0)=>{
      field((a,t)=>f(mix(a0,a1,a)+shift(t),mix(t0,t1,t),r),Math.max(4,Math.round(n*(a1-a0))),steps,paint,true,material);
    };
  }
  const hull=bodies[k], noseEnd=[-3.51,-3.16,-3.475,-3.344][k];
  const bands=loft(hull,(p)=>p[2]<noseEnd?nose:enamel(p),{cap:rubber});
  const cut=params(hull,noseEnd);
  bands(0,cut,nose,0,1,.003,'matte',detail?14:3);
  if(detail){
    for(const z of [noseEnd,-2.96,-1.39,-.43,.52,1.87,2.91,3.56]){
      const v=params(hull,z);
      bands(v-.00061,v+.00061,k===1?'#819198':'#485557');
      bands(v+.00068,v+.00122,'#b4bcb2');
    }
    bands(cut+.002,cut+.005,k===1?accent:alloy);
    if(k===2)bands(.058,.092,'#3f4c48');
    for(let j=0;j<2;j++){
      const a=j?.694:.291;
      bands(params(hull,-3.022),params(hull,-2.84),accent,a,a+.015,.011,'enamel',3);
      bands(params(hull,-2.834),params(hull,-2.758),pearl,a,a+.015,.011);
    }
  }
  // Livery: paired ribbons follow a rising arc towards the tail.
  if(k===1)for(const sign of [-1,1]){
    for(const [a,b,col] of [[.141,.172,ink],[.18,.194,accent]]){
      const start=params(hull,-2.63),stop=params(hull,3.035);
      bands(start,stop,col,sign>0?a:1-b,sign>0?b:1-a,.012,'enamel',detail?48:10,
        u=>sign*.035*clip((u-.57)*2.5));
    }
  }
  if(!har){
    loft([[3.52,.37,.373,-.044],[3.9,.383,.377,-.042],[4.11,.364,.36,-.046],[4.18,.326,.326,-.046]],'#65706f',{cap:rubber,mat:'metal',steps:1});
    // A shallow inset painted on the solid back face.
    if(detail)loft([[4.168,.316,.312,-.046],[4.184,.303,.298,-.046]],alloy,{cap:'#343e41',steps:1});
  }
  // Sculpted centre fairings.
  if(k===0)loft([[-2.16,.2,.162,.395],[-1.68,.274,.247,.421],[-.35,.277,.215,.424],[1.44,.206,.172,.442],[2.32,.139,.136,.458],[2.9,.105,.11,.441]],enamel);
  if(k===1)loft([[-2.188,.392,.286,-.328],[-1.959,.454,.325,-.37],[-1.01,.5,.342,-.35],[.719,.48,.281,-.278],[1.4,.354,.235,-.19]],enamel,{cap:dark});
  if(har)loft([[-1.88,.195,.135,.47],[-1.07,.266,.195,.518],[.04,.294,.177,.519],[.91,.223,.129,.499],[1.68,.127,.105,.416]],enamel);
  if(k!==1)for(const side of [-1,1]){
    const shell=k===0?
      [[-1.872,.22,.312,.04,.475],[-1.794,.255,.35,.041,.475],[-1.561,.317,.383,.038,.472],[-.934,.335,.374,.016,.459],[.03,.27,.318,-.012,.442],[1.436,.127,.255,-.035,.385]]:
      [[-1.875,.218,.398,.063,.515],[-1.815,.267,.454,.061,.538],[-1.576,.343,.517,.044,.53],[-1.21,.377,.556,.031,.517],[-.81,.372,.551,.039,.497],[-.34,.313,.509,.039,.46],[.44,.276,.431,.056,.421],[1.28,.184,.313,.091,.342],[1.78,.086,.196,.142,.27]];
    const edge=loft(shell.map(([z,w,h,y,x])=>[z,w,h,y,x*side]),enamel,{cap:rubber,n:detail?36:10});
    edge(0,.058,k===3?pearl:alloy,0,1,.007,'metal',2);
    if(detail){
      edge(.063,.076,ink);
      const start=side===1?.158:.805;
      for(const q of [har?.393:.232,har?.638:.553]){
        edge(q,q+.006,'#47504c',side>0?.039:.58,side>0?.42:.961,.009);
        edge(q+.007,q+.011,alloy,side>0?.039:.58,side>0?.42:.961,.009);
      }
      const a0=har?.407:.266;
      edge(a0,a0+.108,ink,start,start+.037,.013,'enamel',5);
      for(let q=0;q<4;q++){
        const x=a0+.011+q*.023;
        edge(x,x+.012,q?pearl:accent,start+.008,start+.029,.019);
      }
      if(har)for(let i=0;i<5;i++){
        const a=(side===1?.063:.668)+.046*i;
        edge(.204,.32,dark,a,a+.03,.013,'matte',5);
        edge(.21,.315,'#667679',a+.007,a+.023,.017,'metal',5);
      }
    }
  }
  const dome=crowns[k];
  const baseDome=dome.map(([z,x,h,y])=>[z,x+.029,h*.63,y-.03]);
  loft(baseDome,k===1?ink:dark,{steps:2});
  const arch=loft(dome,k===0?'#4c584f':k===1?'#315367':'#2c454e',{mat:'glass',steps:2});
  if(detail){
    for(const t of [k===1?.286:.32,.839]){
      arch(t-.02,t+.02,dark,-.214,.214,.008,'matte',2);
      arch(t-.013,t+.013,k===1?pearl:alloy,-.214,.214,.012,'metal',2);
    }
    for(const a of [.186,.799])arch(.113,.86,ink,a,a+.015,.01,'enamel',15);
  }

  // Each wing has a continuous bevel, curved upper surface and closed tips.
  function blade(rows,side,role){
    const fin=role==='fin', main=role==='main', line=curves(rows);
    const axis=fin?0:1, n=(rows.length-1)*(detail?6:1),m=detail?24:5;
    const surface=(top)=>(s,t)=>{
      const [x,a,b,y,h]=line(s);
      const crown=(.16+.85*Math.pow(Math.max(0,sin(PI*t)),.61))*(1.18-.46*t)*h;
      return fin?[y+top*crown,x,mix(a,b,t)]:[x*side,y+top*crown,mix(a,b,t)];
    };
    const flip=top=>fin?top<0:top*side>0;
    for(const top of [-1,1]){
      const p=surface(top);
      field(p,n,m,top<0&&!fin?low:enamel,flip(top));
      function patch(u,v,s,t,col,d=.007,ns=5,nt=5){
        zone(p,u,v,s,t,ns,nt,col,flip(top),'enamel',top*d,axis);
      }
      if(k===1||fin||main){
        const end=fin?.85:k===1?.78:.955;
        patch(end,1,0,1,k===1||fin?accent:ink,.004,detail?6:2,m);
        if(detail){
          patch(end-.03,end-.008,0,1,k===1?ink:pearl,.007,2,m);
          patch(.028,.968,.018,.043,k===1?accent:ink,.006,n,1);
        }
      }
      if(!detail)continue;
      const lineCol=fin||k===3?'#283d4a':k===1?'#85939c':'#4d5b58';
      const seam=(a,b,c,d)=>patch(a,b,c,d,lineCol,.005,Math.max(1,Math.round((b-a)*n)),Math.max(1,Math.round((d-c)*m)));
      seam(.18,.984,.74,.747);
      seam(.18,.984,.147,.152);
      for(const t of [.348,.606,.816]){
        seam(t,t+.005,.15,.292);
        seam(t,t+.005,.749,.995);
      }
      if(main&&top>0){
        // Small inset panel and inset studs on the upper wing.
        patch(.396,.524,.331,.459,lineCol,.008,9,6);
        patch(.399,.52,.337,.453,k===1?'#c9d4d5':k===0?'#b99971':k===2?'#66705e':'#486074',.012,9,6);
        for(let i=0;i<12;i++)patch(.6+i*.023,.604+i*.023,.719,.728,pearl,.01,1,1);
        for(let i=0;i<4;i++)patch(.435,.485,.357+i*.021,.365+i*.021,lineCol,.017,4,1);
      }
      if(main){
        // A fictional ring emblem. Normalise its radius on each sloped patch.
        const mid=[.783,.684,.648,.657][k];
        const [x,front,back]=line(mid), z=mix(front,back,.464),rad=k===0?.208:.244;
        for(const [j,col] of [pearl,ink,pearl,accent].entries()){
          const radius=rad*[1,.856,.608,.455][j];
          field((u,v)=>{
            const a=TAU*u, r=radius*v, sx=params(rows,x+cos(a)*r), [,left,right]=line(sx);
            const w=p(sx,(z+sin(a)*r-left)/(right-left));
            w[1]+=top*(.009+j*.0022);return w;
          },36,4,col,!flip(top),'enamel',true);
        }
      }
      if(fin){
        // Hand-lettered collection numbers, laid onto the curved tail surface.
        const digits=['abcedf','bc','abged','abgcd','fgbc'];
        const pieces={a:[0,.9,1,1],b:[.83,.47,1,.97],c:[.83,.03,1,.51],d:[0,0,1,.1],e:[0,.03,.17,.5],f:[0,.47,.17,.97],g:[0,.45,1,.55]};
        const tail=k===0?'#384a46':k===1?'#243c59':pearl;
        for(let d=0;d<2;d++)for(const seg of digits[d?k+1:0]){
          const [l,a,r,b]=pieces[seg], place=q=>.476-top*((d-.5)*.165+(q-.5)*.13);
          const x=place(l),y=place(r);
          patch(.477+.194*a,.477+.194*b,Math.min(x,y),Math.max(x,y),tail,.011,3,3);
        }
        patch(.404,.428,.21,.717,accent,.01,1,7);
        patch(.374,.394,.21,.559,tail,.01,1,6);
      }
    }
    const skin=(s,t,w)=>{
      const a=surface(-1)(s,t),b=surface(1)(s,t);a[axis]=mix(a[axis],b[axis],w);return a;
    };
    for(const end of [0,1]){
      field((s,w)=>skin(s,end,w),n,1,fin?ink:enamel,fin?!!end:(!end)!==(side<0));
      field((t,w)=>skin(end,t,w),m,1,fin||k===1?accent:ink,fin?!end:!!end!==(side<0));
    }
  }
  for(const s of [-1,1]){
    blade(mainWings[k],s,'main');
    blade(smallWings[k],s,'small');
    if(har){
      const [x,a,b,y]=mainWings[k].at(-1);
      loft([[a+.096,.026,.028,y,s*x],[a+.218,.067,.071,y,s*x],[b-.13,.07,.081,y-.017,s*x],[b+.12,.023,.028,y,s*x]],ink,{n:detail?16:6,steps:1});
    }
  }
  blade(fins[k],1,'fin');
  const properties={enamel:[.56,.12],glass:[.135,.47],metal:[.36,.52],matte:[.77,.04]};
  for(const [finish,{p,c,i}] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
    geo.setIndex(i);
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const [roughness,metalness]=properties[finish];
    const mat=new T.MeshStandardMaterial({vertexColors:true,roughness,metalness,side:T.DoubleSide});
    mat.name='F8 / '+finish;
    const obj=new T.Mesh(geo,mat);obj.name=root.name+'/'+finish;
    obj.castShadow=obj.receiveShadow=true;
    root.add(obj);resources.push(geo,mat);
  }
  root.dispose=()=>{root.removeFromParent();for(const item of resources.splice(0))item.dispose();};
  return root;
}
