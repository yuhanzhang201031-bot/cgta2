import { registerHooks } from 'node:module';
registerHooks({ load(url, ctx, next) { if (url.startsWith('file:') && /\.(css|webp|png|jpg|svg|mp4)$/.test(url)) return { format: 'module', source: 'export default "";', shortCircuit: true }; return next(url, ctx); } });
const ctx2d = () => new Proxy({ canvas: null, measureText: (t) => ({ width: String(t).length * 6 }), getImageData: (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }), createLinearGradient: () => ({ addColorStop() {} }), createRadialGradient: () => ({ addColorStop() {} }), createPattern: () => ({}) }, { get: (o, k) => k in o ? o[k] : (() => {}), set: (o, k, v) => { o[k] = v; return true; } });
const canvas = () => { const c = { width: 1, height: 1, style: {}, getContext: () => c._x ??= ctx2d(), toDataURL: () => '', addEventListener() {} }; return c; };
const el = () => Object.assign(canvas(), { appendChild() {}, setAttribute() {}, classList: { add() {}, remove() {}, toggle() {} }, dataset: {} });
globalThis.document ??= { documentElement: { dataset: {}, style: {} }, createElement: el, createElementNS: el, body: el(), addEventListener() {}, querySelector: () => null, getElementById: () => null };
globalThis.window ??= globalThis;
globalThis.innerWidth ??= 1280; globalThis.innerHeight ??= 720;
globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };
