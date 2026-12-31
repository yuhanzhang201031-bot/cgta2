// A stand-in WebGLRenderer that draws nothing and counts what a real one would submit each frame:
// draw calls and triangles per pass (main view, shadow map, render targets such as the water reflection),
// shader programs (first use = a compile stall in a browser), and bytes uploaded to the GPU (textures and
// vertex/instance buffers whose version changed). Frustum culling, layers and visibility follow three's rules.
import * as THREE from 'three';
export interface Pass { draws: number; tris: number; objs: number }
export interface FrameStats { main: Pass; shadow: Pass; target: Pass; newPrograms: string[]; uploadBytes: number; texUploads: number; copies: number; transparentDraws: number; instancesDrawn: number }
const blank = (): Pass => ({ draws: 0, tris: 0, objs: 0 });
export function newFrame(): FrameStats { return { main: blank(), shadow: blank(), target: blank(), newPrograms: [], uploadBytes: 0, texUploads: 0, copies: 0, transparentDraws: 0, instancesDrawn: 0 }; }

export class CensusRenderer {
  domElement: any = { style: {}, addEventListener() {}, removeEventListener() {}, width: 1280, height: 720 };
  shadowMap = { enabled: true, type: THREE.PCFShadowMap, autoUpdate: true, needsUpdate: false };
  info = { render: { frame: 0, calls: 0, triangles: 0, points: 0, lines: 0 }, memory: { geometries: 0, textures: 0 }, programs: [] as any[], autoReset: true, reset() {} };
  extensions = { has: () => false, get: () => null, init() {} };
  capabilities = { isWebGL2: true, maxTextureSize: 16384, maxAnisotropy: 16, getMaxAnisotropy: () => 16, precision: 'highp', logarithmicDepthBuffer: false, maxSamples: 4, maxVertexUniforms: 4096 };
  properties = { get: () => ({}) };
  state = { buffers: { depth: { getReversed: () => false, setTest() {}, setMask() {} }, color: { setClear() {} } }, reset() {}, setBlending() {} };
  outputColorSpace = THREE.SRGBColorSpace; toneMapping = THREE.NoToneMapping; toneMappingExposure = 1;
  autoClear = true; autoClearColor = true; autoClearDepth = true; autoClearStencil = true; sortObjects = true; localClippingEnabled = false; clippingPlanes: any[] = [];
  xr = { enabled: false, isPresenting: false, addEventListener() {}, removeEventListener() {} };
  private pr = 1; private w = 1280; private h = 720; private rt: any = null; private clear = new THREE.Color(); private clearA = 1;
  programs = new Map<string, number>(); // key -> frame first seen
  private versions = new WeakMap<object, number>();
  frame = newFrame(); frameNo = 0; trackPrograms = true;
  getContext() { return { getExtension: () => null, getParameter: () => 0, createQuery: () => ({}), beginQuery() {}, endQuery() {}, getQueryParameter: () => true, deleteQuery() {}, ANY_SAMPLES_PASSED_CONSERVATIVE: 0, QUERY_RESULT_AVAILABLE: 1, QUERY_RESULT: 2, drawingBufferWidth: this.w * this.pr, drawingBufferHeight: this.h * this.pr } as any; }
  getPixelRatio() { return this.pr; } setPixelRatio(p: number) { this.pr = p; }
  setSize(w: number, h: number) { this.w = w; this.h = h; }
  getSize(v: THREE.Vector2) { return v.set(this.w, this.h); }
  getDrawingBufferSize(v: THREE.Vector2) { return v.set(Math.floor(this.w * this.pr), Math.floor(this.h * this.pr)); }
  setViewport() {} setScissor() {} setScissorTest() {} getViewport(v: THREE.Vector4) { return v.set(0, 0, this.w, this.h); }
  getCurrentViewport(v: THREE.Vector4) { return v.set(0, 0, this.w, this.h); }
  setClearColor(c: any, a = 1) { this.clear.set(c); this.clearA = a; } getClearColor(t: THREE.Color) { return t.copy(this.clear); } getClearAlpha() { return this.clearA; } setClearAlpha(a: number) { this.clearA = a; }
  clearColor() {} clearDepth() {} clearStencil() {}
  getRenderTarget() { return this.rt; } setRenderTarget(t: any) { this.rt = t; } getActiveCubeFace() { return 0; } getActiveMipmapLevel() { return 0; }
  readRenderTargetPixels() {} initTexture() {} initRenderTarget() {} resetState() {} dispose() {} forceContextLoss() {} setAnimationLoop() {}
  copyFramebufferToTexture() { this.frame.copies++; } copyTextureToTexture() {}
  compile(scene: THREE.Object3D, camera: THREE.Camera) { this.walk(scene, camera, null, true); return new Set(); }
  compileAsync(scene: THREE.Object3D, camera: THREE.Camera) { this.compile(scene, camera); return Promise.resolve(scene); }
  clear() {}
  beginFrame() { this.frame = newFrame(); this.frameNo++; this.info.render.frame++; }

  private programKey(m: any, o: any) {
    const maps = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'envMap', 'bumpMap', 'lightMap', 'displacementMap', 'clearcoatMap'].filter((k) => m[k]).join(',');
    const obc = m.onBeforeCompile && m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile ? (m.customProgramCacheKey?.() ?? '') : '';
    const shader = m.isShaderMaterial ? (m.vertexShader?.length ?? 0) + ':' + hash(m.fragmentShader ?? '') + ':' + JSON.stringify(m.defines ?? {}) : '';
    return [m.type, maps, obc, shader, m.vertexColors ? 'vc' : '', o.isInstancedMesh ? 'inst' + (o.instanceColor ? 'c' : '') : '', o.isSkinnedMesh ? 'skin' : '', m.transparent ? 't' : '', m.flatShading ? 'flat' : '', m.side, o.geometry?.morphAttributes?.position ? 'morph' : '', m.fog === false ? 'nofog' : ''].join('|');
  }
  private upload(geo: THREE.BufferGeometry) {
    for (const k in geo.attributes) {
      const a: any = geo.attributes[k]; const src = a.isInterleavedBufferAttribute ? a.data : a;
      const v = this.versions.get(src);
      if (v !== src.version) {
        this.versions.set(src, src.version);
        const ranges = src.updateRanges as { start: number; count: number }[] | undefined;
        const per = src.array.BYTES_PER_ELEMENT;
        this.frame.uploadBytes += v !== undefined && ranges?.length ? ranges.reduce((n, r) => n + r.count * per, 0) : src.array.byteLength;
      }
    }
    const idx: any = geo.index; if (idx && this.versions.get(idx) !== idx.version) { this.versions.set(idx, idx.version); this.frame.uploadBytes += idx.array.byteLength; }
  }
  private tex(t: any) {
    if (!t?.isTexture) return;
    const v = this.versions.get(t);
    if (v !== t.version) {
      this.versions.set(t, t.version);
      if (t.version > 0 || t.image) {
        const img = t.image; const w = img?.width ?? 0, h = img?.height ?? 0;
        const bytes = img?.data?.byteLength ?? (w * h * 4);
        this.frame.uploadBytes += bytes * (t.generateMipmaps ? 1.33 : 1); this.frame.texUploads++;
      }
    }
  }
  private textures(m: any) {
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap', 'alphaMap', 'bumpMap']) this.tex(m[k]);
    if (m.uniforms) for (const k in m.uniforms) this.tex(m.uniforms[k]?.value);
  }
  private walk(scene: THREE.Object3D, camera: THREE.Camera, pass: Pass | null, compileOnly = false, shadowCam?: THREE.Camera) {
    const fr = new THREE.Frustum(), m4 = new THREE.Matrix4();
    const cam = shadowCam ?? camera;
    m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(m4);
    const visit = (o: any) => {
      if (!o.visible) return;
      const layerOk = shadowCam ? true : o.layers.test(camera.layers);
      if (layerOk && (o.isMesh || o.isLine || o.isPoints || o.isSprite)) {
        if (shadowCam && !o.castShadow) { /* not in shadow pass */ }
        else if (compileOnly || !o.frustumCulled || (o.isSprite ? fr.intersectsSprite(o) : fr.intersectsObject(o))) {
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          const geo = o.geometry as THREE.BufferGeometry;
          const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
          for (const g of groups) {
            const m = mats[g.materialIndex ?? 0]; if (!m || !m.visible) continue;
            if (this.trackPrograms) { const key = (shadowCam ? 'depth|' + (o.isInstancedMesh ? 'i' : '') : this.programKey(m, o)); if (!this.programs.has(key)) { this.programs.set(key, this.frameNo); this.frame.newPrograms.push(key.split('|')[0] + ' ' + (o.name || o.parent?.name || '')); } }
            if (compileOnly || !pass) continue;
            if (!o.isSprite) { o.onBeforeRender?.(this, scene, camera, geo, m, g); }
            const n = geo.index ? geo.index.count : geo.attributes.position?.count ?? 0;
            const cnt = Math.min(n, g.count ?? Infinity);
            const inst = o.isInstancedMesh ? o.count : (geo as any).isInstancedBufferGeometry ? (geo as any).instanceCount : 1;
            if (inst === 0 || cnt === 0) continue;
            pass.draws++; this.info.render.calls++;
            pass.tris += (o.isMesh ? cnt / 3 : o.isSprite ? 2 : cnt / 2) * (Number.isFinite(inst) ? inst : 1);
            if (inst > 1) this.frame.instancesDrawn += inst;
            if (m.transparent && !shadowCam) this.frame.transparentDraws++;
            if (!shadowCam) { this.upload(geo); this.textures(m); }
            if (!o.isSprite) o.onAfterRender?.(this, scene, camera, geo, m, g);
          }
          if (pass) pass.objs++;
        }
      }
      for (const c of o.children) visit(c);
    };
    visit(scene);
  }
  render(scene: THREE.Scene, camera: THREE.Camera) {
    if (scene.matrixWorldAutoUpdate !== false) scene.updateMatrixWorld();
    if (camera.parent === null && camera.matrixWorldAutoUpdate !== false) camera.updateMatrixWorld();
    (scene as any).onBeforeRender?.(this, scene, camera, this.rt);
    if (this.rt) { this.walk(scene, camera, this.frame.target); return; }
    // shadow pass for the sun (directional lights casting shadows)
    if (this.shadowMap.enabled && (this.shadowMap.autoUpdate || this.shadowMap.needsUpdate)) {
      scene.traverseVisible((l: any) => {
        if (l.isDirectionalLight && l.castShadow) { l.shadow.updateMatrices(l); this.walk(scene, camera, this.frame.shadow, false, l.shadow.camera); }
      });
    }
    this.walk(scene, camera, this.frame.main);
  }
}
function hash(s: string) { let h = 2166136261; for (let i = 0; i < s.length; i += 7) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); }
