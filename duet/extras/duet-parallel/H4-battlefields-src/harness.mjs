// Runs the real client (src/client/main.ts) in Node: jsdom for the page, headless-gl (ANGLE + SwiftShader) for WebGL2,
// @napi-rs/canvas for 2D. A virtual clock drives frames, so a slow software render does not slow the match.
import { createRequire } from 'node:module';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { join, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
const require = createRequire(import.meta.url);
import { JSDOM, VirtualConsole } from 'jsdom';
import createGL from 'gl';
import * as napi from '@napi-rs/canvas';

export async function boot({ repo, width = 1280, height = 720, hash = '', touch = false, dpr = 1, lang = 'zh-CN', settings = {}, storage = {}, seed = 7, css = null }) {
  const html = readFileSync(join(repo, 'index.html'), 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
  const vc = new VirtualConsole(); const errors = [];
  vc.on('jsdomError', (e) => { if (!/Not implemented/.test(e.message)) errors.push('jsdom: ' + e.message + (e.detail?.stack ?? '')); });
  const dom = new JSDOM(html, { url: 'http://localhost/' + hash, virtualConsole: vc });
  const w = dom.window, g = globalThis;
  const realNow = performance.now.bind(performance), realST = setTimeout, realFetch = fetch;
  // ---- clock
  let now = 1000, seq = 1; const timers = new Map(); let rafs = [];
  const st = (f, ms = 0, ...a) => { const id = seq++; timers.set(id, { at: now + Math.max(0, ms), f, a }); return id; };
  const si = (f, ms = 0, ...a) => { const id = seq++; timers.set(id, { at: now + Math.max(1, ms), f, a, every: Math.max(1, ms) }); return id; };
  const ct = (id) => { timers.delete(id); };
  const raf = (f) => { const id = seq++; rafs.push([id, f]); return id; };
  const perf = { now: () => now, timeOrigin: 0, mark() {}, measure() {}, getEntriesByType: () => [], clearMarks() {}, clearMeasures() {} };
  // ---- globals
  for (const k of Object.getOwnPropertyNames(w)) {
    if (k in g && !['Event', 'EventTarget', 'CustomEvent', 'navigator', 'performance', 'MessageEvent', 'AbortController', 'AbortSignal', 'KeyboardEvent'].includes(k)) continue;
    if (['undefined', 'NaN', 'Infinity', 'window', 'self', 'globalThis', 'crypto', 'fetch', 'URL', 'Blob', 'setTimeout', 'setInterval', 'clearTimeout', 'clearInterval', 'performance', 'requestAnimationFrame'].includes(k)) continue;
    try { Object.defineProperty(g, k, { value: w[k], configurable: true, writable: true }); } catch { /* */ }
  }
  Object.defineProperty(w, 'innerWidth', { value: width, writable: true }); Object.defineProperty(w, 'innerHeight', { value: height, writable: true });
  Object.defineProperty(w, 'devicePixelRatio', { value: dpr, writable: true });
  const set = (k, v) => { for (const o of [g, w]) Object.defineProperty(o, k, { value: v, configurable: true, writable: true }); };
  set('performance', perf); set('requestAnimationFrame', raf); set('cancelAnimationFrame', (id) => { rafs = rafs.filter((r) => r[0] !== id); });
  for (const [k, v] of [['innerWidth', width], ['innerHeight', height], ['devicePixelRatio', dpr]]) Object.defineProperty(g, k, { value: v, configurable: true, writable: true });
  for (const k of ['setTimeout', 'setInterval', 'clearTimeout', 'clearInterval']) Object.defineProperty(w, k, { value: { setTimeout: st, setInterval: si, clearTimeout: ct, clearInterval: ct }[k], configurable: true, writable: true });
  Object.defineProperty(g, 'window', { value: g, configurable: true, writable: true }); Object.defineProperty(g, 'self', { value: g, configurable: true, writable: true });
  g.addEventListener = w.addEventListener.bind(w); g.removeEventListener = w.removeEventListener.bind(w); g.dispatchEvent = w.dispatchEvent.bind(w);
  const mm = (q) => { const m = { matches: /pointer: ?coarse|hover: ?none/.test(q) ? touch : /max-width: ?(\d+)/.test(q) ? width <= +RegExp.$1 : false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }; return m; };
  set('matchMedia', mm);
  set('ResizeObserver', class { constructor(f) { this.f = f; } observe() { st(() => this.f([], this), 0); } unobserve() {} disconnect() {} });
  set('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} });
  Object.defineProperty(w.navigator, 'language', { value: lang, configurable: true }); Object.defineProperty(w.navigator, 'languages', { value: [lang], configurable: true });
  Object.defineProperty(w.navigator, 'maxTouchPoints', { value: touch ? 5 : 0, configurable: true });
  Object.defineProperty(g, 'navigator', { value: w.navigator, configurable: true, writable: true });
  w.localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(settings)); for (const k in storage) w.localStorage.setItem(k, storage[k]);
  g.__matchSeed = seed;
  // ---- 2D canvas and images
  const CP = w.HTMLCanvasElement.prototype, state = new WeakMap(); let main = null;
  const back = (c) => { let s = state.get(c); if (!s) state.set(c, (s = {})); if (!s.cv) s.cv = napi.createCanvas(Math.max(1, c.width), Math.max(1, c.height)); if (s.cv.width !== c.width || s.cv.height !== c.height) { s.cv.width = Math.max(1, c.width); s.cv.height = Math.max(1, c.height); } return s; };
  const raw = (v) => (v instanceof w.HTMLCanvasElement ? back(v).cv : v?.__img ?? v);
  const glOf = new WeakMap();
  CP.getContext = function (kind, attrs) {
    if (kind === '2d') {
      const s = back(this);
      if (!s.ctx) {
        const el = this, real = () => back(el).cv.getContext('2d');
        s.ctx = new Proxy({}, {
          get(_, p) { if (p === 'canvas') return el; const c = real(), v = c[p]; if (typeof v !== 'function') return v; if (p === 'drawImage' || p === 'createPattern') return (a, ...r) => { const q = raw(a); if (!q || !q.width) return p === 'createPattern' ? null : undefined; return c[p](q, ...r); }; return v.bind(c); },
          set(_, p, v) { real()[p] = v; return true; },
        });
      }
      return s.ctx;
    }
    if (kind === 'webgl2') {
      if (glOf.has(this)) return glOf.get(this);
      const gl = createGL(Math.max(1, this.width), Math.max(1, this.height), { ...attrs, preserveDrawingBuffer: true }, { contextType: 'webgl2' });
      if (!gl) return null;
      patchGL(gl, this); glOf.set(this, gl); main ??= this; return gl;
    }
    return null;
  };
  CP.toDataURL = function () { return 'data:image/png;base64,' + back(this).cv.toBuffer('image/png').toString('base64'); };
  CP.toBlob = function (cb) { cb(new Blob([back(this).cv.toBuffer('image/png')])); };
  const pixels = (src) => { const q = raw(src), W = q.width, H = q.height; if (q.data && !q.getContext) return { data: new Uint8Array(q.data.buffer, q.data.byteOffset, q.data.byteLength), width: W, height: H }; let c = q; if (!q.getContext) { c = napi.createCanvas(W, H); c.getContext('2d').drawImage(q, 0, 0); } const d = c.getContext('2d').getImageData(0, 0, W, H); return { data: new Uint8Array(d.data.buffer), width: W, height: H }; };
  function patchGL(gl, canvas) {
    const T = gl.texImage2D.bind(gl), S = gl.texSubImage2D.bind(gl);
    const conv = (p, fmt, type) => { // the texture may ask for another layout than RGBA bytes
      const n = p.width * p.height, comps = fmt === gl.RGBA || fmt === gl.RGBA_INTEGER ? 4 : fmt === gl.RGB ? 3 : fmt === gl.RG ? 2 : 1;
      if (type !== gl.UNSIGNED_BYTE) throw new Error('image upload type ' + type);
      if (comps === 4) return p.data; const o = new Uint8Array(n * comps); for (let i = 0; i < n; i++) for (let k = 0; k < comps; k++) o[i * comps + k] = p.data[i * 4 + k]; return o;
    };
    gl.texImage2D = (...a) => { if (a.length === 6) { const p = pixels(a[5]); return T(a[0], a[1], a[2], p.width, p.height, 0, a[3], a[4], conv(p, a[3], a[4])); } if (a.length === 9 && a[8] && !ArrayBuffer.isView(a[8]) && typeof a[8] === 'object') { const p = pixels(a[8]); return T(...a.slice(0, 8), conv(p, a[6], a[7])); } return T(...a); };
    gl.texSubImage2D = (...a) => { if (a.length === 7) { const p = pixels(a[6]); return S(a[0], a[1], a[2], a[3], p.width, p.height, a[4], a[5], conv(p, a[4], a[5])); } if (a.length === 9 && a[8] && !ArrayBuffer.isView(a[8]) && typeof a[8] === 'object') { const p = pixels(a[8]); return S(...a.slice(0, 8), conv(p, a[6], a[7])); } return S(...a); };
    Object.defineProperty(gl, 'canvas', { value: canvas, configurable: true });
  }
  // resizing the page canvas resizes the drawing buffer
  for (const dim of ['width', 'height']) {
    const d = Object.getOwnPropertyDescriptor(CP, dim);
    Object.defineProperty(CP, dim, { get: d.get, set(v) { d.set.call(this, v); const gl = glOf.get(this); if (gl) gl.getExtension('STACKGL_resize_drawingbuffer')?.resize(Math.max(1, this.width), Math.max(1, this.height)); }, configurable: true });
  }
  const file = (u) => { let p = String(u); if (/^file:/.test(p)) return new URL(p).pathname; p = p.replace(/^http:\/\/localhost/, ''); p = decodeURIComponent(p.split(/[?#]/)[0]); if (p.startsWith('/@fs')) return p.slice(4); for (const b of [join(repo, 'public'), repo]) { const f = join(b, p); if (existsSync(f) && !f.endsWith('/')) return f; } return null; };
  const bytes = async (u) => { if (/^(data|blob):/.test(u)) return Buffer.from(await (await realFetch(u)).arrayBuffer()); const f = file(u); return f && extname(f) ? readFileSync(f) : null; };
  let pending = 0; const track = (p) => { pending++; return p.finally(() => pending--); };
  set('fetch', (u, o) => track((async () => { const url = typeof u === 'string' ? u : u.url ?? String(u); const b = await bytes(url); return b ? new Response(b, { status: 200, headers: { 'content-type': extname(url) === '.json' ? 'application/json' : 'application/octet-stream' } }) : new Response('', { status: 404 }); })()));
  const RealRequest = g.Request; set('Request', class extends RealRequest { constructor(u, o) { super(typeof u === 'string' && !/^[a-z]+:/i.test(u) ? 'http://localhost' + (u[0] === '/' ? u : '/' + u) : u, o); } });
  const IP = w.HTMLImageElement.prototype;
  const load = (im, u) => track((async () => { try { const b = await bytes(u); if (!b) throw new Error('missing ' + u); const q = await napi.loadImage(b); Object.defineProperty(im, '__img', { value: q, configurable: true }); for (const k of ['width', 'height', 'naturalWidth', 'naturalHeight']) Object.defineProperty(im, k, { value: /idth/.test(k) ? q.width : q.height, configurable: true }); Object.defineProperty(im, 'complete', { value: true, configurable: true }); im.dispatchEvent(new w.Event('load')); } catch (e) { im.dispatchEvent(new w.Event('error')); } })());
  Object.defineProperty(IP, 'src', { set(v) { this.setAttribute('src', v); load(this, v); }, get() { return this.getAttribute('src') ?? ''; }, configurable: true });
  IP.decode = function () { return new Promise((r, j) => { if (this.complete && this.__img) return r(); this.addEventListener('load', () => r()); this.addEventListener('error', j); }); };
  set('createImageBitmap', (s) => track((async () => { let q; if (s instanceof Blob) q = await napi.loadImage(Buffer.from(await s.arrayBuffer())); else q = raw(s); const c = napi.createCanvas(q.width, q.height); if (q.data && !q.getContext) c.getContext('2d').putImageData(new napi.ImageData(new Uint8ClampedArray(q.data), q.width, q.height), 0, 0); else c.getContext('2d').drawImage(q, 0, 0); c.close = () => {}; return c; })()));
  set('ImageData', napi.ImageData); set('Path2D', napi.Path2D); set('OffscreenCanvas', undefined);
  g.WebGL2RenderingContext = createGL.WebGL2RenderingContext ?? class {};
  const mute = () => {}; w.HTMLMediaElement.prototype.play = async () => {}; w.HTMLMediaElement.prototype.pause = mute; w.HTMLMediaElement.prototype.load = mute;
  w.Element.prototype.setPointerCapture = mute; w.Element.prototype.releasePointerCapture = mute; w.Element.prototype.scrollIntoView = mute; w.Element.prototype.requestPointerLock = mute; w.Element.prototype.animate = () => ({ cancel: mute, finished: Promise.resolve(), addEventListener: mute });
  // sizes: the page is one full-window stage unless a layout solver is given
  const box = (x, y, W, H) => ({ x, y, left: x, top: y, width: W, height: H, right: x + W, bottom: y + H, toJSON() {} });
  let solver = null;
  w.Element.prototype.getBoundingClientRect = function () { return solver?.(this) ?? (['view', 'overlay', 'hud', 'touch', 'ui', 'app'].includes(this.id) || this === w.document.body ? box(0, 0, width, height) : box(0, 0, 0, 0)); };
  for (const [k, v] of [['clientWidth', width], ['clientHeight', height], ['offsetWidth', width], ['offsetHeight', height]]) Object.defineProperty(w.HTMLElement.prototype, k, { get() { const r = this.getBoundingClientRect(); return /idth/.test(k) ? r.width : r.height; }, configurable: true });
  const err = console.error; console.error = (...a) => { errors.push(a.map((x) => x?.stack ?? String(x)).join(' ').slice(0, 1500)); };
  const wr = console.warn; const warns = []; console.warn = (...a) => { warns.push(a.map(String).join(' ').slice(0, 600)); };
  process.on('unhandledRejection', (e) => errors.push('unhandled: ' + (e?.stack ?? e)));
  // ---- the game's own modules through Vite
  const { createServer } = await import(pathToFileURL(join(repo, 'node_modules/vite/dist/node/index.js')).href);
  const vite = await createServer({ root: repo, configFile: false, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, ssr: { target: 'node' } });
  g.setTimeout = st; g.setInterval = si; g.clearTimeout = ct; g.clearInterval = ct;
  // Vite itself needs the real timers while it loads
  const idle = () => new Promise((r) => setImmediate(r));
  const mod = (id) => vite.ssrLoadModule(id);
  let draw = true, frames = 0;
  const H = {
    w, dom, errors, warns, vite, mod, get now() { return now; }, get pending() { return pending; }, setSolver(f) { solver = f; }, realST, realNow,
    set draw(v) { draw = v; }, get draw() { return draw; },
    /** one displayed frame, ms of game time */
    async frame(ms = 1000 / 30) {
      now += ms;
      for (const [id, t] of [...timers].sort((a, b) => a[1].at - b[1].at)) { if (t.at > now || !timers.has(id)) continue; if (t.every) t.at = Math.max(now, t.at + t.every); else timers.delete(id); try { t.f(...t.a); } catch (e) { errors.push('timer: ' + e.stack); } }
      const q = rafs; rafs = []; for (const [, f] of q) { try { f(now); } catch (e) { errors.push('frame: ' + e.stack); } }
      frames++; await idle();
    },
    async run(sec, each, ms = 1000 / 30) { for (let i = 0; i < (sec * 1000) / ms; i++) { if (each?.(i) === false) break; await H.frame(ms); } },
    async settle(max = 60000) { const t0 = realNow(); let calm = 0; while (realNow() - t0 < max && calm < 40) { await new Promise((r) => realST(r, 5)); await H.frame(1); calm = pending ? 0 : calm + 1; } },
    click(sel) { const e = typeof sel === 'string' ? w.document.querySelector(sel) : sel; if (!e) throw new Error('no element ' + sel); e.dispatchEvent(new w.MouseEvent('click', { bubbles: true, cancelable: true })); },
    grab() { const gl = glOf.get(main), W = gl.drawingBufferWidth, Hh = gl.drawingBufferHeight, d = new Uint8Array(W * Hh * 4); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.readPixels(0, 0, W, Hh, gl.RGBA, gl.UNSIGNED_BYTE, d); const c = napi.createCanvas(W, Hh), x = c.getContext('2d'), im = x.createImageData(W, Hh); for (let y = 0; y < Hh; y++) im.data.set(d.subarray((Hh - 1 - y) * W * 4, (Hh - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c; },
    cv: (c) => back(c).cv, napi, save(c, f) { writeFileSync(f, c.toBuffer('image/png')); },
  };
  return H;
}
