// Headless offline battle: the real client Game + LocalTransport (bots, server match logic) run in Node with a
// census renderer. Per frame it records the CPU time of each part of Game.frame (real wall time on this machine),
// draw calls / triangles per pass, new shader programs, GPU upload bytes, and GC pauses.
// usage: SRC=<repo>/src npx tsx battle.mts <mode> <map> <vid> <seconds> <preset> <out.json>
import { PerformanceObserver } from 'node:perf_hooks';
import { writeFileSync } from 'node:fs';
import { installDom, universal } from './dom.mts';
const [mode = 'air', map = 'desert', vid = 'f16c', secsS = '60', preset = 'high', out = '/tmp/battle.json'] = process.argv.slice(2);
const SRC = process.env.SRC!;
const { store, gfx } = installDom(preset);
store['steelhorizon.settings.v1'] = JSON.stringify({ tutorialDone: true, showFps: false, adaptiveScale: false, lineup: { jet: { vid, loadout: 0 } }, gfx });
// virtual clock: the game and the local server see exactly 60 frames a second whatever the real cost
let vnow = 1000;
const realNow = performance.now.bind(performance);
// within a frame the clock also moves with real time (as in a browser), so time budgets inside the game work
let frameReal = realNow();
Object.defineProperty(performance, 'now', { value: () => vnow + Math.min(50, realNow() - frameReal), configurable: true });
(globalThis as any).__matchSeed = 1234;
// deterministic Math.random for repeatable bots
let seed = 42; Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const timers: { at: number; fn: Function; every?: number }[] = [];
(globalThis as any).setTimeout = (fn: Function, ms = 0) => { timers.push({ at: vnow + ms, fn }); return timers.length; };
(globalThis as any).setInterval = (fn: Function, ms = 0) => { timers.push({ at: vnow + ms, fn, every: Math.max(1, ms) }); return timers.length; };
(globalThis as any).clearTimeout = (id: number) => { if (timers[id - 1]) timers[id - 1].at = Infinity; };
(globalThis as any).clearInterval = (globalThis as any).clearTimeout;
const runTimers = () => { for (const t of timers) while (t.at <= vnow) { const f = t.fn; if (t.every) t.at += t.every; else t.at = Infinity; try { f(); } catch (e) { console.error('timer', e); } } };

const THREE = await import('three');
const { CensusRenderer } = await import('./census.mts');
const { settings } = await import(SRC + '/client/settings.ts');
Object.assign(settings.gfx, gfx); (settings as any).adaptiveScale = false;
const { LocalTransport } = await import(SRC + '/client/net.ts');
const { Game } = await import(SRC + '/client/game.ts');
const { Input } = await import(SRC + '/client/input.ts');
const renderer: any = new CensusRenderer();
renderer.shadowMap.enabled = gfx.shadows > 0;

const gcs: { t: number; ms: number; kind: number }[] = [];
new PerformanceObserver((l) => { for (const e of l.getEntries()) gcs.push({ t: vnow, ms: e.duration, kind: (e as any).detail?.kind ?? 0 }); }).observe({ entryTypes: ['gc'] });

// the loading-screen preparation main.ts does before an offline battle starts (bot prototypes), when this tree has it
let prepMs = 0, prepTypes = 0;
{
  const ai: any = await import(SRC + '/shared/ai.ts');
  if (typeof ai.botClasses === 'function' && process.env.NOPREP !== '1') {
    const { warmModels, modelReady } = await import(SRC + '/client/render/models.ts');
    const { ALL_VEHICLES, VEHICLES } = await import(SRC + '/shared/vehicles.ts');
    const { offlineHull } = await import(SRC + '/shared/fleet.ts');
    const classes = ai.botClasses(mode);
    const work = Array.from(new Set([vid, ...classes.flatMap((c: string) => ALL_VEHICLES.filter((v: any) => v.cls === c && !offlineHull(v.id)).map((v: any) => v.id))])).filter((v: any) => VEHICLES[v] && !modelReady(v));
    const t0 = realNow();
    for (const v of work) { if (realNow() - t0 > 4000) break; warmModels([v as string]); prepTypes++; }
    prepMs = realNow() - t0;
  }
}
const opts = { name: 'bench', map, mode, objective: 'tdm', isPublic: false, maxPlayers: 1, teamSize: 6, bots: true, difficulty: 'normal', timeLimit: 1800 } as any;
const t = new LocalTransport(opts, 'bench', [], 0);
let game: any = null; let joined: any = null;
t.onMessage = (m: any) => { if (m.t === 'joined' && !game) joined = m; else if (game) game.onMessage(m); };
const input = new Input(universal('canvas') as any, universal('touch') as any);
const hooks: any = new Proxy({}, { get: () => () => {} });
const step = (ms = 1000 / 60) => { vnow += ms; frameReal = realNow(); runTimers(); };
for (let i = 0; i < 20 && !joined; i++) step(10);
if (!joined) throw new Error('no joined message');
const tb = realNow();
game = new Game(renderer, t, joined, input, universal('hud') as any, universal('overlay') as any, hooks, false);
const buildMs = realNow() - tb;
// wrap parts of the frame for timing
const parts = ['updateRemotes', 'updateMissiles', 'updateCamera', 'updateWorld', 'updateAudio', 'render', 'warmStep', 'handleActions', 'controlLocal', 'updateSpotting', 'sendState', 'updateAim'];
const acc: Record<string, number> = {};
for (const p of parts) { const f = game[p]; if (typeof f !== 'function') continue; game[p] = function (...a: any[]) { const s = realNow(); try { return f.apply(this, a); } finally { acc[p] = (acc[p] ?? 0) + realNow() - s; } }; }
for (const [obj, name, key] of [[game.mfx, 'frame', 'mfx'], [game.hud, 'update', 'hud'], [game.hud, 'updateInstruments', 'instruments'], [game.env.district, 'update', 'district'], [game.terrain, 'update', 'terrain'], [game.fx, 'update', 'fx'], [game.crews, 'update', 'crews'], [game.water, 'update', 'water'], [game.sky, 'update', 'sky'], [game.grass, 'update', 'grass']] as const) {
  const f = (obj as any)[name]; if (typeof f !== 'function') continue; (obj as any)[name] = function (...a: any[]) { const s = realNow(); try { return f.apply(this, a); } finally { acc[key] = (acc[key] ?? 0) + realNow() - s; } };
}
const roomT = { ms: 0 };
const pump = (t as any).pump.bind(t); (t as any).pump = () => { const s = realNow(); pump(); roomT.ms += realNow() - s; };
const frames: any[] = [];
const secs = +secsS, N = Math.round(secs * 60);
let spawned = false;
for (let i = 0; i < N; i++) {
  await new Promise((r) => setImmediate(r)); // lets the GC observer report between frames
  if (!spawned && i === 90) { game.requestSpawn(vid, 0, mode === 'air' ? 'air' : mode === 'naval' ? 'naval' : 'ground'); spawned = true; }
  // keep the player's own jet flying: full throttle, gentle turn; pull the trigger now and then (missiles, guns)
  if (game.local) { input.c.throttleAxis = 1; input.c.roll = Math.sin(i / 300) * 0.3; input.c.pitch = 0.08; input.c.fire = (i % 240) < 20; input.c.fire2 = (i % 600) < 6; }
  for (const k in acc) acc[k] = 0; roomT.ms = 0;
  renderer.beginFrame();
  const g0 = gcs.length;
  const s = realNow();
  step();                       // local server + timers (also runs the transport pump)
  const s2 = realNow();
  try { game.frame(1 / 60); } catch (e) { console.error('frame', i, e); break; }
  const e = realNow();
  const f = renderer.frame;
  frames.push({ i, frameMs: +(e - s2).toFixed(3), serverMs: +(s2 - s).toFixed(3), parts: Object.fromEntries(Object.entries(acc).map(([k, v]) => [k, +v.toFixed(3)])), draws: f.main.draws, tris: Math.round(f.main.tris), shadowDraws: f.shadow.draws, shadowTris: Math.round(f.shadow.tris), targetDraws: f.target.draws, newPrograms: f.newPrograms, uploadKB: +(f.uploadBytes / 1024).toFixed(1), texUploads: f.texUploads, copies: f.copies, transp: f.transparentDraws, gcMs: +gcs.slice(g0).reduce((n, x) => n + x.ms, 0).toFixed(2), alive: !!game.alive, remotes: game.remotes.size, missiles: game.missiles.size });
}
const live = frames.filter((f) => f.i > 150);
const q = (a: number[], p: number) => { const s = [...a].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
const avg = (a: number[]) => a.reduce((n, x) => n + x, 0) / Math.max(1, a.length);
const ft = live.map((f) => f.frameMs + f.serverMs);
const partAvg: Record<string, number> = {}; for (const f of live) for (const k in f.parts) partAvg[k] = (partAvg[k] ?? 0) + f.parts[k] / live.length;
const summary = {
  scenario: { mode, map, vid, secs, preset }, loadingPrepMs: Math.round(prepMs), loadingPrepTypes: prepTypes, buildMs: +buildMs.toFixed(0), frames: live.length,
  cpuMs: { avg: +avg(ft).toFixed(2), p50: +q(ft, .5).toFixed(2), p95: +q(ft, .95).toFixed(2), p99: +q(ft, .99).toFixed(2), max: +Math.max(...ft).toFixed(1) },
  over16ms: ft.filter((x) => x > 16.7).length, over33ms: ft.filter((x) => x > 33.3).length, over50ms: ft.filter((x) => x > 50).length,
  worst: [...live].sort((a, b) => (b.frameMs + b.serverMs) - (a.frameMs + a.serverMs)).slice(0, 8).map((f) => ({ i: f.i, ms: +(f.frameMs + f.serverMs).toFixed(1), top: Object.entries(f.parts).sort((a: any, b: any) => b[1] - a[1]).slice(0, 3), gcMs: f.gcMs, newPrograms: f.newPrograms.length, uploadKB: f.uploadKB })),
  partsAvgMs: Object.fromEntries(Object.entries(partAvg).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, +v.toFixed(3)])),
  serverAvgMs: +avg(live.map((f) => f.serverMs)).toFixed(3),
  draws: { avg: Math.round(avg(live.map((f) => f.draws))), max: Math.max(...live.map((f) => f.draws)) },
  tris: { avg: Math.round(avg(live.map((f) => f.tris))), max: Math.max(...live.map((f) => f.tris)) },
  shadowDraws: { avg: Math.round(avg(live.map((f) => f.shadowDraws))), max: Math.max(...live.map((f) => f.shadowDraws)) },
  shadowTris: Math.round(avg(live.map((f) => f.shadowTris))),
  targetDraws: Math.round(avg(live.map((f) => f.targetDraws))),
  transparentDraws: Math.round(avg(live.map((f) => f.transp))),
  uploadKBPerFrame: { avg: +avg(live.map((f) => f.uploadKB)).toFixed(1), max: Math.max(...live.map((f) => f.uploadKB)) },
  midBattlePrograms: live.reduce((n, f) => n + f.newPrograms.length, 0), midBattleProgramList: live.flatMap((f) => f.newPrograms.map((p: string) => f.i + ':' + p)).slice(0, 60),
  gc: { count: gcs.filter((g) => g.t > 0).length, totalMs: +gcs.reduce((n, g) => n + g.ms, 0).toFixed(1), maxMs: +Math.max(0, ...gcs.map((g) => g.ms)).toFixed(1), perMinute: +(gcs.length / (secs / 60)).toFixed(1) },
  peak: { remotes: Math.max(...live.map((f) => f.remotes)), missiles: Math.max(...live.map((f) => f.missiles)) }, aliveFrames: live.filter((f) => f.alive).length,
};
writeFileSync(out, JSON.stringify({ summary, frames }, null, 0));
console.log(JSON.stringify(summary, null, 1));
process.exit(0);
