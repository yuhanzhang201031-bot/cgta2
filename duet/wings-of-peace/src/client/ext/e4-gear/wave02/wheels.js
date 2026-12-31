import * as T from 'three';
import {sides,steps} from './batch.js';

// Cross-section runs from the inner bead across both shoulders. Ring values
// are colour choices rather than maps, so the material stays sharp when zoomed.
function tyre(b,x,r,h,count){
  const side=b.far?[[.84,.51,0x121519],[1,.78,0x202327],[.69,.96,0x34383b]]:
    [[.83,.493,0x111418],[.96,.56,0x16191b],[.99,.605,0x36383a],
     [1,.66,0x23272b],[1.01,.755,0x343638],[.984,.826,0x24282a],
     [.91,.897,0x202225],[.81,.956,0x3a3938],[.64,.994,0x363637]];
  const cross=side.map(([u,v,c])=>[-u,v,c]);
  cross.push([-.545,1,0x37383b]);
  if(!b.far){
    const pitch=1.14/count;
    for(let i=0;i<count;i++){
      const u=(i-(count-1)*.5)*pitch;
      cross.push([u-.055,1,0x393b3c],[u-.028,.966,0x0f1113],
        [u+.028,.966,0x0f1113],[u+.055,1,0x454545]);
    }
  }
  cross.push([.545,1,0x353637],...side.slice().reverse());
  const n=b.far?12:40;
  const g=new T.LatheGeometry(cross.map(([u,v])=>new T.Vector2(v*r,u*h)),n);
  const data=[],color=new T.Color();
  for(let i=0;i<=n;i++)for(const [u,v,c] of cross){
    const worn=v>.97?1+.058*Math.sin(i*Math.PI*.7+u*6):1;
    data.push(...color.setHex(c).multiplyScalar(worn).toArray());
  }
  g.setAttribute('color',new T.Float32BufferAttribute(data,3));
  b.add(g.rotateZ(-Math.PI/2).translate(x,0,0),0,'rubber');
}

export function wheelSet(b,fit,style){
  const {wx,r,nose,twin}=fit,art=style.family;
  const h=r*(twin?.292:art==='field'?.328:.304);
  for(const x of wx){
    tyre(b,x,r,h,Math.max(3,style.grooves-Number(nose)));
    b.disk([x,0,0],r*.535,2*h,style.rim,b.far?12:32);
    if(b.far)continue;
    for(const s of sides){
      const face=(u,y=0,z=0)=>[x+s*h*u,r*y,r*z];
      // Recess and rim have different silhouettes from the tread itself.
      b.disk(face(1),r*.472,h*.034,style.inset,32);
      b.bead(face(1.008),r*.513,.026*r,0xdce1df);
      b.bead(face(1.016),r*.458,.013*r,0x70818a,'alloy',28);
      b.disk(face(1.036),r*.413,h*.068,style.rim,28);
      b.disk(face(1.088),r*.229,h*.091,0x414a50,20);
      b.disk(face(1.147),r*.186,h*.104,style.rim,16);
      b.disk(face(1.22),r*.108,h*.086,0xd4d9d9,10);
      b.disk(face(1.28),r*.053,h*.039,style.inset,6);
      if(twin&&x*s<0)continue;
      b.bead(face(1.003),r*.655,.010*r,0x414346,'rubber');
      b.bead(face(.98),r*.814,.008*r,0x111416,'rubber');
      const slots=style.slots;
      if(art==='satin')b.bead(face(1.091),r*.265,r*.018,0xb7c2c4,'alloy',28);
      if(art==='field')b.bead(face(1.042),r*.421,r*.011,0x252e35,'alloy',28);
      steps(slots,(a,i)=>{
        const y=Math.cos(a),z=Math.sin(a);
        // Two elliptical inlays form the bevel and cast shadow of a scallop.
        const cut=art==='facet'?5:art==='satin'?12:8;
        const shrink=art==='petal'?1.22:art==='field'?.62:art==='facet'?.89:1;
        b.disk(face(1.072,.331*y,.331*z),r*.083,h*.014,0xb0babd,cut,'alloy',shrink,a);
        b.disk(face(1.09,.331*y,.331*z),r*.069,h*.029,0x22292f,cut,'enamel',shrink,a);
        const t=a+Math.PI/slots;
        b.disk(face(1.116,.263*Math.cos(t),.263*Math.sin(t)),r*.027,h*.096,
          i===0?style.accent:0xe1e1da,6);
        if(art!=='satin')b.disk(face(1.154,.142*y,.142*z),r*.021,h*.054,0x454c4d,6);
      });
      if(art==='field'||art==='facet'){
        // Narrow inset spokes between the scallops and the rim lip.
        steps(slots,(a,i)=>{
          const t=a+Math.PI/slots;
          b.box([h*.057,r*.11,r*.027],face(1.101,.347*Math.cos(t),.347*Math.sin(t)),
            i===0?style.accent:style.rim,t,'X','alloy');
        });
      }
      // Raised sidewall hash and two small paint dabs. No readable real codes.
      steps(32,(a,i)=>{
        const y=Math.cos(a),z=Math.sin(a);
        if(i>17&&i<24)return;
        const dab=i===5||i===6;
        b.box([h*.021,r*(dab?.096:.039),r*(dab?.034:.018)],face(1.013,.73*y,.73*z),
          dab?(i===5?style.accent:0xc0baac):0x46484a,a,'X','rubber');
      });
      b.disk(face(1.018,-.67,-.27),r*.025,h*.021,0xe0ca91,8);
    }
  }
}
