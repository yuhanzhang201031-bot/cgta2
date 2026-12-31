// Bootstrap: harvested three + stub browser globals, then TS hooks. Import this first.
import { createRequire, register } from 'node:module';
const require = createRequire(import.meta.url);
const { harvest } = require('./threeshim.cjs');
const { universal } = require('./load.cjs');
const origWarn = console.warn; console.warn = (...a) => { if (String(a[0]).includes('Multiple instances')) return; origWarn(...a); };
const { T } = harvest();
globalThis.__THREE = T;
globalThis.__UNIVERSAL = universal;
for (const k of ['window', 'document', 'location', 'localStorage', 'sessionStorage', 'history', 'screen', 'matchMedia', 'requestAnimationFrame', 'cancelAnimationFrame', 'addEventListener', 'removeEventListener', 'Image', 'HTMLCanvasElement', 'HTMLElement', 'AudioContext', 'ResizeObserver', 'IntersectionObserver', 'MutationObserver', 'OffscreenCanvas', 'getComputedStyle', 'visualViewport', 'self', 'createImageBitmap', 'ImageData', 'Path2D', 'indexedDB']) {
  try { Object.defineProperty(globalThis, k, { value: universal(k), configurable: true, writable: true }); } catch (e) {}
}
try { Object.defineProperty(globalThis, 'navigator', { value: universal('navigator'), configurable: true, writable: true }); } catch (e) {}
globalThis.devicePixelRatio = 1; globalThis.innerWidth = 1280; globalThis.innerHeight = 720;
register('./hooks.mjs', import.meta.url);
export const THREE = process.env.REAL_THREE ? await import('/home/user/ships/v165/node_modules/three/build/three.module.js') : T;
