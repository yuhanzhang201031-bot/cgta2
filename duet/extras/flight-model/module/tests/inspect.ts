import { MANEUVERS } from './pilots.ts';
const [m, id, load = 'clean'] = process.argv.slice(2);
const r = (MANEUVERS as any)[m](id, load);
const tr = r.trace;
for (let i = 0; i < tr.t.length; i += +(process.env.EVERY ?? 5)) console.log(tr.t[i].toFixed(2), 'a', tr.alpha[i], 'V', tr.V[i], 'pitch', tr.pitch[i], 'y', tr.y[i].toFixed(0), 'nz', tr.nz[i], (tr as any).extra?.[i] ?? '');
console.log(JSON.stringify({ ...r, trace: undefined }));
