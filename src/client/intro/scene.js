import * as T from 'three';
import { modelURL, skyURL } from './assets.js';
import { unpackJet, makePaint, makeStencil } from './airframe.js';

const smooth = (a, b, x) => T.MathUtils.smoothstep(x, a, b);
const quadVertex = `
varying vec2 screen;
void main(){
  screen=uv;
  gl_Position=vec4(position.xy,1.,1.);
}`;

// Shift azimuth and bank the horizon as the tracking camera climbs.
const skyFragment = `
uniform sampler2D sky;
uniform vec4 frame;
uniform vec2 flight;
uniform float clock;
varying vec2 screen;
void main(){
  vec2 uv=screen-frame.zw;
  uv.x*=frame.x;
  uv=mat2(cos(frame.y),-sin(frame.y),sin(frame.y),cos(frame.y))*uv;
  vec2 q=uv*vec2(.5,1.)*flight.x;
  float depth=smoothstep(.03,.55,-q.y);
  vec2 sampleUV=q+vec2(.326+flight.y+.0035*sin(clock*.21),.537);
  sampleUV.x-=depth*depth*(.03*sin(clock*.17)+.1*flight.y);
  vec3 c=texture2D(sky,sampleUV).rgb;
  // Cool down the shadow side. Keep the sun and the edges of clouds warm.
  float lum=dot(c,vec3(.23,.56,.21));
  float cool=1.-smoothstep(.34,.95,lum);
  c=mix(c,vec3(.10,.39,.61)*lum*1.37,cool*.66);
  c=(c-vec3(.465))*1.22+vec3(.45,.46,.485);
  vec2 ray=q*vec2(2.,1.)+vec2(flight.y*2.,0.);
  float glow=exp(-4.9*length(ray));
  c+=vec3(1.,.69,.28)*glow*.28;
  c+=vec3(1.,.63,.28)*exp(-abs(ray.y)*120.-abs(ray.x)*5.)*.16;
  gl_FragColor=vec4(c,1.);
}`;

// Ribbon geometry follows each wing in model space. Increasing the width with
// distance approximates diffusion into cold air without a particle simulator.
function contrails(distant) {
  const steps = 44,
    pts = [],
    uv = [],
    indices = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i <= steps; i++) {
      const t = i / steps,
        dz = t * (distant ? 155 : 65),
        k = pts.length / 3;
      for (const edge of [-1, 1]) {
        pts.push(side * (4.94 + t * 0.9), -0.053 + t * t * (distant ? 18 : 10), 3.95 + dz);
        uv.push(t, edge);
      }
      if (i < steps) indices.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pts, 3));
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  g.setIndex(indices);
  const m = new T.ShaderMaterial({
    uniforms: { wide: { value: distant ? 2.4 : 1.36 }, amount: { value: distant ? 0.86 : 0.51 } },
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float wide;
      varying vec2 local;
      void main(){
        local=uv;
        vec4 p=modelViewMatrix*vec4(position,1.);
        float width=(.046+uv.x*wide)*length(modelViewMatrix[0].xyz);
        p.y+=uv.y*width;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform float amount;
      varying vec2 local;
      void main(){
        float f=1.-local.x;
        float a=(1.-smoothstep(.0,1.,abs(local.y)))*f*f*amount;
        gl_FragColor=vec4(1.,.968,.9,a);
      }`,
  });
  return new T.Mesh(g, m);
}

function glint() {
  const g = new T.PlaneGeometry(2, 2);
  const m = new T.ShaderMaterial({
    uniforms: { strength: { value: 0 } },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending: T.AdditiveBlending,
    vertexShader: `varying vec2 v;
    void main(){
      v=position.xy;
      vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      p.xy+=position.xy*length(modelViewMatrix[0].xyz)*vec2(3.4,1.);
      gl_Position=projectionMatrix*p;
    }`,
    fragmentShader: `varying vec2 v;uniform float strength;
    void main(){
      float r=length(v*vec2(3.4,1.));
      float f=exp(-r*5.)+exp(-abs(v.y)*80.-abs(v.x)*4.)*.63;
      gl_FragColor=vec4(1.,.76,.44,f*strength);
    }`,
  });
  const spark = new T.Mesh(g, m);
  spark.position.set(-0.24, 1.04, -1.93);
  spark.renderOrder = 9;
  return spark;
}

function buildScene(renderer, sky, geometry) {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(34, 1, 0.1, 700);
  const backdrop = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        sky: { value: sky },
        frame: { value: new T.Vector4() },
        flight: { value: new T.Vector2() },
        clock: { value: 0 },
      },
      vertexShader: quadVertex,
      fragmentShader: skyFragment,
      depthWrite: false,
      depthTest: false,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -2;
  scene.add(backdrop);
  const stencil = makeStencil();
  const group = [0, 0.24, 0.34].map((mist, i) => {
    const rig = new T.Group();
    const body = new T.Mesh(geometry, makePaint(sky, stencil, mist));
    body.add(contrails(i > 0));
    rig.add(body);
    scene.add(rig);
    return { rig, body };
  });
  const spark = glint();
  group[0].body.add(spark);
  let width = 0,
    height = 0;
  const hh = 2 * Math.tan((camera.fov * Math.PI) / 360);
  function place(i, x, y, depth, span, heading, tilt, roll) {
    const { rig, body } = group[i];
    const w = depth * hh * camera.aspect;
    rig.position.set((x - 0.5) * w, (0.5 - y) * depth * hh, -depth);
    rig.scale.setScalar((w * span) / 13.3);
    rig.rotation.set(0, heading, tilt, 'ZYX');
    body.rotation.z = roll;
  }
  function draw(w, h, time, px = 0, py = 0, exit = 0) {
    if (width !== w || height !== h) {
      width = w;
      height = h;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      const ratio = Math.min(1.75, window.devicePixelRatio || 1, Math.sqrt(2600000 / (w * h)));
      renderer.setSize(
        Math.max(1, Math.round(w * ratio)),
        Math.max(1, Math.round(h * ratio)),
        false,
      );
    }
    const a = camera.aspect;
    const portrait = a <= 1.12 ? 1 : 0;
    const square = portrait * smooth(0.56, 1.11, a);
    const early = 1 - smooth(0, 4.75, time);
    const dive = Math.sin(smooth(0.45, 5.25, time) * Math.PI);
    const arc = 1 - smooth(0.2, 5.9, time);
    const fly = smooth(0, 1, exit);
    const pulse = 0.008 * Math.sin(time * 1.12);
    const bank = 0.08 + 0.18 * arc - 0.19 * dive + 0.014 * Math.sin(time * 0.45) + px * 0.017;
    const { frame, flight, clock } = backdrop.material.uniforms;
    frame.value.set(
      a,
      bank,
      0.544 + 0.04 * portrait + px * 0.012,
      0.45 + 0.073 * portrait + py * 0.018 - 0.105 * early,
    );
    flight.value.set(Math.min(0.866, 1.63 / a) * (0.94 + 0.07 * early), 0.092 * arc - 0.028 * fly);
    clock.value = time;
    const span = T.MathUtils.lerp(0.582, 0.86 - 0.175 * square, portrait) * Math.min(1, 2.16 / a);
    const size =
      span *
      (1 - 0.83 * early + 0.19 * dive * (1 - 0.74 * portrait) + 0.012 * Math.sin(time * 0.71)) *
      (1 + fly * 0.75);
    const x =
      0.679 -
      0.162 * portrait +
      early * 0.12 -
      dive * 0.046 +
      0.009 * Math.sin(time * 0.74) +
      px * 0.016 -
      fly * 1.14;
    const y =
      0.467 +
      0.066 * portrait +
      early * 0.042 -
      dive * (0.087 - 0.082 * portrait) +
      pulse +
      py * 0.014 -
      fly * 0.26;
    const yaw =
      2.375 +
      0.405 * arc -
      0.37 * dive * (1 - 0.69 * portrait) +
      0.038 * Math.sin(time * 0.65) +
      px * 0.085;
    const tilt =
      0.248 -
      0.14 * portrait -
      0.43 * early +
      0.215 * dive * (1 - 0.88 * portrait) +
      0.025 * Math.cos(time * 0.63) -
      0.55 * fly;
    const roll =
      0.835 +
      0.045 * portrait +
      0.23 * arc -
      0.56 * dive * (1 - 0.67 * portrait) +
      0.045 * Math.sin(0.98 * time) +
      0.06 * py +
      0.41 * fly;
    place(0, x, y, 32, size, yaw, tilt, roll);
    const phase = Math.max(0, 1 - Math.abs(time - 3.6) * 1.25);
    group[0].body.material.uniforms.flare.value = phase;
    group[0].body.material.uniforms.mist.value = 0.26 * early;
    spark.material.uniforms.strength.value =
      0.13 + phase + 0.21 * Math.pow(0.5 + 0.5 * Math.sin(time * 1.38), 9);
    place(
      1,
      0.438 -
        0.204 * portrait +
        arc * (0.07 - 0.07 * portrait) -
        0.004 * Math.sin(time * 0.53) -
        0.29 * fly,
      0.206 + 0.138 * portrait - 0.023 * arc * (1 - portrait) + 0.011 * Math.cos(time * 0.78),
      115,
      0.112 + 0.018 * portrait,
      2.23 + 0.12 * arc,
      0.24 + 0.05 * Math.sin(time * 0.68),
      0.68 - 0.4 * dive,
    );
    place(
      2,
      0.284 - 0.189 * portrait + 0.07 * arc * (1 - portrait) - 0.22 * fly,
      0.279 + 0.115 * portrait - 0.02 * arc * (1 - portrait) + 0.007 * Math.cos(time * 0.59),
      164,
      0.069 + 0.022 * portrait,
      2.16 + 0.08 * arc,
      0.21 + 0.04 * Math.sin(time * 0.63),
      0.55 + 0.11 * Math.cos(time * 0.4),
    );
    renderer.render(scene, camera);
  }
  return {
    draw,
    dispose() {
      const geometries = new Set(),
        materials = new Set();
      scene.traverse((o) => {
        if (o.isMesh) {
          geometries.add(o.geometry);
          materials.add(o.material);
        }
      });
      geometries.forEach((o) => o.dispose());
      materials.forEach((o) => o.dispose());
      sky.dispose();
      stencil.dispose();
    },
  };
}

async function fetchAsset(url, signal) {
  const response = await fetch(url, { signal });
  if (!response.ok) throw Error('Intro asset HTTP ' + response.status);
  return response.blob();
}

// This renderer owns its canvas. It never changes the game's renderer or camera.
export async function prepareScene(canvas, signal) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'low-power',
  });
  if (!gl) throw Error('WebGL 2 unavailable');
  const renderer = new T.WebGLRenderer({ canvas, context: gl, antialias: true });
  let bitmap, scene;
  function dispose() {
    scene?.dispose();
    bitmap?.close();
    renderer.dispose();
    if (!gl.isContextLost()) renderer.forceContextLoss();
  }
  try {
    const [air, environment] = await Promise.all([
      fetchAsset(modelURL, signal),
      fetchAsset(skyURL, signal),
    ]);
    const data = await air.arrayBuffer();
    bitmap = await createImageBitmap(environment, {
      imageOrientation: 'flipY',
      colorSpaceConversion: 'none',
    });
    if (signal.aborted) throw signal.reason;
    const sky = new T.Texture(bitmap);
    sky.wrapS = T.RepeatWrapping;
    sky.needsUpdate = true;
    scene = buildScene(renderer, sky, unpackJet(data));
    return { draw: scene.draw, dispose };
  } catch (error) {
    dispose();
    throw error;
  }
}
