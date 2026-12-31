// Turns missilebench JSON logs into a Markdown comparison table (counts with denominators, rates with 95% Wilson
// intervals, change in percentage points) and a CSV of every trial.
// usage: npx tsx scripts/benchreport.ts <baseline.json> <updated.json> <out.md> [extra.json ...]
import { readFileSync, writeFileSync } from 'fs';

const [basePath, updPath, outPath, ...extra] = process.argv.slice(2);
const load = (p: string) => JSON.parse(readFileSync(p, 'utf8'));
const base = load(basePath), upd = load(updPath);

function wilson(k: number, n: number) {
  if (!n) return [0, 0];
  const z = 1.96, p = k / n, d = 1 + (z * z) / n, c = p + (z * z) / (2 * n), r = z * Math.sqrt((p * (1 - p)) / n + (z * z) / (4 * n * n));
  return [(c - r) / d, (c + r) / d];
}
const pct = (x: number) => (x * 100).toFixed(1) + '%';
const OUTCOMES = ['hit', 'intercepted', 'decoyed', 'track-lost', 'range', 'sea/terrain', 'hit-other', 'unexpected', 'timeout'];

function stats(d: any, scen: string) {
  const all = d.trials.filter((t: any) => t.scen === scen);
  const T = all.filter((t: any) => t.valid);
  const n = T.length, c = (f: (t: any) => boolean) => T.filter(f).length;
  const runs = new Set(all.map((t: any) => t.seed)).size;
  return {
    runs, invalid: all.length - n, n, entered: c((t) => t.entered), crossed: c((t) => t.crossed), hits: c((t) => t.outcome === 'hit'),
    by: Object.fromEntries(OUTCOMES.map((o) => [o, c((t) => t.outcome === o)])),
    how: { gun: c((t) => t.how === 'gun'), interceptor: c((t) => t.how === 'interceptor'), laser: c((t) => t.how === 'laser'), destroyed: c((t) => t.how === 'destroyed') },
    collisionMiss: c((t) => t.collisionMiss),
    icp: T.filter((t: any) => t.interceptors).map((t: any) => t.interceptors).reduce((a: any, x: any) => ({ fired: a.fired + x.fired, fuseKill: a.fuseKill + x.fuseKill, fuseMiss: a.fuseMiss + x.fuseMiss, pass: a.pass + x.passedWithinRadiusNoFuse }), { fired: 0, fuseKill: 0, fuseMiss: 0, pass: 0 }),
  };
}

const scens = [...new Set([...base.trials, ...upd.trials].map((t: any) => t.scen))] as string[];
let md = `# Missile penetration benchmark\n\nBaseline: \`${base.label}\` (${base.date}); updated: \`${upd.label}\` (${upd.date}). Step rate ${base.hz ?? 40} Hz / ${upd.hz ?? 40} Hz.\n`;
md += `Defence area radius ${upd.area} m, inner defence boundary ${upd.inner} m from the defender's centre, launch distance ${upd.dist} m (+-300 m by seed), attack bearing within +-70 degrees of the bow (by seed).\n\n`;
md += `Penetration = missiles that reached the inner boundary intact / valid launches. Hit = missiles that struck the defended ship / valid launches. One trial = one missile; each run (seed) fires one salvo.\n\n`;
md += `| Scenario | Runs | Valid launches (invalid) | Entered area | Penetration baseline | Penetration updated | Change | Hit baseline | Hit updated | Change |\n|---|---|---|---|---|---|---|---|---|---|\n`;
const rows: any[] = [];
for (const s of scens) {
  const a = stats(base, s), b = stats(upd, s);
  const pa = a.crossed / Math.max(1, a.n), pb = b.crossed / Math.max(1, b.n), ha = a.hits / Math.max(1, a.n), hb = b.hits / Math.max(1, b.n);
  const ci = (k: number, n: number) => { const [lo, hi] = wilson(k, n); return `${pct(k / Math.max(1, n))} (${a.n ? (lo * 100).toFixed(1) : 0}–${(hi * 100).toFixed(1)}), ${k}/${n}`; };
  md += `| ${s} | ${a.runs} / ${b.runs} | ${a.n} (${a.invalid}) / ${b.n} (${b.invalid}) | ${a.entered} / ${b.entered} | ${ci(a.crossed, a.n)} | ${ci(b.crossed, b.n)} | ${((pb - pa) * 100 >= 0 ? '+' : '') + ((pb - pa) * 100).toFixed(1)} pp | ${ci(a.hits, a.n)} | ${ci(b.hits, b.n)} | ${((hb - ha) * 100 >= 0 ? '+' : '') + ((hb - ha) * 100).toFixed(1)} pp |\n`;
  rows.push({ s, a, b });
}
md += `\n## Outcome of every valid launch\n\n| Scenario | Version | ${OUTCOMES.join(' | ')} | killed by gun / interceptor / laser | collision misses |\n|---|---|${OUTCOMES.map(() => '---').join('|')}|---|---|\n`;
for (const { s, a, b } of rows) for (const [v, x] of [['baseline', a], ['updated', b]] as const) md += `| ${s} | ${v} | ${OUTCOMES.map((o) => x.by[o]).join(' | ')} | ${x.how.gun} / ${x.how.interceptor} / ${x.how.laser} | ${x.collisionMiss} |\n`;
md += `\n## Defender interceptors\n\n| Scenario | Version | Fired | Fuse kills | Fuse misses (jammed / evaded) | Passed within fuse radius without fusing |\n|---|---|---|---|---|---|\n`;
for (const { s, a, b } of rows) for (const [v, x] of [['baseline', a], ['updated', b]] as const) md += `| ${s} | ${v} | ${x.icp.fired} | ${x.icp.fuseKill} | ${x.icp.fuseMiss} | ${x.icp.pass} |\n`;
if (extra.length) {
  md += `\n## Additional runs\n\n| Log | Scenario | Valid launches | Penetration | Hit | Interceptor fuse pass-throughs |\n|---|---|---|---|---|---|\n`;
  for (const p of extra) { const d = load(p); for (const s of [...new Set(d.trials.map((t: any) => t.scen))] as string[]) { const x = stats(d, s); md += `| ${d.label} (${d.hz ?? 40} Hz) | ${s} | ${x.n} | ${pct(x.crossed / Math.max(1, x.n))} (${x.crossed}/${x.n}) | ${pct(x.hits / Math.max(1, x.n))} (${x.hits}/${x.n}) | ${x.icp.pass} |\n`; } }
}
writeFileSync(outPath, md);
const csv = ['version,scen,level,seed,brg,dist,missile,launchT,flight,entered,crossed,outcome,how,minDist,minBox,collisionMiss,valid,error'];
for (const [v, d] of [['baseline', base], ['updated', upd]] as const) for (const t of d.trials) csv.push([v, t.scen, t.level, t.seed, t.brg, t.dist, t.missile, t.launchT, t.flight, t.entered, t.crossed, t.outcome, t.how, t.minDist, t.minBox, t.collisionMiss, t.valid, t.error ?? ''].join(','));
writeFileSync(outPath.replace(/\.md$/, '') + '-trials.csv', csv.join('\n'));
console.log(md);
