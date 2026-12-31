// The thrust-vectoring nozzles in the art follow the post-stall flight model's real nozzle angles when it gives them
// (vecP / vecY), and the stick as before when it does not (classic model, older senders). Render-only, headless:
// a stub canvas stands in for textures, so this needs no native canvas package.
// Usage: npx tsx scripts/flight-nozzle-art-check.ts
import { strict as assert } from 'node:assert';
import { createModel, disposeModel } from '../src/client/render/models';
import { animateAir } from '../src/client/render/airanim';
const noop = () => {};
const ctx: any = new Proxy({}, { get: (_t, k) => (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern') ? () => ({ addColorStop: noop }) : (k === 'getImageData' || k === 'createImageData') ? (a: number, b: number, w?: number, h?: number) => { if (w === undefined) { w = a; h = b; } return { data: new Uint8ClampedArray(Math.max(1, w! * h! * 4)), width: w, height: h }; } : k === 'measureText' ? () => ({ width: 10 }) : k === 'canvas' ? { width: 1, height: 1 } : noop, set: () => true });
Object.assign(globalThis, { document: { documentElement: { dataset: {} }, createElement: () => ({ width: 1, height: 1, style: {}, getContext: () => ctx, toDataURL: () => '' }) } });
let fails = 0;
const check = (name: string, ok: boolean, info = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info ? ' - ' + info : ''}`); if (!ok) fails++; };
const fly = { cp: 0, cr: 0, cy: 0, thr: 1, ab: true, gear: false, ground: false, speed: 120, stall: 50, t: 0, haze: false };
const settle = (m: any, inp: any) => { for (let i = 0; i < 60; i++) animateAir(m, { ...inp, t: i / 60 }, 1 / 60); };
for (const id of ['su35', 'su57', 'f22']) {
  const m = createModel(id, undefined, true, false);
  const tvc = m.noz.filter((n) => n.kind === 'tvc'), flaps = m.noz.filter((n) => n.kind === 'flapU');
  const pitchOf = () => (tvc.length ? tvc[0].o.rotation.x : flaps.length ? m.anim.vec2d : NaN);
  // stick only (classic): full pull tips the nozzles about 0.33 rad
  settle(m, { ...fly, cp: 1 });
  const stick = pitchOf();
  // real angle: a neutral stick with the nozzles at 12 degrees nose-up shows 12 degrees, whatever the stick says
  settle(m, { ...fly, cp: 0, vecP: 12 / 57.3, vecY: tvc.length ? 5 / 57.3 : 0 });
  const real = pitchOf(), realY = tvc.length ? tvc[0].o.rotation.y : 0;
  settle(m, { ...fly, cp: 1, vecP: 0, vecY: 0 });
  const zero = pitchOf();
  check(`${id}: nozzles follow the flight model's angle`, Math.abs(stick + 0.35 * (tvc.length ? 0.93 : 1)) < 0.02 && Math.abs(real + 12 / 57.3) < 0.01 && Math.abs(zero) < 0.01 && (!tvc.length || Math.abs(realY - 5 / 57.3) < 0.01),
    `stick ${(stick * 57.3).toFixed(1)}°, real 12° shows ${(-real * 57.3).toFixed(1)}°${tvc.length ? ` / yaw ${(realY * 57.3).toFixed(1)}°` : ''}, real 0° at full stick shows ${(zero * 57.3).toFixed(1)}°`);
  disposeModel(m);
}
console.log(fails ? `${fails} FAIL` : 'all checks passed'); if (fails) process.exitCode = 1;
