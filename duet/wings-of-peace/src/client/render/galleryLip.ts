/** Deck-gallery styling, purely decorative. The base lives on the existing
 * LOD paint batch; all relief and glazing join the near-only trim batch.
 * Nothing here registers another game entity, texture, or animated node. */
import * as T from 'three';
import type {Ctx} from './models_bb';
import type {Brushwork} from './studioBrush';

export function galleryLip(c:Ctx,base:Brushwork,trim:Brushwork,side:number,center:number,index:number) {
  const us=c.def.id==='sh_tico',night=c.def.id==='sh_vesper';
  const span=us?.029:.032;
  const sill=us?.445:.474,height=us?.293:.257;
  // u increases from left to right as seen by someone outside the hull.
  // Mapping z this way reverses winding on the other side just once.
  const at=(u:number,v:number,lift:number)=>{
    const z=c.L*(center-side*(u-.5)*span),y=c.dy(z)*(sill+v*height);
    return new T.Vector3(side*(c.hb(z,y)+lift),y,z);
  };
  function pane(buf:Brushwork,x:number,y:number,w:number,h:number,lift:number,tint:number,top=tint){
    buf.quad(at(x,y,lift),at(x+w,y,lift),at(x+w,y+h,lift),at(x,y+h,lift),tint,top);
  }
  const oct=(x:number,y:number,r:number)=>[
    at(x+.052,y,r),at(1-x-.052,y,r),at(1-x,.156+y,r),at(1-x,.844-y,r),
    at(1-x-.052,1-y,r),at(x+.052,1-y,r),at(x,.844-y,r),at(x,.156+y,r)
  ];
  const seat=oct(0,0,.157),lip=oct(.018,.054,.337),inner=oct(.045,.115,.216);
  // A broad consistent silhouette on the mid tier. Areas are arranged
  // within the existing side opening rather than copied onto flat cards.
  const heart=at(.5,.5,.169);
  for(let i=0;i<8;i++)base.tri(heart,seat[i],seat[(i+1)&7],0xa2b0b5);
  pane(base,.056,.15,.888,.67,.174,0x7896a0,0x455b6e);
  pane(base,.048,.094,.904,.084,.194,0x90a2a6);
  pane(base,.056,.924,.888,.084,.186,0xccdae0);
  const windows=us?2:night?4:3;
  for(let i=1;i<windows;i++)pane(base,.055+.89*i/windows-.019,.137,.038,.731,.202,0xbbc6c9);

  // Two rings with genuine changing depth: an outside radius and the
  // shadowed reveal. Their tone follows light above or below the lip.
  for(let i=0;i<8;i++){
    const j=(i+1)&7,top=i>=3&&i<=5,bottom=i===7||i===0||i===1;
    trim.quad(seat[i],seat[j],lip[j],lip[i],top?0x8a9498:bottom?0x3c4850:0x647076);
    trim.quad(lip[i],lip[j],inner[j],inner[i],bottom?0x758185:top?0x303941:0x5d686d);
  }
  const glass=us?0x486371:night?0x3c536c:0x566873;
  for(let i=0;i<windows;i++){
    const step=.89/windows,u=.055+step*i,w=step-.028;
    pane(trim,u+.014,.17,w,.66,.217,glass,0x122532);
    // Soft upper sky reflection and a narrow frame reveal.
    trim.quad(at(u+.014,.64,.228),at(u+w+.014,.71,.228),at(u+w+.014,.805,.228),at(u+.014,.805,.228),0x44555e,0x233342);
    pane(trim,u+.014,.163,w,.044,.237,0x738188);
    if(i>0)pane(trim,u-.011,.123,.022,.75,.266,0x697276,0x94a2a8);
  }
  // Raised sill with two fine edge colours, shadow and stanchions.
  trim.quad(at(.035,.056,.346),at(.965,.056,.346),at(.965,.158,.438),at(.035,.158,.438),0x424e55,0x788283);
  pane(trim,.035,.139,.93,.035,.442,0x879398);
  pane(trim,.062,.356,.876,.031,.427,0x818f98);
  for(const u of [.072,.5,.928])pane(trim,u-.006,.152,.012,.258,.435,0x89969a);
  if(index===1||index===(us?4:3)){
    // Small harbour colour breaks. A painted, taped ring is part of the
    // same trim batch, never separate geometry at sailing distance.
    const u=side===1?.716:.284;
    const radius=Math.min(.34,c.dy(center*c.L)*height*.157);
    const rx=radius/(span*c.L),ry=radius/(c.dy(center*c.L)*height);
    const circle=(j:number,q:number,e:number)=>at(u+Math.cos(j*Math.PI/8)*rx*q,.362+Math.sin(j*Math.PI/8)*ry*q,e);
    for(let j=0;j<16;j++){
      const colour=j%4===0?0xe5dfd2:night?0xd89d55:0xde723d;
      trim.quad(circle(j,1,.47),circle(j+1,1,.47),circle(j+1,.59,.487),circle(j,.59,.487),colour);
    }
  }
}
