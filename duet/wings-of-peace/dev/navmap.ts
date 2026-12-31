// Picture of the bot navigation grid and the routes bots take: one pixel per grid cell (8 m), dark where a tank
// cannot go (buildings, boulders), blue for water, grey for cells close to walls, and red routes from the ground spawn
// slots of a team to each land capture point, over the straight line (yellow) bots used to drive.
// Usage: npx tsx dev/navmap.ts <map> <team> <x0> <z0> <x1> <z1> <out.ppm>   (convert to PNG with any image tool)
import { writeFileSync } from 'node:fs';
import { buildWorld } from '../src/shared/world';
import { MAPS } from '../src/shared/maps';
import { NAV_CELL, findGroundPath, navPassable } from '../src/shared/nav';
const [map, team, x0, z0, x1, z1, out] = [process.argv[2], ...process.argv.slice(3, 8).map(Number), process.argv[8]] as [string, number, number, number, number, number, string];
const w = buildWorld(MAPS.find((m) => m.id === map)!, false);
const W = Math.ceil((x1 - x0) / NAV_CELL), H = Math.ceil((z1 - z0) / NAV_CELL);
const px = new Uint8Array(W * H * 3);
const put = (x: number, z: number, c: number[]) => {
  const i = Math.floor((x - x0) / NAV_CELL), j = Math.floor((z - z0) / NAV_CELL);
  if (i < 0 || j < 0 || i >= W || j >= H) return;
  px.set(c, (j * W + i) * 3);
};
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
  const x = x0 + (i + 0.5) * NAV_CELL, z = z0 + (j + 0.5) * NAV_CELL;
  const g = w.groundAt(x, z);
  const c = g < -1.2 ? [70, 110, 160] : !navPassable(w, x, z) ? [40, 40, 44] : w.circleClear(x, g + 0.3, z, 8) ? [205, 200, 185] : [150, 148, 140];
  const shade = g < -1.2 ? 1 : 0.85 + 0.15 * Math.min(1, Math.max(0, g / 200));
  px.set(c.map((v) => Math.round(v * shade)), (j * W + i) * 3);
}
const line = (ax: number, az: number, bx: number, bz: number, c: number[], dash = false) => {
  const n = Math.ceil(Math.hypot(bx - ax, bz - az) / (NAV_CELL / 3));
  for (let k = 0; k <= n; k++) if (!dash || Math.floor(k / 6) % 2 === 0) put(ax + (bx - ax) * k / n, az + (bz - az) * k / n, c);
};
const caps = w.captures.filter((c) => c.kind === 'land');
for (const c of caps) for (const g of w.spawns[team].ground) line(g.x, g.z, c.x, c.z, [235, 200, 40], true);
for (const c of caps) for (const g of w.spawns[team].ground) {
  const p = findGroundPath(w, g.x, g.z, c.x, c.z, 400000);
  if (!p) continue;
  let x = g.x, z = g.z;
  for (let i = 0; i < p.length; i += 2) { line(x, z, p[i], p[i + 1], [215, 40, 40]); x = p[i]; z = p[i + 1]; }
}
for (const c of caps) for (let a = 0; a < 6.3; a += 0.05) put(c.x + Math.cos(a) * 60, c.z + Math.sin(a) * 60, [40, 200, 90]);
// rows run from high z (top) to low z (bottom)
const flipped = new Uint8Array(px.length);
for (let j = 0; j < H; j++) flipped.set(px.subarray((H - 1 - j) * W * 3, (H - j) * W * 3), j * W * 3);
writeFileSync(out, Buffer.concat([Buffer.from(`P6 ${W} ${H} 255\n`), Buffer.from(flipped)]));
console.log(`${out}: ${W} x ${H} px, ${NAV_CELL} m per pixel`);
