/** Original model-scale civilian details: cab glazing, luggage, tyres, paint
 * and service architecture. Pure decoration; no movement, simulation or IDs. */
import * as T from 'three';
import { M, Part, box, tr, cylX, cylY } from './kit';
import { Brushwork, dot, type Brush } from './studioBrush';
import { hubMetal } from './groundFinish';

const graphite = 0x232e36, seam=0x36414b, pewter=0x6c7780, aluminium=0xc3c7bc, amber=0xec9b43;
const shadeGeo=new Map<string,T.BufferGeometry>();
export function contactShade(width:number,length:number) {
  const key=width+':'+length;
  let geo=shadeGeo.get(key);
  if (!geo) {
    // Four rectangular soft rings. RGBA vertex colours avoid allocating a
    // texture or a framebuffer for shadows where shadow maps are switched off.
    const p:number[]=[], c:number[]=[], f:number[]=[];
    const ring=[[.36,.303,.49],[.56,.378,.365],[.652,.451,.097],[.731,.512,0]];
    for(let i=0;i<ring.length;i++){
      const [w,l,a]=ring[i];
      for(let j=0;j<16;j++){
        const t=j*Math.PI/8,curve=(x:number)=>Math.sign(x)*Math.pow(Math.abs(x),.54);
        p.push(w*width*curve(Math.cos(t)),.037,l*length*curve(Math.sin(t))-.05);c.push(.021,.023,.026,a);
        if(i>0) {
          const x=i*16+j,y=i*16+(j+1)%16;
          f.push(x-16,y-16,x,x,y-16,y);
        }
      }
    }
    geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
    geo.setAttribute('color',new T.Float32BufferAttribute(c,4));geo.setIndex(f);
    shadeGeo.set(key,geo);
  }
  const mat=M('road-contact',()=>new T.MeshBasicMaterial({
    vertexColors:true,depthWrite:false,transparent:true,polygonOffset:true,
    polygonOffsetUnits:-2,polygonOffsetFactor:-1,side:T.FrontSide
  }));
  const patch=new T.Mesh(geo,mat);
  patch.userData.noCast=true;patch.name='road-contact';
  return patch;
}

/** Each wheel remains one animated mesh. The two lower tiers share artwork
 * with the close model but need only one batch per whole wheel set. */
export function vanWheel(parent:T.Group,far:Part,s:number) {
  const p=new Part(.3),mat=hubMetal();
  const at=(r:number,x:number,a:number)=>dot(s*x,r*Math.cos(s*a),r*Math.sin(s*a));
  const tyre=new Brushwork(),arc=Math.PI/11;
  const ring=(r1:number,x1:number,r2:number,x2:number,t:number,u=t)=>{
    for(let i=0;i<22;i++){
      const a=i*arc,b=(i+1)*arc;
      tyre.quad(at(r1,x1,a),at(r2,x2,a),at(r2,x2,b),at(r1,x1,b),t,u);
    }
  };
  // Rounded rubber shoulders, dust on the outer edge, stepped steel hub.
  ring(.315,.265,.507,.255,0x272728,0x303032);
  ring(.507,.255,.589,.19,0x313234,0x24272b);
  ring(.589,.19,.589,-.18,0x242427);
  ring(.589,-.18,.504,-.236,0x2e3032);
  ring(.504,-.236,0,-.236,0x1b1d1e);
  ring(.276,.286,.315,.265,0x8b8b7d,0x5e6260);
  ring(.176,.276,.276,.286,0x4c514f,0x272f35);
  ring(.118,.292,.176,.276,0x888883,0x676d70);
  ring(0,.303,.118,.292,0x465258,0x686d70);
  for(let k=0;k<22;k++){
    const a=k*arc;
    tyre.quad(at(.59,.188,a),at(.59,-.188,a+.025),at(.59,-.188,a+.116),at(.59,.188,a+.09),0x373637,0x292a2c);
    tyre.quad(at(.509,.26,a),at(.593,.19,a),at(.593,.19,a+.09),at(.509,.26,a+.09),0x38383b,0x26282a);
    if(k%2===0){
      tyre.quad(at(.189,.289,a),at(.25,.29,a),at(.25,.29,a+.181),at(.189,.289,a+.146),0x222731,0x1e232b);
      const q=at(.147,.29,a+.25);
      p.add(mat,tr(cylX(.017,.026,5),q.x,q.y,q.z),0x93938a);
    }
  }
  p.add(mat,tyre.geometry());p.build(parent);
  const {x,y,z}=parent.position;
  far.add(mat,tr(cylX(.595,.5,12),x,y,z),0x28292a);
  far.add(mat,tr(cylX(.31,.04,10),x+s*.255,y,z),0x686b69);
  far.add(mat,tr(cylX(.16,.05,8),x+s*.275,y,z),0x323940);
}

export function utilityCab(body:Part,detail:Part,W:number,H:number,L:number,grey:boolean){
  const b=new Brushwork(),n=new Brushwork(),m=hubMetal(),top=H+.75;
  const accent=grey?amber:0xb2aa79,paint=grey?0x5a6b79:0x555547;
  const solid=(q:Part,w:number,h:number,l:number,x:number,y:number,z:number,col:number)=>{
    q.add(m,tr(box(w,h,l),x,y,z),col);
  };
  // Centreline undertray behind the wheels, recessed rear step and bumper.
  solid(body,W-.82,.46,L*.77,0,.727,-L*.043,graphite);
  solid(body,W-.38,.201,.163,0,.826,-L/2-.071,seam);
  solid(body,W-.22,.18,.31,0,1.253,L/2-.123,seam);
  solid(body,W-.65,.105,.146,0,top+.088,-L*.167,pewter);
  for(let i=0;i<4;i++){
    const z=L*.32-i*L*.2-(i>=2?.3:0);
    solid(detail,W-.49,.22,.21,0,.53,z,0x35373a);
  }
  const nose=(offset:number):Brush=>(x,y)=>dot(x,y,L*.5-(y-1.35)/(H-.6)*1.4+.128+offset);
  b.patch(nose(0),-W*.378,1.467,W*.378,top-.145,graphite);
  b.patch(nose(.025),-.575,1.502,.575,1.63,0x141b1e);
  for(let s of [-1,1]){
    // Forward and quarter windows sit on the cab, rather than behind its shell.
    b.patch(nose(.018),s*.057,1.759,s*(W*.338),top-.198,0x0f2028,1,1,0x32627a);
    b.patch(nose(.034),s*.062,top-.254,s*(W*.335),top-.208,0x7395a3);
    n.rule(nose(.036),s*.078,1.78,s*.74,1.892,.028,graphite);
    n.rule(nose(.035),s*.116,1.79,s*.552,1.807,.022,pewter);
    const glass=(d:number):Brush=>(u,v)=>{
      const y=1.678+(top-1.862)*v;
      return dot(s*(W/2-.192+d),y,L*.278+(L*.227-1.4*(y-1.35)/(H-.6)-.04)*u);
    };
    b.patch(glass(0),0,-.057,.98,1,graphite);
    b.patch(glass(.012),.112,.031,.882,.906,0x122732,1,1,0x32576c);
    b.patch(glass(.028),.144,.871,.853,.902,0x7093a2);
    const wall=(d:number):Brush=>(u,v)=>dot(s*(W*.5-.195+.12*v+d),.75+H*(.345+.55*v),u*L);
    // Door surrounds and side glazing sit on the slightly inclined outer face.
    b.patch(wall(.008),.137,.026,.285,.974,seam);
    b.patch(wall(.016),.144,.048,.277,.959,paint);
    b.patch(wall(.025),.152,.447,.266,.91,0x17282e,1,1,0x36546a);
    b.patch(wall(.033),.157,.861,.258,.898,0x7593a1);
    b.patch(wall(.009),-.443,.052,.132,.105,graphite);
    b.patch(wall(.012),-.443,.836,.133,.921,paint);
    b.patch(wall(.017),-.44,.904,.116,.927,accent);
    b.patch(wall(.023),-.44,.436,-.283,.783,graphite);
    for(let j=0;j<8;j++)n.patch(wall(.03),-.437,.446+j*.041,-.286,.465+j*.041,pewter);
    for(const [u,v] of [[-.278,-.124],[-.122,.005],[.011,.13]]){
      const off=wall(.021);
      b.edge(off,[[u+.002,.796],[u+.002,.149],[v-.004,.149],[v-.004,.796]],.0063,seam);
      n.patch(wall(.024),u+.018,.271,v-.021,.305,seam);
      n.patch(wall(.022),u+.032,.675,u+.07,.721,graphite);
      n.patch(wall(.029),u+.045,.672,u+.06,.744,aluminium);
    }
    const tag:Brush=(u,v)=>wall(.037)(-.185-s*(u-.5)*.127,.368+v*.397);
    b.patch(tag,0,0,1,1,paint);b.label((u,v)=>wall(.049)(-.185-s*(u-.5)*.127,.368+v*.397),grey?'08':'21',.17,.073,.68,.848,0xe3e2cc);
    n.patch(wall(.035),.159,.313,.194,.358,aluminium);
    for(const z of [.141,.277]){
      for(const y of [.235,.733])n.patch(wall(.047),z-.006,y,z+.004,y+.101,pewter);
    }
    // Long fender lip breaks up the slab side. Steps align with the door.
    solid(body,.192,.105,L*.835,s*(W/2-.116),1.346,-L*.038,seam);
    solid(detail,.21,.072,L*.795,s*(W/2-.118),1.416,-L*.038,pewter);
    solid(detail,.05,.356,.083,s*(W/2-.158),.49,-L*.45,graphite);
    solid(detail,.41,.341,.06,s*(W/2-.249),.49,-L*.446,graphite);
    solid(body,.395,.16,.123,s*(W/2-.538),1.385,L*.5+.054,0xefe1b4);
    solid(detail,.081,.141,.129,s*(W/2-.296),1.388,L*.5+.06,accent);
    solid(detail,.061,.072,.55,s*(W/2-.083),2.469-(1.8-H),L*.178,aluminium);
    // Rear service door, lamp surround and contrast studs.
    const tail=(d:number):Brush=>(x,y)=>dot(s*x,y,-L*.5-.088-d);
    b.patch(tail(0),.008,.988,.73,top-.345,graphite);
    b.patch(tail(.012),.03,1.017,.694,top-.375,paint,1,1,grey?0x8a969d:0x73725b);
    b.patch(tail(.026),.107,top-.667,.615,top-.438,0x24343e);
    b.patch(tail(.024),.765,1.051,1.061,1.421,graphite);
    b.patch(tail(.032),.812,1.177,1.011,1.323,0x9c3028);
    b.patch(tail(.04),.812,1.33,1.011,1.379,accent);
    for (const y of [1.129,1.845])n.patch(tail(.029),.636,y,.773,y+.075,0xb9bdb5);
    n.patch(tail(.028),.092,1.421,.245,1.492,seam);
    n.rule(tail(.035),.125,1.459,.237,1.455,.018,aluminium);
    for(let i=0;i<4;i++)solid(detail,.118,.036,.168,s*(.4+.148*i),.931,-L*.5-.08,i%2?graphite:accent);
    solid(body,.423,.134,1.133,s*(W*.5-.572),top+.122,-L*.361,paint);
    for(let i=0;i<6;i++)solid(detail,.367,.056,.064,s*(W*.5-.573),top+.21,-L*.408+.164*i,graphite);
  }
  for(let i=0;i<5;i++)n.patch(nose(.039),-.548,1.49+i*.04,.548,1.507+i*.04,pewter);
  b.bake(body);n.bake(detail);
}

/** Fixed building is a separate entity from HELIOS-M. Carry its concrete
 * coping, broad openings and stepped roof into both mesh tiers. */
export function serviceBlock(base:Part,root:T.Group){
  const near=new Part(.2),a=new Brushwork(),b=new Brushwork(),m=hubMetal();
  const fine=new T.Group();fine.userData.role='lod';fine.name='building-trim';
  const solid=(q:Part,w:number,h:number,l:number,x:number,y:number,z:number,col:number)=>q.add(m,tr(box(w,h,l),x,y,z),col);
  solid(base,8.36,.244,8.38,0,3.586,0,seam);
  solid(base,8.21,.102,8.24,0,3.732,0,pewter);
  solid(base,8.18,.512,8.14,0,.462,0,0x4a5257);
  base.add(m,tr(cylY(2.275,2.503,.248,18),0,3.878,0),0x737a79);
  base.add(m,tr(cylY(1.881,2.021,.32,18),0,4.139,0),0x3f484e);
  base.add(m,tr(cylY(.895,.991,.72,14),-3,4.099,3),pewter);
  for(let i=0;i<4;i++){
    const side=(d:number):Brush=>(u,v)=>dot(u,v,4+d).applyAxisAngle(dot(0,1,0),i*Math.PI*.5);
    const sideBar=(x:number,y:number,w:number,h:number,d:number,col:number,p=near)=>{
      const g=tr(box(w,h,d),x,y,4.007);g.rotateY(i*Math.PI*.5);p.add(m,g,col);
    };
    a.patch(side(.012),-4,.687,4,.854,0x495055);
    a.patch(side(.017),-4,3.255,4,3.418,0x636969);
    for(const x of [-3.848,-1.638,.533,3.85]) {
      sideBar(x,2.085,.145,2.635,.195,0x626669,base);
      b.patch(side(.115),x-.056,1.283,x+.062,2.825,0x909189);
    }
    const window=(x:number,w:number,y:number,h:number)=>{
      a.patch(side(.015),x,y,x+w,y+h,graphite);
      a.patch(side(.033),x+.081,y+.073,x+w-.085,y+h-.078,0x12212a,1,1,0x3e5862);
      b.patch(side(.043),x+.081,y+h-.139,x+w-.085,y+h-.107,0x728b90);
      sideBar(x+w*.5,y+h+.011,w+.154,.091,.314,seam);
    };
    window(-3.55,1.652,2.227,.729);
    if(i===2 || i===0){
      a.patch(side(.016),-1.391,.431,.273,2.913,seam);
      a.patch(side(.027),-1.311,.462,.198,2.798,0x47515a);
      for(let j=0;j<7;j++)b.patch(side(.043),-1.27,.62+j*.308,.158,.655+j*.308,pewter);
      sideBar(-.541,2.917,1.882,.089,.535,0x56626d);
      a.patch(side(.028),.818,2.121,2.316,2.981,seam);
      b.label(side(.046),'08',.972,2.221,1.164,.652,aluminium);
      a.patch(side(.031),.837,2.061,2.312,2.137,amber);
      for(let k=0;k<3;k++)solid(near,2.19,.148,.279,0,.074+.14*k,(i===2?-1:1)*(4.93-.222*k),0x676968);
    }else {
      window(-1.343,1.612,2.225,.703);window(.856,2.653,2.227,.722);
      a.patch(side(.012),-1.318,1.013,.303,1.74,graphite);
      for(let j=0;j<6;j++)b.patch(side(.025),-1.293,1.058+j*.108,.272,1.089+j*.108,pewter);
    }
    for(let j=0;j<5;j++)sideBar(-3.796+1.516*j,4.113,.05,.744,.061,pewter);
    for(const y of [3.958,4.496])sideBar(-.764,y,6.108,.046,.064,pewter);
    sideBar(-.756,4.499,1.669,.058,.074,amber);
    sideBar(3.422,2.143,.129,3.026,.328,seam);
    for(let j=0;j<10;j++)b.patch(side(.026),2.798,1.159+.122*j,3.183,1.207+.122*j,0x63686a);
  }
  for (const x of [-3,3]) {
    solid(near,1.476,.109,1.496,x,4.416,-3,pewter);
    for(let j=0;j<6;j++)solid(near,1.229,.063,.084,x,4.485,-3.519+j*.202,graphite);
  }
  a.bake(base);b.bake(near);near.build(fine);root.add(fine);
}
