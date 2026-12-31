// F13 • static, original display art. Local +Z points towards the nose.
// The coordinates are illustration units. No physical scale or behaviour.
import * as T from 'three';

export const f13Catalog = Object.freeze([
  Object.freeze({ id: 'kj500', name: '空警-500', edition: '云鹭', code: '01' }),
  Object.freeze({ id: 'a50', name: 'A-50', edition: '北辰', code: '02' })
]);

const pi = Math.PI, tau = pi * 2;
const lerp = (a, b, t) => a + t * (b - a);
const clamp = x => Math.max(0, Math.min(1, x));
const ink = new Map();
function color(hex) {
  if (Array.isArray(hex)) return hex;
  if (!ink.has(hex)) ink.set(hex, new T.Color(hex).toArray());
  return ink.get(hex);
}
const tint = (hex, t) => color(hex).map(x => x * t);
const blend = (a, b, t) => color(a).map((x,i) => lerp(x, color(b)[i], clamp(t)));
const both = [-1, 1];

// One indexed mesh per finish, including the small paint details. Adjacent
// patches are kept separate at hard edges and joined across rounded seams.
function studio(far) {
  const bins = new Map();
  function patch(kind, nx, ny, point, paint, flip = false, seam = false) {
    if (far) kind = 'paint';
    if (!bins.has(kind)) bins.set(kind, {p:[], c:[], ix:[], pairs:[]});
    const {p,c,ix,pairs} = bins.get(kind);
    const first = p.length / 3;
    for (let j=0; j<=ny; j++) {
      for (let i=0; i<=nx; i++) {
        const u=i/nx, v=j/ny;
        const pos=point(u,v);
        const rgba=color(typeof paint === 'function' ? paint(u,v,pos) : paint);
        const a=p.length/3, b=a+1, d=a+nx+1, e=d+1;
        p.push(...pos); c.push(...rgba);
        if (seam && j===ny) pairs.push([first+i,a]);
        if (i<nx && j<ny) {
          if (flip) ix.push(a,d,b,b,d,e);
          else ix.push(a,b,d,b,e,d);
        }
      }
    }
  }
  function finish(name) {
    const out=new T.Group();
    out.name = name;
    for (const [kind, {p,c,ix,pairs}] of bins) {
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(c,3));
      geo.setIndex(ix);
      geo.computeVertexNormals();
      const n=geo.attributes.normal;
      for (const [a,b] of pairs) {
        const v=new T.Vector3().fromBufferAttribute(n,a)
          .add(new T.Vector3().fromBufferAttribute(n,b)).normalize();
        n.setXYZ(a,v.x,v.y,v.z); n.setXYZ(b,v.x,v.y,v.z);
      }
      geo.computeBoundingSphere();
      const [roughness,metalness]=({paint:[.58,.12], trim:[.34,.42], glass:[.18,.29]})[kind];
      const mat = new T.MeshStandardMaterial({vertexColors:true, roughness, metalness});
      mat.name='F13 / '+kind;
      const mesh=new T.Mesh(geo,mat);
      mesh.name=name+'/'+kind;
      mesh.castShadow=mesh.receiveShadow=true;
      out.add(mesh);
    }
    return out;
  }
  // A solid paint stroke in any plane. The pair of faces is intentional
  // for free-standing trim, independent of the side the viewer is on.
  function quad(a,b,c,d,paint,kind='paint') {
    const f=(u,v)=>a.map((x,i)=>lerp(lerp(x,b[i],u),lerp(d[i],c[i],u),v));
    patch(kind,1,1,f,paint);
    patch(kind,1,1,f,paint,true);
  }
  // Ellipsoids stop just short of the poles, then close with flat caps.
  function pebble(x,y,z,rx,ry,rz,paint,kind='paint',segments=far?8:20) {
    const n=far?4:Math.max(6,Math.round(segments*.48));
    const f=(u,v)=>{
      const a=tau*v, b=(u-.5)*(pi-.02);
      return [x+rx*Math.cos(b)*Math.sin(a),y+ry*Math.sin(b),z+rz*Math.cos(b)*Math.cos(a)];
    };
    patch(kind,n,segments,f,paint,true,true);
    for(const side of both) {
      const edge=v=>f((side+1)/2,v);
      const center=[x,y+side*ry,z];
      fan(kind,segments,edge,center,paint,side<0);
    }
  }
  function fan(kind,segments,edge,center,paint,flip=false) {
    // A triangle fan avoids zero-area quads at closed ends.
    if(far) kind='paint';
    if(!bins.has(kind)) bins.set(kind,{p:[],c:[],ix:[],pairs:[]});
    const {p,c,ix}=bins.get(kind);
    const a=p.length/3;
    p.push(...center); c.push(...color(paint));
    for(let i=0;i<segments;i++){
      p.push(...edge(i/segments)); c.push(...color(paint));
      const b=a+1+i, d=a+1+(i+1)%segments;
      ix.push(a,flip?d:b,flip?b:d);
    }
  }
  return {patch, quad, pebble, fan, finish, far};
}

function profile(rows, smooth=true) {
  // Interpolate hand-drawn contours without overshooting their extrema.
  const slope=(a,b,k)=>(b[k]-a[k])/(b[0]-a[0]);
  const tangents=rows.map((p,i)=>p.map((_,k)=>{
    const a=rows[i-1], b=rows[i+1];
    if (!a) return slope(p,b,k);
    if (!b) return slope(a,p,k);
    const l=slope(a,p,k), r=slope(p,b,k);
    return l*r<=0?0:2*l*r/(l+r);
  }));
  return x=>{
    let i=0;
    while (i<rows.length-2 && x>rows[i+1][0]) i++;
    const a=rows[i], b=rows[i+1], h=b[0]-a[0], t=clamp((x-a[0])/h);
    return a.slice(1).map((v,k)=>{
      const m=k+1;
      if(!smooth) return lerp(v,b[m],t);
      return lerp(v,b[m],t*t*(3-2*t)) +
        h*t*(1-t)*((1-t)*tangents[i][m]-t*tangents[i+1][m]);
    });
  };
}

// Wrap the livery and the glazed shapes directly over the painted shell.
function hull(s, rows, paint, {x=0, rings, section=1, kind='paint', caps}={}) {
  const {patch,fan,far}=s;
  const f=profile(rows);
  const count=rings??(far?10:40);
  const curved=t=>Math.sign(t)*Math.pow(Math.abs(t),section);
  const at=(z,a,offset=0)=>{
    const [y,rx,ry]=f(z);
    return [x+(rx+offset)*curved(Math.sin(a)), y+(ry+offset)*curved(Math.cos(a)),z];
  };
  const stations=rows.flatMap(([z],i)=>i===rows.length-1?[z]:
    Array.from({length:far?1:3},(_,j)=>lerp(z,rows[i+1][0],j/3)));
  const station=u=>stations[Math.round(u*(stations.length-1))];
  patch(kind, stations.length-1,count, (u,v)=>at(station(u),v*tau),
    typeof paint==='function'?(u,v,p)=>paint(p[2],v*tau,p):paint,false,true);
  for (const side of both) {
    const [z,y]=rows[side<0?0:rows.length-1];
    const fill=caps?.[side<0?0:1]??(typeof paint==='function'?paint(z,0,[x,y,z]):paint);
    fan(kind,count,v=>at(z,v*tau),[x,y,z],fill,side>0);
  }
  function panel(side,z0,z1,t0,t1,paint,offset=.006,kind='paint',nu=3,nv=3) {
    const val=(a,t)=>typeof a==='function'?a(t):a;
    patch(kind,nu,nv,(u,v)=>at(lerp(val(z0,v),val(z1,v),u),
      side*lerp(val(t0,u),val(t1,u),v),offset),paint,side<0);
  }
  function ring(z,w,paint,offset=.005,kind='paint') {
    patch(kind,1,count,(u,v)=>at(lerp(z,z+w,u),v*tau,offset),paint,false,true);
  }
  return {at,panel,ring};
}

const sets={
  kj500:{top:0xc5d4d2,light:0xe6ece7,mid:0x90a9b1,low:0x748e9e,edge:0x536b78,
    dark:0x223747,accent:0x166e7b,tip:0xe56740,metal:0xb7c1c5,glass:0x112638},
  a50:{top:0xb2c2d2,light:0xe4ebf0,mid:0x8296af,low:0x637996,edge:0x4a627c,
    dark:0x202f46,accent:0x365881,tip:0xd75045,metal:0xb3bec9,glass:0x0f2439}
};

function cabin(s, body, p, cargo) {
  const {panel,at,ring}=body;
  const {far,patch}=s;
  const glass=(u,v)=>blend(0x0d1a2a,0x6096aa,.12+.63*(1-v)+.12*u);
  for(const side of both){
    // A single continuous ribbon turns around the forehead. Each pair
    // describes the two ends of a mullion on the same curved surface.
    const frame=cargo?[
      [3.58,.913,3.69,1.189],[3.85,.868,3.91,1.153],
      [4.055,.786,4.19,1.053],[4.18,.511,4.395,.79],[4.238,0,4.504,0]
    ]:[
      [3.59,.932,3.72,1.245],[3.85,.875,3.94,1.204],
      [4.018,.802,4.17,1.082],[4.125,.537,4.346,.808],[4.17,0,4.422,0]
    ];
    for (let i=0;i<frame.length-1;i++) {
      const pane=(u,v,d)=>{
        const [z0,a0,z1,a1]=frame[i].map((x,k)=>lerp(x,frame[i+1][k],u));
        return at(lerp(z0,z1,v),side*lerp(a0,a1,v),d);
      };
      patch('paint',far?3:4,far?3:6,(u,v)=>pane(u,v,far?.021:.013),p.dark,side<0);
      if(!far) {
        patch('glass',5,6,(u,v)=>pane(.048+.91*u,.069+.86*v,.019),glass,side<0);
        patch('glass',5,1,(u,v)=>pane(.05+.90*u,.16+.042*v+.05*u,.023),0x759cae,side<0);
      }
    }
    if (cargo) {
      panel(side,4.06,v=>4.76-.06*v,1.56,1.97,p.dark,.012,'paint',far?2:9,4);
      if(!far) for(let i=0;i<3;i++)
        panel(side,4.085+.217*i,4.27+.217*i,1.59,1.92,glass,.016,'glass',4,3);
    }
    // Paired turquoise or cobalt stroke above the lower colour break.
    panel(side,cargo?-3.42:-3.11,3.88,u=>1.51+.15*Math.sin(u*pi),
      u=>1.58+.15*Math.sin(u*pi),p.accent,.009,'paint',far?8:36,1);
    if (far) continue;
    panel(side,-2.96,3.91,u=>1.64+.15*Math.sin(u*pi),
      u=>1.66+.15*Math.sin(u*pi),p.light,.01,'paint',36,1);
    const seam=p.edge;
    for (const z of (cargo?[-2.46,-1.76,.98,1.84,2.25]:[-2.35,-1.7,1.27,1.8,2.35])) {
      const port=(r,paint,off,kind)=>{
        const rim=v=>at(z+r*Math.cos(v*tau),side*(1.31+r*1.6*Math.sin(v*tau)),off);
        s.fan(kind,14,rim,at(z,side*1.31,off+.002),paint,side<0);
      };
      port(.072,seam,.012,'trim');port(.054,p.glass,.018,'glass');
    }
    for (const z of [-2.97,2.63]){
      const a=z, b=z+.34;
      for (const x of [a,b]) panel(side,x,x+.012,.97,1.95,seam,.012,'paint',1,9);
      for (const t of [.97,1.94]) panel(side,a,b,t,t+.016,seam,.012,'paint',5,1);
      panel(side,a+.06,a+.28,1.15,1.36,p.dark,.016,'glass',3,3);
      panel(side,a+.05,a+.16,1.52,1.55,p.light,.016,'trim',2,1);
    }
    for(const z of [-2.1,-1.2,-.35,.45,1.45,2.5,3.22]){
      panel(side,z,z+.009,.01,2.97,blend(p.mid,p.top,.21),.004,'paint',1,22);
    }
    // The collection number 13, as painted stencil bars.
    const numeral=(a,b,c,d)=>{
      const z=3.514;
      const left=side>0?z-b:z-.27+a;
      const right=side>0?z-a:z-.27+b;
      panel(side,left,right,1.223+c,1.223+d,p.dark,.014,'paint',3,3);
    };
    numeral(.041,.069,0,.239);
    numeral(0,.041,.02,.062);
    numeral(.018,.096,.199,.239);
    for(const a of [0,.101,.20])numeral(.141,.26,a,a+.039);
    numeral(.24,.27,.005,.109);
    numeral(.24,.27,.132,.235);
    numeral(.141,.169,.012,.066);
    numeral(.141,.169,.171,.22);
    // A made-up swallow emblem, built from strokes, not a national marking.
    for (let i=0;i<2;i++){
      panel(side,v=>1.92+.10*v+i*.15,v=>2.05+.035*v+i*.15,.90,1.14,
        i?p.tip:p.accent,.013,'paint',2,3);
    }
  }
  if(!far) {
    ring(4.79,.018,p.edge);
    ring(-3.51,.022,p.mid);
  }
}

// A common paint tool for hand-drawn planforms. A vertical plate uses Y
// for its span. The outlines and detailing are unique to each aircraft.
function plate(s, rows, side, p, role, xShift=0) {
  const vertical=role==='fin' || role==='keel';
  const {patch,far}=s;
  const f=profile(rows,false);
  const y0=rows[0][0], y1=rows.at(-1)[0];
  function at(u,v,face,d=0) {
    const w=lerp(y0,y1,u);
    const [base,lead,trail,depth]=f(w);
    const bump=.07+.93*Math.pow(Math.max(0,Math.sin(v*pi)),.6)*(1.23-.50*v);
    const z=lerp(lead,trail,v);
    const h=face*(depth*bump+d);
    return vertical?[xShift+h,w,z]:[xShift+side*w,base+h,z];
  }
  const spans=rows.slice(0,-1).map((r,i)=>
    [(r[0]-y0)/(y1-y0),(rows[i+1][0]-y0)/(y1-y0)]);
  for (const face of both) {
    const flip=vertical ? face>0 : side*face<0;
    const surface=(a,b,c,d,paint,h=.006,nu=1,nv=1,kind='paint')=>{
      const value=(t,k)=>typeof t==='function'?t(k):t;
      patch(kind,nu,nv,(u,v)=>at(lerp(value(a,v),value(b,v),u),
        lerp(value(c,u),value(d,u),v),face,h),paint,flip);
    };
    for(const [a,b] of spans){
      surface(a,b,0,1,(u,v)=>tint(vertical||face>0?p.top:p.mid,
        (.84+.16*clamp(lerp(a,b,u)*6))*(v<.8?1:.93)),0,far?1:4,far?4:16);
    }
    if (role==='keel') continue;
    if (role==='fin') {
      surface(.79,.96,.013,.985,p.accent,.009,3,12);
      surface(.88,.915,.01,.99,p.light,.016,1,12);
      surface(.96,.997,.02,.98,p.tip,.009,1,10);
      if(far) continue;
      // Two complementary diagonal brush shapes on the vertical tail.
      surface(v=>.51-.16*v,v=>.64-.26*v,.20,.72,p.light,.014,3,8);
      surface(v=>.39+.14*v,v=>.43+.25*v,.20,.46,p.tip,.018,3,6);
      surface(.13,.79,.735,.746,p.edge,.01,8,1);
      for (const u of [.32,.49,.68])
        surface(u,u+.006,.75,.975,p.mid,.01,1,5);
      surface(.08,.77,.005,.045,p.mid,.009,8,2,'trim');
      continue;
    }
    if(role==='wing'){
      surface(.962,.996,.03,.98,p.accent,.009,2,far?4:12);
      if(!far){
        surface(.934,.955,.02,.98,p.tip,.009,2,12);
        surface(.884,.905,.05,.86,p.light,.009,2,12);
        for (const u of [.18,.34,.49,.69,.82]){
          surface(u,u+.002,.115,.747,blend(p.edge,p.mid,.56),.006,1,15);
        }
      }
    }
    if(far) continue;
    for (const [a,b] of spans){
      surface(a,b,.003,.082,p.metal,.005,2,5,'trim');
      surface(a,b,.084,.094,p.edge,.006,2,1);
      surface(a,b,.12,.125,p.mid,.005,2,1);
      surface(a,b,.73,.743,p.edge,.006,2,1);
      surface(a,b,.75,.985,tint(face>0?p.top:p.mid,.91),.004,2,6);
      surface(a,b,.949,.959,p.mid,.009,2,1);
    }
    for(const u of [.16,.32,.52,.73,.88])
      surface(u,u+.006,.744,.963,p.edge,.009,2,5);
    if(role==='wing' && face>0) {
      for (const u of [.053,.130]) {
        surface(u,u+.006,.19,.68,p.edge,.008,1,10);
        for(let j=0;j<7;j++)
          surface(u+.009,u+.016,.215+j*.062,.235+j*.062,p.light,.009);
      }
      for(let j=0;j<2;j++)surface(v=>.75+j*.040-.046*v,
        v=>.782+j*.04-.05*v,.235,.564,j?p.accent:p.light,.009,3,8);
    }
  }
  // Fold the two faces together at the four hard edges.
  const orient=vertical?-1:side;
  for(const k of [0,1]){
    for(const [a,b] of spans) patch('paint',1,1,
      (u,v)=>at(lerp(a,b,u),k,v*2-1),k?p.mid:p.metal,(k===0)===(orient<0));
    patch('paint',far?4:16,1,(u,v)=>at(k,u,v*2-1),k?p.accent:p.mid,(k===1)===(orient<0));
  }
}

// Purely decorative oval backing and rim. No internal geometry or animation.
function medallion(s,p,cargo) {
  const {quad,pebble,far}=s;
  const y=cargo?1.48:1.35, z=cargo?-.81:-.56;
  const r=cargo?1.29:1.42;
  for (const side of both){
    const x=side*.26;
    const a=[x,.38,z+.39], b=[x,.38,z-.39], c=[x*1.33,y-.08,z-.27], d=[x*1.33,y-.08,z+.16];
    quad(a,b,c,d,p.mid);
    if(!far){
      const offset=pt=>[pt[0]-.083*side,pt[1],pt[2]];
      quad(...[a,b,c,d].map(offset),p.edge);
      quad(a,offset(a),offset(d),d,p.light,'trim');
      quad(b,offset(b),offset(c),c,p.edge);
    }
  }
  pebble(0,y,z,r,.178,r,cargo?(far?p.top:p.dark):p.light,'paint',far?22:48);
  if(!far) {
    pebble(0,y-.015,z,r*1.006,.081,r*1.006,cargo?p.mid:p.edge,'trim',48);
    pebble(0,y+.040,z,r*.947,.154,r*.947,cargo?p.top:p.light,'paint',48);
  }
}

function prop(s,p,side,x,y,z) {
  const {far,patch,pebble}=s;
  // Static flower-like blades, with a swept paint stroke at each end.
  for(let j=0;j<6;j++){
    const a=j*tau/6+.19;
    const blade=(u,v,face)=>{
      const w=Math.sin(u*pi);
      const r=.09+.687*u;
      const t=side*(.087*u*u+.015*w)+(v-.5)*(.07+.09*w-.049*u);
      return [x+r*Math.cos(a)-t*Math.sin(a),y+r*Math.sin(a)+t*Math.cos(a),
        z+.014*face-.026*u+.04*(v-.5)];
    };
    for(const face of both){
      patch('paint',far?2:8,1,(u,v)=>blade(u,v,face),p.dark,face<0);
      if(!far){
        for(const [u,v,c] of [[.81,.862,p.light],[.90,.996,0xf39b42]])
          patch('paint',2,1,(a,b)=>blade(lerp(u,v,a),b,face*1.28),c,face<0);
      }
    }
    for(const end of [0,1]) {
      patch('paint',far?2:8,1,(u,v)=>blade(u,end,v*2-1),p.edge,end===1);
      patch('paint',1,1,(u,v)=>blade(end,u,v*2-1),p.dark,end===0);
    }
  }
  pebble(x,y,z+.067,.151,.151,.237,p.metal,'trim',far?7:16);
  if(!far) pebble(x,y,z+.276,.065,.065,.052,p.dark,'trim',12);
}

function cloud(s,p) {
  const {far,pebble}=s;
  const body=hull(s,[
    [-4.95,.48,.044,.055],[-4.59,.44,.14,.136],[-3.83,.285,.284,.265],
    [-3.06,.108,.43,.451],[-2.33,.01,.54,.553],[-1.4,0,.56,.596],
    [1.46,0,.56,.594],[2.86,-.006,.554,.577],[3.5,-.032,.524,.555],
    [3.91,-.071,.498,.526],[4.32,-.111,.429,.357],[4.62,-.154,.334,.29],
    [4.82,-.172,.223,.222],[4.963,-.168,.121,.124],[5,-.167,.04,.043]
  ],(z,a)=>{
    if(z>=4.81)return p.edge;
    const k=Math.cos(a);
    return tint(blend(p.low,p.top,(k+.56)*4),1-.19*Math.exp(-2*(z+.50)**2)*clamp(k));
  },{section:.91});
  cabin(s,body,p,false);
  plate(s,[[.23,0,-2.26,-4.59,.123],[.68,0,-3.56,-4.67,.097],
    [1.92,0,-4.19,-4.89,.045]],1,p,'fin');
  for(const side of both){
    plate(s,[[.12,.386,1.42,-.835,.21],[1.46,.429,1.345,-.765,.175],
      [3.15,.42,1.14,-.528,.118],[5.52,.32,.488,-.346,.053],[5.70,.304,.34,-.263,.031]],side,p,'wing');
    plate(s,[[.09,.472,-3.28,-4.68,.101],[1.16,.55,-3.58,-4.79,.069],
      [2.03,.628,-4.07,-4.76,.033]],side,p,'tail');
    plate(s,[[-.37,0,-3.54,-4.04,.025],[.23,0,-2.87,-4.21,.055]],1,p,'keel',side*.251);
    // Broad side cover and upper tail fairing are unique to this shell.
    pebble(side*.451,-.282,-.63,.269,.23,1.49,p.mid);
    pebble(side*.487,.006,-1.782,.128,.184,.814,p.top);
    if(!far)pebble(side*.586,.017,-1.79,.039,.081,.624,p.edge,'trim');
    for(const outer of [false,true]){
      const x=side*(outer?3.22:1.431), y=outer?.328:.294, z=outer?1.556:1.87;
      const pod=hull(s,[
        [z-2.39,y+.093,.049,.057],[z-2.03,y+.082,.177,.166],
        [z-1.05,y+.058,.247,.245],[z-.491,y,.266,.269],
        [z-.166,y,.239,.246],[z,y,.163,.17]
      ],(w,a)=>Math.cos(a)<-.45?p.mid:p.top,{x,rings:far?7:20,caps:[p.dark,p.edge]});
      if(!far){
        pod.ring(z-.226,.06,p.metal,.006,'trim');
        pod.ring(z-.68,.018,p.edge);
        pod.ring(z-.97,.018,p.mid);
        pebble(x,y-.183,z-.249,.176,.106,.269,p.edge);
        pebble(x,y-.194,z-.043,.126,.067,.071,p.dark);
      }
      prop(s,p,side,x,y,z+.038);
    }
    if(!far)pebble(side*5.661,.308,.187,.062,.04,.129,side>0?p.tip:0x23bca2,'glass',12);
  }
  medallion(s,p,false);
}

function north(s,p) {
  const {far,pebble}=s;
  const body=hull(s,[
    [-5,.348,.077,.072],[-4.79,.33,.19,.189],[-4.35,.276,.264,.246],
    [-3.81,.21,.47,.365],[-3.08,.115,.596,.528],[-2.29,.024,.665,.667],
    [-1.3,0,.681,.734],[1.76,0,.679,.729],[2.8,-.008,.661,.709],
    [3.38,-.019,.633,.687],[3.84,-.048,.581,.615],[4.22,-.097,.536,.508],
    [4.5,-.162,.457,.353],[4.76,-.194,.323,.304],[4.91,-.191,.226,.209],
    [5,-.18,.065,.067]
  ],(z,a)=>{
    const k=Math.cos(a);
    if(z>=4.757)return p.light;
    return tint(blend(p.low,p.top,(k+.2)*5),1-.28*Math.exp(-1.34*(z+.83)**2)*clamp(k));
  },{section:.955});
  cabin(s,body,p,true);
  pebble(0,.488,-.136,.95,.337,1.685,p.top);
  plate(s,[[.25,0,-2.58,-4.78,.172],[.766,0,-3.36,-4.86,.138],
    [1.943,0,-4.23,-5.055,.082]],1,p,'fin');
  for(const side of both) {
    plate(s,[[.193,.599,1.725,-1.053,.198],[1.29,.558,1.164,-1.295,.165],
      [2.672,.411,.554,-1.221,.131],[5.956,.015,-1.096,-1.738,.046],
      [6.09,-.003,-1.223,-1.677,.026]],side,p,'wing');
    plate(s,[[0,1.916,-3.84,-5.101,.122],[.63,1.90,-4.048,-5.174,.093],
      [2.162,1.81,-4.821,-5.282,.033]],side,p,'tail');
    // A long tear-drop cheek carried into the underside.
    pebble(side*.53,-.42,-.581,.341,.32,1.87,p.mid);
    if(!far) {
      pebble(side*.701,-.584,-.551,.16,.106,1.04,p.low);
      pebble(side*.407,-.419,2.23,.228,.091,.692,p.mid);
    }
    for(const outer of [false,true]){
      const x=side*(outer?3.702:1.817), y=outer?-.443:-.221, z=outer?.396:1.313;
      plate(s,[[y+.18,0,z-.296,z-1.295,.065],[outer?.287:.506,0,z-.726,z-1.495,.083]],1,p,'keel',x);
      const pod=hull(s,[
        [z-1.57,y+.048,.156,.156],[z-1.392,y+.041,.225,.221],
        [z-1.146,y+.021,.248,.246],[z-.94,y+.013,.315,.307],
        [z-.542,y,.349,.352],[z-.146,y,.348,.35],[z-.038,y,.336,.336],
        [z,y,.302,.302]
      ],(w,a)=>{
        if(w<z-1.167)return p.edge;
        if(w>z-.136)return p.metal;
        return Math.cos(a)<-.28?p.mid:p.top;
      },{x,rings:far?9:26,caps:[p.dark,0x162230]});
      if(!far){
        pod.ring(z-.19,.141,p.metal,.006,'trim');
        pod.ring(z-.53,.016,p.edge);
        pod.ring(z-1.07,.02,p.edge);
        pod.ring(z-1.39,.035,p.metal,.006,'trim');
        for (const h of both) {
          pod.panel(h,z-.927,z-.586,1.23,1.39,p.accent,.008,'paint',4,2);
          pod.panel(h,z-.914,z-.8,1.48,1.55,p.light,.009,'paint',3,1);
        }
        // Solid dark decals close both ends; there are no working internals.
        pebble(x,y,z+.004,.259,.259,.012,0x293948,'paint',22);
        pebble(x,y,z+.015,.214,.214,.009,0x1b2938,'paint',20);
      }
    }
    if(!far)pebble(side*6.058,.005,-1.337,.05,.034,.112,side>0?p.tip:0x23bca2,'glass',12);
  }
  pebble(0,1.934,-4.623,.181,.16,.722,p.light);
  medallion(s,p,true);
}

function build(id, far) {
  const s=studio(far);
  (id==='a50'?north:cloud)(s,sets[id]);
  return s.finish('F13/'+id+(far?'/far':'/near'));
}

/** Build a stand-alone display group or let Three select the detail level.
 * Thresholds are viewer-relative, in the same art units as the returned mesh. */
export function createF13Model(id, detail='auto') {
  if(!f13Catalog.some(item=>item.id===id)) throw new RangeError('F13: unknown artwork');
  if(detail==='near'||detail==='far') return build(id,detail==='far');
  if(detail!=='auto') throw new RangeError('F13: unknown detail');
  const lod=new T.LOD();
  lod.name='F13/'+id;
  lod.addLevel(build(id,false),0);
  lod.addLevel(build(id,true),36,.08);
  lod.levels[1].object.visible=false;
  return lod;
}

/** No textures or shared material instances are held after disposal. */
export function disposeF13Model(root) {
  root.removeFromParent();
  root.traverse(object=>{
    if(object.isMesh) {
      object.geometry.dispose();
      object.material.dispose();
    }
  });
}
