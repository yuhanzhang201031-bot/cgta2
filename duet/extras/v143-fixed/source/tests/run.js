global.__errlog = !!process.env.ERRLOG;
// Usage: node run.js <html> <hash> <seconds> [scenarioFile]
'use strict';
const fs = require('fs');
const path = require('path');
const { JSDOM, VirtualConsole } = require('jsdom');
const { install } = require('./mocks.js');
const [,, file, hash = '', secs = '4', scen] = process.argv;
const html = fs.readFileSync(file, 'utf8');
const stats = { draws: 0, tris: 0, bufferBytes: 0, texUploads: 0 };
const errors = [];
const vc = new VirtualConsole();
const seen = new Map();
function rec(kind, msg) { if (global.__errlog) console.log("  !! ERR at", Date.now() % 100000, String(msg).slice(0, 120)); const k = kind + ':' + String(msg).slice(0, 300); seen.set(k, (seen.get(k) || 0) + 1); if (seen.get(k) === 1) errors.push(k); }
vc.on('jsdomError', (e) => { const m = (e && (e.detail?.stack || e.stack || e.message)) || String(e); if (/Not implemented: (navigation|HTMLCanvasElement|window.scrollTo|HTMLMediaElement)/.test(m)) return; if (/Could not parse CSS stylesheet/.test(m)) return; rec('uncaught', m.split('\n').slice(0, 6).join(' | ')); });
vc.on('error', (...a) => { if (process.env.NANSTACK && /NaN/.test(String(a[0]))) { console.log('  NANSTACK', new Error().stack.split('\n').slice(1,16).map(x=>x.trim().slice(0,90)).join(' | ')); const g=a[1]; if (g && g.attributes) { try { const n=g.name||''; const p=g.attributes.position; let bad=0; for (let i=0;i<p.array.length;i++) if(!isFinite(p.array[i])) bad++; console.log('  NANGEO', n, p.count, 'bad', bad, Object.keys(g.attributes).join(','), JSON.stringify(g.userData||{}).slice(0,100)); } catch(e){} } } }); vc.on('error', (...a) => rec('console.error', a.map((x) => (x && x.stack) ? x.stack.split('\n').slice(0,5).join(' | ') : String(x)).join(' ')));
vc.on('warn', (...a) => { const s = a.map(String).join(' '); if (/THREE\./.test(s) || /warn/i.test(s) || true) rec('console.warn', s); });
const url = 'http://localhost/' + encodeURIComponent(path.basename(file)) + hash;
const dom = new JSDOM(html, {
  url, runScripts: 'dangerously', pretendToBeVisual: true, virtualConsole: vc,
  beforeParse(window) {
    install(window, stats);
    Object.defineProperty(window, 'innerWidth', { value: 1280, configurable: true });
    Object.defineProperty(window, 'innerHeight', { value: 720, configurable: true });
    Object.defineProperty(window, 'devicePixelRatio', { value: 1, configurable: true });
    window.addEventListener('unhandledrejection', (e) => rec('unhandledrejection', (e.reason && (e.reason.stack || e.reason.message)) || String(e.reason)));
    window.addEventListener('error', (e) => rec('window.error', (e.error && e.error.stack ? e.error.stack.split('\n').slice(0,6).join(' | ') : e.message)));
    window.__stats = stats;
  },
});
const w = dom.window;
w.HTMLElement.prototype.getBoundingClientRect = function () { return { x: 0, y: 0, left: 0, top: 0, right: 1280, bottom: 720, width: 1280, height: 720 }; };
Object.defineProperty(w.HTMLElement.prototype, 'clientWidth', { get() { return 1280; }, configurable: true });
Object.defineProperty(w.HTMLElement.prototype, 'clientHeight', { get() { return 720; }, configurable: true });
Object.defineProperty(w.HTMLElement.prototype, 'offsetWidth', { get() { return 1280; }, configurable: true });
Object.defineProperty(w.HTMLElement.prototype, 'offsetHeight', { get() { return 720; }, configurable: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const helpers = {
  w, sleep, stats,
  q: (s) => w.document.querySelector(s),
  qa: (s) => [...w.document.querySelectorAll(s)],
  texts: (s = 'button, a, [role=button]') => [...w.document.querySelectorAll(s)].filter((e) => !e.closest('[hidden]')).map((e) => e.textContent.trim().replace(/\s+/g, ' ').slice(0, 70)),
  click: (el) => { if (!el) throw new Error('click: no element'); el.dispatchEvent(new w.MouseEvent('pointerdown', { bubbles: true })); el.dispatchEvent(new w.MouseEvent('pointerup', { bubbles: true })); el.click(); },
  clickText: (re, sel = 'button, a, [role=button], [data-action]') => { const el = [...w.document.querySelectorAll(sel)].find((e) => re.test(e.textContent)); if (!el) throw new Error('clickText: not found ' + re); helpers.click(el); return el; },
  key: (code, type = 'keydown', target) => { const key = code.startsWith('Key') ? code.slice(3).toLowerCase() : code.startsWith('Digit') ? code.slice(5) : code; (target || w.document.activeElement || w.document.body).dispatchEvent(new w.KeyboardEvent(type, { code, key, bubbles: true, cancelable: true })); },
  tap: async (code, ms = 120, target) => { helpers.key(code, 'keydown', target); await sleep(ms); helpers.key(code, 'keyup', target); },
  log: (...a) => console.log('  >', ...a),
  snap: () => ({ raf: stats.rafPerTick(), live: { ...stats.live }, win: Object.values(stats.listeners.window).reduce((a, b) => a + b, 0), doc: Object.values(stats.listeners.document).reduce((a, b) => a + b, 0), intervals: stats.intervals.size, audio: stats.audioCtx, nodes: w.document.getElementsByTagName('*').length }),
  rec,
};
(async () => {
  const t0 = Date.now();
  await sleep(+secs * 1000);
  if (scen) {
    const fn = require(path.resolve(scen));
    try { await fn(helpers); } catch (e) { rec('scenario', e.stack.split('\n').slice(0, 3).join(' | ')); }
  }
  const s = { ...stats };
  console.log(JSON.stringify({ file: path.basename(file), hash, ms: Date.now() - t0, draws: s.draws, frames: s.frames, drawsPerFrame: s.frames ? Math.round(s.draws / s.frames) : 0, maxDraws: s.maxDraws, rafPerTick: stats.rafPerTick(), live: stats.live, intervals: stats.intervals.size, audioCtx: stats.audioCtx, tris: Math.round(s.tris), bufMB: +(s.bufferBytes / 1048576).toFixed(1), texUploads: s.texUploads, errors: errors.length }));
  for (const e of errors) console.log('  ERR', (seen.get(e) > 1 ? `[x${seen.get(e)}] ` : '') + e.slice(0, 700));
  w.close();
  process.exit(0);
})();
