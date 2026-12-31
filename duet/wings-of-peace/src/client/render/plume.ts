import {attachSidePaint, paintTrail} from './plumeTrail';
import {exhaustFor} from './exhaustProfiles';
import * as THREE from 'three';

/** Per-airframe, camera-facing engine paint. The flow follows accumulated
 * animation time, so changing the visual throttle does not jump the pattern. */
const TAU = 2 * Math.PI;
export function advancePlumeFlow(phase: number, throttle: number, boost: number, dt: number) {
  return (phase + THREE.MathUtils.clamp(dt,0,.10) * (2.35 + 5.1 * throttle + 2.15 * boost)) % TAU;
}

/** One draw per exit. One liner, six cell centres and 46 soft slices.
 * The phase offset comes from the nozzle position in aircraft space. */
export function plumeInstance(source: THREE.ShaderMaterial,id:string,topSpeed:number) {
  const mat = source.clone(), p=exhaustFor(id);
  mat.userData.exhaust=p;
  Object.assign(mat.uniforms,{
    uRingFront:{value:0},uPlumeFlow:{value:0},uFast:{value:0},
    uTopSpeed:{value:Math.max(1,topSpeed)},uFlash:{value:0},
    uLook:{value:new THREE.Vector4(p.width,p.heat,p.cells,p.contrast)},
    uSwirl:{value:p.swirl},uDry:{value:p.boost?1:.38}
  });
  if (paintTrail(mat,id)) return mat;
  mat.vertexShader = `
    uniform float uAB,uThr,uPlumeFlow,uRingFront,uFast,uSwirl,uFlash,uDry;
    uniform vec4 uLook;
    attribute float aSeed;
    attribute vec2 aC;
    attribute vec3 aP;
    varying vec2 q;
    varying vec4 data;
    varying float strength;
    void main(){
      float x=aP.x;
      vec3 P=position;
      float phase=uPlumeFlow+2.9*aP.z+aSeed;
      float cell=floor(x*7.6+0.02);
      float ripple=sin(32.*x-phase*2.)*.56+sin(53.*x-phase*3.)*.27+sin(17.*x-phase)*.17;
      float lit=smoothstep(0.,.98,uAB);
      // A fixed disc in the nozzle plane keeps the liner inside the lip in oblique views.
      if(aP.z>1.5){
        q=aC;
        vec2 halfSize=aP.y*vec2(1.,-1.)*(.87+.11*lit);
        P.xy=q*halfSize;
        data=vec4(0.,aP.z,0.,ripple);
        strength=smoothstep(.0,.12,max(uThr,uAB))*(.58+.27*uThr+.12*lit)*uDry;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(P,1.);
        return;
      }
      if(aP.z>.5) P.z*=.82+.19*lit+.073*uFast+.012*ripple;
      vec4 mv=modelViewMatrix*vec4(P,1.);
      vec3 axis=-normalize(modelViewMatrix[2].xyz);
      vec2 dv=axis.xy+mv.xy*axis.z/max(.01,-mv.z);
      float slope=clamp(length(dv),0.,1.);
      vec2 along=slope>.0001?normalize(dv):vec2(1.,0.);
      vec2 across=vec2(-along.y,along.x);
      float side=smoothstep(.04,.44,slope);
      vec2 aspect=vec2(length(modelViewMatrix[0].xyz),length(modelViewMatrix[1].xyz));
      vec2 uv=vec2(dot(aC,along),dot(aC,across));
      float width=aP.y*uLook.x*(1.-.14*uFast+.078*ripple*x*uSwirl);
      q=uv;
      if(aP.z>.5){
        float start=.18+.65*x;
        float arrival=smoothstep(start,start+.30,uRingFront);
        float cap=1.-step(uLook.z,cell);
        strength=cap*arrival*uLook.w*lit*(1.-.69*x)*mix(.09,.94,slope)*(.86+.14*ripple);
        width*=.91+.15*lit;
        uv*=vec2(mix(1.,2.04,side)*mix(aspect.x,1.,side),aspect.y);
      }else{
        float reach=mix(.135+.185*uThr,1.,lit);
        float envelope=1.-smoothstep(.18*reach,reach,x);
        width*=(.70+.14*uThr+.38*lit+.09*uFlash)*(1.-.25*x*x);
        float dry=(.156+.057*uThr)*uDry*mix(.39,1.,slope);
        strength=mix(dry,.255*mix(.15,1.,slope),lit)*envelope*smoothstep(0.,.12,max(uThr,uAB));
        uv*=vec2(mix(aspect.x,1.13,side),aspect.y);
      }
      mv.xy+=width*(along*uv.x+across*(uv.y+.109*x*ripple*uSwirl));
      data=vec4(x,aP.z,side,ripple);
      gl_Position=projectionMatrix*mv;
    }`;
  mat.fragmentShader = `
    uniform vec4 uLook;
    uniform float uAB,uThr,uPlumeFlow,uFlash,uFast,uSwirl;
    varying vec2 q;
    varying vec4 data;
    varying float strength;
    void main(){
      float r=length(q);
      if(strength<.0007||r>=1.)discard;
      float x=data.x,side=data.z;
      float stream=sin(39.*x-3.*uPlumeFlow+4.*q.y);
      float heat=smoothstep(.12,.71,uLook.y+.17*uFlash-.09*uFast);
      vec3 base=mix(vec3(.32,.55,1.),vec3(1.,.48,.16),heat);
      vec3 ice=mix(vec3(.64,.84,1.),vec3(1.,.78,.46),heat);
      vec3 c;float a;
      if(data.y>1.5){
        // The centre stays translucent so the original turbine detail reads through.
        float angle=atan(q.y,q.x+.00001);
        float ribs=.5+.5*cos(24.*angle+.7*sin(54.*r));
        float stripe=1.-smoothstep(.012,.078,abs(r-.77));
        float band=1.-smoothstep(.02,.28,abs(r-.65));
        float gaps=.75+.25*ribs;
        a=(.24+.41*band+.38*stripe)*gaps*(1.-smoothstep(.84,1.,r));
        c=mix(vec3(1.,.043,.012),vec3(1.,.33,.052),stripe*(.45+.55*uThr));
        c=mix(c,ice,uAB*.76);
      }else if(data.y>.5){
        vec2 p=abs(q);
        float d=mix(r,.45*r+.55*(p.x*.89+p.y),side);
        d+=.06*stream*p.y;
        float streak=sin(24.*q.y+data.w+stream*.65);
        float fan=abs(p.y-.10-.42*abs(q.x+.24));
        float sheet=(1.-smoothstep(.01,.29,fan))*(1.-smoothstep(.24,.95,r));
        float rim=1.-smoothstep(.015,.29,abs(d-.63+.044*stream));
        float heart=1.-smoothstep(.02,.72,d);
        float shock=1.-smoothstep(.016,.185,abs(p.x-.12*p.y));
        a=(rim*.115+sheet*.29+heart*.47+shock*.38*(1.-smoothstep(.1,.76,p.y)))*(1.-smoothstep(.66,1.,r))*(.91+.09*streak);
        c=mix(base,mix(vec3(.70,.87,1.),vec3(1.,.79,.43),heat),.33+.57*heart);
      }else{
        float boundary=.59-.16*x+.045*data.w+.03*stream*uSwirl;
        float rim=1.-smoothstep(.01,.21,abs(r-boundary));
        float core=1.-smoothstep(.01,.61,r);
        float tail=smoothstep(.06,.79,x);
        float curl=sin(51.*q.y+11.*x+stream*1.7-2.*uPlumeFlow);
        float fine=sin(73.*q.y+3.*curl+7.*stream+27.*x-uPlumeFlow);
        float fiber=(.54+.34*curl+.12*fine)*rim*(.32+tail)*uSwirl;
        float throat=1.-smoothstep(.015,.26,x);
        a=(1.-r)*(1.-r)*.64+core*.69+rim*.17+fiber*.63;
        a*=1.+.083*stream+.8*uFlash*throat;
        c=mix(base,mix(vec3(.26,.32,.97),vec3(1.,.27,.028),smoothstep(.06,.54,heat)),tail);
        c=mix(c,ice,core*throat*.81);
        c=mix(c,vec3(.20,.46,1.),throat*(.93-heat*.73));
        c=mix(c,vec3(1.,.56,.12),min(.76,fiber*heat));
        c=mix(c,vec3(1.,.69,.24),uFlash*throat*.85);
        float dryTip=smoothstep(.018,.115+.16*uThr,x);
        vec3 ember=mix(vec3(1.,.079,.016),vec3(1.,.34,.055),core*(.36+.64*uThr));
        vec3 dry=mix(ember,mix(vec3(.42,.42,.98),vec3(1.,.26,.063),heat),dryTip);
        c=mix(dry,c,smoothstep(.0,.5,uAB));
      }
      gl_FragColor=vec4(c,a*strength);
    }`;
  return mat;
}

/** Bake one shared shape key into each existing round trim mesh before
 * cloning the prototype. Static side openings also receive their missing paint. */
export function preparePetals(root: THREE.Object3D) {
  attachSidePaint(root);
  root.traverse(node => {
    if (!/^noz:(cd|tvc):/.test(node.userData.role ?? '')) return;
    for (const child of node.children) {
      const mesh = child as THREE.Mesh;
      if (!mesh.isMesh || mesh.geometry.morphAttributes.position) continue;
      const geo = mesh.geometry, pos = geo.attributes.position;
      geo.computeBoundingBox();
      const length = -geo.boundingBox!.min.z;
      if (length <= 0) continue;
      const delta = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
      for (let i = 0; i < pos.count; i++) {
        const k = 0.20 * THREE.MathUtils.smoothstep(-pos.getZ(i) / length, 0.28, 1);
        delta.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, 0);
      }
      delta.name = 'petalOpen';
      geo.morphTargetsRelative = true;
      geo.morphAttributes.position = [delta];
      geo.computeBoundingBox();
      geo.computeBoundingSphere();
      mesh.updateMorphTargets();
    }
  });
}
