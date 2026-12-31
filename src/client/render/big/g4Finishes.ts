import * as THREE from 'three';
import { Finish } from './g4Fabric';
import t_alloy_color from './g4assets/alloy-color.webp';
import t_alloy_normal from './g4assets/alloy-normal.webp';
import t_alloy_rough from './g4assets/alloy-rough.webp';
import t_clouds from './g4assets/clouds.webp';
import t_concrete_color from './g4assets/concrete-color.webp';
import t_concrete_normal from './g4assets/concrete-normal.webp';
import t_concrete_rough from './g4assets/concrete-rough.webp';
import t_paving_color from './g4assets/paving-color.webp';
import t_paving_normal from './g4assets/paving-normal.webp';
import t_paving_rough from './g4assets/paving-rough.webp';
import t_reflection from './g4assets/reflection.webp';
import t_stone_color from './g4assets/stone-color.webp';
import t_stone_normal from './g4assets/stone-normal.webp';
import t_stone_rough from './g4assets/stone-rough.webp';

const files: Record<string,string> = {'alloy-color': t_alloy_color, 'alloy-normal': t_alloy_normal, 'alloy-rough': t_alloy_rough, 'clouds': t_clouds, 'concrete-color': t_concrete_color, 'concrete-normal': t_concrete_normal, 'concrete-rough': t_concrete_rough, 'paving-color': t_paving_color, 'paving-normal': t_paving_normal, 'paving-rough': t_paving_rough, 'reflection': t_reflection, 'stone-color': t_stone_color, 'stone-normal': t_stone_normal, 'stone-rough': t_stone_rough};

// The window plane is behind the geometric jambs. Each bay looks into a
// short virtual room. The index stays fixed while the camera moves.
const rooms = /* glsl */ `
varying vec2 g4UV;
varying vec2 g4ID;
uniform sampler2D g4Town;
uniform sampler2D g4Sky;
uniform float g4Dark;
float hashOffice(vec2 p) {
  vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
vec2 panoUV(vec3 r) {
  return vec2(atan(r.z,r.x)*.159154943+.5,asin(clamp(r.y,-1.,1.))*.318309886+.5);
}
vec3 officeView(vec3 eye,vec3 normalW,vec3 tint) {
  vec2 bay=floor(g4UV), uv=fract(g4UV);
  float seed=floor(g4ID.x+.5);
  vec2 suite=vec2(floor((bay.x+mod(bay.y,2.))/3.),bay.y)+seed;
  float lease=hashOffice(suite), shade=hashOffice(bay+seed*1.173);
  float tintMix=hashOffice(suite+1.19);
  float occupied=step(.69,lease)*step(.09,shade);
  float foyer=step(.5,g4ID.y);
  occupied=max(occupied,foyer*.84);
  vec3 ray=reflect(-eye,normalW);
  ray.y+=.005*(shade-.5)+.003*sin(uv.y*3.14159);
  ray=normalize(ray);
  vec3 streets=texture2D(g4Town,panoUV(ray)).rgb;
  vec3 sky=texture2D(g4Sky,panoUV(ray)).rgb;
  vec3 reflected=mix(streets,sky,smoothstep(.19,.68,ray.y));
  float fresnel=pow(1.-abs(dot(eye,normalW)),3.);
  vec3 tangent=normalize(cross(vec3(0.,1.,0.),normalW));
  vec3 d=vec3(-dot(eye,tangent)*1.55,-eye.y,max(.001,dot(eye,normalW))*.81);
  vec3 p=vec3(uv,.001);
  vec3 thit=(step(vec3(0.),d)-p)/(d+vec3(.00001));
  float depth=min(thit.x,min(thit.y,thit.z));
  vec3 room=clamp(p+d*depth,0.,1.);
  float ceiling=step(.999,room.y);
  float floorHit=1.-step(.001,room.y);
  float back=step(.999,room.z);
  float side=1.-max(back,max(ceiling,floorHit));
  float strip=ceiling*step(.34,room.x)*step(room.x,.68)*step(.48,fract(room.z*2.6));
  vec2 furnishing=uv+d.xy*.45/d.z;
  float inside=step(0.,min(furnishing.x,furnishing.y))*step(max(furnishing.x,furnishing.y),1.);
  float line=abs(furnishing.y-.274);
  float desk=(1.-smoothstep(.011,.017,line))*inside;
  vec2 monitor=abs(furnishing-vec2(.48+.19*(shade-.5),.424));
  float display=step(monitor.x,.158)*step(monitor.y,.099)+step(monitor.x,.018)*step(monitor.y,.148);
  float legs=step(furnishing.y,.267)*step(.43,abs(furnishing.x-.5))*inside;
  float mullion=step(.975,fract(room.x*2.+.34))*back;
  float soffit=step(.927,room.y)*back;
  float counter=step(furnishing.y,.31)*inside;
  float plant=step(.4,shade)*(1.-smoothstep(.035,.18,length((furnishing-vec2(.3,.44))*vec2(1.,.73))));
  float furniture=mix(min(1.,desk+display+legs),max(counter,plant),foyer);
  float shelving=step(.87,fract(room.x*4.+lease))*back;
  float blinds=(1.-foyer)*step(.54,shade)*step(uv.y,1.)*step(1.-.66*(shade-.48)*1.9,uv.y);
  float blindsLight=.53+.045*cos(uv.y*102.)*(1.-smoothstep(.009,.03,fwidth(g4UV.y)));
  float interior=(.27+ceiling*.29+side*.08-floorHit*.16+strip*.96-shelving*.06-mullion*.09+soffit*.19);
  interior=mix(interior*(1.-.78*furniture),blindsLight,blinds);
  interior*=.62+.38*smoothstep(.0,.42,uv.y);
  vec3 lamp=mix(vec3(1.,.57,.245),vec3(.67,.84,1.),smoothstep(.45,.94,tintMix));
  reflected=mix(reflected,vec3(.088,.21,.31),.225+foyer*.24);
  vec3 dayGlass=reflected*tint*(.83+.29*lease+fresnel*.7)*(1.-.29*furniture)+interior*(.12+.11*blinds+.13*foyer)*vec3(.94,.91,.8);
  vec3 evening=reflected*vec3(.019,.042,.089)+mix(lamp,vec3(1.,.74,.42),foyer)*interior*occupied*(.53+lease*.93);
  vec3 pane=mix(dayGlass,evening,g4Dark);
  vec2 edge=min(uv,1.-uv);
  float joint=smoothstep(.009,.022,edge.x)*smoothstep(.012,.022,edge.y);
  float airgap=smoothstep(.016,.086,edge.x)*smoothstep(.017,.103,edge.y);
  float floorBand=smoothstep(.108,.124,uv.y)*smoothstep(.047,.059,1.-uv.y);
  float transom=1.-smoothstep(.002,.013,abs(uv.y-.795));
  pane=mix(reflected*tint*mix(.41,.047,g4Dark),pane,mix(floorBand,1.,foyer));
  pane*=.74+.26*airgap;
  pane*=1.-.48*transom;
  return mix(vec3(.012,.017,.021),pane,joint);
}`;

export class G4Finishes {
  readonly materials: Record<Finish,THREE.Material>;
  readonly textures: THREE.Texture[]=[];
  readonly ready:Promise<void>;
  /** low: colour maps only, for phones and small graphics memory */
  constructor(night:boolean, low=false) {
    const loader=new THREE.TextureLoader(), tasks:Promise<void>[]=[];
    const load=(file:string,srgb=false,repeat=true)=>{
      let done!:()=>void, fail!:(reason:unknown)=>void;
      tasks.push(new Promise<void>((ok,bad)=>{ done=ok; fail=bad; }));
      const texture=loader.load(files[file],done,undefined,fail);
      texture.name=file;
      if(srgb)texture.colorSpace=THREE.SRGBColorSpace;
      texture.wrapS=THREE.RepeatWrapping;
      if(repeat)texture.wrapT=THREE.RepeatWrapping;
      texture.anisotropy=4;
      this.textures.push(texture);
      return texture;
    };
    const solid=(name:Finish,metalness:number,power:number,roughness:number)=>{
      const material=new THREE.MeshStandardMaterial({
        name:'G4 '+name, vertexColors:true,
        map:load(name+'-color',true),
        ...(low?{}:{normalMap:load(name+'-normal'),normalScale:new THREE.Vector2(power,power),roughnessMap:load(name+'-rough')}),
        roughness,metalness
      });
      return material;
    };
    const urban=load('reflection',true,false), cloud=load('clouds',true,false);
    const pane=new THREE.MeshStandardMaterial({name:'G4 glass',vertexColors:true,roughness:.17,metalness:.37});
    pane.onBeforeCompile=shader=>{
      shader.uniforms.g4Town={value:urban};
      shader.uniforms.g4Sky={value:cloud};
      shader.uniforms.g4Dark={value:night?1:0};
      shader.vertexShader='attribute vec2 g4Bay; varying vec2 g4UV; varying vec2 g4ID;\n'+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n g4UV=uv; g4ID=g4Bay;');
      shader.fragmentShader=rooms+'\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 nWorld=inverseTransformDirection(normal,viewMatrix);
        vec3 toEye=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
        outgoingLight=officeView(toEye,nWorld,diffuseColor.rgb)+outgoingLight*.086;
        #include <opaque_fragment>`);
    };
    pane.customProgramCacheKey=()=>'G4 windows 1';
    this.materials={
      concrete:solid('concrete',.025,.66,.96),
      stone:solid('stone',.08,.44,.8),
      paving:solid('paving',0,.75,1),
      alloy:solid('alloy',.42,.071,.68),
      pane,
      lamp:new THREE.MeshBasicMaterial({name:'G4 lamp',vertexColors:true,color:night?0xffffff:0xb2b1a8})
    };
    this.ready=Promise.all(tasks).then(()=>undefined);
  }
  dispose() {
    this.textures.forEach(t=>t.dispose());
    Object.values(this.materials).forEach(m=>m.dispose());
  }
}
