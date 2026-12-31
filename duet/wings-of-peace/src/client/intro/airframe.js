import * as T from 'three';

// Zuujis F16, CC0. 10-byte interleaved vertex, followed by a uint16 index buffer.
// Body axes: -Z nose, Y up. The last byte tags a surface for procedural paint.
export function unpackJet(buffer) {
  const data = new DataView(buffer);
  const n = data.getUint32(0, true),
    m = data.getUint32(4, true);
  if (!n || !m || buffer.byteLength !== 8 + 10 * n + 2 * m) throw Error('Invalid airframe');
  const pos = new Float32Array(n * 3),
    normals = new Float32Array(n * 3),
    id = new Uint8Array(n);
  for (let i = 0, p = 8; i < n; i++, p += 10) {
    for (let j = 0; j < 3; j++) {
      pos[3 * i + j] = data.getInt16(p + 2 * j, true) / 3500;
      normals[3 * i + j] = data.getInt8(p + 6 + j) / 127;
    }
    id[i] = data.getUint8(p + 9);
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.BufferAttribute(pos, 3));
  g.setAttribute('normal', new T.BufferAttribute(normals, 3));
  g.setAttribute('surface', new T.BufferAttribute(id, 1));
  g.setIndex(new T.BufferAttribute(new Uint16Array(buffer, 8 + 10 * n, m), 1));
  return g;
}

const vertexShader = `
attribute float surface;
varying vec3 P,N,V;
varying float part;
void main() {
  part=surface;
  P=position;
  N=normalMatrix*normal;
  vec4 p=modelViewMatrix*vec4(position,1.);
  V=-p.xyz;
  gl_Position=projectionMatrix*p;
}`;

// One draw call per jet. The material uses display-referred colours including
// the WebP reflection. No extra sRGB transfer at the output of this shader.
const fragmentShader = `
uniform sampler2D sky;
uniform sampler2D stencil;
uniform float mist;
uniform float flare;
varying vec3 P,N,V;
varying float part;
float stripe(float a,float w) {
  float px=max(.0001,fwidth(a)*.7);
  return 1.-smoothstep(w-px,w+px,abs(a));
}
float lineAt(float a,float pitch) {
  return stripe(mod(a+pitch*.5,pitch)-pitch*.5,.007);
}
float band(float x,float lo,float hi) {
  return stripe(x-.5*(lo+hi),.5*(hi-lo));
}
float label(vec2 p) {
  return texture2D(stencil,clamp(p,vec2(0.),vec2(1.))).a;
}
void main(){
  vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.), v=normalize(V);
  vec3 r=reflect(-v,n);
  float x=abs(P.x), y=P.y, z=P.z;
  vec3 ivory=vec3(.91,.935,.95), blue=vec3(.07,.145,.24);
  vec3 fire=vec3(1.,.325,.065), steel=vec3(.42,.5,.59);
  vec3 c=ivory;
  float gloss=.34, panel=0., ao=1., glass=0.;
  vec2 envUV=vec2(.28+atan(r.x,-r.z)*.15915,.5+asin(clamp(r.y,-1.,1.))*.31831);
  vec3 env=texture2D(sky,envUV).rgb;
  if(part<1.5){
    // Pearl fuselage, anti-glare paint, rescue stripe and maintenance panels.
    c=mix(ivory,steel,.15);
    if(part>.5)c=steel;
    float belt=y-.16+z*.045;
    c=mix(c,blue,band(belt,-.15,.07));
    c=mix(c,fire,stripe(belt-.128,.044));
    c=mix(c,blue,smoothstep(.28,.32,y)*(1.-smoothstep(-1.4,1.8,z)));
    if(z < -4.35) c=mix(vec3(.215,.28,.36),vec3(.57,.64,.71),smoothstep(-7.,-4.,z));
    c=mix(c,fire,band(z,-4.38,-4.24));
    c=mix(c,blue,band(z,-4.24,-4.14));
    float vents=band(z,1.88,2.52)*stripe(y-.26,.092)*lineAt(z-.28*y,.082);
    c*=1.-.85*vents;
    panel=max(lineAt(z+.28,1.08),lineAt(atan(y,x+.001),.51)*.6);
    ao-=.29*smoothstep(.7,.97,x)*(1.-smoothstep(.0,.35,abs(y)));
    if(z>6.27) { c=mix(steel,blue,.36); panel=max(panel,lineAt(atan(y,P.x),.262)); }
    if(z>-3.6 && z<.14){
      float rescue=step(abs(z+2.72),(.2-y)*.63)*band(y,-.09,.19);
      c=mix(c,fire,rescue);
      c=mix(c,ivory,rescue*stripe(z+2.72,.018));
    }
  } else if(part<3.5||part>8.5){
    c=part<2.5?steel:blue;
    if(part>2.5 && part<3.5){c=blue*.24;gloss=.05;}
    if(part>8.5 && part<9.5){
      float petals=atan(y,P.x)*3.82;
      c=mix(vec3(.14,.175,.2),vec3(.5,.53,.55),.35+.25*cos(petals*6.283));
      panel=lineAt(petals,1.);
      if(z>7.99)c=blue*.42;
    }
    if(part>9.5)c=vec3(.24,.29,.34);
  } else if(part<4.5){
    // Tinted canopy with two structural frames and a warm solar reflection.
    glass=1.-max(stripe(z+.26+y*.38,.055),stripe(z+3.52-y*.33,.03));
    c=mix(blue,vec3(.12,.235,.33),glass);
    gloss=.78;
  } else if(part<6.5){
    bool mainWing=part<5.5;
    float span=mainWing?4.98:2.79;
    float d=x/span;
    float sweep=z-x*.715;
    c=mix(ivory,blue,smoothstep(.79,.80,d));
    c=mix(c,fire,band(d,.894,1.01));
    c=mix(c,fire,band(d,.73,.764));
    c=mix(c,blue,band(d,.68,.704));
    if(mainWing) {
      c=mix(c,blue,stripe(sweep+.58,.118));
      c=mix(c,fire,stripe(sweep+.39,.05));
      float d2=length(vec2(x-2.6,z-2.3));
      c=mix(c,blue,stripe(d2,.49));
      c=mix(c,ivory,stripe(d2-.41,.019));
      c=mix(c,fire,stripe(d2,.28));
      c=mix(c,ivory,step(abs(x-2.6)*1.3+abs(z-2.3)*.88,.188));
      panel=max(panel,.7*stripe(sweep+.24,.011));
    } else c=mix(c,blue,step(.4,d)*stripe(z-.66*x-4.48,.19));
    panel=max(panel,max(lineAt(z-.12*x,.86),lineAt(x+.026,.84)));
    ao*=.68+.32*smoothstep(.65,1.79,x);
  } else if(part<7.5){
    c=blue;
    c=mix(c,fire,step(2.64,y));
    c=mix(c,ivory,stripe(y-2.52,.026));
    c=mix(c,fire,band(z-1.27*y,1.87,2.3));
    c=mix(c,ivory,stripe(z-1.27*y-2.42,.04));
    c=mix(c,ivory,label(vec2((z-4.42)/2.06,(y-1.16)/1.38)));
    panel=max(lineAt(y,.38),lineAt(z,.84));
    ao*=.62+.38*smoothstep(.41,1.36,y);
  } else {
    c=mix(steel,ivory,.58);
    c=mix(c,blue,band(z,-2.1,-1.66));
    c=mix(c,fire,band(z,-1.68,-1.56));
    panel=lineAt(z,.75);
    ao*=.74;
  }
  c*=1.-.31*panel;
  vec3 sun=normalize(vec3(-.52,.68,-.46));
  float diffuse=max(0.,dot(n,sun));
  float up=smoothstep(-.65,.95,n.y);
  float fr=pow(1.-clamp(dot(n,v),0.,1.),3.);
  float spec=max(0.,dot(r,sun));
  vec3 amber=vec3(1.,.734,.42);
  vec3 rgb=c*(mix(vec3(.30,.385,.54),vec3(.88,.94,1.08),up) + amber*diffuse*.64)*ao;
  rgb+=env*gloss*(.17+.71*fr);
  rgb=mix(rgb,env*vec3(.94,.78,.63)+vec3(.14,.068,0.),glass*(.25+.65*smoothstep(-.12,.23,r.y)));
  rgb+=amber*(pow(spec,32.)*.74+pow(spec,210.)*2.)*gloss;
  rgb+=amber*fr*(diffuse+.16)*.73;
  rgb+=vec3(1.,.75,.38)*glass*flare*(.16+pow(max(r.y,0.),10.)*.42);
  rgb=mix(rgb*(1.-mist*.51),vec3(.77,.792,.835),mist);
  gl_FragColor=vec4(rgb,1.);
}`;

export function makePaint(sky, stencil, mist) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    vertexShader,
    fragmentShader,
    uniforms: {
      sky: { value: sky },
      stencil: { value: stencil },
      mist: { value: mist },
      flare: { value: 0 },
    },
  });
}
export function makeStencil() {
  const surface = document.createElement('canvas');
  surface.width = 384;
  surface.height = 256;
  const ctx = surface.getContext('2d');
  ctx.fillStyle = 'white';
  ctx.font = 'italic 900 184px Arial,sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WP', 192, 187);
  const texture = new T.CanvasTexture(surface);
  texture.anisotropy = 4;
  return texture;
}
