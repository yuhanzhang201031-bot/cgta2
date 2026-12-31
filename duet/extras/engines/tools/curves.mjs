// Dumps thrust-vs-throttle / Mach / altitude curves and spool-up traces for the plots.
import fs from 'node:fs';
import { AIRCRAFT } from '../src/engineData.js';
import { thrustN, spoolStep } from '../src/enginePerf.js';
const out = process.argv[2];
const res = {};
for (const a of AIRCRAFT) {
  const per = x => +(x / (a.n || 1) / 1000).toFixed(2);
  res[a.id] = {
    throttle: Array.from({ length: 21 }, (_, i) => per(thrustN(a, { throttle: i / 20 }))),
    abStage: Array.from({ length: 11 }, (_, i) => per(thrustN(a, { throttle: 1, ab: i / 10 }))),
    mach0: Array.from({ length: 31 }, (_, i) => per(thrustN(a, { throttle: 1, ab: a.ab ? 1 : 0, alt: 0, mach: i / 10 }))),
    mach6k: Array.from({ length: 31 }, (_, i) => per(thrustN(a, { throttle: 1, ab: a.ab ? 1 : 0, alt: 6000, mach: i / 10 }))),
    spool: (() => { let s = .05; const r = []; for (let t = 0; t <= 12; t += .25) { r.push(+s.toFixed(3)); for (let k = 0; k < 15; k++) s = spoolStep(a, s, 1, 1 / 60); } return r; })(),
  };
}
fs.writeFileSync(out, JSON.stringify(res));
