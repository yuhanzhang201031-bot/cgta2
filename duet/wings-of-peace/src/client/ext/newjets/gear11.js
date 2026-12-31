// Detail 11. Original visual overlays in aircraft-local coordinates.
// All radii and axles keep the game's original ground datum.
import * as T from 'three';

const fittings = {
  canberrab2: {
    nose:[.247,3,8], main:[.264,4,10], primer:0x797e7f, rim:0x9e9d95,
    // The main leg retracts inboard from the spar, clear of the Avon nacelle.
    rows:[[.957,9.15,10.16],[1.11,9.02,10.29],[1.37,9.02,10.27],
          [1.59,9.09,10.18],[1.85,9.22,10.05],[2.1,9.32,9.93],[2.19,9.4,9.79]],
    trunk:[[4.33,.219],[4.55,.319],[4.95,.333],[5.26,.322],[5.49,.239]]
  },
  tu16: {
    nose:[.265,4,6], main:[.3,5,8], primer:0x768486, rim:0x466957,
    // Longitudinal coordinates on each trailing fairing and half-width.
    pod:[[16.67,.22],[17.06,.34],[17.61,.391],[18.14,.419],
         [18.73,.454],[19.25,.46],[19.81,.442],[20.36,.36],[20.59,.25]],
    trunk:[[5.95,.361],[6.16,.442],[6.64,.487],[7.19,.492],[7.78,.467],[8.21,.371]]
  },
  f105d: {
    nose:[.225,3,12], main:[.311,5,8], primer:0x656d50,
    // [span, leading and trailing distances aft of nose]
    rows:[[1.24,10.74,11.39],[1.45,10.54,11.59],[1.79,10.55,11.71],
          [2.13,10.79,11.78],[2.6,11.09,11.85],[2.76,11.21,11.69]],
    trunk:[[2.98,.145],[3.13,.204],[3.72,.212],[4.31,.218],[4.72,.17]]
  },
  f106a: {
    nose:[.244,3,6], main:[.293,4,10], primer:0x77785d,
    rows:[[.88,12.03,12.93],[1.08,11.94,13.05],[1.44,11.99,13.09],
          [1.79,12.09,13.02],[2.08,12.18,12.99],[2.27,12.23,12.87]],
    trunk:[[3.42,.18],[3.61,.26],[4.18,.269],[4.8,.27],[5.25,.235]]
  }
};

export function tyre11(id,B,p,r,width,near,nose){
  const fit=fittings[id];
  if(!fit)return false;
  const [aspect,channels,count]=nose?fit.nose:fit.main;
  const half=width*aspect/.62;
  // Cross-section from bead to bead. The four vertices of each drainage
  // groove preserve a short flat floor when the normals are averaged.
  const shoulder=near?[[-1,.545],[-1,.708],[-.938,.86],[-.795,.949],[-.64,.986]]
                     :[[-1,.545],[-.94,.86],[-.64,.986]];
  const section=shoulder.slice();
  if(near){
    for(let i=0;i<channels;i++){
      const a=(i-(channels-1)/2)*1.12/channels;
      section.push([a-.051,1],[a-.022,.965],[a+.022,.965],[a+.051,1]);
    }
  }else section.push([-.39,1],[.39,1]);
  section.push(...shoulder.slice().reverse().map(([x,y])=>[-x,y]));
  const g=new T.LatheGeometry(section.map(([x,y])=>new T.Vector2(r*y,x*half)),near?40:16);
  const color=new T.Color(), rgb=[];
  for(let i=0;i<g.attributes.position.count;i++){
    const [x,y]=section[i%section.length];
    color.setHex(y===.965?0x090a0a:Math.abs(x)<.7?0x292928:0x1b1b1c);
    rgb.push(color.r,color.g,color.b);
  }
  B.add('tire',g.rotateZ(-Math.PI/2).translate(p.x,p.y,p.z));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  const hub=(rad,len,shade,n,dy=0,dz=0)=>B.add('metal',
    new T.CylinderGeometry(r*rad,r*rad,2*half*len,n).rotateZ(Math.PI/2)
      .translate(p.x,p.y+r*dy,p.z+r*dz),shade);
  hub(.559,1.01,fit.rim??(id==='f106a'?0xbab9ac:0x969894),near?32:12);
  if(!near)return true;
  hub(.238,1.078,0x62686a,18);
  hub(.174,1.16,fit.rim??0xb4b6b4,14);
  if(fit.rim){
    // Recessed brake ring and a second bead on the sidewall.
    for(const side of [-1,1]){
      const ring=(rad,wire,x,shade)=>B.add('metal',
        new T.TorusGeometry(rad*r,wire*r,4,28).rotateY(Math.PI/2)
          .translate(p.x+side*half*x,p.y,p.z),shade);
      ring(.477,.018,1.016,id==='tu16'?0x344e40:0x605f5b);
      ring(.632,.012,1.003,0x282729);
    }
  }
  hub(.074,1.20,0x595959,8);
  for(const side of [-1,1]){
    const lip=new T.TorusGeometry(.531*r,.027*r,5,32).rotateY(Math.PI/2);
    B.add('metal',lip.translate(p.x+side*half*1.014,p.y,p.z),0xd9d9d1);
  }
  for(let i=0;i<count;i++){
    const a=i*2*Math.PI/count;
    hub(.069,1.019,0x424847,8,.379*Math.cos(a),.379*Math.sin(a));
    hub(.024,1.064,0xd0cdc1,6,.291*Math.cos(a+Math.PI/count),.291*Math.sin(a+Math.PI/count));
  }
  return true;
}

export function wells11(spec,gear,B,{near,surfDef,surfPt,surfAt,k,zN,Ei,station,cylBetween}){
  const cfg=fittings[spec.id];
  if(!cfg)return;
  // Use the existing door cycle for visibility, but leave this liner fixed.
  const outer=new T.Group(),inner=new T.Group();
  outer.name='well-11';outer.userData={role:'wellLeaf',side:0};
  inner.name='inner-frame';outer.add(inner);gear.add(outer);
  const wing=surfDef(spec.wings[0],k,zN);
  const rail=(p,q,r,col)=>B.add('metal',cylBetween(p,q,r,r,6),col);
  const low=(p,h)=>p.clone().add(new T.Vector3(0,-h,0));
  function liner(rows,pt,flip,nose){
    const xyz=[],idx=[],n=near?6:(cfg.pod?4:2);
    // A shallow relief conforming to the skin, independent of leg rotation.
    const grid=rows.map((row,i)=>{
      const line=[];
      for(let j=0;j<=n;j++){
        const p=pt(row,j/n);
        xyz.push(...p.toArray());line.push(p);
        if(i&&j){
          const b=i*(n+1)+j,a=b-n-1;
          const f=[a-1,b-1,a,a,b-1,b];
          idx.push(...(flip?f.reverse():f));
        }
      }
      return line;
    });
    const panel=new T.BufferGeometry();
    panel.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
    panel.setIndex(idx);
    B.add('metal',panel,0x323933);
    if(!near)return;
    for(let i=0;i<grid.length;i++){
      const line=grid[i],last=grid[i-1];
      for(let j=1;j<=n;j++)
        rail(low(line[j-1],.009),low(line[j],.009),i===0||i===grid.length-1?.022:.013,cfg.primer);
      if(!last)continue;
      for(const j of [0,n]){
        rail(low(last[j],.018),low(line[j],.018),.026,cfg.primer);
        rail(low(last[j],.044),low(line[j],.044),.008,0xa2a399);
      }
      for(const j of [1,n-1]){
        const a=low(last[j],.031),b=low(line[j],.031);
        rail(a,b,.009,j===1?0xb7afa2:0x70624b);
        rail(a,a.clone().lerp(b,.13),.014,0x808a85);
      }
      if(i===2){
        const a=low(last[2],.046),b=low(line[2],.046);
        rail(a,b,nose?.031:.045,0x91989b);
        rail(b,low(grid[3][3],.032),.013,0xbbbebf);
      }
    }
  }
  if(cfg.pod){
    // Read the original lathed pod sections so the frame follows the
    // real mesh taper rather than floating below the wing.
    const {at,prof}=spec.extras.find(e=>e.kind==='lathe'&&e.at[0]===spec.gear.main.x);
    for(const side of [-1,1]){
      liner(cfg.pod,([d,w],t)=>{
        const z=d-at[2],j=prof.findIndex(row=>row[0]>=z);
        const [a,ra]=prof[j-1],[b,rb]=prof[j];
        const r=ra+(rb-ra)*(z-a)/(b-a),x=(2*t-1)*w;
        return new T.Vector3(side*at[0]+x,
          at[1]-Math.sqrt(r*r-x*x)-(near?.018:.034),Ei(d));
      },false,false);
    }
  }else for(const side of [-1,1]){
    liner(cfg.rows,([x,a,b],t)=>{
      const u=(x-wing.rootX)/(wing.tipX-wing.rootX),s=surfAt(wing,u);
      const p=surfPt(wing,u,(s.le-zN+(a+(b-a)*t)*k)/s.c,-1);
      p.x*=side;p.y-=near?.012:.026;
      return p;
    },side===1,false);
  }
  liner(cfg.trunk,([d,w],t)=>{
    const st=station(spec.body,d/spec.L),x=(2*t-1)*w;
    const y=st.y-st.b*Math.pow(1-Math.pow(Math.abs(x)/st.w,st.nb),1/st.nb);
    return new T.Vector3(x,y-(near?.013:.027),Ei(d));
  },false,true);
  B.build(inner);
}
