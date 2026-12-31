// Measures the game's sound, since nobody has listened to it. Plays scripted offline scenes (tank, jet, ship), records
// the mix twice on the audio thread (before the master compressor and after the limiter, i.e. what reaches the
// speakers), logs every sound the game asked for, and reports per scene: peak and clipped samples, integrated and
// short-term loudness (ITU-R BS.1770 K-weighting, LUFS), how often and how hard the compressor and limiter work, and
// how far each gunshot, launch or explosion rises above the sound just before it. Writes <scene>.wav (what reaches
// the speakers, 16-bit), <scene>.json and <scene>-spectrogram.png (0-12 kHz, 10 ms columns) into the output folder.
// Also meters each mixer bus (weapons, engines, interface, ambience) on its own.
// usage: npx tsx dev/audiocheck.ts <outdir> [tank,jet,ship] [url]
import { chromium, Page } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, which = 'tank,jet,ship', url = 'http://localhost:5201/'] = process.argv.slice(2);
if (!out) throw new Error('usage: npx tsx dev/audiocheck.ts <outdir> [tank,jet,ship] [url]');
mkdirSync(out, { recursive: true });

type Scene = { name: string; mode: string; cls: string; vid: string; at?: string; secs: number; script: (p: Page, t0: number) => Promise<void> };
const wait = (p: Page, until: number, t0: number) => p.waitForTimeout(Math.max(0, until * 1000 - (Date.now() - t0)));
const fire = async (p: Page, ms: number) => { await p.mouse.move(320, 180); await p.mouse.down(); await p.waitForTimeout(Math.min(ms, 40)); if (process.env.DBG) console.log(await p.evaluate(() => { const g = (window as any).app.game; return JSON.stringify({ alive: g.alive, locked: g.input.locked, mouseL: g.input.mouseL, fire: g.input.c.fire, am: g.me?.am, ws: g.ws, paused: g.paused }); })); await p.waitForTimeout(Math.max(0, ms - 40)); await p.mouse.up(); };
const SCENES: Scene[] = [
  { name: 'tank', mode: 'ground', cls: 'tank', vid: 'm1a2', secs: 24, script: async (p, t0) => {
    await wait(p, 3, t0); await p.keyboard.down('KeyW'); await wait(p, 8, t0); await p.keyboard.up('KeyW');
    await wait(p, 10, t0); await fire(p, 400); // main gun (held for a few frames: SwiftShader draws slowly)
    await wait(p, 13, t0); await p.keyboard.down('Space'); await wait(p, 15.5, t0); await p.keyboard.up('Space'); // machine gun (the second weapon)
    await wait(p, 20, t0); await fire(p, 400);
  } },
  { name: 'jet', mode: 'air', cls: 'jet', vid: 'f16c', at: 'air', secs: 21, script: async (p, t0) => {
    await p.evaluate(() => { const g = (window as any).app.game; g.throttle = 0.6; });
    await wait(p, 4, t0); await p.evaluate(() => { const g = (window as any).app.game; g.throttle = 1; g.abLatch = true; });
    await wait(p, 9, t0); await fire(p, 1500); // cannon burst
    await wait(p, 13, t0); await p.keyboard.press('Space'); // missile (or the denied tone without a lock)
    await wait(p, 16, t0); await p.keyboard.press('Space');
    // the cockpit warnings, sounded on purpose over the engine at full afterburner
    await wait(p, 17.5, t0); await p.evaluate(() => (window as any).__A.rwr());
    await wait(p, 18.5, t0); await p.evaluate(() => (window as any).__A.warn());
  } },
  { name: 'ship', mode: 'naval', cls: 'battleship', vid: 'iowa', secs: 24, script: async (p, t0) => {
    await wait(p, 2, t0); await p.keyboard.press('KeyW'); await p.keyboard.press('KeyW');
    // main battery: FIRE held until the turrets have trained and fired once (a reload takes about 30 s)
    await wait(p, 6, t0); await fire(p, 7000);
    await wait(p, 16, t0); await p.keyboard.down('Space'); await wait(p, 18, t0); await p.keyboard.up('Space'); // salvo: the secondaries
  } },
];

const REC = `class Rec extends AudioWorkletProcessor {
  constructor() { super(); this.l = []; this.r = []; this.n = 0; this.first = true; }
  process(inputs) {
    const i = inputs[0];
    const l = i && i.length ? i[0] : new Float32Array(128), r = i && i.length > 1 ? i[1] : l;
    if (this.first) { this.port.postMessage({ start: currentTime }); this.first = false; }
    this.l.push(new Float32Array(l)); this.r.push(new Float32Array(r)); this.n += l.length;
    if (this.n >= 4096) { this.port.postMessage({ l: this.l, r: this.r }); this.l = []; this.r = []; this.n = 0; }
    return true;
  }
}
registerProcessor('rec', Rec);
// K-weighted mean square (both channels summed, as BS.1770 sums them) of every 50 ms, for one mixer bus
class Meter extends AudioWorkletProcessor {
  constructor() {
    super(); this.len = Math.round(sampleRate * 0.05); this.acc = 0; this.k = 0; this.out = []; this.st = [new Float64Array(8), new Float64Array(8)];
    const sr = sampleRate; let G = 4, Q = 1 / Math.SQRT2, fc = 1500, A = Math.pow(10, G / 40), w0 = 2 * Math.PI * fc / sr, al = Math.sin(w0) / (2 * Q), c = Math.cos(w0);
    const n = (b, a) => [b[0] / a[0], b[1] / a[0], b[2] / a[0], a[1] / a[0], a[2] / a[0]];
    this.f1 = n([A * (A + 1 + (A - 1) * c + 2 * Math.sqrt(A) * al), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - 2 * Math.sqrt(A) * al)], [A + 1 - (A - 1) * c + 2 * Math.sqrt(A) * al, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - 2 * Math.sqrt(A) * al]);
    Q = 0.5; fc = 38; w0 = 2 * Math.PI * fc / sr; al = Math.sin(w0) / (2 * Q); c = Math.cos(w0);
    this.f2 = n([(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]);
  }
  process(inputs) {
    const i = inputs[0], m = i && i.length ? i.length : 0, N = 128;
    for (let j = 0; j < N; j++) {
      let p = 0;
      for (let ch = 0; ch < 2; ch++) {
        const x = m ? (i[Math.min(ch, m - 1)][j] || 0) : 0, s = this.st[ch], a = this.f1, b = this.f2;
        const y1 = a[0] * x + a[1] * s[0] + a[2] * s[1] - a[3] * s[2] - a[4] * s[3]; s[1] = s[0]; s[0] = x; s[3] = s[2]; s[2] = y1;
        const y2 = b[0] * y1 + b[1] * s[4] + b[2] * s[5] - b[3] * s[6] - b[4] * s[7]; s[5] = s[4]; s[4] = y1; s[7] = s[6]; s[6] = y2;
        p += y2 * y2;
      }
      this.acc += p; if (++this.k >= this.len) { this.out.push(this.acc / this.len); this.acc = 0; this.k = 0; }
    }
    if (this.out.length >= 20) { this.port.postMessage(this.out); this.out = []; }
    return true;
  }
}
registerProcessor('meter', Meter);`;

const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--autoplay-policy=no-user-gesture-required'] });
const summary: any[] = [];
for (const sc of SCENES.filter((s) => which.split(',').includes(s.name))) {
  const a = await record(sc, false);
  // OWN=1: play the scene again with our own shots silenced (everything else, the engine dip under our own gunfire
  // included, as before), and give each of our own shots' level above the rest of the mix in the same window
  if (process.env.OWN === '1') {
    const bg = await record(sc, true);
    const pw = (k: Float64Array, sr: number, t0: number, t1: number) => { let m = 0; const i0 = Math.max(0, Math.round(t0 * sr)), i1 = Math.min(k.length, Math.round(t1 * sr)); for (let i = i0; i < i1; i++) m += k[i]; return m / Math.max(1, i1 - i0); };
    const own = a.m.bursts.filter((x: any) => x.own).map((x: any) => {
      const pa = pw(a.m.kp, a.sr, x.t0, x.t1), pb = pw(bg.m.kp, bg.sr, x.t0, x.t1), sbr = 10 * Math.log10(Math.max(1e-3, pa / Math.max(pb, 1e-12) - 1));
      return { what: x.label, mixLufs: +(-0.691 + 10 * Math.log10(pa)).toFixed(1), restLufs: +(-0.691 + 10 * Math.log10(pb)).toFixed(1), overRestDb: +sbr.toFixed(1) };
    });
    a.summary.own = own;
    for (const o of own) console.log(`   own: ${o.what}: mix ${o.mixLufs} LUFS, the rest ${o.restLufs} LUFS, ${o.overRestDb >= 0 ? '+' : ''}${o.overRestDb} dB over the rest`);
  }
  summary.push(a.summary);
}
writeFileSync(`${out}/summary.json`, JSON.stringify(summary, null, 1));
await b.close();

async function record(sc: Scene, ownMute: boolean) {
  const tag = ownMute ? '-without-own-shots' : '';
  const p = await b.newPage({ viewport: { width: 640, height: 360 } });
  await p.addInitScript(`window.__name = (f) => f; window.__matchSeed = 1234; window.__comps = []; window.__ownMute = ${ownMute}; window.__mute = ${JSON.stringify((process.env.MUTE ?? '').split(',').filter(Boolean))};
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor(...a) { super(...a); const f = this.createDynamicsCompressor.bind(this); this.createDynamicsCompressor = () => { const n = f(); window.__comps.push(n); return n; }; } };`);
  const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(url);
  await p.evaluate(([cls, vid]) => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', lineup: { [cls]: { vid, loadout: 0 } }, gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 4000, treeDensity: 0.2, particles: 1000, clouds: 0.3, terrainDetail: 2, detailNormals: false, effects: 'low' } })), [sc.cls, sc.vid]);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(300); await p.selectOption('#mode', sc.mode); await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 180000 }); await p.waitForTimeout(500);
  await p.click(`.tab[data-c="${sc.cls}"]`).catch(() => {}); await p.click(`.vitem[data-v="${sc.vid}"]`).catch(() => {});
  if (sc.at) await p.click(`.at[data-at="${sc.at}"]`).catch(() => {});
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app?.game?.alive, null, { timeout: 30000 });
  // recorders on the audio thread: before the master compressor and after the limiter
  const u = await p.evaluate(() => performance.getEntriesByType('resource').map((e) => e.name).find((n) => /\/src\/client\/audio\.ts/.test(n)));
  await p.evaluate(async ([u, code]) => {
    const w = window as any, A: any = (await import(u!)).audio, ctx: AudioContext = A.ctx; w.__A = A;
    await ctx.resume();
    await ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([code], { type: 'application/javascript' })));
    const sink = ctx.createGain(); sink.gain.value = 0; sink.connect(ctx.destination);
    w.__rec = {};
    for (const [k, src] of [['pre', A.master], ['post', w.__comps[1]]] as const) {
      const n = new AudioWorkletNode(ctx, 'rec', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
      const r = w.__rec[k] = { node: n, l: [] as Float32Array[], r: [] as Float32Array[], start: 0 };
      n.port.onmessage = (e: MessageEvent) => { if (e.data.start !== undefined) r.start = e.data.start; else { r.l.push(...e.data.l); r.r.push(...e.data.r); } };
      src.connect(n); n.connect(sink);
    }
    // a K-weighted meter on each mixer bus (before the master gain): weapons and impacts, engines, interface, ambience
    w.__bus = {};
    for (const k of ['sfx', 'eng', 'ui', 'amb']) {
      const n = new AudioWorkletNode(ctx, 'meter', { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 2, channelCountMode: 'explicit' });
      const r = w.__bus[k] = [] as number[];
      n.port.onmessage = (e: MessageEvent) => { r.push(...e.data); };
      A[k].connect(n); n.connect(sink);
    }
    // every sound the game asks for, with the audio clock and the distance or position it gave
    w.__ev = [];
    for (const m of ['gun', 'ciws', 'cannon', 'explosion', 'impact', 'splash', 'sonicBoom', 'launch', 'torpedo', 'hit', 'kill', 'warn', 'torpWarn', 'rwr', 'denied', 'click']) {
      const f = A[m].bind(A);
      // gun and ciws take a rate-limit key and a calibre or system name first, the source third
      const si = m === 'gun' || m === 'ciws' ? 2 : 0;
      A[m] = (...a: any[]) => { const s = a[si]; let d: any = typeof s === 'number' ? s : undefined; if (s && typeof s === 'object') { const x = s.x ?? s[0], y = s.y ?? s[1], z = s.z ?? s[2]; d = Math.round(Math.hypot(x - A.lx, y - A.ly, z - A.lz)); } w.__ev.push({ t: ctx.currentTime, m, d, a: a.filter((v: any, i: number) => i !== si && typeof v !== 'object') }); return f(...a); };
    }
    // experiments: MUTE=wind,flyby,... silences those continuous sounds
    for (const m of (w.__mute ?? [])) { const f = A[m].bind(A); A[m] = (...a: any[]) => (m === 'setWind' ? f(0, false) : m === 'flyby' ? f(1e9, 1, 0, false, false) : m === 'updateEngine' ? f(0, 0, false, false) : undefined); }
    if (w.__ownMute) {
      // our own shots make no sound (the engine dip they cause still happens)
      const fb = A.burst.bind(A), fg = A.gun.bind(A), fc = A.cannon.bind(A), fl = A.launch.bind(A);
      A.burst = (...a: any[]) => (A.__own ? undefined : fb(...a));
      A.gun = (...a: any[]) => { A.__own = String(a[0]).startsWith('me'); try { return fg(...a); } finally { A.__own = false; } };
      A.cannon = (...a: any[]) => { A.__own = typeof a[0] === 'number' && a[0] <= 30; try { return fc(...a); } finally { A.__own = false; } };
      A.launch = (...a: any[]) => (a[2] === true ? undefined : fl(...a));
    }
    // sounds the voice budget turned away
    w.__drop = { own: 0, other: 0 }; const fv = A.voice.bind(A);
    A.voice = (...a: any[]) => { const r = fv(...a); if (!r) w.__drop[a[3] ? 'own' : 'other']++; return r; };
    w.__red = []; w.__redT = setInterval(() => w.__red.push([ctx.currentTime, w.__comps[0].reduction, w.__comps[1].reduction]), 50);
  }, [u, REC]);
  const t0 = Date.now();
  await sc.script(p, t0);
  await wait(p, sc.secs, t0);
  const res: any = await p.evaluate(() => {
    const w = window as any, A = w.__rec, ctx: AudioContext = w.__comps[0].context;
    clearInterval(w.__redT);
    const pack = (k: string) => { const r = A[k]; const n = r.l.reduce((s: number, a: Float32Array) => s + a.length, 0), out = new Float32Array(n * 2); let o = 0; for (let i = 0; i < r.l.length; i++) { const L = r.l[i], R = r.r[i]; for (let j = 0; j < L.length; j++) { out[o++] = L[j]; out[o++] = R[j]; } } let s = ''; const by = new Uint8Array(out.buffer); for (let i = 0; i < by.length; i += 0x8000) s += String.fromCharCode(...by.subarray(i, i + 0x8000)); return { start: r.start, data: btoa(s) }; };
    return { sr: ctx.sampleRate, pre: pack('pre'), post: pack('post'), bus: w.__bus, drop: w.__drop, ev: w.__ev, red: w.__red, vol: (() => { try { return JSON.parse(localStorage.getItem('steelhorizon.settings.v1')!); } catch { return {}; } })() };
  });
  const f32 = (b64: string) => { const buf = Buffer.from(b64, 'base64'); return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4); };
  const pre = f32(res.pre.data), post = f32(res.post.data), sr = res.sr;
  const m = analyse(post, pre, sr, res.post.start, res.ev, res.red, res.bus);
  writeFileSync(`${out}/${sc.name}${tag}.wav`, wav16(post, sr));
  writeFileSync(`${out}/${sc.name}${tag}.json`, JSON.stringify({ scene: sc.name, vid: sc.vid, sampleRate: sr, metrics: { ...m, kp: undefined }, events: res.ev.map((e: any) => ({ ...e, t: +(e.t - res.post.start).toFixed(3), arrive: e.arrive === undefined ? undefined : +(e.arrive - res.post.start).toFixed(3) })), reduction: res.red.map((r: number[]) => [+(r[0] - res.post.start).toFixed(2), +r[1].toFixed(2), +r[2].toFixed(2)]) }, null, 1));
  // spectrogram drawn in the page's canvas and saved as a picture
  const spec = spectro(post, sr);
  await p.setViewportSize({ width: spec.w, height: spec.h + 20 });
  await p.setContent('<body style="margin:0;background:#000"><canvas id="c"></canvas></body>');
  await p.evaluate(({ w, h, px }) => { const c = document.getElementById('c') as HTMLCanvasElement; c.width = w; c.height = h; const x = c.getContext('2d')!, im = x.createImageData(w, h); const d = Uint8Array.from(atob(px), (ch) => ch.charCodeAt(0)); for (let i = 0; i < w * h; i++) { const v = d[i]; im.data[i * 4] = Math.min(255, v * 2); im.data[i * 4 + 1] = Math.max(0, Math.min(255, (v - 64) * 2)); im.data[i * 4 + 2] = Math.max(0, 255 - Math.abs(v - 96) * 3); im.data[i * 4 + 3] = 255; } x.putImageData(im, 0, 0); }, { w: spec.w, h: spec.h, px: Buffer.from(spec.px).toString('base64') });
  await p.screenshot({ path: `${out}/${sc.name}${tag}-spectrogram.png`, clip: { x: 0, y: 0, width: spec.w, height: spec.h } });
  await p.close();
  console.log(`${sc.name}${tag}: ${JSON.stringify({ ...m.summary, voicesRefused: res.drop })}`);
  for (const e of m.events) console.log(`   ${e}`);
  if (errs.length) console.log('   page errors:', errs.slice(0, 3));
  return { m, sr, summary: { scene: sc.name + tag, ...m.summary, voicesRefused: res.drop, errors: errs.length } as any };
}

/** Biquad (RBJ cookbook) filter over a mono signal. */
function biquad(x: Float64Array, b: number[], a: number[]) {
  const y = new Float64Array(x.length); let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = (b[0] * x[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2) / a[0]; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
  return y;
}
/** K-weighting of BS.1770 (high shelf +4 dB above about 1.5 kHz, high pass at 38 Hz), for any sample rate. */
function kweight(x: Float64Array, sr: number) {
  let G = 4, Q = 1 / Math.SQRT2, fc = 1500, A = 10 ** (G / 40), w0 = (2 * Math.PI * fc) / sr, al = Math.sin(w0) / (2 * Q), c = Math.cos(w0);
  const s1 = biquad(x, [A * (A + 1 + (A - 1) * c + 2 * Math.sqrt(A) * al), -2 * A * (A - 1 + (A + 1) * c), A * (A + 1 + (A - 1) * c - 2 * Math.sqrt(A) * al)], [A + 1 - (A - 1) * c + 2 * Math.sqrt(A) * al, 2 * (A - 1 - (A + 1) * c), A + 1 - (A - 1) * c - 2 * Math.sqrt(A) * al]);
  Q = 0.5; fc = 38; w0 = (2 * Math.PI * fc) / sr; al = Math.sin(w0) / (2 * Q); c = Math.cos(w0);
  return biquad(s1, [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]);
}
function analyse(post: Float32Array, pre: Float32Array, sr: number, start: number, ev: any[], red: number[][], bus: Record<string, number[]>) {
  const n = post.length / 2, L = new Float64Array(n), R = new Float64Array(n);
  let peak = 0, clip = 0, over = 0, preP = 0, nan = 0;
  for (let i = 0; i < n; i++) { const l = post[i * 2], r = post[i * 2 + 1]; if (!Number.isFinite(l) || !Number.isFinite(r)) { nan++; continue; } L[i] = l; R[i] = r; const a = Math.max(Math.abs(l), Math.abs(r)); peak = Math.max(peak, a); if (a >= 0.999) clip++; if (a > 1) over++; }
  for (let i = 0; i < pre.length; i++) preP = Math.max(preP, Math.abs(pre[i]));
  const kl = kweight(L, sr), kr = kweight(R, sr);
  // 400 ms blocks every 100 ms (momentary), 3 s blocks every 1 s (short-term), gated integrated loudness
  const blk = (len: number, hop: number) => { const out: number[] = []; for (let s = 0; s + len <= n; s += hop) { let m = 0; for (let i = s; i < s + len; i++) m += kl[i] * kl[i] + kr[i] * kr[i]; out.push(m / len); } return out; };
  const lufs = (ms: number) => -0.691 + 10 * Math.log10(Math.max(ms, 1e-12));
  const mom = blk(Math.round(sr * 0.4), Math.round(sr * 0.1)), st = blk(sr * 3, sr);
  const abs = mom.filter((v) => lufs(v) > -70), rel = abs.length ? lufs(abs.reduce((a, b) => a + b, 0) / abs.length) - 10 : -70;
  const gated = abs.filter((v) => lufs(v) > rel), integ = gated.length ? lufs(gated.reduce((a, b) => a + b, 0) / gated.length) : -Infinity;
  const db = (v: number) => (v > 0 ? 20 * Math.log10(v) : -Infinity);
  // each one-shot against the sound just before it: loudest 50 ms after it (K-weighted) against the median 50 ms level of the second before
  const w50 = Math.round(sr * 0.05), lvl = (s: number) => { let m = 0; const e = Math.min(n, s + w50); for (let i = Math.max(0, s); i < e; i++) m += kl[i] * kl[i] + kr[i] * kr[i]; return lufs(m / w50); };
  const evLines: string[] = [], rises: Record<string, number[]> = {}, windows: { own: boolean; label: string; t0: number; t1: number }[] = [];
  // the sound arrives when it has travelled at 343 m/s (missile launches and close-in guns wait at most 3 s; a sonic
  // boom is called when its shock reaches the listener)
  for (const e of ev) e.arrive = e.t + (e.d === undefined || e.m === 'sonicBoom' ? 0 : Math.min(e.m === 'launch' || e.m === 'ciws' ? 3 : 60, e.d / 343));
  // shots of one gun less than 0.4 s apart make one burst; a burst is judged as a whole (its average level against the
  // second before its first shot), a single sound by its loudest 50 ms in the half second after it
  const bursts: { m: string; e: any; last: number; n: number }[] = [], open = new Map<string, (typeof bursts)[number]>();
  for (const e of ev.slice().sort((a, b) => a.arrive - b.arrive)) {
    const key = e.m + (e.m === 'gun' || e.m === 'ciws' ? ':' + e.a[0] : ''), b = open.get(key);
    if (b && e.arrive - b.last < 0.4 && (e.m === 'gun' || e.m === 'ciws')) { b.last = e.arrive; b.n++; continue; }
    const nb = { m: e.m, e, last: e.arrive, n: 1 }; bursts.push(nb); open.set(key, nb);
  }
  for (const b of bursts) {
    const e = b.e, s = Math.round((e.arrive - start) * sr), s1 = Math.round((b.last - start) * sr) + w50 * 2; if (s < sr || s1 > n) continue;
    let top = -Infinity;
    if (b.n > 1) { let m = 0; for (let i = s; i < s1; i++) m += kl[i] * kl[i] + kr[i] * kr[i]; top = lufs(m / (s1 - s)); }
    else for (let k = 0; k < 20; k++) top = Math.max(top, lvl(s + Math.round((k * w50) / 2)));
    const before: number[] = []; for (let k = 1; k <= 20; k++) before.push(lvl(s - k * w50)); before.sort((x, y) => x - y);
    const rise = top - before[10];
    const near = e.d === undefined || e.d < 500;
    (rises[near ? e.m : e.m + '>500m'] ??= []).push(rise);
    const own = (e.m === 'gun' && String(e.a[0]).startsWith('me')) || (e.m === 'cannon' && e.d <= 30) || (e.m === 'launch' && e.a[1] === true);
    windows.push({ own, label: `${e.m}${b.n > 1 ? ' burst of ' + b.n : ''} at ${(e.arrive - start).toFixed(2)} s${e.a.length ? ' (' + e.a.map((v: any) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(', ') + ')' : ''}`, t0: s / sr, t1: b.n > 1 ? s1 / sr : s / sr + 0.5 });
    if (near) evLines.push(`${(e.arrive - start).toFixed(2)} s ${e.m}${b.n > 1 ? ` burst of ${b.n} over ${(b.last - e.arrive).toFixed(2)} s` : ''}${e.d !== undefined ? ' at ' + Math.round(e.d) + ' m' : ''}${e.a.length ? ' (' + e.a.map((v: any) => (typeof v === 'number' ? +v.toFixed(2) : v)).join(', ') + ')' : ''}: ${top.toFixed(1)} LUFS (${b.n > 1 ? 'burst average' : 'loudest 50 ms'}), ${rise >= 0 ? '+' : ''}${rise.toFixed(1)} dB over the second before`);
  }
  const rs = red.filter((r) => r[0] >= start), cr = rs.map((r) => -r[1]), lr = rs.map((r) => -r[2]);
  const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0), pct = (a: number[], q: number) => { const s = a.slice().sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
  return {
    summary: {
      seconds: +(n / sr).toFixed(1), peakDbfs: +db(peak).toFixed(2), clippedSamples: clip, samplesOver1: over, nonFinite: nan, prePeakDbfs: +db(preP).toFixed(2),
      integratedLufs: +integ.toFixed(1), shortTermMaxLufs: +lufs(Math.max(...st)).toFixed(1), momentaryMaxLufs: +lufs(Math.max(...mom)).toFixed(1),
      compressorDb: { mean: +mean(cr).toFixed(1), p95: +pct(cr, 0.95).toFixed(1), max: +Math.max(0, ...cr).toFixed(1), shareOver3dB: +(cr.filter((v) => v > 3).length / Math.max(1, cr.length)).toFixed(2) },
      limiterDb: { mean: +mean(lr).toFixed(1), p95: +pct(lr, 0.95).toFixed(1), max: +Math.max(0, ...lr).toFixed(1), shareOver1dB: +(lr.filter((v) => v > 1).length / Math.max(1, lr.length)).toFixed(2) },
      // each bus over the whole scene: power average of its 50 ms blocks (ungated) and its loudest 400 ms
      busLufs: Object.fromEntries(Object.entries(bus).map(([k, v]) => { const m4: number[] = []; for (let i = 0; i + 8 <= v.length; i += 2) m4.push(v.slice(i, i + 8).reduce((a, b) => a + b, 0) / 8); return [k, { mean: +lufs(v.reduce((a, b) => a + b, 0) / Math.max(1, v.length)).toFixed(1), max400ms: +lufs(Math.max(0, ...m4)).toFixed(1) }]; })),
      riseDb: Object.fromEntries(Object.entries(rises).map(([k, v]) => [k, { n: v.length, median: +pct(v, 0.5).toFixed(1), min: +Math.min(...v).toFixed(1) }])),
    },
    events: evLines,
    bursts: windows,
    // K-weighted power per sample (both channels), for comparing two recordings of the same scene
    kp: Float64Array.from(kl, (v, i) => v * v + kr[i] * kr[i]),
  };
}
function wav16(x: Float32Array, sr: number) {
  const n = x.length, buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sr, 24); buf.writeUInt32LE(sr * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, Number.isFinite(x[i]) ? x[i] : 0)) * 32767), 44 + i * 2);
  return buf;
}
/** Spectrogram of the left+right mix: 10 ms columns, 1024-point FFT, 0-12 kHz up the picture, -90..0 dB. */
function spectro(x: Float32Array, sr: number) {
  const n = x.length / 2, N = 1024, hop = Math.round(sr * 0.01), cols = Math.floor((n - N) / hop), top = Math.min(N / 2, Math.floor((12000 / sr) * N)), h = 256;
  const px = new Uint8Array(cols * h), re = new Float64Array(N), im = new Float64Array(N);
  for (let c = 0; c < cols; c++) {
    for (let i = 0; i < N; i++) { const s = c * hop + i; re[i] = ((x[s * 2] + x[s * 2 + 1]) / 2) * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); im[i] = 0; }
    fft(re, im);
    for (let y = 0; y < h; y++) { const k = Math.max(1, Math.round(((h - 1 - y) / (h - 1)) * top)); const p = Math.hypot(re[k], im[k]) / (N / 4); px[y * cols + c] = Math.max(0, Math.min(255, Math.round(((20 * Math.log10(p + 1e-9) + 90) / 90) * 255))); }
  }
  return { w: cols, h, px };
}
function fft(re: Float64Array, im: Float64Array) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = (-2 * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a);
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let j = 0; j < len / 2; j++) { const ur = re[i + j], ui = im[i + j], vr = re[i + j + len / 2] * cr - im[i + j + len / 2] * ci, vi = re[i + j + len / 2] * ci + im[i + j + len / 2] * cr; re[i + j] = ur + vr; im[i + j] = ui + vi; re[i + j + len / 2] = ur - vr; im[i + j + len / 2] = ui - vi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
}
