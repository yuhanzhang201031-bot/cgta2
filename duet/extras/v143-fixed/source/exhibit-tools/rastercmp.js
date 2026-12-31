// Run a software-rendered exhibit page's scripts in a fake DOM and hash the pixels of each preset view.
const fs = require('fs'), vm = require('vm'), crypto = require('crypto');
const html = fs.readFileSync(process.argv[2], 'utf8');
const scripts = [...html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)];
const els = {};
for (const m of scripts) { const id = /id=(\w+)/.exec(m[1]); if (id) els[id[1]] = { textContent: m[2], dataset: { h: (/data-h='([^']*)'/.exec(m[1]) || [])[1] } }; }
const out = []; let rafCb = null, t0 = 0, tDraw = 0;
const ctx = { scale() {}, createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData: (im) => out.push(crypto.createHash('md5').update(im.data).digest('hex')) };
const canvas = { getContext: () => ctx, getBoundingClientRect: () => ({ width: 1100, height: 620 }), dataset: {}, setPointerCapture() {}, addEventListener() {} };
const presets = [...html.matchAll(/<button data-a="([^"]+)"[^>]*>([^<]*)</g)].map((m) => ({ dataset: { a: m[1] }, textContent: m[2], setAttribute() {} }));
const near = {}, far = {};
const document = { querySelector: (q) => q === 'canvas' ? canvas : q === '#status' ? {} : q === '#near' ? near : q === '#far' ? far : null, querySelectorAll: (q) => q === '[data-a]' ? presets : [], getElementById: (id) => els[id] };
const sb = { document, window: { devicePixelRatio: +(process.env.DPR||1.6) }, requestAnimationFrame: (cb) => { rafCb = cb; }, ResizeObserver: class { observe() {} }, atob: (s) => Buffer.from(s, 'base64').toString('latin1'), Math, JSON, Uint8Array, DataView, Float32Array, Array, Number, String, Infinity, console };
const main = [0, 0, scripts.filter((m) => !/type=/.test(m[1])).map((m) => m[2]).join('\n;\n')];
let t = Date.now(); new Function('document','window','requestAnimationFrame','ResizeObserver','atob', main[2])(sb.document, sb.window, sb.requestAnimationFrame, sb.ResizeObserver, sb.atob); const tLoad = Date.now() - t;
const flush = () => { const cb = rafCb; rafCb = null; const s = Date.now(); cb && cb(); tDraw += Date.now() - s; };
flush();
for (const p of presets) { p.onclick(); flush(); }
near.onclick(); flush(); near.onclick(); flush(); far.onclick(); flush();
console.log(JSON.stringify({ file: process.argv[2].split('/').pop(), tLoad, msPerDraw: Math.round(tDraw / out.length), hashes: out }));
