import { buildJet } from '../base/Steel-Horizon-V165-full/src/client/ext/newjets/buildJet.js';
import { SPECS } from '../base/Steel-Horizon-V165-full/src/client/ext/coldwar/specs.js';
const rows = [];
for (const s of SPECS) {
  const t0 = Date.now(); const e = buildJet(s); const a = e.root.userData.air;
  const r = s.real, sz = a.size;
  const f = (v, w) => `${v.toFixed(2)}/${w}${Math.abs(v - w) / w > .06 ? '!' : ''}`;
  rows.push(`${s.id.padEnd(7)} L ${f(sz.length, r.L)} span ${f(sz.span, r.span)} h ${f(sz.height, r.h)} k ${a.k.toFixed(3)} tris ${a.tris.near}/${a.tris.far} ${Date.now() - t0}ms`);
}
console.log(rows.join('\n'));
