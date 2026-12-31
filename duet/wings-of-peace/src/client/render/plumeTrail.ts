import * as T from 'three';
import {inks,plumeLooks} from './plumeLooks';

// The merged exterior already seats and orients one heat sleeve per opening.
// Copy its rest transform once. Leave the sleeve, its visibility and its layer
// alone. The model factory discovers these tags on the cloned prototype.
export function attachSidePaint(root:T.Object3D) {
  const id=root.userData.air?.id;
  if(id!=='av8b' && id!=='yak38') return;
  if(root.children.some(g=>g.userData.role?.startsWith('flame:') ||
      (g.children[0] as T.Mesh<T.BufferGeometry,T.Material>)?.material?.userData?.flame)) return;
  const sleeves=root.children.filter(g=>g.userData.role==='haze');
  const source=new T.ShaderMaterial({
    transparent:true,depthTest:true,depthWrite:false,
    uniforms:{uTime:{value:0},uThr:{value:0},uAB:{value:0}}
  });
  source.userData.flame=true;
  for(const [i,sleeve] of sleeves.entries()){
    const shell=sleeve.children[0] as T.Mesh<T.CylinderGeometry>;
    // The narrow end of the existing sleeve is 0.9 of the paint radius.
    const radius=shell.geometry.parameters.radiusBottom/.9;
    const anchor=new T.Group();
    anchor.userData={role:'flame:'+i,nozR:radius};
    anchor.position.copy(sleeve.position);
    anchor.quaternion.copy(sleeve.quaternion);
    anchor.visible=false;
    const seed=(i%2 ? -1 : 1)*(i<2 ? 1.6 : 3.6);
    const brush=new T.Mesh(sideStrip(radius,seed),source);
    brush.renderOrder=6;
    brush.frustumCulled=false;
    brush.userData.noHit=true;
    anchor.add(brush);
    root.add(anchor);
  }
}

// Same vertex channels as flameGeometry in models_air. These six openings
// get only the liner and 46 soft brushes. No bright ring geometry is needed.
function sideStrip(r:number,seed:number){
  const position:number[]=[],corner:number[]=[],paint:number[]=[],index:number[]=[];
  for(let i=-1;i<46;i++){
    const x=Math.max(i,0)/45,b=position.length/3;
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      position.push(0,0,i<0 ? .052*r : -13*r*x);
      corner.push(u,v);
      paint.push(x,i<0 ? .94*r : 1.05*r,i<0 ? 2 : 0);
    }
    index.push(b,b+1,b+2,b,b+2,b+3);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('aC',new T.Float32BufferAttribute(corner,2));
  g.setAttribute('aP',new T.Float32BufferAttribute(paint,3));
  g.setAttribute('aSeed',new T.Float32BufferAttribute(new Float32Array(position.length/3).fill(seed),1));
  g.setIndex(index);
  return g;
}

export function paintTrail(mat:T.ShaderMaterial,id:string) {
  if(!Object.hasOwn(plumeLooks,id)) return false;
  const p=plumeLooks[id as keyof typeof plumeLooks];
  const [core,edge,mist]=inks[p.ink].map(hex=>new T.Color(hex).convertLinearToSRGB());
  Object.assign(mat.uniforms,{
    uCore:{value:core},uEdge:{value:edge},uMist:{value:mist},
    uSmoke:{value:p.smoke},uSide:{value:id==='av8b'?1:id==='yak38'?2:0}
  });
  // Premultiplied over supports coloured extinction and emitted light in
  // one pass. Opaque aircraft geometry and foreground objects keep priority.
  mat.blending=T.NormalBlending;
  mat.premultipliedAlpha=true;
  mat.depthTest=true;
  mat.depthWrite=false;
  mat.vertexShader=trailVertex;
  mat.fragmentShader=trailFragment;
  return true;
}

const trailVertex=`
  uniform float uAB,uThr,uPlumeFlow,uRingFront,uFast,uSwirl,uFlash,uSide,uSmoke;
  uniform vec4 uLook;
  attribute float aSeed;
  attribute vec2 aC;
  attribute vec3 aP;
  varying vec2 q;
  varying vec4 brush;
  varying vec3 detail;
  void main(){
    float v=aP.x;
    float radius=v>.001 ? -position.z/(13.*v) : aP.y/(aP.z>1.5?.94:1.05);
    float front=float(uSide==1. && abs(aSeed)<2.);
    float phase=uPlumeFlow+aSeed;
    float lit=smoothstep(0.,1.,uAB);
    float on=smoothstep(.03,.16,uThr);
    float light=on*(.24+.76*uThr)*(1.-.30*front);
    vec4 centre=modelViewMatrix[3];
    vec3 axis=-normalize(modelViewMatrix[2].xyz);
    vec2 dir=axis.xy+centre.xy*axis.z/max(.01,-centre.z);
    float slope=clamp(length(dir),0.,1.);
    vec2 along=slope>.0001 ? normalize(dir) : vec2(1.,0.);
    vec2 across=vec2(-along.y,along.x);
    float side=smoothstep(.05,.62,slope);
    float x=v,z=0.,kind=aP.z,w=1.,alpha=0.,bend=0.,aspect=1.;
    float ripple=sin(21.*v-2.*phase)*.64+sin(37.*v-3.*phase)*.36;
    q=aC;
    detail=vec3(phase,front,1.);
    if(kind>1.5){
      // Fixed, rear-facing lip in the model plane, behind its metal rim.
      vec3 p=vec3(q*vec2(.78,-.78),.055)*radius;
      brush=vec4(0.,2.,light*(.90+.09*lit),ripple);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      return;
    }
    if(kind>.5){
      float k=floor(v*7.6+.02);
      float head=.18+.65*v;
      alpha=step(k+.5,uLook.z)*smoothstep(head,head+.30,uRingFront)*lit*
            uLook.w*(1.-.68*v)*mix(.06,.91,slope);
      z=13.*v*(.84+.15*lit+.065*uFast+.014*ripple);
      w=(.70-.052*k)*uLook.x;
      aspect=mix(1.,2.05,side);
    }else if(v>.65){
      // Last sixteen slices carry a broader, slower wake, including at
      // low light. Start behind the core and fade before the last sample.
      x=(v*45.-30.)/15.;
      kind=3.;
      float roll=sin(12.*x-phase)+.45*sin(19.*x-2.*phase);
      z=mix(1.2,5.6,lit)+x*(10.+5.*uThr+3.*lit);
      z*=1.-.34*front;
      w=uLook.x*(.82+1.02*x+.16*roll);
      aspect=mix(1.,1.65,side);
      bend=x*(.21*roll*uSwirl+.25*x);
      alpha=light*uSmoke*(.155-.045*lit)*smoothstep(-.13,.18,x)*
            (1.-smoothstep(.18,1.,x))*mix(.10,1.,slope);
    }else{
      x=v*45./29.;
      float span=mix(2.65+3.75*uThr,13.+.6*uFast,lit)*(1.-.29*front);
      z=x*span*(1.+.16*min(uSide,1.));
      float wave=.62*sin(16.*x-2.*phase)+.38*sin(29.*x-3.*phase);
      w=uLook.x*(.84+.12*lit+.08*uFlash-.09*uFast)*
        (.91-.14*sin(3.14*x)+.34*x*x+.075*wave*x*uSwirl);
      bend=.11*x*wave*uSwirl;
      aspect=mix(1.,1.28+.61*lit,side);
      float fade=1.-smoothstep(.04+.15*lit,1.,x);
      alpha=light*fade*mix(.107+.028*min(uSide,1.),.174,lit)*mix(.29,1.,slope)*(.94+.06*wave);
    }
    vec4 mv=modelViewMatrix*vec4(0.,0.,-radius*z,1.);
    // Clip the screen brush against the opening when viewed from the side.
    // Depth testing alone cannot stop a billboard from spilling forward.
    float scale=length(modelViewMatrix[0].xyz);
    float offset=q.x*aspect*w;
    detail.z=mix(1.,z*length(modelViewMatrix[2].xyz)*slope/scale+offset,side);
    mv.xy+=radius*scale*(along*offset+across*(q.y*w+bend));
    brush=vec4(x,kind,alpha,ripple);
    gl_Position=projectionMatrix*mv;
  }`;

const trailFragment=`
  uniform float uAB,uThr,uSwirl,uFlash;
  uniform vec3 uCore,uEdge,uMist;
  varying vec2 q;
  varying vec4 brush;
  varying vec3 detail;
  void main(){
    float x=brush.x,r=length(q),kind=brush.y;
    if(r>=1. || brush.z<.0005 || detail.z<-.04) discard;
    float phase=detail.x;
    float wave=sin(19.*x+4.*q.y-2.*phase+brush.w);
    float feather=1.-smoothstep(.60,1.,r);
    float clip=smoothstep(-.04,.09,detail.z);
    vec3 edge=mix(uEdge,vec3(.32,.66,1.),detail.y*.70);
    vec3 c;
    float a;
    if(kind>2.5){
      float fold=sin(7.*q.y+4.*q.x+9.*x-phase+wave*.88);
      float wisps=sin(q.y*15.+fold*2.+x*21.-phase*2.);
      float cloud=1.-smoothstep(.04,.97,r+.08*fold);
      a=cloud*feather*brush.z*(.72+.19*fold+.09*wisps);
      c=mix(uMist,vec3(.66,.74,.84),.28+.29*x+.12*wave);
      gl_FragColor=vec4(c*a,a);
      return;
    }else if(kind>1.5){
      float rim=1.-smoothstep(.012,.095,abs(r-.74));
      float rib=.8+.2*cos(22.*atan(q.y,q.x+.00001)+.42*sin(26.*r));
      a=(.17+.51*rim+.32*smoothstep(.23,.80,r))*rib*(1.-smoothstep(.84,1.,r));
      c=mix(edge,uCore,.29+.59*rim);
    }else if(kind>.5){
      float d=.39*r+.61*(.84*abs(q.x)+abs(q.y));
      float facets=1.-smoothstep(.015,.16,abs(d-.54+.043*wave));
      float spark=1.-smoothstep(.01,.53,d);
      a=feather*(.36*facets+.91*spark+.14*(1.-r));
      c=mix(uCore,vec3(1.),.23+.63*spark);
    }else{
      float band=.59-.18*x+.046*wave+.038*brush.w;
      float rim=1.-smoothstep(.01,.23,abs(mix(r,abs(q.y),.91*uAB)-band));
      float transverse=mix(r,abs(q.y),.76*uAB);
      float core=(1.-smoothstep(.02,.67,transverse))*(1.-.5*q.x*q.x);
      float curl=sin(21.*q.y+11.*x+wave*1.7-2.*phase);
      float thread=sin(47.*q.y+3.*curl+4.*wave+17.*x-phase);
      float fibre=(.54+.31*curl+.15*thread)*rim*uSwirl;
      float root=1.-smoothstep(.05,.62,x);
      a=feather*(core*.86+.31*(1.-r)+.17*rim+fibre*(.18+.54*x));
      a*=1.+.09*wave+.58*root*uFlash;
      c=mix(edge,uCore,clamp(root*.52+core*.33-.11*fibre,0.,1.));
      c=mix(c,vec3(1.,.60,.27),uFlash*root*.46);
      c=mix(c,vec3(.99,.97,1.),core*root*uAB*.28);
    }
    a*=brush.z*clip;
    gl_FragColor=vec4(c*a,a*.63);
  }`;
