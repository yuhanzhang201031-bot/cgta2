// Scripted "pilot" runs through the post-stall sim: same stick inputs a player
// would give, per aircraft and load. Prints peak AoA, speed loss, altitude
// change, whether it recovered; writes a CSV + traces for the plots.
// Usage: node tools/sim-test.mjs <outDir>
import fs from 'node:fs';
import { PostStall, feasibility } from '../src/supermaneuver.js';
import { AIRCRAFT } from '../src/engineData.js';
import { LOAD_PRESETS } from '../src/enginePerf.js';

const out = process.argv[2] || 'preview';
fs.mkdirSync(out, { recursive: true });
const kmh = v => v / 3.6;

// Each manoeuvre = entry speed and a stick script f(t) → input.
const MOVES = {
  cobra: { v: 450, alt: 3000, dur: 9, script: t => ({ pitch: t < 1.8 ? 1 : 0, roll: 0, yaw: 0, throttle: 1, ab: false, sm: true }) },
  kulbit: { v: 380, alt: 3000, dur: 10, script: t => ({ pitch: t < 4.5 ? 1 : 0, roll: 0, yaw: 0, throttle: 1, ab: true, sm: true }) },
  fallingLeaf: { v: 300, alt: 4000, dur: 16, script: t => ({ pitch: t > 1 && t < 14 ? .5 : 0, roll: 0, yaw: t > 3 && t < 14 ? (Math.floor((t - 3) / 1.6) % 2 ? -1 : 1) : 0, throttle: t < 2 ? .6 : .45, ab: false, sm: true }) },
  jturn: { v: 420, alt: 3000, dur: 11, script: t => ({ pitch: t < 2.2 ? 1 : 0, roll: 0, yaw: t > .8 && t < 2.2 ? 1 : 0, throttle: 1, ab: true, sm: true }) },
  hardPullNoSM: { v: 450, alt: 3000, dur: 5, script: t => ({ pitch: t < 3 ? 1 : 0, roll: 0, yaw: 0, throttle: 1, ab: false, sm: false }) },
};

function run(id, load, mv) {
  const M = MOVES[mv];
  const sim = new PostStall(id, load, { pos: [0, M.alt, 0], q: [0, 0, 0, 1], vel: [0, 0, kmh(M.v)], throttle: 1 });
  // trim: start at ~1 g level flight AoA by letting it settle hands-off briefly
  const dt = 1 / 60; const trace = []; let peakA = 0, minV = 1e9, maxPitchAng = -999, pitchTurn = 0, lastPA = 0, recovered = false, recT = null;
  for (let t = 0; t < M.dur; t += dt) {
    const o = sim.step(M.script(t), dt);
    peakA = Math.max(peakA, o.alpha); minV = Math.min(minV, o.speed);
    pitchTurn += Math.abs(o.pitchRate) * dt;
    if (t > 2 && !recovered && o.canExit) { recovered = true; recT = +t.toFixed(1); }
    if (Math.round(t * 60) % 6 === 0) trace.push([+t.toFixed(2), +o.alpha.toFixed(1), +(o.speed * 3.6).toFixed(0), +o.alt.toFixed(0), +o.pitchAngle.toFixed(1), +o.beta.toFixed(1), +o.nozzle.pitch.toFixed(1), +o.departed.toFixed(2)]);
  }
  return { peakA: +peakA.toFixed(0), minV: Math.round(minV * 3.6), dAlt: Math.round(sim.pos[1] - M.alt), pitchTurn: Math.round(pitchTurn), recovered, recT, endSpeed: Math.round(sim.out.speed * 3.6), trace };
}

const rows = [['id', 'load', 'move', 'peakAoA', 'minSpeedKmh', 'altChange', 'pitchRotationDeg', 'recovered', 'recoverTime']];
const traces = {};
const SHOW = ['su57', 'su35', 'su30sm', 'f22', 'su27', 'mig29', 'fa18e', 'f16c', 'f15ex', 'typhoon', 'j20', 'j35', 'kf21', 'f4e', 'mig21', 'meteorf8', 'av8b', 'b1b'];
for (const a of AIRCRAFT) for (const lk of ['low', 'half', 'full']) for (const mv of Object.keys(MOVES)) {
  const r = run(a.id, LOAD_PRESETS[lk], mv);
  rows.push([a.id, lk, mv, r.peakA, r.minV, r.dAlt, r.pitchTurn, r.recovered, r.recT ?? '']);
  if (SHOW.includes(a.id)) traces[`${a.id}/${lk}/${mv}`] = r.trace;
}
fs.writeFileSync(`${out}/supermaneuver-runs.csv`, '\ufeff' + rows.map(r => r.join(',')).join('\n'));
fs.writeFileSync(`${out}/supermaneuver-traces.json`, JSON.stringify(traces));
const feas = AIRCRAFT.map(a => ({ id: a.id, ...Object.fromEntries(['full', 'half', 'low'].map(k => [k, feasibility(a.id, LOAD_PRESETS[k])])) }));
fs.writeFileSync(`${out}/supermaneuver-feasibility.json`, JSON.stringify(feas, null, 1));
// console digest
for (const id of SHOW) for (const lk of ['low', 'full']) {
  const pick = rows.filter(r => r[0] === id && r[1] === lk);
  console.log(id.padEnd(8), lk.padEnd(5), pick.map(r => `${r[2]}:a${r[3]} v${r[4]} rot${r[6]} ${r[7] ? 'ok' + r[8] : 'NOREC'}`).join(' | '));
}
