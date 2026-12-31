// WebGL2 calls -> python software GL over two pipes. Canvas, images and fetch from local files.
import { openSync, writeSync, readSync, readFileSync, existsSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
const { createCanvas, loadImage, Canvas, Image } = createRequire('/root/w/cv/')('@napi-rs/canvas');
const C = JSON.parse(readFileSync('/root/w/glconsts.json', 'utf8'));
Object.assign(C, { UNPACK_FLIP_Y_WEBGL: 0x9240, UNPACK_PREMULTIPLY_ALPHA_WEBGL: 0x9241, UNPACK_COLORSPACE_CONVERSION_WEBGL: 0x9243, BROWSER_DEFAULT_WEBGL: 0x9244, CONTEXT_LOST_WEBGL: 0x9242, DEPTH_STENCIL_ATTACHMENT: 0x821A, DEPTH_STENCIL: 0x84F9, MAX_VARYING_VECTORS: 0x8DFC, MAX_VERTEX_UNIFORM_VECTORS: 0x8DFB, MAX_FRAGMENT_UNIFORM_VECTORS: 0x8DFD, RGB565: 0x8D62, MAX_CLIENT_WAIT_TIMEOUT_WEBGL: 0x9247 });
export let W = 1280, H = 720;
let wfd, rfd, id = 1; export const calls = { n: 0, draws: 0, tris: 0 };
export function start(w, h, env = {}) {
  W = w; H = h; const a = `/tmp/glc_${process.pid}`, b = `/tmp/glr_${process.pid}`; execFileSync('mkfifo', [a, b]);
  spawn('/root/w/venv/bin/python', ['/root/w/glserver.py', a, b, String(w), String(h)], { stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, DISPLAY: ':77', LP_NUM_THREADS: '4', ...env } });
  wfd = openSync(a, 'w'); rfd = openSync(b, 'r');
}
let q = [], qn = 0;
function flush() { if (!q.length) return; const b = Buffer.concat(q); q = []; qn = 0; let o = 0; while (o < b.length) o += writeSync(wfd, b, o); }
function send(m, bin) {
  const j = Buffer.from(JSON.stringify(m)), h = Buffer.alloc(8); h.writeUInt32LE(j.length, 0); h.writeUInt32LE(bin ? bin.byteLength : 0, 4);
  q.push(h, j); if (bin && bin.byteLength) q.push(Buffer.from(new Uint8Array(bin.buffer, bin.byteOffset, bin.byteLength)));
  qn += j.length + 8 + (bin?.byteLength ?? 0); calls.n++; if (qn > 1 << 20) flush();
}
function read(n) { const b = Buffer.alloc(n); let o = 0; while (o < n) { const k = readSync(rfd, b, o, n - o); if (!k) throw new Error('gl server gone'); o += k; } return b; }
export function ask(m, bin) { send(m, bin); flush(); return JSON.parse(read(read(4).readUInt32LE(0)).toString()); }
const ref = (o) => o && typeof o === 'object' && 'h' in o ? { h: o.h } : o === null || o === undefined ? { h: 0 } : o;
const px = { flip: false, pre: false };
function pixels(src) { // RGBA8 bytes of a canvas or image
  src = src.__c ?? src;
  const c = src.getContext ? src : (() => { const k = createCanvas(src.width, src.height); k.getContext('2d').drawImage(src, 0, 0); return k; })();
  const w = c.width, h = c.height, d = c.getContext('2d').getImageData(0, 0, w, h).data; let o = new Uint8Array(d.buffer, d.byteOffset, d.byteLength);
  if (px.flip) { const f = new Uint8Array(o.length), r = w * 4; for (let y = 0; y < h; y++) f.set(o.subarray(y * r, y * r + r), (h - 1 - y) * r); o = f; }
  if (px.pre) { o = o.slice(); for (let i = 0; i < o.length; i += 4) { const a = o[i + 3] / 255; o[i] *= a; o[i + 1] *= a; o[i + 2] *= a; } }
  return { w, h, o };
}
const texBytes = (v) => v && ArrayBuffer.isView(v) ? v : null;
const limits = { MAX_TEXTURE_IMAGE_UNITS: 16, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 16, MAX_TEXTURE_SIZE: 8192, MAX_CUBE_MAP_TEXTURE_SIZE: 8192, MAX_VERTEX_ATTRIBS: 16, MAX_VERTEX_UNIFORM_VECTORS: 1024, MAX_VARYING_VECTORS: 30, MAX_FRAGMENT_UNIFORM_VECTORS: 1024, MAX_SAMPLES: 4, SAMPLES: 0, MAX_COMBINED_TEXTURE_IMAGE_UNITS: 32, MAX_COLOR_ATTACHMENTS: 8, MAX_DRAW_BUFFERS: 8, MAX_3D_TEXTURE_SIZE: 2048, MAX_ARRAY_TEXTURE_LAYERS: 2048, MAX_RENDERBUFFER_SIZE: 8192, MAX_UNIFORM_BUFFER_BINDINGS: 36 };
const sync = {
  getContextAttributes: () => ({ alpha: false, depth: true, stencil: false, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true }), isContextLost: () => false,
  getExtension: (n) => ({ EXT_color_buffer_float: {}, EXT_color_buffer_half_float: {}, OES_texture_float_linear: {}, EXT_texture_filter_anisotropic: { TEXTURE_MAX_ANISOTROPY_EXT: 0x84FE, MAX_TEXTURE_MAX_ANISOTROPY_EXT: 0x84FF } })[n] ?? null,
  getSupportedExtensions: () => ['EXT_color_buffer_float', 'EXT_color_buffer_half_float', 'OES_texture_float_linear', 'EXT_texture_filter_anisotropic'],
  getShaderPrecisionFormat: () => ({ precision: 23, rangeMin: 127, rangeMax: 127 }),
  getParameter: (p) => { for (const k in limits) if (C[k] === p) return limits[k]; if (p === 0x84FF) return 4; if (p === C.VERSION) return 'WebGL 2.0'; if (p === C.SHADING_LANGUAGE_VERSION) return 'WebGL GLSL ES 3.00'; if (p === C.VENDOR || p === C.RENDERER) return 'software'; if (p === C.SCISSOR_BOX || p === C.VIEWPORT) return new Int32Array([0, 0, W, H]); return 0; },
  createShader: (t) => { const o = { h: id++ }; send(['createShader', t, o.h]); return o; },
  shaderSource: (s, t) => send(['shaderSource', ref(s), t]),
  getShaderParameter: (s, p) => { const v = ask(['getShaderParameter', ref(s), p]); return p === C.COMPILE_STATUS ? !!v : v; },
  getProgramParameter: (s, p) => { const v = ask(['getProgramParameter', ref(s), p]); return p === C.LINK_STATUS ? !!v : v; },
  getShaderInfoLog: (s) => ask(['getShaderInfoLog', ref(s)]), getProgramInfoLog: (s) => ask(['getProgramInfoLog', ref(s)]),
  getActiveUniform: (p, i) => ask(['getActiveUniform', ref(p), i]), getActiveAttrib: (p, i) => ask(['getActiveAttrib', ref(p), i]),
  getUniformLocation: (p, n) => { const v = ask(['getUniformLocation', ref(p), n]); return v < 0 ? null : { loc: v }; }, getAttribLocation: (p, n) => ask(['getAttribLocation', ref(p), n]),
  getUniformBlockIndex: (p, n) => ask(['getUniformBlockIndex', ref(p), n]), checkFramebufferStatus: (t) => ask(['checkFramebufferStatus', t]), getError: () => 0,
  bufferData: (t, d, u) => typeof d === 'number' ? send(['bufferData', t, d, u]) : send(['bufferData', t, 0, u], d),
  bufferSubData: (t, o, d, s = 0, n) => send(['bufferSubData', t, o], n === undefined && !s ? d : d.subarray(s, n ? s + n : undefined)),
  pixelStorei: (p, v) => { if (p === 0x9240) px.flip = !!v; else if (p === 0x9241) px.pre = !!v; else send(['pixelStorei', p, Number(v)]); },
  texImage2D: (...a) => { if (a.length === 6) { const { w, h, o } = pixels(a[5]); send(['pixelStorei', C.UNPACK_ALIGNMENT, 4]); send(['texImage2D', a[0], a[1], a[2], w, h, 0, a[3], a[4]], o); } else send(['texImage2D', ...a.slice(0, 8)], texBytes(a[8])); },
  texSubImage2D: (...a) => { if (a.length === 7) { const { w, h, o } = pixels(a[6]); send(['texSubImage2D', a[0], a[1], a[2], a[3], w, h, a[4], a[5]], o); } else if (a[8] && !ArrayBuffer.isView(a[8])) { const { w, h, o } = pixels(a[8]); send(['texSubImage2D', a[0], a[1], a[2], a[3], w, h, a[6], a[7]], o); } else send(['texSubImage2D', ...a.slice(0, 8)], texBytes(a[8])); },
  texImage3D: (...a) => send(['texImage3D', ...a.slice(0, 9)], texBytes(a[9])), texSubImage3D: (...a) => send(['texSubImage3D', ...a.slice(0, 10)], texBytes(a[10])),
  drawBuffers: (a) => send(['drawBuffers', [...a]]), invalidateFramebuffer: () => {}, clearBufferfv: (a, b, v) => send(['clearBufferfv', a, b], Float32Array.from(v)),
  getQueryParameter: () => 1, fenceSync: () => ({}), clientWaitSync: () => C.ALREADY_SIGNALED, deleteSync: () => {}, flush: () => {}, finish: () => ask(['finish']),
  drawElements: (m, n, t, o) => { calls.draws++; calls.tris += n / 3; send(['drawElements', m, n, t, o]); }, drawElementsInstanced: (m, n, t, o, c) => { calls.draws++; calls.tris += n / 3 * c; send(['drawElementsInstanced', m, n, t, o, c]); },
  drawArrays: (m, a, n) => { calls.draws++; calls.tris += n / 3; send(['drawArrays', m, a, n]); }, drawArraysInstanced: (m, a, n, c) => { calls.draws++; calls.tris += n / 3 * c; send(['drawArraysInstanced', m, a, n, c]); },
  readPixels: (x, y, w, h, f, t, out) => { const r = ask(['readPixels', x, y, w, h, f, t]); const u = new Uint8Array(out.buffer, out.byteOffset, out.byteLength); u.set(r.slice(0, u.length)); },
};
for (const k of ['Buffer', 'Texture', 'Framebuffer', 'Renderbuffer', 'VertexArray', 'Program', 'Query', 'Sampler', 'TransformFeedback']) sync['create' + k] = () => { const o = { h: id++ }; send(['create', k, o.h]); return o; };
export const gl = new Proxy({}, { get(_t, k) {
  if (typeof k !== 'string') return undefined;
  if (k in sync) return sync[k];
  if (/^[A-Z][A-Z0-9_]*$/.test(k)) return C[k];
  if (k === 'canvas') return canvas; if (k === 'drawingBufferWidth') return W; if (k === 'drawingBufferHeight') return H; if (k === 'drawingBufferColorSpace' || k === 'unpackColorSpace') return 'srgb';
  if (/^uniform/.test(k)) return k.startsWith('uniformMatrix') ? (sync[k] = (l, _t, v) => { if (l) send([k, l.loc], Float32Array.from(v)); }) : k.endsWith('v') ? (sync[k] = (l, v) => { if (l) send([k, l.loc], k.endsWith('fv') ? Float32Array.from(v) : k.endsWith('uiv') ? Uint32Array.from(v) : Int32Array.from(v)); })
    : k === 'uniformBlockBinding' ? (sync[k] = (p, a, b) => send([k, ref(p), a, b])) : (sync[k] = (l, ...a) => { if (l) send([k, l.loc, ...a.map(Number)]); });
  if (/^(is|get)[A-Z]/.test(k)) { console.warn('gl.' + k); return undefined; }
  return (sync[k] = (...a) => send([k, ...a.map((v) => typeof v === 'boolean' ? Number(v) : ref(v))]));
}, set: () => true, has: () => true });
const nop = () => {};
export const canvas = { width: 0, height: 0, style: {}, addEventListener: nop, removeEventListener: nop, getContext: () => gl, clientWidth: 0, clientHeight: 0 };
export const save = (p) => ask(['SAVE', p]);
// ---- page stand-ins
const el = (t) => t === 'canvas' ? Object.assign(createCanvas(1, 1), { style: {}, addEventListener: nop }) : { style: {}, dataset: {}, classList: { add: nop, remove: nop, toggle: nop }, appendChild: nop, append: nop, addEventListener: nop, setAttribute: nop };
export const net = { bytes: 0, files: 0, delay: 0 };
export { createCanvas, loadImage, Image };
export const files = async (u) => { if (net.delay) await new Promise((r) => setTimeout(r, net.delay)); const p = String(u).replace(/^https?:\/\/local/, process.env.MAPS_ROOT ?? '/root/w/out'); if (!existsSync(p)) return new Response('no', { status: 404 }); const b = readFileSync(p); net.bytes += b.length; net.files++; return new Response(b, { headers: { 'content-type': p.endsWith('.json') ? 'application/json' : 'application/octet-stream' } }); };
if (!process.env.APPDOM) Object.assign(globalThis, { window: globalThis, SH_MAPS: 'http://local', innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1, fetch: files, location: { protocol: 'http:', search: '', href: 'http://local/' }, matchMedia: () => ({ matches: false, addEventListener: nop }),
  document: { documentElement: { dataset: {}, style: {} }, body: { classList: { toggle: nop, add: nop, remove: nop } }, createElement: el, createElementNS: (_n, t) => el(t), getElementById: () => null, addEventListener: nop, querySelector: () => null },
  localStorage: { getItem: () => null, setItem: nop, removeItem: nop }, addEventListener: nop, requestAnimationFrame: (f) => setTimeout(() => f(performance.now()), 0),
  createImageBitmap: async (b, o = {}) => { const img = await loadImage(Buffer.from(await b.arrayBuffer())); const w = o.resizeWidth ?? img.width, h = o.resizeHeight ?? img.height, c = createCanvas(w, h); c.getContext('2d').drawImage(img, 0, 0, w, h); return Object.assign(c, { close: nop }); } });
if (!process.env.APPDOM) Object.defineProperty(globalThis, 'navigator', { value: { userAgent: 'node', language: 'en', maxTouchPoints: 0, hardwareConcurrency: 8 }, configurable: true });
