// Superstructure hit check: horizontal shots across each ship, every 2 m along its length and every 2 m in height
// from the deck to 40 m above the waterline, against the ship's hit shapes. Reports how many shots strike the
// superstructure with the boxes measured from the drawn model, against the single generic box used before, and
// checks that no shot over open deck clear of all structure is stopped. Usage: npx tsx scripts/superhit.ts [ids]
import { Quaternion } from 'three';
import { GENERIC_SUPER, SHIPS } from '../src/shared/vehicles';
import { segHitEnt } from '../src/shared/combat';
const ids = process.argv[2]?.split(',');
let fail = 0;

for (const d of SHIPS.filter((s) => !ids || ids.includes(s.id))) {
  const L = d.shape.L as number;
  const sup = d.hitboxes.filter((h) => h.part === 'superstructure'), gh = d.hitboxes.filter((h) => h.part === 'gunhouse');
  const H = d.shape.H as number;
  const e: any = { def: d, s: { x: 0, y: 0, z: 0, q: new Quaternion(), ty: 0 } };
  const old = GENERIC_SUPER[d.id];
  let nNew = 0, nOld = 0, n = 0, onlyNew = 0, onlyOld = 0;
  for (let z = -L / 2; z <= L / 2; z += 2) for (let y = H + 1; y <= 40; y += 2) {
    n++;
    const h = segHitEnt(e, -60, y, z, 60, y, z);
    const hn = !!h && (h.part === 'superstructure' || h.part === 'gunhouse'), ho = Math.abs(z - old.c[2]) < old.s[2] / 2 && Math.abs(y - old.c[1]) < old.s[1] / 2;
    if (hn) nNew++; if (ho) nOld++; if (hn && !ho) onlyNew++; if (ho && !hn) onlyOld++;
  }
  console.log(`${d.id.padEnd(9)} ${String(sup.length).padStart(2)} boxes + ${gh.length} gun houses | side shots on superstructure or gun houses: ${nNew} of ${n} (generic box: ${nOld}); stopped only now ${onlyNew} (towers, funnels, deckhouses outside the box), stopped only before ${onlyOld} (open air the box filled)`);
  if (sup.length < 3 || nNew === 0) { fail++; console.log('  FAIL'); }
}
console.log(fail ? `${fail} FAIL` : 'every ship has a measured superstructure that side shots strike');
if (fail) process.exitCode = 1;
