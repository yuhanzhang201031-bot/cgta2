// Lists every piece of player-facing game data that is translated through td() ('d:' + English text).
import { ALL_VEHICLES, VEHICLES } from '../src/shared/vehicles';
import { BIG_MAPS, MAPS } from '../src/shared/maps';
import { FRONT } from '../src/shared/big/bigworld';
import { AD_SYSTEMS } from '../src/shared/naval';
import { readFileSync } from 'fs';
export function dataStrings(): string[] {
  const out = new Set<string>();
  const add = (s?: string) => { if (s && s.trim()) out.add(s); };
  for (const v of [...ALL_VEHICLES, ...Object.values(VEHICLES)]) {
    add(v.name); add(v.role); add(v.desc);
    const ws: any[] = [...v.weapons, ...(v.loadouts ?? []).flatMap((l: any) => { add(l.name); return l.weapons ?? []; })];
    for (const w of ws) { add(w.name); add(w.missile?.name); add(w.spec?.name); for (const s of w.shells ?? []) add(s.name); }
  }
  for (const m of [...MAPS, ...BIG_MAPS]) { add(m.name); add(m.description); add(m.env.weatherName); for (const c of (m as any).caps ?? []) add(c.name); }
  for (const m of readFileSync(new URL('../src/shared/maps.ts', import.meta.url), 'utf8').matchAll(/addCapture\('\w+', '([^']+)'/g)) add(m[1]);
  for (const c of FRONT.captures) add(c.name);
  for (const a of Object.values(AD_SYSTEMS)) add(a.name);
  add('AI strike drone'); add('Laser site');
  return [...out];
}
if (process.argv[1]?.endsWith('datastrings.ts')) console.log(JSON.stringify(dataStrings(), null, 1));
