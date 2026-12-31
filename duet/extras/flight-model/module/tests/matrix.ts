import { writeFileSync, mkdirSync } from 'node:fs';
import { MANEUVERS } from './pilots.ts';
import { DEFS } from './gameaero.ts';
import { AIRFRAMES } from '../src/airframes.ts';
import { buildProfile, capability, LOADS, type LoadName } from '../src/profile.ts';
import { gameAero } from './gameaero.ts';
const ids = (process.argv[2] ? process.argv[2].split(',') : Object.keys(AIRFRAMES).filter(id => DEFS[id]));
const loads = (process.argv[3] ? process.argv[3].split(',') : ['full', 'half', 'clean', 'light']) as LoadName[];
const mans = (process.argv[4] ? process.argv[4].split(',') : Object.keys(MANEUVERS)) as (keyof typeof MANEUVERS)[];
const rows: any[] = [];
for (const id of ids) for (const load of loads) {
  const cap = capability(buildProfile(gameAero(id), LOADS[load]));
  const row: any = { ...cap, id, load };
  for (const m of mans) {
    const r = MANEUVERS[m](id, load);
    row[m] = r.ok; row[m + 'A'] = Math.round(r.peakAlpha); row[m + 'N'] = r.note ?? ''; row[m + 'nan'] = r.nan;
    row[m + 'turn'] = Math.round(r.turn); row[m + 'minV'] = Math.round(r.minV); row[m + 'rec'] = r.recovered; row[m + 'loss'] = Math.round(r.altLoss);
  }
  rows.push(row);
  console.log(id.padEnd(9), load.padEnd(6), cap.cls.padEnd(8), mans.map(m => `${m}:${row[m] ? 'OK' : '--'}(${row[m + 'A']}°${row[m + 'N'] ? ' ' + row[m + 'N'] : ''} t${row[m+'turn']} v${row[m+'minV']} r${row[m+'rec']?1:0} L${row[m+'loss']})`).join(' '));
}
mkdirSync('out', { recursive: true });
writeFileSync('out/matrix.json', JSON.stringify(rows));
