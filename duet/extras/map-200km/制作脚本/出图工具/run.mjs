process.env.APPDOM = '1';
import { createRequire } from 'node:module'; import { readFileSync } from 'node:fs';
const S = await import('/root/w/gl/shim.mjs'); const { JSDOM } = createRequire('/root/w/cv/')('jsdom');
const html = readFileSync('/root/w/g/index.html', 'utf8').replace(/<script[^>]*src=[^>]*><\/script>/g, '');
const dom = new JSDOM(html, { url: 'http://local/', pretendToBeVisual: true }), w = dom.window;
const [W, H] = [1280, 720]; S.start(W, H);
const nop = () => {};
Object.defineProperty(w, 'innerWidth', { value: W }); Object.defineProperty(w, 'innerHeight', { value: H });
const P = w.HTMLCanvasElement.prototype, dim = (k, d) => Object.defineProperty(P, k, { get() { return this['_' + k] ?? d; }, set(v) { this['_' + k] = v | 0; if (this.__c) this.__c[k] = Math.max(1, v | 0); }, configurable: true });
dim('width', 300); dim('height', 150);
P.getContext = function (t) {
  if (t.startsWith('webgl')) return S.gl; if (t !== '2d') return null;
  if (!this.__c) { this.__c = S.createCanvas(Math.max(1, this.width), Math.max(1, this.height)); const c = this.__c.getContext('2d'), self = this; this.__x = new Proxy(c, { get(o, k) { if (k === 'canvas') return self; const v = o[k]; if (k === 'drawImage' || k === 'createPattern') return (i, ...a) => v.call(o, i.__c ?? i, ...a); return typeof v === 'function' ? v.bind(o) : v; }, set(o, k, v) { o[k] = v; return true; } }); }
  return this.__x; };
P.toDataURL = () => 'data:,'; P.requestPointerLock = nop; 
class Img { onload = null; complete = false; naturalWidth = 0; width = 0; height = 0; addEventListener(t, f) { if (t === 'load') this.onload = f; } set src(u) { this._s = u; S.files(u).then(async (r) => { if (!r.ok) return; this.__c = await S.loadImage(Buffer.from(await r.arrayBuffer())); this.width = this.naturalWidth = this.__c.width; this.height = this.naturalHeight = this.__c.height; this.complete = true; this.onload?.({}); }).catch(nop); } get src() { return this._s; } decode() { return Promise.resolve(); } }
const audio = new Proxy(function () {}, { get: (_t, k) => k === Symbol.toPrimitive ? () => 0 : k === 'then' ? undefined : k === 'state' ? 'suspended' : k === 'currentTime' ? 0 : k === 'sampleRate' ? 48000 : k === 'getChannelData' ? () => new Float32Array(48000 * 4) : audio, apply: () => audio, construct: () => audio, set: () => true });
const raf = []; let clock = 0;
Object.assign(w, { matchMedia: () => ({ matches: false, addEventListener: nop, addListener: nop, removeEventListener: nop }), Image: Img, AudioContext: function () { return audio; }, SH_MAPS: 'http://local', fetch: S.files, requestAnimationFrame: (f) => { raf.push(f); return raf.length; }, cancelAnimationFrame: nop, scrollTo: nop });
for (const k of Object.getOwnPropertyNames(w)) if (!(k in globalThis) && !/^(undefined|NaN|Infinity)$/.test(k)) try { globalThis[k] = w[k]; } catch {}
for (const k of ['window', 'self', 'document', 'location', 'history', 'localStorage', 'sessionStorage', 'Image', 'AudioContext', 'fetch', 'requestAnimationFrame', 'cancelAnimationFrame', 'matchMedia', 'innerWidth', 'innerHeight', 'Event', 'CustomEvent', 'SH_MAPS', 'HTMLElement', 'Node']) Object.defineProperty(globalThis, k, { value: k === 'window' || k === 'self' ? w : w[k], configurable: true, writable: true });
Object.defineProperty(globalThis, 'navigator', { value: { getGamepads: () => [], maxTouchPoints: 0, userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome', language: process.env.LANGUI ?? 'zh-CN', languages: [process.env.LANGUI ?? 'zh-CN'], hardwareConcurrency: 8, platform: 'Win32' }, configurable: true });
globalThis.createImageBitmap = async (b, o = {}) => { const img = await S.loadImage(Buffer.from(await b.arrayBuffer())); const cw = o.resizeWidth ?? img.width, c = S.createCanvas(cw, o.resizeHeight ?? img.height); c.getContext('2d').drawImage(img, 0, 0, cw, c.height); c.close = nop; return c; };
globalThis.addEventListener = w.addEventListener.bind(w); globalThis.removeEventListener = w.removeEventListener.bind(w); globalThis.dispatchEvent = w.dispatchEvent.bind(w);
globalThis.ResizeObserver = w.ResizeObserver = class { observe() {} disconnect() {} unobserve() {} }; globalThis.IntersectionObserver = w.IntersectionObserver = class { observe() {} disconnect() {} };
globalThis.devicePixelRatio = 1; globalThis.screen = { orientation: { type: 'landscape' }, width: W, height: H }; w.HTMLMediaElement.prototype.play = async () => {}; w.HTMLMediaElement.prototype.pause = nop; w.HTMLMediaElement.prototype.load = nop;
w.localStorage.setItem('x', '1');
export const tick = async (n = 1, ms = 0) => { for (let i = 0; i < n; i++) { const q = raf.splice(0); for (const f of q) f(performance.now()); await new Promise((r) => setTimeout(r, ms)); } };
export { S, w, dom };
process.on('uncaughtException', (e) => { console.log('UNCAUGHT', e.stack?.split('\n').slice(0, 7).join('\n')); process.exit(3); });
await import('/root/w/appt/app.mjs');
await tick(5);
for (let i = 0; i < 40 && !(w.app?.ui); i++) { const b = [...w.document.querySelectorAll('button')]; if (i === 2) console.log('title buttons', b.map((x) => x.id + ':' + x.textContent.trim().slice(0, 12)).join('|')); if (i > 2 && i % 8 === 3) (b.find((x) => /enter|start|进入|开始/i.test(x.id + x.className + x.textContent)) ?? b[0])?.click(); await tick(2, 60); }
export const app = w.app; console.log('app', app?.constructor?.name, 'screen', app?.ui?.screen);
