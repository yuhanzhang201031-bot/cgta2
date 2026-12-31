import {strict as assert} from 'node:assert';
import {Vector3} from 'three';
import {Sky} from 'three/examples/jsm/objects/Sky.js';
import {anchorCloudDeck, CLOUD_DECK_METRES, CLOUD_FADE_BELOW, CLOUD_FADE_ZERO, CLOUD_PATH_FAR, CLOUD_PATH_NEAR, CLOUD_WIND} from '../src/client/render/cloudDeck';

const raw=new Sky().material.fragmentShader;
for(const low of [false,true]){
  const material=new Sky().material;
  // Install the same night-branch splice, without a WebGL/DOM dependency.
  material.fragmentShader=raw.replace('gl_FragColor = vec4( texColor, 1.0 );',`
    if ( direction.y > 0.0 && cloudCoverage > 0.0 ) {
      float el = mix( 1.0, 0.1, cloudElevation );
      vec2 cuv = direction.xz / ( direction.y * el ) * cloudScale + time * cloudSpeed;
      float cn = clamp( fbm( cuv * 1000.0, time * cloudSpeed * 300.0 ) * 0.7 + 0.5, 0.0, 1.0 );
      float th = 1.0 - clamp( cloudCoverage + noise( cuv * 300.0 ) * 0.37 * 0.6, 0.0, 1.0 );
      float cm = smoothstep( th, th + 0.3, cn ) * smoothstep( 0.0, 0.03 + 0.06 * cloudElevation, direction.y );
    }
    gl_FragColor = vec4( texColor, 1.0 );`);
  anchorCloudDeck(material, low);
  const f=material.fragmentShader;
  assert.match(f,/fixedCloudUV = \(cloudOrigin \+ direction\.xz \* cloudPath\)/);
  assert.match(f,/vec2 cloudUV = fixedCloudUV;/);
  assert.match(f,/vec2 cuv = fixedCloudUV;/);
  assert.doesNotMatch(f,/direction\.xz \/ \( direction\.y \* (elevation|el) \)/);
  assert(f.indexOf('dFdx(cloudCells)')<f.indexOf('&& deckVisibility > .001'),'derivatives must run before a diverging branch');
  assert.equal((f.match(/&& deckVisibility > \.001/g)??[]).length,2);
  assert.match(f,/if \(support <= \.001\) break;/);
  assert(f.includes(low?'.28,.72':'.38,.88'));
}
// Only the daylight medium/high dome receives the broad-lobe relief.
for (const low of [false,true]) for (const day of [false,true]) {
  const mat=new Sky().material; anchorCloudDeck(mat,low,day);
  const shader=mat.fragmentShader, relief=!low&&day;
  assert.equal(shader.includes('float broadCloudNoise('),relief);
  assert.equal(shader.includes('.44*broadCloudFlank'),relief);
  if(relief){
    const fn=shader.slice(shader.indexOf('float broadCloudNoise('),shader.indexOf('float fbm('));
    assert.equal((fn.match(/gradient\(/g)??[]).length,4,'retain the original four corner hashes');
    assert.match(shader,/i==0 \? broadCloudNoise\(p\) : noise\(p\)/);
  }
}
// Independent geometric check of the optical plane and monotonic fades. The
// actual GLSL shader is additionally rendered through a GLES3 fixture.
const smooth=(a:number,b:number,x:number)=>{const u=Math.max(0,Math.min(1,(x-a)/(b-a)));return u*u*(3-2*u);};
const pathFor=(c:Vector3,d:Vector3)=>Math.max(CLOUD_DECK_METRES-c.y,0)/Math.max(d.y,.024);
const footprint=(c:Vector3,d:Vector3,t:number)=>new Vector3(
  c.x+d.x*pathFor(c,d)-CLOUD_WIND[0]*t,
  CLOUD_DECK_METRES,
  c.z+d.z*pathFor(c,d)-CLOUD_WIND[1]*t
);
const fade=(gap:number,ray:number)=>(1-smooth(CLOUD_PATH_NEAR,CLOUD_PATH_FAR,ray))*smooth(CLOUD_FADE_ZERO,CLOUD_FADE_BELOW,gap);
let n=0,motion=0;
for(let x=-10800;x<=10800;x+=900)for(let z=-8400;z<=8400;z+=1200){
  const c=new Vector3(x*.35,1000,z*.26);
  const k=new Vector3(c.x+4700, 1900,c.z);
  const w=new Vector3(x,CLOUD_DECK_METRES,z);
  assert(footprint(c,w.clone().sub(c).normalize(),28.3).distanceTo(footprint(k,w.clone().sub(k).normalize(),28.3))<1e-8,
    'a stationary cloud point cannot be eye-relative');
  const d=new Vector3(-.2,.4,-.8).normalize();
  const a=footprint(c,d,28.3),w1=footprint(c.clone().add(new Vector3(4700,0,0)),d,28.3);
  assert(Math.abs(w1.x-a.x-4700)<1e-8 && Math.abs(w1.z-a.z)<1e-8,'lateral view must sample new cloud cells');
  const w2=footprint(c,d,29.3);
  assert(Math.abs(w2.x-a.x+CLOUD_WIND[0])<1e-8 && Math.abs(w2.z-a.z+CLOUD_WIND[1])<1e-8);
  motion=w1.x-a.x;n++;
}
let prev=1;
for(let d=CLOUD_PATH_NEAR;d<CLOUD_PATH_FAR;d+=150){const f=fade(1450,d);assert(f<=prev);prev=f;}
assert.equal(fade(180,11200),0);
assert.equal(fade(-50,11200),0);
assert.equal(fade(1450,CLOUD_PATH_FAR),0);
assert.equal(fade(1450,10900),1);
prev=1;
for(let gap=CLOUD_FADE_BELOW;gap>=CLOUD_FADE_ZERO;gap-=2){
  const f=fade(gap,11200);assert(f<=prev);prev=f;
}
console.log({shaderVariants:2,anchoredPoints:n,frozenLateralShiftMetres:+motion.toFixed(1),grazingAndAltitudeFades:'monotonic',skydomeNoNewMesh:true});
