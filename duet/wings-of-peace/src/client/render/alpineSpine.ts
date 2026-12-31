// East of the fictional playable map: the skyline reads as two summits, a
// saddle and a stepped foreground buttress. This has NO World/collision input.
import { HALF } from '../../shared/world';
import { lerp, smoothstep } from '../../shared/noise';

type Knot = readonly [number, number];
const crest: Knot[] = [[-2250,600],[-1760,960],[-1410,1180],[-1240,1510],[-1060,1780],[-890,1560],[-640,1440],[-370,1160],[-170,1245],[40,1480],[270,1620],[475,1870],[610,1765],[750,1910],[930,1660],[1210,1490],[1480,1620],[1660,1440],[2250,780]];
// The shoulder on the left catches light; the sharper second step below the
// summit stays in shade. Cross sections never touch traversable terrain.
const profile: Knot[] = [[-1350,0],[-1000,.10],[-735,.24],[-630,.40],[-475,.44],[-400,.63],[-230,.70],[-55,.94],[0,1],[155,.90],[520,.64],[990,.32],[1800,0]];
const sample=(p:Knot[],v:number)=>{
  for(let i=1;i<p.length;i++) if(v<p[i][0]) return lerp(p[i-1][1],p[i][1],Math.max(0,(v-p[i-1][0])/(p[i][0]-p[i-1][0])));
  return p[p.length-1][1];
};
function weight(x:number,z:number) {
  const d=x-HALF;
  if(d<=240||d>=3420||Math.abs(z)>=2310)return 0;
  return smoothstep(240,850,d)*(1-smoothstep(2420,3420,d))*(1-smoothstep(1660,2310,Math.abs(z)));
}
// The chutes lean diagonally into the valley, so the face doesn't read
// as one smooth cone. Resolve each trough over several samples.
function chute(x:number,z:number) {
  const d=x-HALF, q=z+.39*(d-1200)+88*Math.sin(d*.0027)+53*Math.sin(z*.003);
  let v=0;
  for(const k of [-1430,-780,-90,540,1120])v=Math.max(v,Math.exp(-(((q-k)/143)**2)));
  return v;
}
// The seaward side of the eastern ridge has a hanging cirque: a broad floor,
// a scooped back wall, a tapering snow tongue and a broken terminal lip.
// All dimensions are scene art; this lives outside the playable heightfield.
function cirque(x:number,z:number) {
  const d=x-HALF;
  if(d<550||d>1950||z<-1110||z>850)return null;
  const u=(d-1230)/490;
  const axis=-115-115*u+62*Math.sin(2.0*u);
  const v=(z-axis)/690;
  // The bowl fans out toward the back, with a higher, uneven north shoulder.
  const q=Math.sqrt(u*u+(v/(.96+.09*u))**2);
  if(q>=1.22)return null;
  const inner=1-smoothstep(.62,1.07,q);
  const rear=smoothstep(-.72,.46,u);
  const tongue=1-smoothstep(.09,.43,Math.abs(v+.22+.14*u+.10*u*u));
  const apron=(1-smoothstep(-.50,.03,u))*smoothstep(-1.13,-.83,u);
  const lip=(1-smoothstep(.07,.19,Math.abs(q-.96)))*apron
      *smoothstep(.08,.30,Math.abs(v+.21));
  const floor=inner*(.50+.50*rear);
  // Glassy floor against the broken backwall: three asymmetrical rock ribs
  // give the walls oblique edges, instead of a geometrically perfect bowl.
  const rake=v+.22*u+.06*Math.sin(4.2*u);
  const comb=.45*Math.exp(-(((rake+.47)/.10)**2))+
    .88*Math.exp(-(((rake-.53)/.14)**2))+
    .55*Math.exp(-(((rake-.12)/.08)**2));
  const wall=smoothstep(.52,.83,q)*(1-smoothstep(.90,1.12,q))
      *(.32+.68*rear);
  const polish=inner*tongue*(.24+.76*smoothstep(-.99,-.24,u));
  return {height:-310*floor+59*lip+70*comb*wall, wall, snow:polish};
}
export function spineCover(x:number,y:number,z:number,grade:number){
  const area=weight(x,z)*smoothstep(520,980,y);
  if(!area)return [0,0];
  const bedding=Math.sin((y+.16*z-.06*(x-HALF))*.019);
  const gullies=chute(x,z), steep=smoothstep(.20,.54,grade);
  const oldWall=area*steep*(1-gullies*.80)*(.52+.26*bedding);
  const oldSnow=area*gullies*(1-.70*smoothstep(.52,.89,grade))*.72;
  const bowl=cirque(x,z);
  if(!bowl)return [oldWall,oldSnow];
  // The cliff stays bare; snow pools on the sheltered floor, not on every face.
  return [Math.min(.92,oldWall+.68*bowl.wall),
    Math.min(.94,oldSnow*(1-.91*bowl.wall)+bowl.snow*.86*(1-smoothstep(.54,.91,grade)))];
}
function relief(x:number,z:number,h:number) {
  const w=weight(x,z);if(!w)return h;
  const d=x-HALF;
  const axis=1560+180*Math.sin(z*.00121+.27)+92*Math.sin(z*.0039);
  // Two spurs reach forwards from the main ridge; channels between them let
  // the falling strata and back wall read separately at an oblique angle.
  const spurs=(190*Math.exp(-(((z+970)/360)**2))+260*Math.exp(-(((z-740)/320)**2)))*(1-smoothstep(-460,-20,d-axis));
  const k=sample(profile,d-axis+spurs);
  const talus=345+66*Math.sin(.002*z+.0011*d);
  const cut=chute(x,z)*175*smoothstep(-1070,-590,d-axis)*(1-smoothstep(-220,80,d-axis));
  return lerp(h,talus+k*(sample(crest,z)-talus)-cut+(cirque(x,z)?.height??0),w);
}
export function sculptAlpineSpine(p:number[],c:number[],uv:number[],land:number[],ix:number[]) {
  let triangles=ix;
  // Split a shared edge once globally, even on the patch boundary. Green
  // triangles accommodate neighbours; no T-junctions. Only at map creation.
  for(let pass=0;pass<3;pass++){
    const edges=new Map<number,number>(),out:number[]=[];
    const edge=(a:number,b:number)=>{
      const key=Math.min(a,b)*65536+Math.max(a,b),old=edges.get(key);
      if(old!==undefined)return old;
      const x=(p[3*a]+p[3*b])*.5,z=(p[3*a+2]+p[3*b+2])*.5;
      // Only the cirque gets the extra refinement. Shared edge midpoints
      // split adjacent triangles too, preserving the closed exterior sheet.
      if(!weight(x,z)||(pass===2&&!cirque(x,z))||
        Math.hypot(p[3*a]-p[3*b],p[3*a+2]-p[3*b+2])<(pass===2?60:150)) return -1;
      const m=p.length/3;p.push(x,(p[3*a+1]+p[3*b+1])*.5,z);uv.push(x/22,z/22);
      for(let j=0;j<3;j++)c.push((c[3*a+j]+c[3*b+j])*.5);
      land.push((land[a]+land[b])*.5);
      edges.set(key,m);return m;
    };
    for(let i=0;i<triangles.length;i+=3){
      const a=triangles[i],b=triangles[i+1],d=triangles[i+2];
      const ab=edge(a,b),bd=edge(b,d),da=edge(d,a);
      if(ab>=0&&bd>=0&&da>=0)out.push(a,ab,da,ab,b,bd,da,bd,d,ab,bd,da);
      else if(ab>=0&&bd>=0)out.push(ab,b,bd,a,ab,bd,a,bd,d);
      else if(bd>=0&&da>=0)out.push(bd,d,da,b,bd,da,b,da,a);
      else if(da>=0&&ab>=0)out.push(da,a,ab,d,da,ab,d,ab,b);
      else if(ab>=0)out.push(a,ab,d,ab,b,d);
      else if(bd>=0)out.push(b,bd,a,bd,d,a);
      else if(da>=0)out.push(d,da,b,da,a,b);
      else out.push(a,b,d);
    }
    triangles=out;
  }
  for(let i=0;i<p.length;i+=3){
    const w=weight(p[i],p[i+2]);
    if(w){p[i+1]=relief(p[i],p[i+2],p[i+1]);land[i/3]=Math.max(land[i/3],w);}
  }
  return triangles;
}
