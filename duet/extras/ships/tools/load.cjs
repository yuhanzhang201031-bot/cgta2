// Load the V143 game bundle in a Node vm with stub browser globals and expose ship builders.
'use strict';
const fs = require('fs'), vm = require('vm');
const BUNDLE = process.env.SH_BUNDLE || '/tmp/v143/Steel-Horizon-V143-Fixed/source/game/bundle.original.min.js';
function universal(name) {
  const fn = function () {};
  let p;
  const h = {
    get(t, k) {
      if (k === Symbol.toPrimitive) return () => 0;
      if (k === Symbol.iterator) return function* () {};
      if (typeof k === 'symbol') return undefined;
      if (k === 'then') return undefined;
      if (k === 'length') return 0;
      if (k === 'hash' || k === 'search' || k === 'pathname' || k === 'href' || k === 'userAgent' || k === 'language') return '';
      if (k === 'languages') return [];
      if (k === 'devicePixelRatio') return 1;
      if (k === 'innerWidth') return 1280; if (k === 'innerHeight') return 720;
      if (!(k in t)) t[k] = universal(name + '.' + k);
      return t[k];
    },
    set(t, k, v) { t[k] = v; return true; },
    apply() { return p; },
    construct() { return p; },
    has() { return true; },
  };
  p = new Proxy(fn, h);
  return p;
}
function load() { return loadWith(null); }
function loadWith(extra) {
  let js = fs.readFileSync(BUNDLE, 'utf8');
  const tail = 'Eb();})();';
  const i = js.lastIndexOf(tail);
  if (i < 0) throw new Error('tail not found');
  const expose = 'globalThis.__SH={zk,hr,go,JG,Ld,E3,dm,T:{BufferGeometry:Ne,Mesh:Pe,Group:Se,MeshStandardMaterial:ke,BufferAttribute:tt,Color:ce,LOD:f2,Object3D:ai,Vector3:B,Quaternion:Ut,Euler:ji,InstancedMesh:di,MeshBasicMaterial:Ft}};return;';
  js = js.slice(0, i) + 'Eb();' + (extra||'') + expose + js.slice(i + 5);
  const win = universal('window');
  const ctx = {
    console, setTimeout, clearTimeout, setInterval, clearInterval, queueMicrotask,
    Math, Date, JSON, Array, Object, Float32Array, Uint8Array, Uint16Array, Uint32Array, Int8Array, Int16Array, Int32Array, Uint8ClampedArray, Float64Array, ArrayBuffer, DataView, Map, Set, WeakMap, WeakSet, Promise, Symbol, Proxy, Reflect, Error, TypeError, RangeError, Number, String, Boolean, RegExp, URL, URLSearchParams, TextEncoder, TextDecoder, performance, structuredClone, atob, btoa,
  };
  for (const k of ['window', 'document', 'navigator', 'location', 'localStorage', 'sessionStorage', 'history', 'screen', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'addEventListener', 'removeEventListener', 'fetch', 'Image', 'HTMLCanvasElement', 'HTMLElement', 'Element', 'Node', 'AudioContext', 'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'WebSocket', 'Worker', 'Blob', 'indexedDB', 'crypto', 'OffscreenCanvas', 'ImageBitmap', 'customElements', 'getComputedStyle', 'visualViewport', 'self', 'top', 'parent', 'BroadcastChannel', 'PointerEvent', 'KeyboardEvent', 'Event', 'CustomEvent', 'XMLHttpRequest', 'FontFace', 'speechSynthesis', 'webkitAudioContext', 'ImageData', 'Path2D', 'DOMParser', 'caches', 'MessageChannel', 'HTMLImageElement', 'HTMLVideoElement', 'SVGElement', 'VideoFrame', 'createImageBitmap', 'gtag', 'TouchEvent', 'DeviceOrientationEvent', 'Gamepad', 'Notification', 'PerformanceObserver', 'devicePixelRatio', 'innerWidth', 'innerHeight', 'globalThis_']) ctx[k] = universal(k);
  ctx.devicePixelRatio = 1; ctx.innerWidth = 1280; ctx.innerHeight = 720;
  vm.createContext(ctx);
  ctx.globalThis = ctx;
  vm.runInContext(js, ctx, { filename: 'bundle.js' });
  ctx.__SH.__C = ctx.__C; return ctx.__SH;
}
module.exports = { load, loadWith, universal };
if (require.main === module) {
  const SH = load();
  const ships = Object.keys(SH.hr).filter(k => SH.hr[k].shape && SH.hr[k].shape.L);
  console.log('ships', ships.length, ships.join(' '));
}
