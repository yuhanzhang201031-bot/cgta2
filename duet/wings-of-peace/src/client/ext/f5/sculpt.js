// F5 | Hand-painted gallery miniatures. Artist's units only. No animated parts or rig.
function shape(label) {
  return {name:label, verts:[],faces:[], local:true};
}

// Smooth through a few freely sketched cross sections. All pieces are sealed decorative solids.
function loft(name,sections,n=24,across=0) {
  const g=shape(name);
  for(const [z,y,w,h,x=0,exp=1] of sections) for(let j=0;j<n;j++){
    const a=j*2*Math.PI/n, s=t=>Math.sign(t)*Math.pow(Math.abs(t),exp);
    const p=w*s(Math.cos(a)), q=h*s(Math.sin(a));
    g.verts.push(across?[x,y+q,z+p]:[x+p,y+q,z]);
  }
  for(let i=0;i<sections.length-1;i++)for(let j=0;j<n;j++){
    const a=i*n+j,b=i*n+(j+1)%n;
    const f=[a,b,b+n,a+n];
    g.faces.push(across>0?f.reverse():f);
  }
  const start=Array.from({length:n},(_,j)=>j),end=start.map(j=>j+n*(sections.length-1));
  g.faces.push(across>0?start:start.reverse(),across>0?end.reverse():end);
  return g;
}
function emboss(name,edge,off) {
  const g=shape(name), n=edge.length;
  g.verts=[...edge,...edge.map(v=>v.map((u,i)=>u+off[i]))];
  g.faces=[edge.map((_,i)=>i),edge.map((_,i)=>n+i).reverse()];
  for(let i=0;i<n;i++){const j=(i+1)%n;g.faces.push([i,i+n,j+n,j])}
  return g;
}
function ceramic(g,z,y,x,r,l){
  // Flat, opaque dark ceramic medallion and satin trim at the rear of the miniature.
  const ring=(name,a,b,sz,ez)=>loft(name,[[z+l*a,y,sz*r,sz*r,x],[z+l*b,y,ez*r,ez*r,x]],28);
  g.push(ring('alloy',0,.57,1,.97),ring('slate',.226,.276,1,1),ring('slate',.346,.366,.995,.995),ring('slate',.57,.96,.96,.81),ring('brass',.48,.55,.993,.993),
    ring('alloy',.94,1,.83,.82), ring('shadow',1,1.01,.73,.73),ring('charcoal',1.01,1.015,.43,.43));
}
export function finishArt(id){
  const g=[];
  if(id==='f15j'){
    for(const s of [-1,1]){
      const x=.45*s;
      g.push(loft('alloy',[[3.312,-.17,.399,.426,x],[3.649,-.186,.421,.420,x],[4.08,-.19,.396,.392,x]],32));
      ceramic(g,3.976,-.19,x,.395,.653);
      // Two inset patches on a raked, closed face.
      const face=[[.374*s,.116,-2.077],[.750*s,.116,-2.077],[.767*s,-.368,-1.19],[.374*s,-.368,-1.19]];
      g.push(emboss('rim',face,[0,0,.11]));
      const inset=face.map(([a,b,c])=>[s*.565+.89*(a-s*.565),-.122+.907*(b+.122),-1.641+.907*(c+1.641)-.009]);
      g.push(emboss('shadow',inset,[0,0,.032]));
    }
  }else if(id==='f4ej'){
    for(const s of [-1,1]){
      ceramic(g,2.45,-.245,.329*s,.285,.54);
      g.push(emboss('wing-backing',[[s*.705,-.395,.207],[s*1.36,-.395,.319],[s*1.896,-.403,.69],[s*1.824,-.408,1.301],[s*.691,-.402,1.483]],[0,.034,0]));
      g.push(loft('shadow',[[-1.415,-.108,.15,.29,.541*s,.36],[-.96,-.138,.161,.29,.539*s,.36]],16));
    }
  }
  return g;
}

export function blueMiniature(){
  // Original F-2A interpretation. Rounded navy chin, broad swept shoulders, arched canopy,
  // wide blue wings and a single swept fan fin. Deliberately toy-scaled proportions.
  const g=[loft('fuselage',[
    
    [-3.785,-.035,.331,.295],[-3.31,-.013,.357,.327],[-2.83,-.006,.384,.354],
    [-2.23,-.017,.408,.376],[-1.78,-.025,.438,.39],[-1.22,-.09,.502,.49],
    [-.56,-.08,.548,.508],[.28,-.062,.562,.517],[1.28,-.035,.511,.475],
    [2.12,-.024,.451,.44],[3.22,-.012,.401,.403],[3.88,-.006,.385,.38],[4.14,0,.363,.36]],36),
    loft('noseCeramic',[[-5.018,-.19,.009,.01],[-4.77,-.155,.131,.125],[-4.29,-.085,.259,.227],[-3.73,-.035,.343,.31]],32),
    loft('canopy-frame',[[-3.62,.244,.04,.01],[-3.19,.31,.237,.078],[-2.68,.311,.317,.126],[-2.12,.307,.302,.16],[-1.54,.31,.264,.163],[-.86,.34,.228,.146],[-.2,.336,.158,.122],[.45,.363,.083,.074]],20),
    loft('canopy-glass',[[-3.56,.247,.038,.028],[-3.33,.331,.157,.135],[-3.10,.395,.224,.207],[-2.76,.438,.273,.268],[-2.47,.457,.279,.267],[-2.2,.455,.263,.219],[-1.95,.442,.241,.153],[-1.55,.402,.174,.07],[-1.38,.381,.075,.031]],32),
    loft('frame',[[-2.343,.461,.284,.26],[-2.297,.461,.282,.252]],30),
    loft('frame',[[-3.143,.388,.222,.213],[-3.108,.391,.229,.218]],28),
    loft('chin',[[-2.29,-.445,.367,.199,0,.72],[-2.09,-.449,.403,.228,0,.73],[-1.61,-.431,.429,.243,0,.76],[-.74,-.342,.465,.31],[.18,-.257,.451,.312],[1.24,-.214,.419,.261]],28),
    loft('alloy',[[-2.322,-.446,.364,.201,0,.75],[-2.271,-.445,.375,.207,0,.75]],28),
    loft('shadow',[[-2.329,-.447,.331,.166,0,.74],[-2.32,-.447,.327,.16,0,.75]],28),
    loft('spine',[[.11,.395,.043,.022],[1.09,.389,.149,.123],[2.46,.382,.188,.197],[3.75,.388,.137,.166],[4.45,.461,.092,.083],[4.64,.472,.02,.04]],18),
    emboss('fin',[[-.04,.435,1.12],[-.04,.72,2.14],[-.04,1.979,3.39],[-.04,2.052,3.52],[-.04,2.052,4.08],[-.04,1.943,4.103],[-.04,.476,4.03]], [.08,0,0])];
  for(const s of [-1,1]){
    const wing=(name,rows)=>loft(name,rows.map(([x,z,w,y,h])=>[z,y,w,h,s*x,.82]),16,s);
    g.push(wing('wing',[[.24,.254,2.73,.04,.165],[.5,.42,2.308,.034,.148],[.88,.581,1.771,.032,.095],[1.14,.7,1.54,.03,.082],[2.31,1.244,1.014,.019,.065],[3.48,1.787,.489,.003,.049],[3.76,1.92,.35,0,.037],[3.798,1.938,.314,0,.023]]),
      wing('tailron',[[.27,3.43,1.056,.02,.085],[.599,3.562,1.123,-.012,.061],[1.699,4.222,.717,-.183,.045],[1.805,4.267,.53,-.214,.02]]),
      wing('cheek',[[.21,.06,2.66,.097,.134],[.475,.206,2.454,.061,.099],[.69,.414,1.744,.047,.063],[.98,.552,1.465,.045,.04]]),
      loft('fairing',[[-1.51,.024,.055,.057,s*.419],[-.08,.051,.14,.127,s*.563],[1.94,.04,.133,.131,s*.532],[3.18,.057,.089,.082,s*.553],[3.75,.049,.044,.052,s*.508]],14),
      emboss('finlet',[[s*.285,-.31,1.6],[s*.291,-.274,2.951],[s*.471,-.696,3.021],[s*.457,-.7,2.54]],[s*.035,0,0]));
  }
  ceramic(g,3.93,0,0,.399,.88); return g;
}

