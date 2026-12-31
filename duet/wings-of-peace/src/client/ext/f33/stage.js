import * as T from 'three';
import { random } from './mesh.js';

const sat=x=>Math.max(0,Math.min(1,x));
function noise(x,y){
  const i=Math.floor(x),j=Math.floor(y),x0=x-i,y0=y-j;
  const h=(a,b)=>{
    let k=Math.imul(a,374761393)+Math.imul(b,668265263);
    k=Math.imul(k^(k>>>13),1274126177);
    return ((k^(k>>>16))>>>0)/4294967295;
  };
  const u=x0*x0*(3-2*x0),v=y0*y0*(3-2*y0);
  return ((1-u)*h(i,j)+u*h(i+1,j))*(1-v)+((1-u)*h(i,j+1)+u*h(i+1,j+1))*v;
}
function panorama(night){
  const w=2048,h=1024,data=new Uint8Array(w*h*4);
  const rand=random(330);
  const sky=night?[16,27,72]:[53,127,195],horizon=night?[242,159,142]:[220,229,234];
  const mountains=night?[66,74,106]:[158,179,196];
  for(let x=0;x<w;x++){
    const az=x/w*Math.PI*2;
    const ridge=.016+.036*noise(x/65,3)+.013*noise(x/9,8)+rand()*.002;
    const far=.042+.062*noise(x/87,6)+.013*noise(x/13,3);
    for(let y=0;y<h;y++){
      const v=(y/h-.5)*Math.PI;
      const k=sat(Math.pow(Math.max(v,0),night?.47:.49)*1.18);
      const bright=(.5+.5*Math.cos(az-1.73))**7;
      const veil=sat((noise(x/80,y/16)+.36*noise(x/39,y/9)+.15*noise(x/8,y/5)-.83)*2.1)*
        sat((v-.08)*5)*sat((1.06-v)*1.7);
      for(let i=0;i<3;i++){
        let c=(1-k)*horizon[i]+k*sky[i];
        c+=(night?[32,8,5]:[32,20,9])[i]*bright*(1-k);
        c=c*(1-veil*.51)+veil*.51*(night?[170,118,132]:[255,246,231])[i];
        if(v<far)c=c*.57+mountains[i]*.43;
        if(v<ridge)c=c*.17+mountains[i]*.83;
        if(v<.009){
          const water=(night?[98,94,128]:[179,197,202])[i];
          const blend=sat((.009-v)*80);
          c=c*(1-blend)+water*blend;
        }
        data[(x+y*w)*4+i]=Math.min(255,c);
      }
      data[(x+y*w)*4+3]=255;
    }
  }
  const map=new T.DataTexture(data,w,h);
  map.colorSpace=T.SRGBColorSpace;
  map.mapping=T.EquirectangularReflectionMapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

const waterVS=`
  uniform mat4 reflectionVP;
  varying vec4 projected;
  varying vec3 worldP;
  void main() {
    vec4 p=modelMatrix*vec4(position,1.);
    worldP=p.xyz;
    projected=reflectionVP*p;
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
const waterFS=`
  uniform sampler2D mirror;
  uniform vec3 waterTint;
  uniform vec3 horizonTint;
  varying vec4 projected;
  varying vec3 worldP;
  float hash(vec2 p){
    vec3 a=fract(p.xyx*vec3(0.1031,0.1030,0.0973));
    a+=dot(a,a.yzx+33.33);
    return fract((a.x+a.y)*a.z);
  }
  float noise(vec2 p){
    vec2 i=floor(p),u=fract(p);
    u=u*u*(3.-2.*u);
    return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);
  }
  void main(){
    vec2 p=worldP.xz;
    vec3 ray=normalize(cameraPosition-worldP);
    float fade=exp(-length(cameraPosition-worldP)*.00062);
    vec2 uv=projected.xy/projected.w*.5+.5;
    float a=noise(p*vec2(.42,3.4))-.5;
    float b=noise(p*vec2(.09,.64)+a*.44)-.5;
    vec2 wobble=vec2(a*.008,b*.036+a*.022)*fade;
    vec3 reflected=texture2D(mirror,clamp(uv+wobble,.003,.997)).rgb;
    float fresnel=.29+.63*pow(1.-max(0.,ray.y+.16*b),4.);
    vec3 col=mix(waterTint*(1.+a*.31+b*.36),reflected,fresnel);
    col+=vec3(.64,.54,.42)*smoothstep(.73,.96,a+b)*.85;
    gl_FragColor=vec4(mix(horizonTint,col,fade),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function makeStage(renderer,scene){
  const light=new T.DirectionalLight();
  light.position.set(-199,277,181);
  light.castShadow=true;
  light.shadow.mapSize.set(2048,2048);
  Object.assign(light.shadow.camera,{near:10,far:810,left:-211,right:211,bottom:-182,top:256});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.normalBias=.16;
  light.shadow.bias=-.00019;
  light.shadow.radius=2.1;
  const fill=new T.HemisphereLight(0xcbe2ff,0xd1bda5,1.4);
  scene.add(light,fill);
  const maps=[panorama(false),panorama(true)];
  const target=new T.WebGLRenderTarget(960,540,{type:T.HalfFloatType});
  const mirrorCamera=new T.PerspectiveCamera();
  const uniforms={
    reflectionVP:{value:new T.Matrix4()},mirror:{value:target.texture},
    waterTint:{value:new T.Color()},horizonTint:{value:new T.Color()}
  };
  const sea=new T.Mesh(new T.PlaneGeometry(20000,20000),new T.ShaderMaterial({
    vertexShader:waterVS,fragmentShader:waterFS, uniforms
  }));
  sea.rotation.x=-Math.PI/2;
  sea.position.y=-1.25;
  scene.add(sea);
  function setNight(n){
    scene.background=scene.environment=maps[Number(n)];
    scene.environmentIntensity=n?.6:.87;
    scene.backgroundIntensity=n?.67:1;
    scene.fog=new T.FogExp2(n?0x827998:0xc7d7da,n?.00071:.00057);
    uniforms.waterTint.value.set(n?0x142939:0x265e72);
    uniforms.horizonTint.value.set(n?0x524f6a:0xb3c5ca);
    light.color.set(n?0xffa26c:0xffdba7);
    light.intensity=n?.81:3.05;
    fill.color.set(n?0x7392cb:0xc4dfff);
    fill.groundColor.set(n?0x706079:0xd4bf9f);
    fill.intensity=n?.79:1.29;
    renderer.toneMappingExposure=n?1.02:1.04;
  }
  function render(camera,aim){
    mirrorCamera.copy(camera);
    mirrorCamera.position.y=2*sea.position.y-camera.position.y;
    mirrorCamera.up.set(0,-1,0);
    mirrorCamera.lookAt(aim.x,2*sea.position.y-aim.y,aim.z);
    mirrorCamera.updateMatrixWorld();
    uniforms.reflectionVP.value.multiplyMatrices(mirrorCamera.projectionMatrix,mirrorCamera.matrixWorldInverse);
    sea.visible=false;
    renderer.setRenderTarget(target);
    renderer.render(scene,mirrorCamera);
    renderer.setRenderTarget(null);
    sea.visible=true;
    renderer.render(scene,camera);
  }
  return {render,setNight,dispose(){
    for(const map of maps)map.dispose();
    sea.geometry.dispose(); sea.material.dispose(); target.dispose(); light.shadow.dispose();
  }};
}

