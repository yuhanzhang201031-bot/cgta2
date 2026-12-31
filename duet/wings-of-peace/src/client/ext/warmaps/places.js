import * as T from 'three';

const TAU=Math.PI*2;
const asphalt=0x48545b, pale=0xf1ead6, iron=0x405057, gold=0xf4b751, red=0xc24e36;
const block=['kA','kB','kC','kD','kE','kF','kG','kH'];
const glass=['citySkya','citySkyb','citySkyc','citySkyd','citySkye'];
const factories=['indc','indl','indt'];
const trees=['pinetalla','pinesmallc','pinesmalld'];
export function populate(root,info,kit,layout,height,step) {
  const cold=info.seed===701, dry=info.seed===702, bay=info.seed===703;
  let seed=info.seed;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=a=>a[Math.floor(rnd()*a.length)];
  const batches=new Map(),lod=[];
  const geo={...kit,box:new T.BoxGeometry(),round:new T.CylinderGeometry(.5,.5,1,16)};
  for(const g of [geo.box,geo.round])g.translate(0,.5,0);
  const dummy=new T.Object3D(), tint=new T.Color();
  let town='';
  function push(key,color,sector=''){
    dummy.updateMatrix();
    let batch=batches.get(key+sector);
    if(!batch){batch={key,sector,items:[]};batches.set(key+sector,batch)}
    batch.items.push([dummy.matrix.clone(),tint.set(color).clone()]);
  }
  function put(key,x,y,z,w,h,d,angle=0,color=0xffffff,sector=''){
    dummy.position.set(x,y,z);dummy.rotation.set(0,angle,0);
    if(kit[key]){
      const size=kit[key].boundingBox.max;
      dummy.scale.set(w?w/(2*size.x):h,h,d?d/(2*size.z):h);
    } else dummy.scale.set(w,h,d);
    push(key,color,sector||((town&&kit[key])?town:''));
    if(town && kit[key] && h>.26 && !key.includes('boat') && !key.includes('ship')){
      dummy.scale.set(w||2*h*kit[key].boundingBox.max.x,h*.91,d||2*h*kit[key].boundingBox.max.z);
      const distantColor=key.startsWith('tower')||key==='wall'?0xd7a77c:
        key.startsWith('city')||key.startsWith('ind')?0x758597:
        key.startsWith('k')?0xa09384:0x446659;
      push('box',distantColor,'~'+town.slice(1));
    }
  }
  function box(x,y,z,w,h,d,c,angle=0){put('box',x,y,z,w,h,d,angle,c)}
  function drum(x,y,z,w,h,c){put('round',x,y,z,w,h,w,0,c)}
  function beam(a,b,w,c,d=w) {
    const A=new T.Vector3(...a),B=new T.Vector3(...b);
    dummy.position.copy(A);
    dummy.scale.set(w,A.distanceTo(B),d);
    dummy.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize());
    push('box',c);
  }
  const spruce=[0x88b3ac,0xa7bbc9,0x6395a3,0x76a8ac];
  const green=[0xd9f7be,0x93d79d,0xe4ec96,0x95d9ad];
  function garden(x,y,z,h=.36){
    const k=cold?pick(trees):dry?'palm':pick(['palm','palmbend','oak']);
    put(k,x,y-.012,z,0,h*(.81+.4*rnd()),0,rnd()*TAU,pick(cold?spruce:green));
  }
  function avenue(x,y,z,len,alongX,w=.18){
    box(x,y,z,alongX?len:w,.018,alongX?w:len,asphalt);
    const n=Math.floor(len/.25);
    for(let j=0;j<n;j++){
      const q=(j-(n-1)*.5)*.25;
      box(x+(alongX?q:0),y+.018,z+(alongX?0:q),alongX?.105:.013,.005,alongX?.013:.105,0xe7d7a0);
    }
  }
  function cargo(x,y,z,n) {
    for(let j=0;j<n;j++)for(let k=0;k<2;k++) {
      const count=rnd()>.5?2:1;
      for(let u=0;u<count;u++)put('indshipping-container-a',x+(k-.5)*.26,y+u*.109,z+j*.15,.12,.11,.24,Math.PI*.5,pick([0xffeece,0xc3e2ec,0xffbd8c,0xc4abba]));
    }
  }
  function seafront(x,y,z,w,marina) {
    box(x,-.4,z+.26,2*w+.15,y+.44,.77,0x606d70);
    box(x,y+.04,z+.26,2*w+.18,.047,.8,0xb8b09d);
    avenue(x,y+.089,z+.19,2*w,true,.22);
    const n=marina?5:3;
    for(let i=0;i<n;i++){
      const a=x+(i-(n-1)/2)*(w*1.62/(n-1)),d=marina?1.43+(.35*(i%2)):2.5-((i+1)%2)*.6;
      const width=marina?.19:.75;
      box(a,-.38,z+.58+d/2,width,.38+y*.85,d,iron);
      box(a,y*.85,z+.58+d/2,width+.03,.035,d,marina?0xcda373:0xa19d91);
      for(let k of [-1,1])for(let j=0;j<4;j++)
        drum(a+width*.5*k,-.11,z+.81+j*(d-.37)/3,.046,y+.15,iron);
      if(marina){
        for(let k of [-1,1]) {
          put('boat-sail-a',a+k*.29,-.07,z+d*.75+.49,0,.53+.25*rnd(),0,Math.PI*(k>0?1:0));
          if(i%2===0)garden(a+k*.32,y+.09,z+.48,.39);
        }
      }else{
        put('crane',a-.15,y*.85+.036,z+1.12,.62,1.07,1.26,1.4,0xffda70);
        cargo(a,y*.85+.035,z+1.51,4);
        put(i===2?'ship-cargo-a':'ship-cargo-c',a+.85,-.13,z+1.89,0,.59,0,i%2*Math.PI);
      }
    }
    if(!marina)put('boat-tug-a',x-1.4,-.08,z+4.4,0,.35,0,1.75);
    else put('boat-sail-a',x-2.2,-.068,z+3.92,0,.7,0,1.08);
    for(let j=-1;j<=1;j+=2) {
      const a=x+j*(w-.13);
      drum(a,y+.088,z+.52,.17,.21,pale);
      drum(a,y+.298,z+.52,.135,.16,red);
      drum(a,y+.458,z+.52,.14,.12,pale);
      drum(a,y+.578,z+.52,.19,.06,iron);
      drum(a,y+.638,z+.52,.085,.101,gold);
    }
  }
  function bridge(town1,town2){
    const [x,z,w,,y]=town1;
    const a=x+w-.2,b=town2[0]-town2[2]+.2,span=b-a,mid=(b+a)/2,h=y+.12;
    box(mid,h-.14,z,span,.14,.53,0x64747a);
    avenue(mid,h,z,span,true,.47);
    for(const k of [-1,1]){
      box(mid,h+.02,z+.253*k,span,.055,.031,pale);
      for(let i=1;i<9;i++)box(a+i*span/9,-.85,z+k*.165,.14,h+.77,.107,0xbac1b9);
    }
    const color=bay?0xfff9dc:0xb95034;
    for(let j of [.27,.73]){
      const u=a+j*span;
      const high=bay?1.93:1.02;
      box(u,-.17,z,.55,.29,.87,0xb4bdb7);
      for(const k of [-1,1]){
        const z0=z+k*.31;
        beam([u,.01,z0],[u,h+high,z+k*.145],.115,color,.132);
        for(let n=1;n<=7;n++)for(let s of [-1,1]){
          beam([u,h+high*(.65+n*.044),z+k*.185],[u+s*n*span*.029,h+.065,z+k*.25],.014,pale);
        }
      }
      box(u,h+high*.71,z,.102,.104,.45,color);
      box(u,h+high,z,.13,.055,.4,red);
    }
  }
  function fort(x,y,z,w,d){
    const sand=0xc79261;
    function tower(a,b,h,roof){
      put('tower-square',a,y,b,.57,h,.57);
      put('tower-square-mid-windows',a,y+h-.035,b,.52,.43,.52);
      put('tower-square-top',a,y+h+.38,b,.68,.185,.68);
      if(roof)put('tower-square-top-roof-high',a,y+h+.515,b,.705,.68,.705);
    }
    for(const r of [-1,1]){
      for(const v of [-1,1]){
        let a=x+r*w,b=z+v*d;
        tower(a,b,.65,true);
        tower(x+r*.66,b,.58,true);
        tower(a,z+v*.67,.49,false);
        const row=Math.ceil((w-.62)/.54), col=Math.ceil((d-.62)/.54);
        for(let j=0;j<row;j++)put('wall',x+r*(.62+(j+.5)*(w-.62)/row),y,b,.26,.585,(w-.62)/row+.004,Math.PI/2);
        for(let j=0;j<col;j++)put('wall',a,y,z+v*(.62+(j+.5)*(d-.62)/col),(d-.62)/col+.004,.585,.26);
        for(let n of [.45,.75]){
          tower(x+r*w*n,b,.51,false); tower(a,z+v*d*n,.51,false);
        }
      }
      box(x,y+.45,z+r*d,1.21,.24,.38,sand);
      box(x+r*w,y+.45,z,.38,.24,1.21,sand);
      for(let t of [-1,1]){
        put('gate',x+t*.4,y,z+r*d,.12,.42,.12,Math.PI/2);
        put('gate',x+r*w,y,z+t*.4,.12,.42,.12);
      }
    }
    // Central stepped keep with four flanking watchtowers.
    box(x,y,z,2.74,.16,2.37,0xb07852);
    box(x,y+.16,z,2.45,.18,2.17,0xe2b179);
    for(let k=0;k<6;k++)box(x,y+.053*k,z+1.37-.067*k,1.08,.056,.105,0xffd09e);
    for(const k of [-1,1])for(const j of [-1,1])tower(x+k*1.01,z+j*.83,.9,true);
    put('tower-square',x,y+.33,z,1.38,1.21,1.38);
    put('tower-square-mid-windows',x,y+1.54,z,1.23,.68,1.23);
    put('tower-square-top',x,y+2.19,z,1.43,.32,1.43);
    put('tower-square-top-roof-high',x,y+2.47,z,1.38,1.22,1.38);
    for(const k of [-1,1])for(const j of [-1,1]){
      box(x+k*2.28,y,z+j*1.03,.96,.036,.76,0x98935a);
      for(let u=0;u<5;u++)garden(x+k*(1.94+.16*u),y+.036,z+j, .43);
    }
  }
  function district([x,z,w,d,h,kind],index){
    town='!'+index;
    const main=index===0, wall=kind==='fort', industry=kind==='mill'||kind==='port';
    const harbor=['north','metro','isle','port'].includes(kind)||(cold&&index===1);
    const stone=wall?0xd6af7f:cold?0xaeb7b7:0xc9c6af;
    const y=h+.043;
    box(x,h-.069,z,2*w,.112,2*d,wall?0xa27e5b:asphalt);
    const nx=Math.round(w/(wall?1.28:industry?1.29:1.03))*2;
    const nz=Math.round(d/(industry?1.27:1.06))*2;
    const dx=(2*w-(wall?.86:.15))/nx,dz=(2*d-(wall?.86:.15))/nz;
    avenue(x,y,z,2*w,true,.24);avenue(x,y+.001,z,2*d,false,.24);
    if(harbor)seafront(x,h,z+d,w,bay&&kind!=='port');
    if(wall)fort(x,y+.02,z,w-.19,d-.19);
    for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
      const u=(i+.5-nx/2)*dx,v=(j+.5-nz/2)*dz;
      const a=x+u,b=z+v;
      if(wall&&Math.abs(u)<2.96&&Math.abs(v)<1.46)continue;
      const rad=Math.hypot(u/w,v/d);
      const park=(rnd()<.11&&rad>.4)||(!industry&&Math.abs(v)>.78*d&&i%3===1);
      const tw=dx-.169,td=dz-.169;
      box(a,y,b,tw,.035,td,park?(dry?0x9a964f:cold?0x638568:0x76a85c):stone);
      if(park){
        for(let q of [-1,1])for(let r of [-1,1])garden(a+.217*q,y+.035,b+.208*r,.48);
        drum(a,y+.035,b,.23,.038,0xc8c4ae);drum(a,y+.075,b,.18,.018,0x57a4b2);
        continue;
      }
      let rot=Math.floor(rnd()*4)*Math.PI*.5;
      let key,high,foot=.68;
      if(industry){
        key=pick(factories);high=.45+rnd()*.27;foot=.88;
        if(rnd()<.23){
          for(let k of [-1,1])for(let r of [-1,1])put('inddetail-tank-large',a+k*.19,y+.036,b+.21*r,.345,.32,.345);
          continue;
        }
        if(rnd()<.32)put('indchimney-large',a+.33,y+.06,b+.33,.18,1.02,.18);
      }else if(wall){
        key=pick(['kA','kB','kD','kF','kE']);high=.36+rnd()*.38;foot=.68;
      }else if(main&&bay&&rad<.78){
        key=pick(glass);high=1.16+1.62*(1-rad)+rnd()*.75;foot=.62+rnd()*.17;
        if(i===nx/2-1&&j===nz/2-1){high=3.85;key='citySkyd'}
        if(key==='citySkye')rot=0;
      }else if(main&&cold&&rad<.42){
        key=pick(['citya','cityf','cityh','kH']);high=1.35+rnd()*.56;
      }else if(main&&cold&&i<3&&j>nz-4){
        key=pick(factories);high=.66;foot=.85;
        if(i===1)put('indchimney-large',a+.24,y+.3,b-.23,.15,1.24,.15);
      }else {
        key=pick(main?block.concat(['citya','cityh','cityf']):block);
        high=(main?1.04:.67)*(.37+rnd()*.48+Math.max(0,.88-rad)*.53);
      }
      const fw=Math.min(tw,td)*foot;
      const c=wall?pick([0xf6d09b,0xf8b884,0xe1bb9b]):pick([0xffffff,0xf5eddf,0xd4e5ee,0xcdd8e1]);
      put(key,a,y+.034,b,fw,high,fw*(.82+rnd()*.25),rot,c);
      if(bay&&main&&high>2.55){
        const top=y+high+.032;
        box(a,top-.39,b,fw*.47,.478,fw*.53,0x6b7b86);
        if(high>3.1){
          drum(a,top+.06,b,.048,.48,pale);
          drum(a,top+.535,b,.061,.065,red);
        }
      }
      if(!industry&&rnd()<.48)garden(a-tw*.386,y+.036,b-td*.38,.32);
      if(main&&rnd()<.33) {
        box(a+.16,y+.01,b+dz*.5,.095,.048,.046,pick([red,pale,gold,iron]));
      }
    }
    if(cold&&main) {
      // Tall striped signal mast beside the industrial quarter.
      for(let q=0;q<10;q++)drum(x-2.13,y+.226*q,z+.26,.094-.006*q,.228,q%2?red:pale);
      for(let k of [1.51,1.85])drum(x-2.13,y+k,z+.26,.264,.06,asphalt);
    }
    town='';
  }
  layout.towns.forEach(district);
  if(!dry)bridge(layout.towns[0],layout.towns[1]);
  roads(root,layout,height,step);
  // Batch the landscape separately. Cull distant forests without hiding town landmarks.
  const count=(dry?3600:10700)/(step*step);
  const blocked=new Set();
  const cell=(x,z)=>Math.round(x*4)+1024*Math.round(z*4);
  for(const road of layout.roads)for(let i=1;i<road.length;i++){
    const [x,z]=road[i-1],[a,b]=road[i];
    const n=Math.ceil(Math.hypot(a-x,b-z)*8);
    for(let j=0;j<=n;j++){
      const k=cell(x+(a-x)*j/n,z+(b-z)*j/n);
      for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)blocked.add(k+u+1024*v);
    }
  }
  function grove(x,z,r,n){
    for(let j=0;j<n;j++) {
      const a=x+(rnd()+rnd()-1)*r,b=z+(rnd()+rnd()-1)*r;
      if(Math.abs(a)>99.72||Math.abs(b)>99.72)continue;
      const y=height(a,b);
      if(y<.055||y>(cold?1.54:dry?1.36:2.62))continue;
      if(blocked.has(cell(a,b)))continue;
      if(!dry&&a>layout.towns[0][0]&&a<layout.towns[1][0]&&Math.abs(b-layout.towns[0][1])<.57)continue;
      if(layout.towns.some(([u,v,w,d])=>Math.abs(a-u)<w+.33&&b>v-d-.33&&b<v+d+1.01))continue;
      if(Math.abs(height(a+.18,b)-y)>.133)continue;
      const tall=(.21+.36*rnd())*(dry?.73:1);
      const k=dry?'palm':cold?pick(trees):(rnd()<.12?'palm':'oak');
      put(k,a,y-.055,b,0,tall,0,rnd()*TAU,pick(cold?spruce:green),'@'+Math.floor((a+100)/25)+'-'+Math.floor((b+100)/25));
    }
  }
  for(let j=0;j<count/16;j++)grove(rnd()*198-99,rnd()*198-99,5.8,16);
  for(let [x,z,w,d] of layout.towns)for(let j=0;j<20/step;j++)
    grove(x+(rnd()-.5)*(2*w+6),z+(rnd()-.53)*(d*2+7),2.6,22);
  const basic=new T.MeshLambertMaterial(),colored=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  for(const {key,sector,items} of batches.values()){
    const mesh=new T.InstancedMesh(geo[key],kit[key]?colored:basic,items.length);
    mesh.name=key+sector;
    items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color)});
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.computeBoundingSphere();
    if(sector){
      const forest=sector.startsWith('@'),proxy=sector.startsWith('~');
      if(proxy)mesh.visible=false;
      lod.push({mesh,forest,proxy});
    }
    root.add(mesh);
  }
  return {update(camera){
    for(const {mesh,forest,proxy} of lod){
      const d=camera.position.distanceTo(mesh.boundingSphere.center);
      if(forest){
        mesh.visible=d<48/step+mesh.boundingSphere.radius;
        mesh.count=Math.floor(mesh.instanceMatrix.count*T.MathUtils.clamp((51/step+mesh.boundingSphere.radius-d)/20,.12,1));
      }else{
        const index=+mesh.name.slice(-1), [a,b]=layout.towns[index];
        const close=Math.hypot(camera.position.x-a,camera.position.z-b,camera.position.y)<(step===1?(index<2?123:68):42);
        mesh.visible=proxy?!close:close;
      }
    }
  }};
}

function roads(root,{towns,roads},height,step) {
  const p=[],idx=[],rgb=[];
  const base=new T.Color(0x574e45),stripe=new T.Color(0xd5c19b);
  function strip(x,z,nx,nz,w,c) {
    const a=x+w*nx,b=z+w*nz;
    p.push(a,Math.max(.089,height(a,b)+.036),b);rgb.push(c.r,c.g,c.b);
  }
  for(const road of roads) {
    let last=false;
    const line=[];
    for(let j=1;j<road.length;j++){
      const [a,b]=road[j-1], [c,d]=road[j];
      for(let k=0;k<5;k++)line.push([a+(c-a)*k/5,b+(d-b)*k/5]);
    }
    for(let i=1;i<line.length-1;i++){
      const [x,z]=line[i];
      if(towns.some(([a,b,w,d])=>Math.abs(a-x)<w&&Math.abs(b-z)<d)){last=false;continue}
      const ax=line[i+1][1]-line[i-1][1], az=line[i-1][0]-line[i+1][0],len=Math.hypot(ax,az)||1;
      const n=p.length/3;
      for(const w of [-.107,-.074,.074,.107])strip(x,z,ax/len,az/len,w,Math.abs(w)>.09?stripe:base);
      if(last)for(let k=0;k<3;k++)idx.push(n+k-4,n+k,n+k+1,n+k-4,n+k+1,n+k-3);
      last=true;
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(idx);
  const mesh=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));
  mesh.name='roads';root.add(mesh);
}
