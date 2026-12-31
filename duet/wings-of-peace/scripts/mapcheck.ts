import { MAPS } from '../src/shared/maps';
import { buildWorld, Surf } from '../src/shared/world';
for (const m of MAPS) {
  const t0 = performance.now();
  const w = buildWorld(m, true);
  const t1 = performance.now();
  let mn = 1e9, mx = -1e9, land = 0;
  for (const h of w.heights) { mn = Math.min(mn, h); mx = Math.max(mx, h); if (h > 0) land++; }
  const surfCount = new Array(10).fill(0); for (const s of w.surf) surfCount[s]++;
  console.log(`\n== ${m.name}: ${(t1 - t0).toFixed(0)}ms h[${mn.toFixed(0)},${mx.toFixed(0)}] land ${(land / w.heights.length * 100).toFixed(0)}% bld ${w.buildings.length} roads ${w.roads.length} trees ${w.trees.length / 6} rocks ${w.rocks.length / 5}`);
  console.log(' surf', surfCount.map((c, i) => Surf[i] + ':' + (c / w.surf.length * 100).toFixed(1)).join(' '));
  for (const af of w.airfields) {
    const hs = [-0.45, -0.2, 0, 0.2, 0.45].map(f => w.heightAt(af.x + Math.sin(af.heading) * af.length * f, af.z + Math.cos(af.heading) * af.length * f).toFixed(1));
    console.log(` airfield t${af.team} y=${af.y} runway heights ${hs.join(',')}`);
  }
  for (let t = 0; t < 2; t++) {
    const s = w.spawns[t];
    console.log(` t${t} ground`, s.ground.map(p => w.groundAt(p.x, p.z).toFixed(0) + (w.pointInBuilding(p.x, w.groundAt(p.x, p.z) + 1, p.z) ? '!B' : '')).join(','), 'naval depth', s.naval.map(p => w.heightAt(p.x, p.z).toFixed(0)).join(','), 'air', s.air.map(p => (p.y! - w.heightAt(p.x, p.z)).toFixed(0)).join(','));
  }
  console.log(' captures', w.captures.map(c => `${c.id}:${c.kind}:${w.heightAt(c.x, c.z).toFixed(0)}`).join(' '));
  console.log(' service', w.service.map(c => `${c.kind}:t${c.team}:${w.heightAt(c.x, c.z).toFixed(0)}`).join(' '));
  console.log(' piers', w.piers.map(p => `${w.heightAt(p.x, p.z).toFixed(0)}`).join(' '), 'bridges', w.bridges.map(b => `${b.y1}/${w.heightAt((b.x1 + b.x2) / 2, (b.z1 + b.z2) / 2).toFixed(0)}`).join(' '), 'lasers', w.laserSites.map(l => w.heightAt(l.x, l.z).toFixed(0)).join(','));
}
