// Headless browser stand-ins for running the real V165 client (Game + LocalTransport) in Node.
// Everything the client touches in the DOM becomes a forgiving proxy; 2-D canvases are fakes whose drawing calls do
// nothing (canvas-drawn textures come out blank, which does not change geometry, draw calls or CPU logic timing).
const noop = () => {};
export function universal(name: string): any {
  const fn = function () {};
  let p: any;
  p = new Proxy(fn, {
    get(t: any, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      if (typeof k === 'symbol') return undefined;
      if (k === 'then') return undefined;
      if (k === 'length') return 0;
      if (k === 'textContent' || k === 'innerHTML' || k === 'value' || k === 'className' || k === 'id' || k === 'tagName') return t[k] ?? '';
      if (k === 'hidden' || k === 'checked' || k === 'disabled') return t[k] ?? false;
      if (k === 'width' || k === 'height' || k === 'clientWidth' || k === 'clientHeight' || k === 'offsetWidth' || k === 'offsetHeight') return t[k] ?? 1;
      if (k === 'getContext') return () => ctx2d();
      if (k === 'getBoundingClientRect') return () => ({ left: 0, top: 0, width: 1280, height: 720, right: 1280, bottom: 720, x: 0, y: 0 });
      if (k === 'querySelectorAll' || k === 'getElementsByClassName' || k === 'getElementsByTagName') return () => [];
      if (k === 'dataset' || k === 'style') { if (!(k in t)) t[k] = {}; return t[k]; }
      if (!(k in t)) t[k] = universal(name + '.' + String(k));
      return t[k];
    },
    set(t: any, k, v) { t[k] = v; return true; },
    apply() { return p; },
    construct() { return p; },
    has() { return true; },
  });
  return p;
}
function ctx2d(): any {
  return new Proxy({}, { get: (t: any, k) => {
    if (k in t) return t[k];
    if (k === 'getImageData' || k === 'createImageData') return (_a: number, _b: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h });
    if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
    if (typeof k === 'string' && /^create/.test(k)) return () => ({ addColorStop: noop });
    if (k === 'canvas') return undefined;
    return noop; }, set: (t: any, k, v) => { t[k] = v; return true; } });
}
export class FakeCanvas { width = 1; height = 1; style: any = {}; getContext() { return ctx2d(); } toDataURL() { return 'data:,'; } addEventListener = noop; removeEventListener = noop; getBoundingClientRect() { return { left: 0, top: 0, width: 1280, height: 720 }; } }
export function installDom(preset: string) {
  const g: any = globalThis;
  const store: Record<string, string> = {};
  g.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = String(v); }, removeItem: (k: string) => { delete store[k]; } };
  g.sessionStorage = g.localStorage;
  const doc = universal('document');
  doc.createElement = (n: string) => n === 'canvas' ? new FakeCanvas() : universal('el:' + n);
  doc.createElementNS = () => new FakeCanvas();
  doc.hidden = false; doc.visibilityState = 'visible';
  doc.querySelector = () => null; doc.getElementById = (id: string) => universal('#' + id);
  doc.pointerLockElement = null;
  g.document = doc;
  g.window = g; g.self = g;
  g.addEventListener = noop; g.removeEventListener = noop; g.dispatchEvent = noop;
  g.innerWidth = 1280; g.innerHeight = 720; g.devicePixelRatio = 1;
  g.matchMedia = () => ({ matches: false, addEventListener: noop, removeEventListener: noop });
  for (const k of ['screen', 'history', 'location', 'visualViewport', 'AudioContext', 'webkitAudioContext', 'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'Image', 'HTMLElement', 'HTMLImageElement', 'HTMLVideoElement', 'getComputedStyle', 'requestIdleCallback', 'speechSynthesis', 'FontFace', 'Path2D', 'createImageBitmap', 'Worker', 'Blob', 'indexedDB']) g[k] = universal(k);
  g.location = { search: '', hash: '', pathname: '/', href: 'http://localhost/', protocol: 'http:', host: 'localhost', hostname: 'localhost' };
  try { Object.defineProperty(g, 'navigator', { value: { maxTouchPoints: 0, language: 'en', languages: ['en'], userAgent: 'node', hardwareConcurrency: 8, getGamepads: () => [] }, configurable: true }); } catch {}
  g.HTMLCanvasElement = FakeCanvas; g.OffscreenCanvas = FakeCanvas;
  g.ImageData = class { constructor(public data: any, public width: number, public height: number) {} };
  g.requestAnimationFrame = () => 0; g.cancelAnimationFrame = noop;
  g.__name = (f: any) => f;
  store['steelhorizon.lang'] = 'en';
  const gfx: any = {
    low: { preset: 'low', effects: 'low', renderScale: 0.7, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false },
    medium: { preset: 'medium', effects: 'medium', renderScale: 0.85, antialias: true, shadows: 1024, waterReflections: 'sky', viewDistance: 8000, treeDensity: 0.6, particles: 3500, clouds: 0.7, terrainDetail: 1, detailNormals: true },
    high: { preset: 'high', effects: 'high', renderScale: 1, antialias: true, shadows: 2048, waterReflections: 'planar', viewDistance: 11000, treeDensity: 0.85, particles: 6000, clouds: 1, terrainDetail: 1, detailNormals: true },
  }[preset];
  return { store, gfx };
}
