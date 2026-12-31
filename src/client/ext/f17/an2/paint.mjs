// F17 • isolated An-2 exhibition model. See NOTICE.md and COPYING.
import {exterior} from './exterior.mjs';
import {cream,black,alloy,rim,ink,glass,rubber,gold,sides} from '../studio.mjs';
const orange=0xda522d, lake=0x216678, snow=0xffefcd;

function distant(g) {
  const h=g.hull([[2.625,.333,-.56,.188],[2.187,.425,-.579,.226],[1.924,.439,-.621,.324],
    [1.398,.481,-.636,.481],[-.263,.463,-.616,.485],[-1.206,.389,-.458,.41],
    [-2.897,.106,.018,.294],[-3.401,.024,.196,.233]],z=>z>2.15?orange:snow,lake,.722);
  h.screen(1.933,1.121,[]);h.band(1.963,-2.344,[-.104,.077],[.229,.333],lake);
  g.wing([[0,.532,1.261,.056,.149],[2.616,.555,1.235,.058,.119],
    [4.208,.667,1.217,.083,.091],[4.65,.7,.951,.348,.042]],snow,lake,orange);
  g.wing([[0,-.541,1.293,.219,.107],[2.694,-.449,1.228,.272,.083],
    [3.569,-.415,1.051,.386,.029]],snow,lake,orange);
  g.tail([[0,.622,-2.399,-3.303,.05],[1.521,.631,-2.493,-3.257,.039],
    [1.809,.631,-2.713,-3.101,.018]],cream,orange);
  g.fin([[.193,0,-2.191,-3.616,.094],[.55,0,-2.302,-3.602,.083],[1.416,0,-2.539,-3.367,.064],
    [1.627,0,-2.739,-3.109,.037]],orange,lake);
  for(const s of sides)g.rod([2.577*s,-.436,.695],[2.577*s,.603,.779],.048,lake);
  g.gear(.313,-.51,1.372,.891,.744,.212);
  g.prop(0,-.177,2.719,.927,4,orange,.015);
}
// Split polygons on the actual paint boundary, including large facets on the tail.
function split(v,polys,plane) {
  const out=[],cache=new Map();
  for(const p of polys) {
    const d=p.map(i=>plane(...v[i]));
    if(Math.min(...d)>=0||Math.max(...d)<=0){out.push(p);continue}
    const left=[],right=[];
    p.forEach((i,k)=>{
      const n=(k+1)%p.length,j=p[n];
      if(d[k]<=0)left.push(i);
      if(d[k]>=0)right.push(i);
      if(d[k]*d[n]<0) {
        const id=Math.min(i,j)+'/'+Math.max(i,j);
        if(!cache.has(id)){
          const a=d[k]/(d[k]-d[n]);
          cache.set(id,v.length);v.push(v[i].map((u,t)=>u+a*(v[j][t]-u)));
        }
        left.push(cache.get(id));right.push(cache.get(id));
      }
    });
    out.push(left,right);
  }
  return out;
}
const sea=(x,y,z)=>y+.206+.083*z;
export function an2(g) {
  if(g.far)return distant(g);
  for(const [name,points,polys] of exterior){
    const v=points.map(a=>a.map(n=>n/10000));
    const paint=(a,b,c)=>{
      const [x,y,z]=a.map((n,i)=>(n+b[i]+c[i])/3);
      if(name==='glass')return [glass,'glass'];
      if(/koleso/.test(name))return [rubber,'matte'];
      if(/_os|stoyka|Vilka|Podnogka|Vtulka/.test(name))return [alloy,'silver'];
      if(/Lopast/.test(name))return Math.hypot(x,y+.177)>.799?gold:black;
      if(/Rastagki|Antenna/.test(name))return [ink,'silver'];
      if(/Podkos/.test(name))return lake;
      if(/Bano/.test(name))return name.endsWith('red')?0xf2361c:0x38dc9b;
      if(/wings|Flaps|^Object0/.test(name)) {
        const k=Math.abs(x),s=y>0?4.11:3.07;
        if(k>s)return orange;
        if(k>s-.16)return lake;
        return z>1.175?[alloy,'silver']:snow;
      }
      if(/GO|RV_/.test(name))return Math.abs(x)>1.417?orange:snow;
      if(name==='kil'||z< -2.27&&y>.366)return y>1.336?lake:orange;
      if(z>2.49)return [rim,'silver'];
      if(z>2.051||name.startsWith('Stvorka'))return orange;
      if(z>1.981)return lake;
      if(z>1&&y>.26)return lake;
      if(sea(x,y,z)<0)return lake;
      if(sea(x,y,z)<.038)return orange;
      return snow;
    };
    let cuts=[];
    if(/^(14|19\.001|kil)$/.test(name))cuts=[(x,y)=>y-1.336,(x,y)=>y-.366,(x,y,z)=>z+2.27];
    if(/^(14|19\..*|13\.010|15\.004|01.*|Door)$/.test(name))
      cuts.push(sea,(x,y,z)=>sea(x,y,z)-.038);
    if(/^(13\.010|15\.004)$/.test(name))cuts.push((x,y,z)=>z-2.49,(x,y,z)=>z-2.051,(x,y,z)=>z-1.981);
    if(/wings|Flaps|^Object0/.test(name)){
      const s=v[0][1]>0?4.11:3.07;
      cuts.push(x=>Math.abs(x)-s,x=>Math.abs(x)-s+.16,(x,y,z)=>z-1.175);
    }
    if(/GO|RV_/.test(name))cuts.push(x=>x-1.417,x=>x+1.417);
    g.surface(v,cuts.reduce((f,cut)=>split(v,f,cut),polys),paint,'lacquer',.48);
  }
  // A blank graphite disc closes the cowling. No engine or cockpit internals.
  g.path([[0,-.177,2.486],[0,-.177,2.559]],.328,black,'matte',24);
  g.path([[0,-.177,2.51],[0,-.177,2.736]],.113,alloy,'silver',18);
  g.ball([0,-.177,2.816],[.102,.102,.108],orange,'silver');
  g.ball([0,.228,1.491],[.423,.173,.393],glass,'glass',24);
  for(const s of sides){
    g.ball([s*.383,.259,1.477],[.066,.113,.304],glass,'glass',18);
    for(const z of [.9182,.685,.452,.23,...(s===1?[-.48]:[])]) {
      const x=(z>0?.453:.424)*s;
      g.ball([x,.008,z],[.035,.108,.108],alloy,'silver',14);
      g.ball([x+.013*s,.008,z],[.03,.086,.086],glass,'glass',14);
    }
  }
}
