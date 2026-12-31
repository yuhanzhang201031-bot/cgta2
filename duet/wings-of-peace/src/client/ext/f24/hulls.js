import {mix, Y, trim, deep, soot, cream, ochre, rust, stencil} from './geometry.js';

// Each row: longitudinal art coordinate, body radius, two independent
// deck margins and a rise. These are stylised profiles in display units.
const profiles={
  izumo:[
    [-12,1.19,1.42,1.43,0],[-11.25,1.39,1.92,1.72,0],[-9.1,1.48,1.92,1.72,0],
    [-8.74,1.50,1.92,2.04,0],[-6.68,1.53,1.92,2.04,0],[-6.42,1.54,1.92,1.84,0],
    [-3,1.58,1.92,1.84,0],[-2.6,1.58,1.92,2.04,0],[3.82,1.56,1.92,2.04,0],
    [4.3,1.52,1.92,1.86,0],[6.6,1.4,1.92,1.86,0],[7.04,1.32,1.76,1.86,0],
    [9.0,1.02,1.76,1.86,0],[10.06,.77,1.76,1.46,0],[11.94,.055,1.14,1.13,0]],
  queen:[
    [-12,1.49,1.7,1.66,0],[-11.45,1.56,2.26,2.16,0],[-9.2,1.62,2.26,2.16,0],
    [-8.1,1.67,2.97,2.42,0],[-7.24,1.69,2.97,2.88,0],[-5.76,1.71,2.97,2.88,0],
    [-5.4,1.73,2.97,2.61,0],[-2.66,1.76,2.97,2.61,0],[-2.31,1.76,2.97,2.88,0],
    [-.18,1.76,2.97,2.88,0],[.23,1.76,2.97,2.6,0],[2.5,1.71,2.97,2.6,0],
    [2.9,1.69,2.97,2.88,0],[4.98,1.62,2.97,2.88,0],[5.62,1.56,2.97,2.48,0],
    [7.2,1.4,2.97,2.48,0],[8.69,1.14,2.32,2.25,0],[10.31,.78,2.32,1.42,0],
    [11.77,.26,2.32,.68,0],[12,.05,2.05,.58,0]],
  horizon:[
    [-12,.91,.91,.91,0],[-11.2,1.02,1.02,1.02,0],[-8.35,1.17,1.17,1.17,0],
    [-6.2,1.25,1.25,1.25,.02],[-4.84,1.34,1.34,1.34,.13],[-3.24,1.39,1.39,1.39,.13],
    [.65,1.405,1.405,1.405,.13],[3.53,1.36,1.36,1.36,.13],[5.71,1.24,1.24,1.24,.16],
    [7.28,1.09,1.09,1.09,.2],[8.9,.87,.87,.87,.25],[10.41,.56,.56,.56,.35],
    [11.7,.165,.165,.165,.46],[12,.032,.032,.032,.5]]
};
export const colors={
  izumo:{wall:0x84949f,light:0xadbcc3,rim:0x5b6c79,deck:0x495967,accent:rust,deckY:1.62},
  queen:{wall:0x98a9b5,light:0xbecbd0,rim:0x627786,deck:0x425163,accent:ochre,deckY:1.78},
  horizon:{wall:0x91a7ae,light:0xb2c6c7,rim:0x526c77,deck:0x526572,accent:0x3cbdb4,deckY:1.04}
};

export function hull(s,key){
  const {wall,light,rim,deck,deckY:h}=colors[key], frigate=key==='horizon';
  const {face,far,stroke}=s;
  const rows=profiles[key].map(([z,b,l,r,u])=>{
    const tip=Math.max(0,(z-6)/6), keel=z-tip*1.02, y=h+u;
    const a=frigate?.21:.37, shoulder=frigate?.944:1;
    const side=k=>{
      const d=k>0?l:r;
      const v=(x,v,w=z)=>[k*x,v,w];
      const base=b*(.84-.18*tip);
      const band=[
        v(base*.85,-.32,keel-.10*tip),
        v(base*.993,-.02,keel),
        v(base,.055,keel),
        v(base*1.022,.148,keel+.065*tip),
        v(b*.99,y-a-.18,z-tip*.18),
        v(b*shoulder,y-a,z-tip*.1),
        v(mix(b*shoulder,d,.86),y-.197),
        v(d,y-.149),
        v(d,y-.05),v(d,y)
      ];
      return far ? [band[0],band[3],band[5],band[7],band[9]] : band;
    };
    return [side(-1),side(1)];
  });
  const paint=far?[deep,wall,rim,light]:[0x843e38,0xb45845,deep,wall,wall,rim,soot,rim,light];
  const gains=far?[.62,.9,1,.88,1]:[.46,.88,.95,.73,.98,1,.62,.86,.98,1];
  // Segment strips avoid fan triangulation across the notches of each deck.
  for(let i=1;i<rows.length;i++){
    const a=rows[i-1],b=rows[i];
    for(let k=0;k<2;k++){
      const sign=k?1:-1;
      for(let j=0;j<paint.length;j++) {
        const u=gains[j],v=gains[j+1];
        face([a[k][j],b[k][j],b[k][j+1],a[k][j+1]],paint[j],[sign,0,0],0,[u,u,v,v]);
      }
      if(!far){
        const inward=p=>[p[0]*.976,p[1]+.005,p[2]];
        let l=inward(a[k].at(-1)),r=inward(b[k].at(-1));
        if(Math.min(Math.abs(l[0]),Math.abs(r[0]))>.25)stroke(l,r,.019,trim);
      }
    }
    face([a[0][0],a[1][0],b[1][0],b[0][0]],soot,[0,-1,0]);
    const pts=[a[0].at(-1),a[1].at(-1),b[1].at(-1),b[0].at(-1)];
    face(pts,deck,Y,0,[.94,1,1,.94]);
    if(!far) {
      for(const t of [.28,.64,.95]){
        const line=k=>pts[k].map((f,j)=>mix(f,pts[3-k][j],t)+(j===1?.003:0));
        const start=line(0),end=line(1);
        stroke(start,end,.009,0x374856);
      }
    }
  }
  for(const row of [rows[0],rows.at(-1)]){
    for(let i=0;i<paint.length;i++)face([row[0][i],row[1][i],row[1][i+1],row[0][i+1]],paint[i],
      [0,0,row===rows[0]?-1:1]);
  }
  if(!far){
    // Follow each individual sloped wall with graphic seams and thin enamel.
    for(const k of [-1,1]){
      const side=k<0?0:1;
      function onBody([,y,z],lift=.013){
        let i=1;
        while(i<rows.length-1 && rows[i][side][4][2]<z)i++;
        const a=rows[i-1][side],b=rows[i][side];
        // Interpolate on the rendered quadrilateral, with a tiny offset for decals.
        const end=(row,axis)=>mix(row[3][axis],row[4][axis],(y-row[3][1])/(row[4][1]-row[3][1]));
        const x=mix(end(a,0),end(b,0),(z-end(a,2))/(end(b,2)-end(a,2)));
        return [x+k*lift,y,z];
      }
      function decal(z,y,w,t,c,lift){
        const p=(a,b)=>onBody([0,b,a],lift);
        face([p(z,y),p(z+w,y),p(z+w,y+t),p(z,y+t)],c,[k,0,0],2);
      }
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1][side][3][2],b=rows[i][side][3][2];
        if(b-a<.29 || a>9.9)continue;
        decal(a,.276,b-a,.011,0x516575);
        if(b-a>1.58)decal(a+.09,.321,.013,frigate?.236:.445,0x6d828d);
      }
      for(const z of [-10.82,-10.46,-10.1,-9.74,7.49,7.82,8.15,10.13]){
        const y=frigate?.507:.856;
        decal(z,y,.14,.078,deep);
        decal(z,y+.076,.14,.014,trim,.017);
        decal(z+.014,y+.015,.046,.025,0x6297aa,.021);
      }
      for(const z of [-11.25,8.53]){
        for(let j=0;j<4;j++)decal(z,.223+j*.063,.066+.056*(j%2),.024,cream);
      }
      if(!frigate)stencil(s,key==='queen'?'R08':'183',[0,key==='queen'?.756:.698,9.342],
        [k,0,0],.475,cream,p=>onBody(p,.020));
      else {
        for(let j=0;j<11;j++)decal(-6.8+.74*j,.536,.202,.068,soot);
        for(let j=0;j<5;j++)decal(4.9+.33*j,.414,.146,.081,0x243f4b);
      }
    }
    // Pencil-like paint scuffs along the length of the non-skid panels.
    for(let i=0;i<196;i++) {
      const z=(i*7.317%21)-11.35, x=((i*3.93%2)-1)*(frigate?.7:key==='queen'?1.65:1.16);
      if(frigate&&z>-7)continue;
      stroke([x,h+.004,z],[x+.008,h+.004,z+.14+(i%9)*.067],.004+(i%3)*.004,
        i%2?0x596b77:0x394958);
    }
  }
}

// Galleries sit below the painted deck. All recesses are opaque relief.
export function gallery(s,key,x,z,len,width=.38){
  const {wall,light,rim,deckY:h}=colors[key],{loft,block,far,rail}=s;
  const k=Math.sign(x),y=h-.59;
  loft(x-k*.06,z,[[y-.26,width*.5,len*.73,-k*width*.5],[y,width,len],[y+.095,width,len]],
    [rim,wall],.22,soot);
  if(far)return;
  const outer=x+k*(width*.5-.062);
  block(x-k*.1,y+.091,z,width*.73,.28,len*.92,deep,.1);
  const n=Math.max(2,Math.floor(len/.54));
  for(let i=0;i<n;i++){
    const a=z+len*.87*((i+.5)/n-.5);
    block(outer-k*.08,y+.142,a,.088,.16,len*.68/n,i===0?rim:light,.15);
    block(outer-k*.024,y+.126,a,.022,.197,.045,wall);
  }
  rail([[outer,y+.093,z-len*.42],[outer,y+.093,z+len*.42]],.14,light);
}

// Inset ribs, warm status paint and scattered dark portholes. No interiors.
export function inlay(s,k,x,y,z,l,h,panel=deep,n=6) {
  const {face,far}=s;
  const rect=(u,v,w,a,c,d=0,b=0)=>{
    const p=(m,t)=>[x+k*(.005+d),y+v+t,z+u+m];
    face([p(-w*.5,0),p(w*.5,0),p(w*.5,a),p(-w*.5,a)],c,[k,0,0],b);
  };
  rect(0,0,l,h,panel);
  if(far)return;
  rect(0,h-.024,l,.026,trim,.004);
  rect(0,0,l,.023,soot,.003);
  for(let j=1;j<n;j++)rect(l*(j/n-.5),0,.022,h,0x7d939f,.009);
}
export function underDeck(s,key) {
  const {deckY:h,wall,rim,light}=colors[key], q=key==='queen';
  const {loft,block,far,rail}=s;
  for(const k of [-1,1]) {
    const x=k*(q?2.17:1.68);
    if(q){
      // Deep, staggered overhangs distinguish the broad twin-island outline.
      const bays=k<0?[[-7.67,2.08],[-3.95,2.55],[.78,2.97],[4.44,3.5],[7.02,1.47]]:
        [[-7.23,2.1],[-3.32,4.97],[1.68,3.97],[5.4,3.06]];
      for(const [z,w] of bays) {
        const off=x+k*.02, j=w>2?.96:.78;
        loft(off,z,[[.44,.6,w*.55,-k*.45],[.94,j,w*.89],[h-.2,j,w]], [rim,wall],.19,wall);
        inlay(s,k,off+k*j/2,1.1,z,w-.54,.26,deep,Math.ceil(w*2));
        if(!far)block(off+k*j*.5,.99,z,.05,.047,w*.72,light);
      }
      gallery(s,key,k*2.28,-10.07,1.85,.46);
      gallery(s,key,k*2.96,-6.8,1.62,.44);
      gallery(s,key,k*2.94,3.92,1.96,.45);
      if(k===1)gallery(s,key,3.05,-1.05,5.24,.41);
      else gallery(s,key,-2.86,-1.15,2.12,.47);
    } else {
      for(const [z,w] of [[-9.95,1.48],[-7.51,2.16],[-4.25,2.66],[.23,4.86],[4.92,2.3],[7.41,1.74]]) {
        const off=x-(z>7?.26:z<-9?.15:0)*k;
        loft(off,z,[[.57,.35,w*.74,-k*.28],[.99,.47,w],[h-.18,.47,w]],[rim,wall],.21);
        inlay(s,k,off+k*.235,1.04,z,w-.33,.259,soot,Math.round(w*2.35));
        if(!far)block(off+k*.242,.997,z,.025,.033,w-.29,light);
      }
      gallery(s,key,k*1.97,-7.53,2.14);
      gallery(s,key,k*1.94,-3.99,2.66);
      gallery(s,key,k*1.97,4.94,2.27);
      if(k===1)gallery(s,key,1.94,.09,4.14);
    }
    if(far)continue;
    for(const j of [-1,1]){
      let z=j*(q?1.55:2.07), xo=k*(q?1.755:1.56);
      for(let i=-3;i<=3;i++) block(xo,.695,z+.26*i,.055,.08,.118,deep,.18);
    }
    const edge=k*(q?2.23:1.68);
    rail([[edge,h,-11.19],[edge,h,-9.42]],.131,light);
  }
  block(0,.45,-12.018,q?2.2:1.81,.78,.057,rim,.05);
  block(0,.546,-12.052,q?1.93:1.53,.62,.036,deep);
  if(!far){
    for(let i=0;i<(q?7:5);i++)block((i-(q?3:2))*.27,.57,-12.073,.205,.56,.02,
      i%2?0x516777:0x617686);
    block(0,.433,-12.089,q?2.44:2.16,.072,.21,light);
    rail([[-.96,.51,-12.178],[.96,.51,-12.178]]);
  }
}
