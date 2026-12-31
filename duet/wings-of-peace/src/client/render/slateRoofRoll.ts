/** A bundled rain cover for the civilian apron crawler. One near-only batch:
 * folded cloth, two webbing straps and the two rolled hems all share geometry. */
import * as T from 'three';

export function slateRoofRoll(){
  const xyz:number[]=[],rgb:number[]=[],ix:number[]=[];
  const shade=new T.Color();
  // Independent x stations let the fabric bunch under the two straps.
  const stations=[-.89,-.85,-.72,-.62,-.57,-.53,-.49,-.37,-.21,0,.17,.35,.48,.52,.56,.60,.74,.85,.88];
  const midY=2.925,midZ=.74,segments=24,tau=Math.PI*2;
  type P=[number,number,number];
  const vert=(pt:P,hex:number,tone=1)=>{
    xyz.push(...pt);shade.setHex(hex).multiplyScalar(tone);rgb.push(shade.r,shade.g,shade.b);return xyz.length/3-1;
  };
  const join=(a:number,b:number,c:number,d:number)=>{ix.push(a,b,c,a,c,d);};
  function body(x:number,t:number,pad=0):P{
    const pinch=Math.max(Math.exp(-((x+.55)**2)/.0024),Math.exp(-((x-.54)**2)/.0024));
    const wave=.018*Math.sin(t*3+x*3.7)+.012*Math.sin(t*7-x*4.8)+.007*Math.cos(t*4+x*7.2);
    const radial=1+.046*Math.cos(8*x)-.13*pinch+wave;
    const ct=Math.cos(t),st=Math.sin(t);
    return [x,midY+(.157*radial+pad)*ct,midZ+(.195*radial+pad)*st];
  }
  const cloth=0x798475,strap=0x915e43;
  const cols=stations.map((x,i)=>Array.from({length:segments},(_,j)=>{
    const t=j*tau/segments;
    const fade=.85+.12*(.5+.5*Math.cos(4*t+x*6))+.06*Math.sin(5*x+.9*t);
    return vert(body(x,t),i===1||i===stations.length-2?0x8b9681:cloth,fade);
  }));
  for(let i=1;i<cols.length;i++)for(let j=0;j<segments;j++){
    const k=(j+1)%segments;join(cols[i-1][j],cols[i-1][k],cols[i][k],cols[i][j]);
  }
  // Folded hem emerging from the roll: an irregular edge, not a painted stripe.
  let previous:number[]=[];
  for(const x of stations){
    const t=1.61+.055*Math.sin(11*x)+.028*Math.sin(20*x);
    const row=[vert(body(x,t-.18,.003),0x919985),vert(body(x,t,.011),0x929d85),vert(body(x,t+.035,.004),0x576653)];
    if(previous.length)for(let j=0;j<2;j++)join(previous[j],previous[j+1],row[j+1],row[j]);
    previous=row;
  }
  for(const side of [-1,1]){
    const end=side<0?stations[0]:stations[stations.length-1];
    const a=vert([end,midY,midZ],0x6c7867);
    const outer=Array.from({length:segments},(_,j)=>vert(body(end,j*tau/segments),0x798570));
    for(let j=0;j<segments;j++){
      const k=(j+1)%segments;ix.push(a,outer[side<0?k:j],outer[side<0?j:k]);
    }
    // Rolled edge on the cap. Distinct vertices so its shading stays separate.
    let prev:number[]=[];
    for(let k=0;k<=48;k++){
      const u=k/48,t=.5+u*tau*1.9,r=.094+u*.81;
      const stripe=(v:number):P=>[end+side*.0028,midY+.154*v*Math.cos(t),midZ+.19*v*Math.sin(t)];
      const row=[vert(stripe(r-.033),0x4f604f),vert(stripe(r+.033),0xb3b69a)];
      if(prev.length)side>0?join(prev[0],prev[1],row[1],row[0]):join(row[0],row[1],prev[1],prev[0]);
      prev=row;
    }
  }
  for(const cx of [-.55,.54]){
    // Rubber cradle, anchored on the cab roof. The strap compresses the cloth
    // but its lowest point is not left hanging above the roof in side views.
    const v=[[-.075,-.114],[-.075,.114],[.075,.114],[.075,-.114]] as const;
    const bottom=v.map(([x,z])=>vert([cx+x,2.752,midZ+z],0x323d38));
    const top=v.map(([x,z])=>vert([cx+x,2.820,midZ+z],0x515b4e));
    for(let j=0;j<4;j++){const k=(j+1)%4;join(bottom[j],bottom[k],top[k],top[j]);}
    join(top[0],top[1],top[2],top[3]);
    let prev:number[]=[];
    for(let j=0;j<=segments;j++){
      const t=j*tau/segments;
      const row=[-.046,-.035,.035,.046].map((d,k)=>vert(body(cx+d,t,.009),k===0||k===3?0xa58563:strap));
      if(prev.length)for(let k=0;k<3;k++)join(prev[k],row[k],row[k+1],prev[k+1]);
      prev=row;
    }
    // Raised bronze buckle, modeled as four sides leaving the strap visible.
    function bar(lo:number,hi:number,ta:number,tb:number){
      const a=vert(body(cx+lo,ta,.017),0xb8aa7d),b=vert(body(cx+lo,tb,.017),0x92875f),
        c=vert(body(cx+hi,tb,.017),0xc5b485),d=vert(body(cx+hi,ta,.017),0xc1ac7c);
      join(a,b,c,d);
    }
    bar(-.06,-.045,.69,1.10);bar(.045,.06,.69,1.10);
    bar(-.045,.045,.69,.76);bar(-.045,.045,1.03,1.10);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));g.setIndex(ix);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.93,metalness:.035}));
  m.name='Slate | civilian cab rolled rain cover';return m;
}
