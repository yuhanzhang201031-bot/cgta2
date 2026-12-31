import { writeFileSync } from 'node:fs';
import { MANEUVERS } from './pilots.ts';
const out: any = {};
for (const m of ['cobra', 'bell', 'kulbit', 'herbst', 'leaf'] as const) out['su35/' + m] = MANEUVERS[m]('su35', 'clean');
for (const id of ['su35', 'su57', 'su30sm', 'f22', 'su27', 'mig29', 'f16c', 'fa18e', 'j20', 'mig31']) out['cobra/' + id] = MANEUVERS.cobra(id, 'clean');
out['cobra/su35-full'] = MANEUVERS.cobra('su35', 'full');
out['cobra/su27-half'] = MANEUVERS.cobra('su27', 'half');
writeFileSync('out/traces.json', JSON.stringify(out));
