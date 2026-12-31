// Load a WebGL exhibit page in jsdom with a recording GL mock; print a digest of uploaded geometry and draw calls.
const { JSDOM } = require('jsdom'); const fs = require('fs'); const crypto = require('crypto');
const file = process.argv[2];
const rec = { vbuf: [], ibuf: [], draws: [], errors: [] };
const dom = new JSDOM(fs.readFileSync(file, 'utf8'), { runScripts: 'dangerously', pretendToBeVisual: true, url: 'http://localhost/x.html', beforeParse(w) {
  const C = { ARRAY_BUFFER: 34962, ELEMENT_ARRAY_BUFFER: 34963, UNSIGNED_SHORT: 5123, UNSIGNED_INT: 5125, FLOAT: 5126, TRIANGLES: 4, COMPILE_STATUS: 35713, LINK_STATUS: 35714, VERTEX_SHADER: 35633, FRAGMENT_SHADER: 35632, DEPTH_TEST: 2929, COLOR_BUFFER_BIT: 16384, DEPTH_BUFFER_BIT: 256, STATIC_DRAW: 35044 };
  let bound = {}; const objs = new Map();
  const gl = new Proxy({}, { get(t, k) {
    if (k in C) return C[k];
    if (k === 'bindBuffer') return (tg, b) => { bound[tg] = b; };
    if (k === 'bufferData') return (tg, d) => { const u8 = Buffer.from(d.buffer, d.byteOffset, d.byteLength); (tg === C.ELEMENT_ARRAY_BUFFER ? rec.ibuf : rec.vbuf).push(u8); bound[tg].data = u8; };
    if (k === 'drawElements') return (m, n, ty, off) => { rec.draws.push([m, n, ty, off, bound[C.ELEMENT_ARRAY_BUFFER]]); };
    if (k === 'getShaderParameter' || k === 'getProgramParameter') return () => true;
    if (k === 'getUniformLocation' || k.startsWith('create')) return () => ({});
    if (k === 'getAttribLocation') return () => 0;
    return () => {};
  } });
  w.HTMLCanvasElement.prototype.getContext = function (t) { return /webgl/.test(t) ? gl : null; };
  Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 1000; } });
  Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 600; } });
  w.ResizeObserver = class { observe() {} }; w.TextDecoder = require('util').TextDecoder;
  w.addEventListener('error', (e) => rec.errors.push(String(e.message)));
} });
setTimeout(() => {
  const w = dom.window;
  // index values per draw, normalised to integers regardless of 16/32-bit storage
  const idx = rec.draws.map(([m, n, ty, off, b]) => { const d = b.data; const a = ty === 5123 ? new Uint16Array(d.buffer, d.byteOffset, d.byteLength / 2) : new Uint32Array(d.buffer, d.byteOffset, d.byteLength / 4); return crypto.createHash('md5').update(Array.from(a.subarray(off / (ty === 5123 ? 2 : 4), off / (ty === 5123 ? 2 : 4) + n)).join(',')).digest('hex'); });
  const vh = crypto.createHash('md5'); rec.vbuf.forEach((b) => vh.update(b));
  console.log(JSON.stringify({ file, draws: rec.draws.length, drawCounts: rec.draws.map((d) => d[1]).join(',').slice(0, 60), idxTypes: [...new Set(rec.draws.map((d) => d[2]))], vertexBytes: rec.vbuf.reduce((a, b) => a + b.length, 0), indexBytes: rec.ibuf.reduce((a, b) => a + b.length, 0), vertexHash: vh.digest('hex'), indexHash: crypto.createHash('md5').update(idx.join()).digest('hex'), errors: rec.errors, msg: (w.document.querySelector('#msg,#err') || {}).textContent }));
  process.exit(0);
}, 2500);
