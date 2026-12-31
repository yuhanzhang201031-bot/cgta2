/**
 * Wings of Peace · F3. Hand drawn, dimensionless toy silhouettes.
 * +Y up, +Z toward the nose. Static, independent of any aircraft simulation.
 * No dependencies. The gallery, glTF files and optional THREE adapter share this geometry.
 */
export const gallery = Object.freeze([
  { id:'j20s', title:'歼-20S', code:'J-20S', paint:'琥珀', accent:'#edb457', note:'连贯的双段琥珀色穹顶、前翼和长三角翼。', base:'j20 · 歼-20', evidence:'airGroundStudy.ts · L20' },
  { id:'j35a', title:'歼-35A', code:'J-35A', paint:'银雾', accent:'#7edbd1', note:'紧凑的肩部、短梯形翼和外倾的双尾。', base:'j35 / carrier35 · 舰载歼-35', evidence:'models_air.ts · L451–453' },
  { id:'j15t', title:'歼-15T', code:'J-15T', paint:'海潮', accent:'#ff845b', note:'长鼻、宽展主翼、小前翼和中央尾尖。', base:'j15 · 歼-15', evidence:'airGroundStudy.ts · L24' }
].map(Object.freeze));

// Hull, shoulders, underside, nose, trim, glass, reflection, livery, enamel,
// shadow, tip, accent rim, edge light, low contrast decal and dark glass.
const palettes = {
  j20s:['647581','8999a2','394c5e','455768','a9b6bb','a66320','ffdb85','f3ad36','fdf1d2','243141','283b4d','b98238','cbd6d9','536879','563520'],
  j35a:['96a9b3','bdcacf','667e91','718694','d0dee1','226c78','83f4ec','4fd1c1','e9fbf7','1c3646','315569','358c89','dce9ec','7d959e','143644'],
  j15t:['79a1bb','a8c7d5','426486','dadfdc','c6dce5','285875','8fdff2','fc6b3b','f8f3dd','243c55','295278','d85739','e3eef0','577f9c','152d46']
};
const swatches=['enamel','sky','belly','pearl','seam','glass','glint','ribbon','ivory','ink','midnight','border','rim','shade','glass-dark'];
export function sculpt(id, lod='near') {
  if (!gallery.some(t=>t.id===id) || !['near','far'].includes(lod)) throw new RangeError('Unknown F3 art selection');
  const high = lod==='near', pieces=new Map();
  const add=(a,b)=>a.map((v,i)=>v+b[i]);
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const mul=(a,m)=>a.map(v=>v*m);
  const mix=(a,b,t)=>add(a,mul(sub(b,a),t));
  const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x];
  const dot=(a,b)=>a.reduce((v,n,i)=>v+n*b[i],0);
  function triangle(col,a,b,c,face) {
    let v=cross(sub(b,a),sub(c,a)), d=Math.hypot(...v);
    if(d<1e-8)return;
    if(dot(v,face)<0){[b,c]=[c,b];d=-d}
    const n=mul(v,1/d);
    if(!pieces.has(col))pieces.set(col,{name:id+'-'+swatches[col],hex:'#'+palettes[id][col],roughness:[5,6,14].includes(col)?.18:.61,metalness:[5,14].includes(col)?.37:.14,position:[],normal:[]});
    const p=pieces.get(col);p.position.push(...a,...b,...c);p.normal.push(...n,...n,...n);
  }
  function polygon(c,p,f) {
    for(let i=1;i+1<p.length;i++)triangle(c,p[0],p[i],p[i+1],f);
  }
  const up=[0,1,0],down=[0,-1,0],nose=[0,0,1],back=[0,0,-1];
  // A closed paper sculpture interpolated between artist-placed loops. Ends are solid colour.
  function pebble(guide,material,kind='shell'){
    const n=high?(kind==='cap'?18:24):8;
    const loops=guide.map(([z,w,h,y=0,x=0])=>Array.from({length:n},(_,j)=>{
      const a=Math.PI*2*j/n;
      return [x+w*Math.cos(a),y+h*Math.sin(a),z];
    }));
    if (high&&kind==='shell')bands(guide,loops);
    polygon(material(0,0,0),loops[0],nose);
    polygon(material(guide.length-1,0,0),loops.at(-1),back);
    for(let i=1;i<loops.length;i++)for(let j=0;j<n;j++){
      const k=(j+1)%n,t=(j+.5)*2*Math.PI/n;
      const sy=Math.sin(t),sx=Math.cos(t);
      polygon(material(i,sy,sx),[loops[i-1][j],loops[i-1][k],loops[i][k],loops[i][j]],[sx,sy,0]);
    }
  }
  // Clip ornamental ribbons to the triangular facets of the upper surface.
  // The drawings use a paper grid (facet column, artwork depth), mirrored about the ridge.
  function bands(guide,loops) {
    const facets=[];
    for(let i=1;i<guide.length;i++)for(let u=0;u<6;u++){
      const v=(a,b)=>[a,guide[b][0],...loops[b][6-a]];
      const a=v(u,i-1),b=v(u+1,i-1),c=v(u+1,i),d=v(u,i);
      facets.push([a,b,c],[a,c,d]);
    }
    let ink=0;
    function ribbon(col,path){
      const offset=.005+.0021*ink++;
      for(const facet of facets) {
        let clipped=facet;
        for(let j=0;j<path.length&&clipped.length;j++){
          const a=path[j],b=path[(j+1)%path.length];
          const weight=p=>(b[1]-a[1])*(p[0]-a[0])-(b[0]-a[0])*(p[1]-a[1]);
          const tmp=[];
          for(let m=0;m<clipped.length;m++){
            const l=clipped[m],r=clipped[(m+1)%clipped.length],e=weight(l),f=weight(r);
            if(e>=0)tmp.push(l);
            if((e<0)!==(f<0))tmp.push(mix(l,r,e/(e-f)));
          }
          clipped=tmp;
        }
        if(clipped.length>2)for(const sign of [1,-1]){
          const face=clipped.map(([u,z,x,y])=>[sign*x,y+offset,z]);
          polygon(col,face,up);
        }
      }
    }
    if(id==='j20s'){
      ribbon(0,[[0,1.16],[2.59,-.47],[2.94,-3.65],[0,-2.46]]);
      ribbon(13,[[.11,.83],[2.57,-.66],[2.78,-2.96],[1.75,-2.14]]);
      ribbon(4,[[.56,1.68],[3.25,.04],[3.28,-.06],[.56,1.56]]);
      ribbon(0,[[0,-2.94],[2.94,-4.23],[2.63,-4.94],[0,-4.33]]);
      ribbon(7,[[.14,-2.13],[.99,-2.53],[1.02,-2.63],[.14,-2.26]]);
      ribbon(4,[[.14,-2.42],[.81,-2.73],[.84,-2.82],[.14,-2.51]]);
      ribbon(10,[[3.51,2.03],[4.01,1.48],[4.23,-1.92],[3.6,-.99]]);
      ribbon(7,[[3.83,1.57],[3.96,1.31],[3.99,.34],[3.86,.61]]);
    }else if(id==='j35a'){
      ribbon(0,[[.05,1.38],[3.39,.29],[3.13,-1.73],[1.11,-.19]]);
      ribbon(13,[[.48,1.12],[2.82,.31],[2.41,-.36]]);
      ribbon(0,[[0,-1.28],[1.45,-.78],[3.36,-2.23],[0,-3.67]]);
      ribbon(13,[[.13,-1.62],[1.78,-1.08],[1.86,-1.92],[.13,-2.64]]);
      ribbon(4,[[.18,-2.79],[2.18,-2.01],[2.09,-2.19],[.18,-2.93]]);
      ribbon(7,[[.12,-.57],[1,-.31],[1.31,-.56],[.12,-.90]]);
      ribbon(10,[[4.16,2.25],[4.84,1.51],[4.93,.004],[4.39,.74]]);
    }else{
      ribbon(0,[[0,1.73],[2.49,.49],[1.72,-.34],[0,-.53]]);
      ribbon(13,[[.89,.42],[2.81,.93],[3.74,-.41],[1.71,-1.02]]);
      ribbon(0,[[0,-1.17],[2.69,-.67],[3.72,-1.52],[0,-2.67]]);
      ribbon(0,[[2.69,-.67],[3.74,-.41],[4.17,-1.44],[3.72,-1.52]]);
      ribbon(13,[[.12,-2.67],[2.52,-2.06],[3.87,-3.58],[2.12,-3.80]]);
      ribbon(0,[[0,-3.49],[2.84,-3.13],[2.31,-4.51],[0,-4.13]]);
      ribbon(4,[[.08,-1.87],[1.07,-1.655],[1.08,-1.746],[.08,-1.962]]);
      ribbon(7,[[.10,-1.45],[.86,-1.29],[.98,-1.49],[.10,-1.68]]);
    }
  }
  // Opaque cut-glass crest; no interior.
  function crown(shape,join){
    const strip=shape.map(([z,w,h,y])=>[z,w+.055,h*.81,y-.073]);
    if(high)pebble(strip,()=>9,'cap');
    pebble(shape,(i,y,x)=>{
      if(y<.02)return 9;
      if(i===join)return 10;
      if(!high)return 5;
      if(y>.77&&x>.12)return 6;
      return y<.4?14:5;
    },'cap');
  }
  // Bevel a convex cutout in any plane. All inlays use the same face transform.
  function tile(outline,project,dir,depth,fill=0){
    const lift=mul(dir,depth),rim=high?.93:1;
    const mid=mul(outline.reduce(add),1/outline.length);
    const inner=outline.map(p=>mix(mid,p,rim));
    const plane=(p,t)=>add(project(...p),mul(lift,t));
    polygon(fill,inner.map(p=>plane(p,1)),dir);
    polygon(2,outline.map(p=>plane(p,-.64)),mul(dir,-1));
    const ctr=project(...mid);
    for(let i=0;i<outline.length;i++){
      const k=(i+1)%outline.length;
      const [a,b,c,d]=[plane(outline[i],high?0:1),plane(outline[k],high?0:1),plane(inner[k],1),plane(inner[i],1)];
      const side=sub(mix(a,b,.5),ctr);
      if(high)polygon(i===0?4:13,[a,b,c,d],add(side,dir));
      polygon(2,[a,b,plane(outline[k],-.64),plane(outline[i],-.64)],side);
    }
    let layer=0;
    return (col,p)=>polygon(col,p.map(q=>plane(q,1+(.008+.003*layer++)/depth)),dir);
  }
  function wing(s,outline,y,tilt,depth,fill=0) {
    return tile(outline,(x,z)=>[s*x,y+tilt*x,z],[-s*tilt,1,0],depth,fill);
  }
  function blade(s,outline,x,lean,fill) {
    const project=(z,y)=>[s*(x+lean*y),y,z];
    const paint=tile(outline,project,[s,-lean,0],.077,fill);
    // Both faces carry a cap so the distant silhouette remains legible.
    let innerLayer=0;
    return (col,p)=>{
      paint(col,p);
      const t=.057+.004*innerLayer++;
      polygon(col,p.map(([z,y])=>add(project(z,y),[-s*t,t*lean,0])),[-s,lean,0]);
    };
  }
  function insignia(paint,x,z,size) {
    const t=(p)=>p.map(([a,b])=>[x+size*a,z+size*b]);
    paint(8,t([[-1,0],[0,.43],[1,0],[0,-.43]]));
    paint(10,t([[-.67,0],[0,.32],[.67,0],[0,-.32]]));
    paint(7,t([[-.36,0],[0,.26],[.36,0],[0,-.26]]));
  }
  const side=[1,-1];
  if(id==='j20s'){
    pebble(high?[
      [6,.038,.037,-.09],[5.57,.265,.172,-.04],[4.56,.52,.371,.015],[4.48,.531,.381,.018],
      [3.39,.676,.485,.052],[2.52,.868,.56,.04],[1.74,1.298,.56,.01],[.25,1.56,.55,.015],
      [-1.75,1.58,.475,.018],[-3.47,1.42,.382,.015],[-4.81,1.28,.25,-.02],[-5.16,1.1,.15,-.019]
    ]:[[6,.04,.04,-.09],[4.45,.53,.39],[2.5,.88,.56,.04],[1.74,1.298,.56,.01],[.63,1.56,.57,.015],[-3.32,1.45,.39],[-5.13,1.09,.15]],
    (i,y,x)=>i<=(high?2:1)?3:i===3&&high?13:y<-.12?2:y>.7?1:0);
    crown(high?[[4.24,.07,.075,.36],[3.73,.297,.363,.44],[3.29,.374,.459,.505],[2.9,.377,.417,.53],[2.81,.38,.41,.54],[2.23,.402,.5,.56],[1.64,.346,.377,.55],[1.04,.124,.112,.518]]:
      [[4.24,.08,.07,.36],[3.31,.37,.455,.5],[2.95,.38,.423,.52],[2.78,.38,.422,.53],[2.20,.40,.5,.56],[1.04,.124,.11,.53]],high?4:3);
    for(const s of side){
      const a=wing(s,[[.62,2.09],[1.48,1.53],[1.79,-3.71],[.78,-4.45]],.07,-.041,.205,0);
      const p=wing(s,[[.91,1.08],[4.39,-2.48],[4.24,-3.56],[1.12,-4.19]],.109,-.019,.103);
      const b=wing(s,[[.56,3.08],[2.26,1.68],[2.08,1.18],[.68,1.66]],.084,.057,.066,1);
      const f=blade(s,[[-2.55,.15],[-4.08,1.831],[-4.96,1.68],[-4.66,.09]],1.12,.48,10);
      f(7,[[-3.87,1.496],[-4.11,1.77],[-4.866,1.63],[-4.82,1.43]]);
      p(10,[[3.64,-1.918],[4.265,-2.529],[4.15,-3.479],[3.647,-3.567]]);
      if(high){
        a(1,[[.78,1.585],[1.38,1.336],[1.628,-2.46],[1.169,-1.103]]);
        p(13,[[1.71,-.02],[3.454,-1.81],[2.536,-2.658],[1.767,-1.54]]);
        p(1,[[1.664,-.048],[3.416,-1.85],[2.686,-1.355]]);
        p(13,[[1.56,-3.475],[4.014,-3.048],[4.065,-3.451],[1.54,-3.957]]);
        p(7,[[3.712,-2.13],[3.844,-2.23],[3.788,-3.25],[3.663,-3.326]]);
        p(4,[[1.85,-3.594],[3.433,-3.321],[3.419,-3.362],[1.84,-3.637]]);
        insignia(p,2.844,-2.621,.58);
        b(10,[[1.601,2.085],[2.146,1.641],[2.026,1.266],[1.698,1.409]]);
        b(7,[[1.80,1.888],[1.894,1.803],[1.913,1.36],[1.822,1.39]]);
        f(8,[[-3.57,1.127],[-3.73,1.305],[-4.645,1.175],[-4.72,1.037]]);
        f(7,[[-3.505,.545],[-3.77,.845],[-4.481,.434],[-4.072,.501]]);
      }
    }
  } else if(id==='j35a'){
    pebble(high?[
      [5.29,.056,.061,.018],[4.92,.37,.228,.035],[4.02,.662,.411,.047],[3.43,.712,.533,.066],
      [2.86,.798,.604,.072],[1.66,1.389,.63,.075],[.44,1.607,.665,.056],[-1.043,1.656,.619,.052],
      [-2.29,1.571,.495,.048],[-3.39,1.34,.395,.026],[-4.23,1.073,.289,.02],[-4.46,.751,.183]
    ]:[[5.29,.056,.061,.018],[4.02,.662,.417,.047],[2.76,.847,.63,.065],[1.66,1.389,.633,.074],[.46,1.603,.67,.055],[-2.29,1.552,.505,.047],[-4.46,.751,.19]],
    (i,y,x)=>i<=(high?2:1)?3:y<-.23?2:y>.56?1:0);
    crown(high?[[3.827,.058,.062,.452],[3.433,.277,.33,.562],[3.01,.397,.44,.632],[2.536,.414,.497,.665],[2.047,.369,.386,.697],[1.444,.072,.078,.687]]:
      [[3.827,.057,.062,.452],[3.347,.312,.373,.577],[2.6,.415,.493,.663],[2.018,.369,.37,.697],[1.444,.072,.074,.687]],-1);
    for(const s of side){
      const shoulder=wing(s,[[.524,2.72],[1.52,1.796],[1.896,-1.326],[1.128,-3.58],[.413,.36]],.075,-.015,.264,0);
      const p=wing(s,[[1.08,1.932],[3.882,-.424],[3.682,-1.832],[1.139,-2.739]],.157,-.026,.098,1);
      const q=wing(s,[[.886,-2.257],[2.998,-3.696],[2.772,-4.678],[1.074,-4.272]],.037,-.057,.084,0);
      const f=blade(s,[[-1.768,.133],[-3.047,1.992],[-4.407,1.609],[-3.78,.085]],1.098,.483,0);
      f(10,[[-2.794,1.49],[-3.091,1.917],[-4.317,1.568],[-4.14,1.127]]);
      p(10,[[3.178,-.002],[3.78,-.48],[3.593,-1.76],[3.216,-1.89]]);
      f(7,[[-2.872,1.525],[-2.951,1.667],[-4.184,1.292],[-4.129,1.157]]);
      if(high){
        f(8,[[-2.58,1.027],[-3.02,1.206],[-3.825,.675],[-3.355,.85]]);
        shoulder(4,[[.886,2.151],[1.391,1.687],[1.762,-.956],[1.489,-.144]]);
        p(0,[[1.819,.948],[3.183,-.136],[2.622,-1.013],[1.866,-.851]]);
        p(13,[[1.663,-1.756],[3.578,-1.255],[3.529,-1.719],[1.61,-2.388]]);
        p(7,[[3.337,-.955],[3.701,-.572],[3.674,-.825],[3.298,-1.211]]);
        p(0,[[2.079,.008],[2.859,-.306],[2.756,-.735],[2.014,-.622]]);
        insignia(p,2.594,-1.256,.535);
        q(10,[[1.644,-3.824],[2.815,-3.904],[2.683,-4.587],[1.84,-4.421]]);
        q(7,[[2.382,-4.007],[2.838,-4.027],[2.806,-4.20],[2.414,-4.167]]);
      }
    }
  } else {
    pebble(high?[
      [6.11,.047,.047,-.14],[5.613,.231,.201,-.086],[4.635,.509,.416,-.026],[4.54,.53,.426,-.017],
      [3.701,.583,.498,.038],[2.878,.68,.573,.057],[2.316,.782,.591,.055],[1.122,1.202,.51,.036],
      [-.458,1.531,.453,.018],[-2.618,1.415,.379,.012],[-3.892,1.279,.306],[-4.419,.709,.192],[-4.873,.24,.15],[-5.68,.063,.073]
    ]:[[6.11,.047,.047,-.14],[4.635,.509,.418],[2.657,.698,.598,.046],[1.12,1.2,.51,.036],[-.48,1.52,.48],[-3.9,1.269,.307],[-4.88,.24,.152],[-5.68,.067,.071]],
    (i,y,x)=>i<=(high?2:1)?3:i===3&&high?10:y<-.3?2:y>.6?1:0);
    crown(high?[[4.085,.064,.068,.391],[3.758,.22,.272,.49],[3.307,.339,.43,.555],[2.937,.368,.443,.565],[2.496,.318,.351,.582],[1.865,.161,.09,.565]]:
      [[4.085,.064,.067,.391],[3.457,.322,.412,.542],[2.946,.371,.447,.563],[2.426,.318,.34,.581],[1.858,.157,.08,.565]],-1);
    for(const s of side){
      const root=wing(s,[[.496,2.467],[1.707,.371],[1.58,-3.88],[.701,-3.979]],.004,-.022,.217,1);
      const p=wing(s,[[1.057,1.354],[4.966,-1.427],[4.793,-2.548],[1.178,-2.93]],.072,-.026,.099,0);
      const q=wing(s,[[.839,-2.873],[3.347,-4.168],[2.938,-5.149],[1.142,-4.768]],0,-.038,.078,1);
      const c=wing(s,[[.688,2.216],[2.129,1.029],[1.999,.656],[.738,.838]],.053,.057,.051,1);
      const f=blade(s,[[-2.156,.07],[-3.583,2.084],[-4.39,1.966],[-4.286,.13]],1.276,.104,10);
      f(7,[[-3.361,1.607],[-3.619,2.008],[-4.304,1.897],[-4.256,1.483]]);
      p(1,[[2.106,.311],[3.527,-.641],[2.723,-1.25],[1.714,-1.013]]);
      if(high){
        p(13,[[1.664,-1.081],[2.761,-1.329],[2.412,-2.064],[1.723,-2.253]]);
        p(1,[[3.542,-.968],[4.795,-1.536],[4.327,-1.852],[3.242,-1.477]]);
        p(10,[[4.406,-1.243],[4.796,-1.478],[4.66,-2.471],[4.14,-2.497]]);
        p(7,[[4.243,-1.722],[4.763,-1.804],[4.727,-1.971],[4.18,-1.871]]);
        p(13,[[1.602,-2.327],[3.953,-2.016],[4.083,-2.485],[1.63,-2.713]]);
        p(4,[[1.735,-2.608],[3.603,-2.369],[3.623,-2.416],[1.761,-2.658]]);
        insignia(p,3.351,-1.743,.577);
        c(13,[[1.098,1.682],[1.902,1.024],[1.727,.834],[1.173,1.05]]);
        q(0,[[1.439,-3.44],[2.617,-4.056],[2.134,-4.81],[1.32,-4.63]]);
        q(10,[[2.499,-4.014],[3.202,-4.201],[2.867,-5.05],[2.706,-4.934]]);
        f(8,[[-3.148,1.318],[-3.28,1.514],[-4.238,1.344],[-4.192,1.164]]);
        f(7,[[-3.109,.82],[-3.717,1.01],[-4.158,.529],[-3.685,.761]]);
        root(0,[[1.043,1.16],[1.557,.248],[1.489,-1.365],[1.213,-.734]]);
      }
    }
  }
  return [...pieces.values()].map(p=>({...p,position:new Float32Array(p.position),normal:new Float32Array(p.normal)}));
}

// Supply the host's THREE namespace explicitly; both detail levels are selectable.
// Each call creates a group owned by the caller. No scene, renderer, or registry mutations.
export function createF3(THREE,id,lod='near') {
  const group=new THREE.Group();
  group.name='f3-'+id+'-'+lod;
  group.userData.role=lod==='near'?'lod':'lodfar';
  for(const p of sculpt(id,lod)){
    const geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.BufferAttribute(p.position,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(p.normal,3));
    const material=new THREE.MeshStandardMaterial({color:p.hex,roughness:p.roughness,metalness:p.metalness,side:THREE.DoubleSide});
    material.name=p.name;
    const mesh=new THREE.Mesh(geometry,material);mesh.name=p.name;
    mesh.castShadow=true;mesh.receiveShadow=true;
    group.add(mesh);
  }
  return group;
}
export function disposeF3(group) {
  for(const m of group.children){m.geometry.dispose();m.material.dispose()}
  group.clear();
}
