/**
 * F7 • Les trois deltas. Original static display miniatures for Three.js.
 * +Z faces forward, +Y up. One normalized art space, no real-world dimensions.
 * This module has no renderer, game or global registration side effects.
 */
import {
  BufferGeometry, CircleGeometry, Color, Float32BufferAttribute, Group,
  Mesh, MeshStandardMaterial, Vector3
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { illustrate, paints } from './paint.js';

export const f7Exhibits=Object.freeze([
  Object.freeze({key:'mirage5',label:'幻影 5',name:'Mirage 5',finish:'砂岩迷彩',tag:'05'}),
  Object.freeze({key:'mirage4000',label:'幻影 4000',name:'Mirage 4000',finish:'三色展飞',tag:'4000'}),
  Object.freeze({key:'mirageiv',label:'幻影 IV',name:'Mirage IV',finish:'冷调银灰',tag:'IV'})
]);
const quality={
  near: {arcs:22,steps:3,foil:28,discs:52},
  mid: {arcs:11,steps:1,foil:15,discs:26},
  far: {arcs:6,steps:1,foil:7,discs:12}
};
const signs=[-1,1];
const mix=(a,b,t)=>a+(b-a)*t;
const PI=Math.PI;
const along=t=>5-10*t;
const smooth=(a,b)=>a*b<=0 ? 0 : 2*a*b/(a+b);
function blend(rows,i,t,soft) {
  const b=rows[i], c=rows[i+1], a=rows[i-1]||b, d=rows[i+2]||c;
  return b.map((v,k)=>{
    const delta=c[k]-v;
    if(!k||!soft)return v+t*delta;
    const s=i===0?delta:smooth((v-a[k])/(b[0]-a[0])*(c[0]-b[0]),delta);
    const e=i===rows.length-2?delta:smooth(delta,(d[k]-c[k])/(d[0]-c[0])*(c[0]-b[0]));
    return mix(v,c[k],t*t*(3-2*t))+t*(1-t)*((1-t)*s-t*e)
  })
}
function sample(rows,f,soft=true) {
  const i=Math.max(0,Math.min(rows.length-2,rows.findIndex(row=>row[0]>=f)-1));
  return blend(rows,i,Math.max(0,Math.min(1,(f-rows[i][0])/(rows[i+1][0]-rows[i][0]))),soft)
}
function densify(rows,n) {
  const out=[];
  for(let i=0;i<rows.length-1;i++)for(let j=0;j<n;j++)out.push(blend(rows,i,j/n,n>1));
  out.push(rows[rows.length-1]);
  return out
}

/** Each exhibit has independent loft, wing outline, spine, fin and glass contours. */
const forms={
  mirage5:{
    hull:[[0,.012,.011,-.18],[.04,.077,.079,-.132],[.14,.226,.231,-.073],[.21,.292,.313,-.015],[.27,.321,.352,.008],[.37,.375,.421,.011],[.52,.446,.466,.01],[.641,.468,.463,.014],[.82,.437,.432,.031],[.909,.346,.349,.022],[.962,.315,.31,.021]],
    // span, painted front/back contours, rise and relief
    wing:[[.235,.362,.908,-.095,.137],[.61,.415,.901,-.098,.116],[1.75,.605,.892,-.105,.082],[2.69,.769,.881,-.13,.037],[2.87,.811,.875,-.14,.02],[2.91,.844,.865,-.142,.012]],
    fin:[[0,.556,.954,.076],[.18,.658,.943,.063],[.36,.705,.944,.048],[.86,.825,.934,.031],[.993,.863,.931,.022],[1,.87,.924,.014]],
    seat:.305, crest:1.44,
    cheek:[[.316,.197,.32,.31,-.041],[.361,.22,.345,.34,-.032],[.42,.249,.34,.36,-.015],[.52,.219,.3,.341,.021],[.633,.162,.234,.314,.03],[.729,.061,.091,.309,.01]],
    glass:[[[.164,.036,.025,.212],[.19,.159,.131,.273],[.221,.215,.223,.317],[.251,.223,.252,.329],[.279,.213,.213,.357],[.315,.162,.115,.395],[.355,.038,.025,.382]]],
    frames:[[.219,.284]],back:[[.962,0,.021,.312,.31]],neck:.906
  },
  mirage4000:{
    hull:[[0,.012,.012,-.214],[.044,.157,.14,-.139],[.126,.332,.316,-.078],[.214,.395,.423,.016],[.324,.443,.52,.063],[.462,.591,.577,.052],[.603,.69,.562,.03],[.77,.703,.5,.012],[.89,.674,.403,.019],[.941,.638,.343,.021]],
    wing:[[.285,.341,.92,-.106,.162],[.723,.383,.925,-.102,.133],[1.18,.453,.919,-.068,.127],[2.712,.704,.931,-.039,.073],[2.845,.72,.927,-.035,.061],[3.513,.817,.89,.003,.034],[3.653,.829,.876,.014,.017]],
    fore:[[.29,.25,.405,.132,.067],[.68,.294,.405,.164,.053],[1.244,.372,.398,.21,.02],[1.258,.381,.396,.21,.011]],
    fin:[[0,.498,.928,.099],[.147,.603,.943,.093],[.334,.641,.946,.071],[.94,.754,.948,.033],[.997,.785,.931,.024],[1,.814,.917,.015]],
    seat:.29, crest:2.013,
    cheek:[[.323,.282,.428,.467,-.008],[.387,.331,.445,.505,-.005],[.476,.363,.449,.525,-.014],[.657,.332,.407,.474,-.03],[.812,.28,.359,.439,-.035],[.901,.206,.299,.405,-.031]],
    glass:[[[.128,.053,.03,.202],[.167,.22,.208,.38],[.21,.275,.33,.45],[.251,.289,.297,.511],[.287,.235,.176,.546],[.34,.066,.043,.524]]],
    frames:[[.191,.292]],back:[[.991,.337,-.05,.323,.329],[.991,-.337,-.05,.323,.329]],neck:.852
  },
  mirageiv:{
    hull:[[0,.012,.013,-.106],[.043,.111,.124,-.067],[.112,.21,.235,-.028],[.167,.236,.252,.002],[.251,.251,.29,.019],[.346,.253,.316,.022],[.478,.294,.335,.019],[.654,.37,.346,.004],[.759,.406,.351,.008],[.886,.423,.301,.011],[.957,.416,.27,.013]],
    wing:[[.194,.389,.943,-.037,.128],[.561,.436,.94,-.035,.099],[1.107,.537,.941,-.029,.083],[2.162,.769,.927,-.019,.052],[2.435,.833,.911,-.011,.026],[2.489,.859,.895,-.008,.013]],
    fin:[[0,.545,.949,.079],[.187,.676,.961,.067],[.244,.698,.949,.055],[.947,.818,.931,.027],[.984,.827,.922,.024],[1,.84,.906,.021]],
    seat:.232, crest:1.352,
    cheek:[[.372,.186,.305,.24,.006],[.427,.211,.312,.27,-.015],[.527,.198,.296,.277,-.019],[.619,.185,.288,.296,-.016],[.787,.179,.26,.307,-.02],[.942,.153,.211,.278,-.021]],
    glass:[[[.117,.03,.034,.13],[.148,.147,.148,.235],[.177,.173,.196,.257],[.205,.163,.149,.284],[.228,.082,.058,.307],[.247,.028,.028,.274]],
      [[.253,.035,.015,.284],[.27,.117,.075,.312],[.291,.139,.083,.318],[.311,.119,.062,.328],[.336,.027,.013,.313]]],
    frames:[[.159,.203],[.285]],back:[[.998,.237,-.036,.222,.221],[.998,-.237,-.036,.222,.221]],neck:.891
  }
};

export function createF7(key='mirage5',level='near') {
  if(!Object.hasOwn(forms,key)||!Object.hasOwn(quality,level))throw new RangeError('Unknown F7 exhibit or detail level');
  const spec=forms[key], q=quality[level], far=level==='far', near=level==='near';
  const group=new Group();
  group.name='F7 / '+key+' / '+level;
  group.userData={collection:'F7',exhibit:key,level};
  const [base,,dark,,accent]=paints[key], silver=key==='mirageiv';
  const pool=new Map();
  function material(role,color,roughness,metalness,area='',rev=false) {
    const k=role+(rev?'.reverse':'');
    if(!pool.has(k)){
      const map=area?illustrate(key,area,level,rev):null;
      pool.set(k,new MeshStandardMaterial({name:k,map,color:map?0xffffff:color,roughness,metalness}))
    }
    return pool.get(k)
  }
  const skin=(area,rev=false)=>material(area,base,silver?.39:.52,silver?.54:.24,area,rev);
  const seal=material('graphite',0x192637,.58,.36);
  const steel=material('brushed pewter',0x7b8287,.39,.75);
  const shade=material('umber',0x39424c,.48,.56);
  const trim=material('enamel',base,.4,.32);
  const glass=material('smoked glass',0xffffff,.19,.37);
  glass.vertexColors=true;
  const light=new Color(key==='mirage5'?0xa3815f:key==='mirage4000'?0x5299b9:0x517589);
  const deep=new Color(0x102333);
  function attach(name,geometry,mat) {
    const mesh=new Mesh(geometry,mat);mesh.name=name;
    mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);return mesh
  }
  function grid(name,n,m,at,flip,mat,roundSeam=false) {
    const pos=[],uv=[],idx=[],colors=[];
    for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
      const [x,y,z,u,v,tone]=at(i/n,j/m,i,j);
      pos.push(x,y,z);uv.push(u,1-v);
      if(tone!==undefined)colors.push(...deep.clone().lerp(light,tone).toArray());
      if(i<n&&j<m){
        const a=j*(n+1)+i,b=a+1,c=a+n+1,d=c+1;
        if(flip)idx.push(a,c,b,b,c,d);else idx.push(a,b,c,b,d,c)
      }
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(pos,3));
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
    if(colors.length)geo.setAttribute('color',new Float32BufferAttribute(colors,3));
    geo.setIndex(idx);geo.computeVertexNormals();
    if(roundSeam) {
      const normals=geo.attributes.normal;
      for(const j of [0,m])for(let i=0;i<=n;i++) {
        const index=j*(n+1)+i;
        const v=new Vector3(0,normals.getY(index),normals.getZ(index)).normalize();
        normals.setXYZ(index,0,v.y,v.z)
      }
    }
    attach(name,geo,mat)
  }
  function body(label,rows,offset=0,area='hull',mat=null) {
    const dense=densify(rows,area==='hull'?q.steps:1);
    const origin=rows[0][0],end=rows.at(-1)[0];
    for(const side of signs)grid(label,dense.length-1,area==='hull'?q.arcs:Math.ceil(q.arcs*.72),
      (_,v,i)=>{
        const [f,w,h,y,x=0]=dense[i];
        return [x+offset+side*w*Math.sin(v*PI),y+h*Math.cos(v*PI),along(f),(f-origin)/(end-origin),v]
      },side>0,mat||skin(area,side<0&&area==='hull'),true)
  }
  function face(label,f,x,y,w,h,front,mat) {
    const geo=new CircleGeometry(1,q.discs);
    geo.scale(w,h,1);if(!front)geo.rotateY(PI);geo.translate(x,y,along(f));
    attach(label,geo,mat)
  }
  body('painted fuselage',spec.hull);
  const first=spec.hull[0], end=spec.hull.at(-1);
  face('nose enamel',first[0],0,first[3],first[1],first[2],true,seal);
  face('tail end',end[0],0,end[3],end[1],end[2],false,shade);
  for(const [f,x,y,w,h] of spec.back) {
    if(x)body('tail fairing',[[spec.neck,w*1.07,h*1.08,y],[f-.029,w*1.05,h*1.04,y],[f,w,h,y]],x,'',shade);
    face('dark rim',f+.0004,x,y,w,h,false,steel);
    face('painted rear inset',f+.001,x,y,w*.90,h*.90,false,seal);
    if(!far)face('satin centre',f+.0015,x,y,w*.76,h*.76,false,material('dark satin',0x0d1520,.78,.16))
  }
  // Relief in the side contour terminates in an opaque painted oval.
  for(const side of signs){
    const [f,w,h,x,y]=spec.cheek[0];
    body('side relief',spec.cheek.map(([s,a,b,c,d])=>[s,a,b,d,side*c]),0,'cheek');
    face('side satin',f-.0005,x*side,y,w,h,true,seal);
    if(!far)face('rim inset',f-.001,x*side,y,w*.84,h*.87,true,material('deep ink',0x0a1623,.69,.22))
  }

  function surface(rows,vertical=false,small=false) {
    const limits=[rows[0][0],rows.at(-1)[0]];
    const front=rows[0][1],back=Math.max(...rows.map(it=>it[2]));
    const edges=densify(rows,near&&!small?2:1);
    const spans=vertical?[1]:signs;
    for(const side of spans)for(const up of signs) {
      const mat=small?material('canard paint',dark,.49,.24):vertical?skin('fin',up<0):up>0?skin('wing'):material('underside',paints[key][3],.57,.26,'underside');
      grid(vertical?'painted fin':small?'foreplane':'delta',small?Math.max(6,Math.floor(q.foil/2)):q.foil,edges.length-1,
        (t,v,i,j)=>{
          const [s,a,b,r,relief]=edges[j];
          const c=.5-.5*Math.cos(PI*t);
          const f=mix(a,b,c);
          const k=(s-limits[0])/(limits[1]-limits[0]);
          const h=up*(vertical?r:relief)*Math.sin(PI*t)*(1.22-.47*c);
          if(vertical)return [h,spec.seat+s*spec.crest,along(f),(f-front)/(back-front),1-k];
          return [side*s,r+h,along(f),(f-front)/(back-front),k]
        },vertical?up<0:up*side>0,mat)
      // A bevel closes the outer end without a two-sided material.
      if(up===1){
        const [extent,a,b,r,relief]=edges.at(-1);
        const n=small?Math.max(6,Math.floor(q.foil/2)):q.foil;
        const points=[],indices=[],uv=[];
        for(let i=0;i<=n;i++){
          const t=i/n,c=.5-.5*Math.cos(PI*t),z=along(mix(a,b,c));
          const h=(vertical?r:relief)*Math.sin(PI*t)*(1.22-.47*c);
          uv.push(t,0,t,1);
          for(const aSide of signs)points.push(...(vertical?[aSide*h,spec.seat+extent*spec.crest,z]:[side*extent,r+aSide*h,z]));
          if(i){
            const a=2*i-2;
            if(i>1)indices.push(a,a+2,a+1);
            if(i<n)indices.push(a+1,a+2,a+3)
          }
        }
        const g=new BufferGeometry();g.setAttribute('position',new Float32BufferAttribute(points,3));
        g.setAttribute("uv",new Float32BufferAttribute(uv,2));
        if((!vertical&&side<0)||vertical)indices.reverse();
        g.setIndex(indices);g.computeVertexNormals();
        attach('tip enamel',g,vertical?trim:material('accent',accent,.51,.28))
      }
    }
  }
  surface(spec.wing);surface(spec.fin,true);
  if(spec.fore)surface(spec.fore,false,true);

  for(const [i,profile] of spec.glass.entries()) {
    const rows=densify(profile,q.steps);
    const pane=(name,list,mat,raise=0,start=0,arc=2.51)=>{
      const m=mat===glass?q.arcs:Math.max(5,Math.ceil(q.arcs*.67));
      grid(name,list.length-1,m,(_,v,k)=>{
        const [f,w,h,y]=list[k],a=start+mix(-arc,arc,v);
        return [(w+raise)*Math.sin(a),y+(Math.abs(a)>PI/2?Math.max(h,.189):h)*Math.cos(a)+raise*Math.cos(a),along(f),f,v,
          mat===glass?Math.max(.05,.13+.38*Math.cos(a)+.18*Math.cos(3*a+f*18)):undefined]
      },true,mat)
    };
    pane('smoked canopy',rows,glass);
    if(!far) {
      for(const s of signs)pane('glass sill',rows,seal,.007,s*1.78,.19);
      for(const f of spec.frames[i]) {
        const band=w=>[sample(profile,f-w,near),sample(profile,f,near),sample(profile,f+w,near)];
        pane('graphite seal',band(.0037),seal,.009);
        if(near)pane('polished frame',band(.002),trim,.012)
      }
    }
  }
  // Fine hoops catch grazing light, including when artwork is viewed without the studio.
  if(near)for(const f of [.162,.889,.928]){
    const rows=[f-.0012,f,f+.0012].map(t=>{
      const [u,w,h,y]=sample(spec.hull,t);
      return [u,w+.003,h+.003,y]
    });
    body('surface seam',rows,0,'',f>.9?steel:shade)
  }
  // Freeze the painted display into one batch per finish. No per-frame updating required.
  const batches=new Map();
  for(const m of group.children){
    const list=batches.get(m.material)||[];
    list.push(m); batches.set(m.material,list)
  }
  for(const [mat,parts] of batches) {
    if(parts.length<2)continue;
    const surfaces=parts.map(m=>m.geometry);
    const merged=mergeGeometries(surfaces);
    if(!merged)throw new Error('Cannot merge '+mat.name);
    attach(mat.name,merged,mat);
    group.remove(...parts);
    for(const g of surfaces)g.dispose()
  }
  return group
}

/** Call once after removing an instance. Nothing is shared between exhibits. */
export function disposeF7(root) {
  const materials=new Set(), maps=new Set(), geometries=new Set();
  root.traverse(child=>{
    if(!child.isMesh)return;
    geometries.add(child.geometry);materials.add(child.material);
    if(child.material.map)maps.add(child.material.map)
  });
  root.removeFromParent();
  for(const resources of [maps,materials,geometries])for(const resource of resources)resource.dispose();
  root.clear()
}
