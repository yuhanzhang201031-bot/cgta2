// Near-only projected wing details. Layouts are visual estimates in the
// existing model frame. Nothing attaches to the moving control surfaces.
import { BufferGeometry, Float32BufferAttribute } from 'three';

export function panel10(id, bucket, wing, side, surfPt) {
  const ink = {f105d:0x373d39, f106a:0x47545d, canberrab2:0x23292c, tu16:0x505960};
  if (!Object.hasOwn(ink,id)) return false;
  const span = wing.tipX - wing.rootX;
  const pt = (u,v) => {
    const p = surfPt(wing,u,v,0);
    return [p.x,p.z];
  };
  for (const face of [1,-1]) {
    const xyz=[], indices=[];
    // Compute both edges in metres before projection: a round hatch must
    // stay round even on the sharply tapered delta outboard section.
    function vertex(x,z,h) {
      const u=(x-wing.rootX)/span;
      const le=surfPt(wing,u,0,0).z;
      const v=(le-z)/(le-surfPt(wing,u,1,0).z);
      const p=surfPt(wing,u,v,face);
      xyz.push(x*side,p.y+face*h,z);
    }
    function tri(a,b,c) {
      if (side*face>0) indices.push(a,b,c);
      else indices.push(a,c,b);
    }
    function line(a,b,width=.011,h=.004) {
      const dx=b[0]-a[0], dz=b[1]-a[1], len=Math.hypot(dx,dz);
      const n=Math.ceil(len/.105), k=width/(2*len);
      for (let i=0;i<=n;i++) {
        const x=a[0]+dx*i/n,z=a[1]+dz*i/n,j=xyz.length/3;
        vertex(x-dz*k,z+dx*k,h);
        vertex(x+dz*k,z-dx*k,h);
        if (i) { tri(j-2,j,j-1); tri(j-1,j,j+1); }
      }
    }
    function stroke(points,width,h) {
      for(let i=1;i<points.length;i++) line(points[i-1],points[i],width,h);
    }
    function cover(u,v,rx,rz,round=false) {
      const [x,z]=pt(u,v);
      const p=[];
      for(let j=0;j<=20;j++){
        const a=Math.PI*j/10;
        const shape=t=>round?t:Math.sign(t)*Math.abs(t)**.48;
        p.push([x+rx*shape(Math.cos(a)),z+rz*shape(Math.sin(a))]);
        if (j<20 && j%5===0) {
          const sx=x+(rx-.023)*Math.cos(a),sz=z+(rz-.023)*Math.sin(a);
          line([sx-.009,sz],[sx+.009,sz],.015,.005);
        }
      }
      stroke(p,.013,.0046);
    }
    if(id==='canberrab2'){
      // Leave a break across the Avon nacelle. The inboard blister outline
      // is only a joint on the skin; no duplicate moving gear doors.
      for(const v of [.17,.664]) line(pt(.033,v),pt(.173,v));
      if(face<0){
        stroke([[.036,.354],[.085,.268],[.115,.287],[.147,.39],[.173,.41],
                [.173,.501],[.036,.501],[.036,.354]].map(([u,v])=>pt(u,v)),.015);
        line(pt(.085,.268),pt(.117,.501));
      } else {
        line(pt(.093,.17),pt(.093,.664));
        cover(.128,.37,.1,.132);
      }
      const ribs=[.345,.408,.483,.559,.626,.737,.842,.937];
      for(const v of [.183,.645]) stroke(ribs.map(u=>pt(u,v)));
      for(const u of ribs) line(pt(u,.183),pt(u,.645));
      for(const u of [.408,.559,.737,.937]) line(pt(u,.062),pt(u,.183));
      // Segmented spanwise strip inboard of the roundel.
      for(const u of [.354,.417,.492,.568]){
        const b=u+.046;
        stroke([pt(u,.535),pt(b,.535),pt(b,.589),pt(u,.589),pt(u,.535)],.014);
        for(let i=1;i<5;i++) {
          const x=u+i*.0092;
          line(pt(x,.547),pt(x,.576),.018,.005);
        }
      }
      if(face>0){
        cover(.379,.341,.119,.155);
        cover(.517,.262,.089,.089,true);
        cover(.892,.416,.068,.068,true);
      } else {
        for(const u of [.379,.447,.522,.595,.786,.89])
          cover(u,.371,.094,.121);
        cover(.668,.487,.075,.075,true);
      }
    } else if(id==='tu16'){
      // Sweep break and fence-foot seams. Stop the lower runs either
      // side of the tandem gear fairing and retain the outboard step.
      const runs=face>0 ? [[.108,.317,.86,.968]] : [[.108,.248],[.363,.86,.968]];
      for(const us of runs){
        for(const v of [.168,.565,.644]) stroke(us.map(u=>pt(u,v)),.014);
      }
      for(const u of [.138,.226,.399,.516,.672,.783,.905]){
        line(pt(u,.057),pt(u,.168));
        line(pt(u,.565),pt(u,.693));
      }
      if(face>0){
        for(const u of [.341,.353,.582,.594]) line(pt(u,.062),pt(u,.655),.013);
        for(const u of [.206,.452,.731,.86]) line(pt(u,.168),pt(u-.041,.565));
        cover(.153,.455,.106,.145);
        cover(.319,.427,.119,.158);
        cover(.55,.399,.095,.095,true);
        cover(.621,.311,.113,.13);
        cover(.824,.394,.081,.11);
      } else {
        stroke([pt(.12,.232),pt(.24,.232),pt(.24,.515),pt(.12,.515),pt(.12,.232)],.017);
        for(const u of [.152,.21]) cover(u,.39,.093,.119);
        for(const u of [.38,.39,.61,.618,.752,.86,.94])
          line(pt(u,.168),pt(u-.014,.565),.013);
        cover(.561,.285,.146,.146,true);
        for(const u of [.414,.483,.552,.647,.722,.792,.83,.888,.922])
          cover(u,.493,.062,.087);
      }
    } else if(id==='f105d'){
      // Swept main skin, broken inboard transition, lower access ladder.
      const div=[.266,.324,.462,.574,.68,.794,.93];
      for(const v of [.218,.547,.719]) stroke(div.map(u=>pt(u,v)));
      for(const u of div) line(pt(u,.149),pt(u,.716));
      stroke([pt(.177,.612),pt(.21,.456),pt(.266,.218)]);
      line(pt(.21,.456),pt(.266,.547));
      if(face===1){
        for (const [a,b] of [[.283,.446],[.472,.561],[.585,.662],[.696,.781]]) {
          stroke([pt(a,.694),pt(a,.584),pt(b,.584),pt(b,.694),pt(a,.694)],.016,.005);
        }
        cover(.39,.338,.126,.16);
        cover(.52,.395,.082,.082,true);
      } else {
        for (const u of [.62,.837]) {
          cover(u,.299,.073,.073,true);
          cover(u,.446,.06,.06,true);
        }
        cover(.519,.359,.115,.193);
        cover(.295,.645,.082,.119);
      }
    } else {
      // A near-constant width leading edge and transverse skin splices.
      const lip=u=>{const [x,z]=pt(u,0);return [x,z-.35]};
      stroke([.119,.607,.871,.948].map(lip),.014);
      for(const u of [.32,.537,.728,.869]) line(pt(u,.023),lip(u));
      const ends=[.233,.351,.461,.553,.665,.773];
      for (const u of ends) {
        const [x,z]=lip(u);
        const start=u>.71 ? pt(.69,.67) : pt(.137,.815);
        if(z>start[1]) line([start[0],z],[x,z],.012);
      }
      line(lip(.393),pt(.393,.811));
      line(lip(.69),pt(.69,.673));
      line(lip(.869),pt(.869,.68));
      line(pt(.135,.837),pt(.512,.837),.015);
      line(pt(.544,.687),pt(.867,.687),.015);
      if(face<0) {
        for(const [u,v] of [[.204,.191],[.295,.19],[.448,.316],[.509,.422],
                             [.615,.41],[.755,.413],[.198,.701],[.32,.732]]) {
          cover(u,v,.112,.154);
        }
        for(let i=0;i<3;i++) line(pt(.786+.023*i,.378),pt(.786+.023*i,.584),.021);
      } else {
        cover(.269,.435,.079,.079,true);
        cover(.463,.228,.062,.062,true);
        cover(.908,.508,.048,.048,true);
      }
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    bucket.add('dark',geo,ink[id]);
  }
  return true;
}
