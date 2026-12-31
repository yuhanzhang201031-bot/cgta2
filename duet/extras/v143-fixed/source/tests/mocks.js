// Mock browser APIs (WebGL2, 2D canvas, audio, etc.) for jsdom smoke tests.
'use strict';
const GLC = {
  DEPTH_BUFFER_BIT:256,STENCIL_BUFFER_BIT:1024,COLOR_BUFFER_BIT:16384,POINTS:0,LINES:1,LINE_LOOP:2,LINE_STRIP:3,TRIANGLES:4,TRIANGLE_STRIP:5,TRIANGLE_FAN:6,
  ZERO:0,ONE:1,ARRAY_BUFFER:34962,ELEMENT_ARRAY_BUFFER:34963,STATIC_DRAW:35044,DYNAMIC_DRAW:35048,FLOAT:5126,UNSIGNED_BYTE:5121,UNSIGNED_SHORT:5123,UNSIGNED_INT:5125,INT:5124,SHORT:5122,BYTE:5120,HALF_FLOAT:5131,
  FRAGMENT_SHADER:35632,VERTEX_SHADER:35633,COMPILE_STATUS:35713,LINK_STATUS:35714,ACTIVE_UNIFORMS:35718,ACTIVE_ATTRIBUTES:35721,TEXTURE_2D:3553,TEXTURE_CUBE_MAP:34067,TEXTURE0:33984,RGBA:6408,RGB:6407,
  FRAMEBUFFER:36160,RENDERBUFFER:36161,FRAMEBUFFER_COMPLETE:36053,VERSION:7938,SHADING_LANGUAGE_VERSION:35724,VENDOR:7936,RENDERER:7937,VIEWPORT:2978,SCISSOR_BOX:3088,
  MAX_TEXTURE_SIZE:3379,MAX_CUBE_MAP_TEXTURE_SIZE:34076,MAX_TEXTURE_IMAGE_UNITS:34930,MAX_VERTEX_TEXTURE_IMAGE_UNITS:35660,MAX_COMBINED_TEXTURE_IMAGE_UNITS:35661,MAX_VERTEX_ATTRIBS:34921,
  MAX_VERTEX_UNIFORM_VECTORS:36347,MAX_VARYING_VECTORS:36348,MAX_FRAGMENT_UNIFORM_VECTORS:36349,MAX_SAMPLES:36183,SAMPLES:32937,HIGH_FLOAT:36338,MEDIUM_FLOAT:36337,
  IMPLEMENTATION_COLOR_READ_FORMAT:35739,IMPLEMENTATION_COLOR_READ_TYPE:35738,MAX_RENDERBUFFER_SIZE:34024,MAX_3D_TEXTURE_SIZE:32883,MAX_ARRAY_TEXTURE_LAYERS:35071,
  UNIFORM_BUFFER_OFFSET_ALIGNMENT:35380,MAX_UNIFORM_BUFFER_BINDINGS:35375,MAX_DRAW_BUFFERS:34852,MAX_COLOR_ATTACHMENTS:36063,ALIASED_LINE_WIDTH_RANGE:33902,ALIASED_POINT_SIZE_RANGE:33901,
  CURRENT_PROGRAM:35725,ARRAY_BUFFER_BINDING:34964,FRAMEBUFFER_BINDING:36006,TEXTURE_BINDING_2D:32873,MAX_TEXTURE_MAX_ANISOTROPY_EXT:34047,UNMASKED_RENDERER_WEBGL:37446,UNMASKED_VENDOR_WEBGL:37445,
  SYNC_GPU_COMMANDS_COMPLETE:37143,ALREADY_SIGNALED:37146,CONDITION_SATISFIED:37148,TIMEOUT_EXPIRED:37147,WAIT_FAILED:37149,SYNC_STATUS:37140,SIGNALED:37145,
  QUERY_RESULT_AVAILABLE:34919,QUERY_RESULT:34918,
};
let nextConst = 200000;
function makeGL(canvas, kind, stats) {
  const target = {};
  const names = new Map();
  const handler = {
    get(_, prop) {
      if (typeof prop === 'symbol') return undefined;
      if (prop === 'canvas') return canvas;
      if (prop === 'drawingBufferWidth') return canvas.width || 300;
      if (prop === 'drawingBufferHeight') return canvas.height || 150;
      if (prop === 'drawingBufferColorSpace') return 'srgb';
      if (/^[A-Z0-9_]+$/.test(prop)) {
        if (!(prop in GLC)) GLC[prop] = nextConst++;
        return GLC[prop];
      }
      if (prop in target) return target[prop];
      return function () { return undefined; };
    },
    set(_, prop, v) { target[prop] = v; return true; },
    has(_, prop) { return true; },
  };
  const byNum = {}; for (const k in GLC) byNum[GLC[k]] = k;
  const getName = (n) => { if (!(n in byNum)) for (const k in GLC) byNum[GLC[k]] = k; return byNum[n] || ''; };
  let idc = 1;
  const obj = (t) => { stats.live[t] = (stats.live[t] || 0) + 1; const o = { __mock: t, id: idc++ }; if (process.env.TRACK === t) { o.__ep = stats.epoch || 0; o.__st = new Error().stack.split('\n').slice(2, 9).map(x => x.trim()).join(' | '); (stats.liveSet ||= new Set()).add(o); } return o; };
  const del = (o) => { if (o && o.__mock && !o.__dead) { o.__dead = 1; stats.live[o.__mock]--; stats.liveSet && stats.liveSet.delete(o); } };
  Object.assign(target, {
    getContextAttributes: () => ({ alpha: true, antialias: true, depth: true, stencil: false, premultipliedAlpha: true, preserveDrawingBuffer: false, powerPreference: 'default', failIfMajorPerformanceCaveat: false, desynchronized: false }),
    isContextLost: () => false,
    deleteBuffer: del, deleteTexture: del, deleteFramebuffer: del, deleteRenderbuffer: del, deleteProgram: del, deleteShader: del, deleteVertexArray: del, deleteQuery: del, deleteSampler: del, deleteSync: del, deleteTransformFeedback: del,
    getSupportedExtensions: () => ['EXT_color_buffer_float','EXT_texture_filter_anisotropic','OES_texture_float_linear','WEBGL_debug_renderer_info'],
    getExtension: (n) => {
      if (n === 'WEBGL_multi_draw' || n === 'KHR_parallel_shader_compile' || n === 'WEBGL_lose_context' || n === 'EXT_disjoint_timer_query_webgl2' || n === 'OVR_multiview2' || n === 'EXT_clip_control' || n === 'WEBGL_compressed_texture_astc' || n === 'WEBGL_compressed_texture_s3tc' || n==='WEBGL_compressed_texture_etc' || n==='WEBGL_compressed_texture_pvrtc' || n==='EXT_texture_compression_bptc' || n==='EXT_texture_compression_rgtc' || n==='WEBGL_compressed_texture_etc1' || n==='WEBGL_compressed_texture_s3tc_srgb') return null;
      if (n === 'WEBGL_lose_context') return { loseContext() {}, restoreContext() {} };
      return new Proxy({}, { get: (_, p) => (typeof p === 'string' && /^[A-Z0-9_]+$/.test(p)) ? (GLC[p] ?? (GLC[p] = nextConst++)) : function () {} });
    },
    getParameter: (p) => {
      const n = getName(p);
      if (n === 'VERSION') return kind === 'webgl2' ? 'WebGL 2.0 (Mock)' : 'WebGL 1.0 (Mock)';
      if (n === 'SHADING_LANGUAGE_VERSION') return kind === 'webgl2' ? 'WebGL GLSL ES 3.00' : 'WebGL GLSL ES 1.0';
      if (n === 'VENDOR' || n === 'UNMASKED_VENDOR_WEBGL') return 'Mock';
      if (n === 'RENDERER' || n === 'UNMASKED_RENDERER_WEBGL') return 'Mock GPU';
      if (n === 'VIEWPORT' || n === 'SCISSOR_BOX') return new Int32Array([0, 0, canvas.width || 300, canvas.height || 150]);
      if (n === 'ALIASED_LINE_WIDTH_RANGE' || n === 'ALIASED_POINT_SIZE_RANGE') return new Float32Array([1, 64]);
      if (n === 'MAX_SAMPLES' || n === 'SAMPLES') return 4;
      if (n === 'MAX_TEXTURE_MAX_ANISOTROPY_EXT') return 16;
      if (n === 'UNIFORM_BUFFER_OFFSET_ALIGNMENT') return 256;
      if (n === 'IMPLEMENTATION_COLOR_READ_FORMAT') return GLC.RGBA;
      if (n === 'IMPLEMENTATION_COLOR_READ_TYPE') return GLC.UNSIGNED_BYTE;
      if (/SIZE|LAYERS/.test(n)) return 8192;
      if (/^MAX_/.test(n)) return n.includes('UNIFORM_VECTORS') ? 1024 : 16;
      if (/BINDING|PROGRAM/.test(n)) return null;
      return 0;
    },
    getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
    getShaderParameter: (s, p) => (getName(p) === 'COMPILE_STATUS' ? true : 0),
    getProgramParameter: (s, p) => (getName(p) === 'LINK_STATUS' ? true : 0),
    getShaderInfoLog: () => '', getProgramInfoLog: () => '', getShaderSource: () => '',
    getError: () => 0,
    checkFramebufferStatus: () => GLC.FRAMEBUFFER_COMPLETE,
    createBuffer: () => obj('buf'), createTexture: () => obj('tex'), createFramebuffer: () => obj('fb'), createRenderbuffer: () => obj('rb'),
    createProgram: () => obj('prog'), createShader: () => obj('sh'), createVertexArray: () => obj('vao'), createQuery: () => obj('q'), createSampler: () => obj('smp'), createTransformFeedback: () => obj('tf'),
    fenceSync: () => obj('sync'), clientWaitSync: () => GLC.CONDITION_SATISFIED, getSyncParameter: () => GLC.SIGNALED,
    getUniformLocation: () => obj('uloc'), getAttribLocation: () => -1, getActiveUniform: () => null, getActiveAttrib: () => null,
    getUniformBlockIndex: () => 0, getQueryParameter: () => 0,
    isEnabled: () => false,
    readPixels: () => {},
    bindBuffer: (t, b) => { stats.boundBuf = b; }, bufferData: (t, d, u) => { if (stats.boundBuf && stats.boundBuf.__st) stats.boundBuf.__sz = (d && d.constructor ? d.constructor.name : '') + ':' + (typeof d === 'number' ? d : d && d.length); stats.bufferBytes += (typeof d === 'number' ? d : (d && d.byteLength) || 0); },
    texImage2D: (...a) => { stats.texUploads++; },
    drawArrays: (m, f, c) => { stats.draws++; if (m === 4) stats.tris += c / 3; },
    drawElements: (m, c) => { stats.draws++; if (m === 4) stats.tris += c / 3; },
    drawArraysInstanced: (m, f, c, n) => { stats.draws++; if (m === 4) stats.tris += (c / 3) * n; },
    drawElementsInstanced: (m, c, t, o, n) => { stats.draws++; if (m === 4) stats.tris += (c / 3) * n; },
    drawRangeElements: (m, s, e, c) => { stats.draws++; if (m === 4) stats.tris += c / 3; },
  });
  return new Proxy(target, handler);
}
function ctx2d(canvas) {
  const target = { canvas, measureText: (t) => ({ width: String(t).length * 7, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2, fontBoundingBoxAscent: 9, fontBoundingBoxDescent: 3 }),
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(1, w * h * 4)) }),
    createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createConicGradient: () => ({ addColorStop() {} }),
    createPattern: () => ({ setTransform() {} }), getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), isPointInPath: () => false, getLineDash: () => [] };
  return new Proxy(target, { get(t, p) { if (p in t) return t[p]; return function () {}; }, set(t, p, v) { t[p] = v; return true; } });
}
function install(window, stats) {
  stats.frames = 0; stats.maxDraws = 0; let lastDraws = 0;
  const raf0 = window.requestAnimationFrame.bind(window);
  stats.rafByT = new Map(); stats.live = {}; stats.listeners = { window: {}, document: {} }; stats.intervals = new Set(); stats.audioCtx = 0;
  window.requestAnimationFrame = (cb) => raf0((t) => { stats.rafByT.set(t, (stats.rafByT.get(t) || 0) + 1); if (stats.rafByT.size > 50) stats.rafByT.delete(stats.rafByT.keys().next().value); const d = stats.draws - lastDraws; if (d > 0) { stats.frames++; if (d > stats.maxDraws) stats.maxDraws = d; } lastDraws = stats.draws; cb(t); });
  stats.rafPerTick = () => { const v = [...stats.rafByT.values()].slice(-10); return v.length ? Math.max(...v) : 0; };
  for (const [name, tgt] of [['window', window], ['document', window.document]]) {
    const add = tgt.addEventListener.bind(tgt), rem = tgt.removeEventListener.bind(tgt); const reg = new Map();
    tgt.addEventListener = function (type, fn, opt) { const key = type; const set = reg.get(key) || new Set(); const once = opt && typeof opt === 'object' && opt.once; if (fn && !set.has(fn) && !once) { set.add(fn); reg.set(key, set); stats.listeners[name][type] = set.size; } return add(type, fn, opt); };
    tgt.removeEventListener = function (type, fn, opt) { const set = reg.get(type); if (set && set.delete(fn)) stats.listeners[name][type] = set.size; return rem(type, fn, opt); };
  }
  const si = window.setInterval.bind(window), ci = window.clearInterval.bind(window);
  window.setInterval = (fn, ms, ...a) => { const id = si(fn, ms, ...a); stats.intervals.add(id); return id; };
  window.clearInterval = (id) => { stats.intervals.delete(id); return ci(id); };
  window.fetch = () => { const p = Promise.reject(new TypeError('fetch blocked (mock)')); p.catch(() => {}); return p; }; // Vite's modulepreload polyfill only fetches in browsers without modulepreload (jsdom); keep it from killing node
  const C = window.HTMLCanvasElement.prototype;
  C.getContext = function (kind, attrs) {
    if (this.__ctx) return this.__ctx;
    if (kind === 'webgl2' || kind === 'webgl' || kind === 'experimental-webgl') this.__ctx = makeGL(this, kind, stats);
    else if (kind === '2d') this.__ctx = ctx2d(this);
    else if (kind === 'bitmaprenderer') this.__ctx = { transferFromImageBitmap() {} };
    else return null;
    return this.__ctx;
  };
  C.toDataURL = () => 'data:image/png;base64,iVBORw0KGgo=';
  C.toBlob = function (cb) { setTimeout(() => cb(new window.Blob([''])), 0); };
  C.captureStream = () => ({});
  window.WebGL2RenderingContext = function () {}; window.WebGLRenderingContext = function () {};
  window.OffscreenCanvas = function (w, h) { const c = window.document.createElement('canvas'); c.width = w; c.height = h; return c; };
  window.createImageBitmap = async (src) => ({ width: src?.width || 64, height: src?.height || 64, close() {} });
  window.ImageBitmap = function () {};
  // images: fire load for data/blob URLs
  const IP = window.HTMLImageElement.prototype;
  const desc = Object.getOwnPropertyDescriptor(IP, 'src');
  Object.defineProperty(IP, 'src', { configurable: true, get() { return desc.get.call(this); }, set(v) { desc.set.call(this, v); const img = this; setTimeout(() => { Object.defineProperty(img, 'naturalWidth', { value: 64, configurable: true }); Object.defineProperty(img, 'naturalHeight', { value: 64, configurable: true }); Object.defineProperty(img, 'complete', { value: true, configurable: true }); if (!img.width) img.width = 64; if (!img.height) img.height = 64; img.dispatchEvent(new window.Event('load')); }, 1); } });
  IP.decode = function () { return Promise.resolve(); };
  window.matchMedia = (q) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  window.ResizeObserver = class { constructor(cb){this.cb=cb;} observe(el) { setTimeout(() => { try { this.cb([{ target: el, contentRect: { width: 1280, height: 720, x:0,y:0,top:0,left:0,right:1280,bottom:720 }, borderBoxSize:[{inlineSize:1280,blockSize:720}], contentBoxSize:[{inlineSize:1280,blockSize:720}] }], this); } catch (e) { window.dispatchEvent(new window.ErrorEvent('error', { error: e, message: e.message })); } }, 5); } unobserve() {} disconnect() {} };
  window.IntersectionObserver = class { constructor(cb){this.cb=cb;} observe(el) { setTimeout(() => { try { this.cb([{ target: el, isIntersecting: true, intersectionRatio: 1 }], this); } catch (e) { window.dispatchEvent(new window.ErrorEvent('error', { error: e, message: e.message })); } }, 5); } unobserve() {} disconnect() {} takeRecords(){return []} };
  class AudioParam { constructor(){this.value=0;} setValueAtTime(){return this} linearRampToValueAtTime(){return this} exponentialRampToValueAtTime(){return this} setTargetAtTime(){return this} cancelScheduledValues(){return this} cancelAndHoldAtTime(){return this} setValueCurveAtTime(){return this} }
  class Node_ { constructor(){ this.gain=new AudioParam(); this.frequency=new AudioParam(); this.Q=new AudioParam(); this.detune=new AudioParam(); this.pan=new AudioParam(); this.playbackRate=new AudioParam(); this.offset=new AudioParam(); this.delayTime=new AudioParam(); this.threshold=new AudioParam(); this.ratio=new AudioParam(); this.knee=new AudioParam(); this.attack=new AudioParam(); this.release=new AudioParam(); this.positionX=new AudioParam(); this.positionY=new AudioParam(); this.positionZ=new AudioParam(); } connect(n){return n} disconnect(){} start(){} stop(){} addEventListener(){} removeEventListener(){} }
  class AC { constructor(){ stats.audioCtx++; this.currentTime=0; this.state='running'; this.sampleRate=44100; this.destination=new Node_(); this.listener=new Node_(); }
    createGain(){return new Node_()} createOscillator(){return new Node_()} createBiquadFilter(){return new Node_()} createBufferSource(){return new Node_()} createStereoPanner(){return new Node_()} createDynamicsCompressor(){return new Node_()} createDelay(){return new Node_()} createConvolver(){return new Node_()} createPanner(){return new Node_()} createWaveShaper(){return new Node_()} createConstantSource(){return new Node_()} createAnalyser(){const n=new Node_(); n.getByteFrequencyData=()=>{}; n.frequencyBinCount=32; return n}
    createBuffer(c,l,r){ return { length:l, sampleRate:r, numberOfChannels:c, duration:l/r, getChannelData:()=>new Float32Array(l) } } createPeriodicWave(){return {}} resume(){return Promise.resolve()} suspend(){return Promise.resolve()} close(){ stats.audioCtx--; this.state='closed'; return Promise.resolve()} decodeAudioData(){return Promise.resolve(this.createBuffer(1,1,44100))} addEventListener(){} removeEventListener(){} }
  window.AudioContext = AC; window.webkitAudioContext = AC;
  window.HTMLCanvasElement.prototype.requestPointerLock = function () {};
  window.document.exitPointerLock = function () {};
  window.HTMLElement.prototype.requestFullscreen = function () { return Promise.resolve(); };
  if (!window.HTMLDialogElement.prototype.showModal) {
    window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
    window.HTMLDialogElement.prototype.show = function () { this.open = true; };
    window.HTMLDialogElement.prototype.close = function (v) { if (!this.open) return; this.open = false; this.returnValue = v ?? ''; this.dispatchEvent(new window.Event('close')); };
  }
  window.HTMLElement.prototype.scrollIntoView = function () {};
  window.Element.prototype.scrollTo = function () {};
  window.HTMLElement.prototype.setPointerCapture = function () {};
  window.HTMLElement.prototype.releasePointerCapture = function () {};
  window.HTMLElement.prototype.hasPointerCapture = function () { return false; };
  window.navigator.getGamepads = () => [];
  window.navigator.vibrate = () => true;
  window.scrollTo = () => {};
  window.HTMLMediaElement.prototype.play = function () { return Promise.resolve(); };
  window.HTMLMediaElement.prototype.pause = function () {};
  window.HTMLMediaElement.prototype.load = function () {};
  if (!window.PointerEvent) window.PointerEvent = class extends window.MouseEvent { constructor(t, o = {}) { super(t, o); this.pointerId = o.pointerId ?? 1; this.pointerType = o.pointerType ?? 'mouse'; this.isPrimary = true; } };
  window.performance.memory = { usedJSHeapSize: 1, jsHeapSizeLimit: 2 };
  window.requestIdleCallback = (cb) => setTimeout(() => cb({ didTimeout: false, timeRemaining: () => 10 }), 1);
  window.cancelIdleCallback = (id) => clearTimeout(id);
  window.speechSynthesis = { speak() {}, cancel() {}, getVoices: () => [] };
  window.Worker = class { postMessage() {} terminate() {} addEventListener() {} };
}
module.exports = { install };
