// Minimal DOM for building the game's models in Node: canvases come from @napi-rs/canvas.
import { createRequire } from 'node:module';
const req = createRequire('/opt/node-tools/node_modules/');
const { createCanvas, Image } = req('@napi-rs/canvas');
const el = (tag: string) => {
  if (tag === 'canvas') { const c: any = createCanvas(1, 1); c.style = {}; c.addEventListener = () => {}; return c; }
  return { style: {}, classList: { add() {}, remove() {}, toggle() {} }, appendChild() {}, addEventListener() {}, setAttribute() {}, querySelector: () => null, querySelectorAll: () => [], children: [] } as any;
};
(globalThis as any).document = { createElement: el, createElementNS: (_: string, t: string) => el(t), body: el('body'), documentElement: el('html'), addEventListener() {}, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null };
(globalThis as any).window = globalThis; (globalThis as any).self = globalThis;
(globalThis as any).Image = Image; (globalThis as any).HTMLCanvasElement = createCanvas(1,1).constructor;
(globalThis as any).localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
(globalThis as any).matchMedia = () => ({ matches: false, addEventListener() {}, addListener() {} });
(globalThis as any).requestAnimationFrame = () => 0; (globalThis as any).addEventListener = () => {};
export { createCanvas };
