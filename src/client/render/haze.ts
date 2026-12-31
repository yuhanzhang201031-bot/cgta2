// Exhaust heat shimmer. A clear sleeve behind each nozzle bends what is seen through it by sampling a copy of the
// frame drawn so far at rippled offsets. This replaced three.js transmission (a MeshPhysicalMaterial), which drew every
// opaque object a second time each frame into its own refraction target while a haze was on screen: 482 of the
// 1,446 draw calls per frame in an F-16 in afterburner on High. The copy is one framebuffer blit.
import * as THREE from 'three';
import { M } from './kit';

/** Tileable normal map of soft random ripples, used to bend the background seen through the exhaust heat. */
function hazeNormals() {
  const N = 64, h = new Float32Array(N * N);
  // a few octaves of smooth value noise (wrapping), so the ripples tile seamlessly along the plume
  const rnd = (i: number, j: number, s: number) => { const x = Math.sin(((i % s) + s) % s * 127.1 + (((j % s) + s) % s) * 311.7 + s * 17.3) * 43758.5453; return x - Math.floor(x); };
  for (const [s, a] of [[4, 1], [8, 0.5], [16, 0.25]] as const) for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const fx = (x / N) * s, fy = (y / N) * s, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
    const sm = (t: number) => t * t * (3 - 2 * t);
    const top = rnd(i, j, s) + (rnd(i + 1, j, s) - rnd(i, j, s)) * sm(u), bot = rnd(i, j + 1, s) + (rnd(i + 1, j + 1, s) - rnd(i, j + 1, s)) * sm(u);
    h[y * N + x] += a * (top + (bot - top) * sm(v));
  }
  const d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = h[y * N + ((x + 1) % N)] - h[y * N + ((x + N - 1) % N)], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
    const n = new THREE.Vector3(-dx * 3, -dy * 3, 1).normalize(), k = (y * N + x) * 4;
    d[k] = (n.x * 0.5 + 0.5) * 255; d[k + 1] = (n.y * 0.5 + 0.5) * 255; d[k + 2] = (n.z * 0.5 + 0.5) * 255; d[k + 3] = 255;
  }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping;
  // smooth, mipmapped sampling: nearest texels made the ripples blocky and shimmer at range
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const VS = `varying vec2 vUv; varying vec2 vScale;
void main() {
  vUv = uv;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  // how far one metre at this depth reaches across the screen, as a fraction of its width and height
  vScale = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * 0.5 / max(-mv.z, 1.0);
}`;
const FS = `uniform sampler2D tScene, tNormal, tFade; uniform vec2 uSize; uniform vec4 uRipple; uniform float uStrength, uOn;
varying vec2 vUv; varying vec2 vScale;
void main() {
  // strongest at the nozzle (v = 0), gone at the far end
  float a = texture2D(tFade, vec2(0.5, vUv.y)).g * uOn;
  if (a < 0.004) discard;
  // two ripple layers of different size and speed, each shifting its own sample: their average wavers and softens
  // the view a little, as hot air does
  vec2 n1 = texture2D(tNormal, vUv * uRipple.xy + uRipple.zw).xy * 2.0 - 1.0;
  vec2 n2 = texture2D(tNormal, vUv * uRipple.xy * 1.7 + uRipple.zw * 1.3 + 0.37).xy * 2.0 - 1.0;
  vec2 p = gl_FragCoord.xy / uSize, k = uStrength * vScale;
  // the frame is copied already tone-mapped and encoded, so its colour goes out unchanged
  gl_FragColor = vec4(0.5 * (texture2D(tScene, p + n1 * k).rgb + texture2D(tScene, p + n2 * k * 0.7).rgb), a);
}`;

/** Heat-haze material: one per aircraft (see hazeInstance), sharing the ripple and fade textures. `uRipple` is the
 *  ripple texture's repeat (xy) and scroll (zw); `uStrength` the largest sideways shift in metres. */
function make(tNormal: THREE.Texture, tFade: THREE.Texture) {
  const m = new THREE.ShaderMaterial({
    uniforms: { tScene: { value: null }, tNormal: { value: tNormal }, tFade: { value: tFade }, uSize: { value: new THREE.Vector2(1, 1) },
      uRipple: { value: new THREE.Vector4(2, 3, 0, 0) }, uStrength: { value: 0.25 }, uOn: { value: 0 } },
    // both sides in one draw: the order of the two layers makes no visible difference to a ripple
    vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  });
  m.userData.haze = true;
  return m;
}

/** The shared haze material the aircraft prototypes are built with. Shown only on High effects and up close, and kept
 *  out of the water reflection (render layer 2). */
export function hazeMaterial() {
  return M('air:haze', () => {
    const fade = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255, 200, 200, 200, 255, 110, 110, 110, 255, 40, 40, 40, 255, 0, 0, 0, 255]), 1, 5);
    fade.needsUpdate = true; fade.magFilter = THREE.LinearFilter;
    return make(hazeNormals(), fade);
  }) as THREE.ShaderMaterial;
}

/** An aircraft's own haze material (its ripples stream at its own exhaust rate), sharing the prototype's textures. */
export function hazeInstance(proto: THREE.ShaderMaterial) {
  return make(proto.uniforms.tNormal.value, proto.uniforms.tFade.value);
}

/**
 * The copy of the frame the hazes sample. It is taken just before a haze is drawn, and taken again only when
 * something else has been drawn since (the sleeves of one aircraft are usually drawn back to back and share one
 * copy). Drawing into anything other than the screen (the warm-up's reflection form, for instance) shows no haze.
 * Set as the haze mesh's onBeforeRender and onAfterRender.
 */
const screen = { tex: null as THREE.FramebufferTexture | null, frame: -1, calls: -1, size: new THREE.Vector2() };
export function hazeBeforeRender(r: THREE.WebGLRenderer, _s: THREE.Scene, _c: THREE.Camera, _g: THREE.BufferGeometry, mat: THREE.Material) {
  const u = (mat as THREE.ShaderMaterial).uniforms;
  (mat as THREE.ShaderMaterial).uniformsNeedUpdate = true;
  if (r.getRenderTarget() !== null) { u.uOn.value = 0; return; }
  const info = r.info.render;
  if (info.frame !== screen.frame || info.calls !== screen.calls) {
    r.getDrawingBufferSize(screen.size);
    const w = Math.max(1, Math.floor(screen.size.x)), h = Math.max(1, Math.floor(screen.size.y));
    if (!screen.tex || screen.tex.image.width !== w || screen.tex.image.height !== h) {
      screen.tex?.dispose();
      screen.tex = new THREE.FramebufferTexture(w, h);
      screen.tex.minFilter = screen.tex.magFilter = THREE.LinearFilter;
    }
    r.copyFramebufferToTexture(screen.tex);
    screen.frame = info.frame;
  }
  u.uOn.value = 1; u.tScene.value = screen.tex; u.uSize.value.set(screen.tex!.image.width, screen.tex!.image.height);
}

export function hazeAfterRender(r: THREE.WebGLRenderer) {
  // a haze drawn straight after this one can use the same copy
  screen.calls = r.info.render.calls;
}

/** Frees the frame copy (at the end of a battle). */
export function disposeHazeScreen() {
  screen.tex?.dispose(); screen.tex = null; screen.frame = screen.calls = -1;
}

// Atmospheric perspective for the original four maps. Called from their
// sea and terrain materials only, after tone mapping and colour conversion.
export function coastalFog(distance: string, altitude: string) {
  return /* glsl */ `
    #if defined(USE_FOG) && defined(FOG_EXP2)
      {
        // Use radial distance so a stationary ridge keeps its contrast
        // when the view pans across it. Higher paths have less mist.
        float path = ${distance};
        float lowAir = 1.0 / (1.0 + 0.00033 * (max(cameraPosition.y, 0.0) + max(${altitude}, 0.0)));
        float optical = fogDensity * path * mix(0.78, 1.0, lowAir);
        float veil = 0.58 * lowAir * smoothstep(150.0, 2600.0, path);
        float transmission = exp(-optical * (optical + veil));
        transmission *= 1.0 - smoothstep(17000.0, 34000.0, path);
        gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, transmission);
      }
    #else
      #include <fog_fragment>
    #endif
  `;
}
