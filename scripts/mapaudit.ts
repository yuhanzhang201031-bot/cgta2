// Map audit (headless, uses the real world generator and collision queries the server uses):
//  - inventory: build time, terrain range, land share, buildings by type, road length, bridges, tunnels, piers,
//    trees, rocks, landmarks, surface mix
//  - land: spawn clearance for the largest ground vehicle (the server's own footprint test), and a reachability
//    flood fill on a 10 m grid for that vehicle (grade limit 1:2 along the move, side slope 0.6, water, buildings
//    and boulders, bridges and tunnels)
//    from each team's spawns to every land capture point, the service point and the enemy spawns
//  - sea: the largest ship's footprint at every naval spawn, the clear turning radius around it, the spawn jitter
//    the server applies, and whether both fleets and every sea capture point share one connected body of water
//  - air: air spawn height above terrain, highest terrain against the 6000 m ceiling
// usage: npx tsx scripts/mapaudit.ts [out.json]
import { writeFileSync } from 'fs';
import { dirname } from 'path';
import { deflateSync } from 'zlib';
import { MAPS } from '../src/shared/maps';
import { buildWorld, HALF, Surf, World } from '../src/shared/world';
import { ALL_VEHICLES, isGround, isNaval, VehicleDef } from '../src/shared/vehicles';
import { hullCapsule } from '../src/shared/physics';
import { Match } from '../src/shared/match';

const out = process.argv[2];
// minimal PNG writer for the reachability maps
const CRC = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b: Buffer) => { let c = -1; for (const x of b) c = CRC[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function png(file: string, W: number, H: number, rgb: Uint8Array) {
  const chunk = (t: string, d: Buffer) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  const raw = Buffer.alloc((W * 3 + 1) * H); for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; Buffer.from(rgb.buffer, rgb.byteOffset + y * W * 3, W * 3).copy(raw, y * (W * 3 + 1) + 1); }
  writeFileSync(file, Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
const grounds = ALL_VEHICLES.filter((v) => isGround(v.cls) && v.hitboxes?.length);
const bigTank = grounds.reduce((a, b) => (hullCapsule(b).half + hullCapsule(b).r > hullCapsule(a).half + hullCapsule(a).r ? b : a));
const ships = ALL_VEHICLES.filter((v) => isNaval(v.cls) && (v.shape as any)?.L);
const bigShip = ships.reduce((a, b) => ((b.shape as any).L > (a.shape as any).L ? b : a));
const deepShip = ships.reduce((a, b) => ((b.shape as any).draft > (a.shape as any).draft ? b : a));
const SL = (bigShip.shape as any).L as number, SB = (bigShip.shape as any).B as number, DRAFT = (deepShip.shape as any).draft as number;
const MAX_GRADE = 0.5; // tracked vehicles stall near a 1:2 grade (drive force falls to 10% there in physics.ts)
const report: any = { largestGround: { id: bigTank.id, ...hullCapsule(bigTank) }, largestShip: { id: bigShip.id, L: SL, B: SB }, deepestDraft: { id: deepShip.id, draft: DRAFT }, maps: [] };
console.log(`largest ground vehicle ${bigTank.id} capsule half ${hullCapsule(bigTank).half.toFixed(2)} r ${hullCapsule(bigTank).r.toFixed(2)}; largest ship ${bigShip.id} ${SL}x${SB} m; deepest draft ${deepShip.id} ${DRAFT} m`);

function footprintDepth(w: World, x: number, z: number, heading: number, L: number, B: number) {
  // deepest seabed needed: the shallowest point under the hull (most positive height)
  const fx = Math.sin(heading), fz = Math.cos(heading);
  let worst = -1e9;
  for (let a = -L / 2; a <= L / 2; a += 6) for (let b = -B / 2; b <= B / 2; b += B / 4) {
    const px = x + fx * a + fz * b, pz = z + fz * a - fx * b;
    worst = Math.max(worst, w.heightAt(px, pz));
  }
  return worst;
}
function clearRadius(w: World, x: number, z: number, need: number, max = 2000) {
  for (let r = 20; r <= max; r += 20) for (let k = 0; k < 48; k++) {
    const a = (k / 48) * Math.PI * 2;
    if (w.heightAt(x + Math.cos(a) * r, z + Math.sin(a) * r) > need) return r - 20;
  }
  return max;
}

for (const m of MAPS) {
  const t0 = performance.now();
  const w = buildWorld(m, true);
  const buildMs = Math.round(performance.now() - t0);
  const mr: any = { id: m.id, name: m.name, buildMs };
  // ------------------------------------------------------------------ inventory
  let mn = 1e9, mx = -1e9, land = 0;
  for (const h of w.heights) { mn = Math.min(mn, h); mx = Math.max(mx, h); if (h > 0) land++; }
  const surf: Record<string, number> = {}; for (const s of w.surf) surf[Surf[s]] = (surf[Surf[s]] ?? 0) + 1;
  for (const k in surf) surf[k] = +((surf[k] / w.surf.length) * 100).toFixed(1);
  const btypes: Record<string, number> = {}; for (const b of w.buildings) btypes[b.type] = (btypes[b.type] ?? 0) + 1;
  const sizes = new Set(w.buildings.map((b) => `${b.type}:${b.w.toFixed(0)}x${b.d.toFixed(0)}x${b.h.toFixed(0)}`));
  let roadLen = 0; for (const r of w.roads) for (let i = 1; i < r.pts.length; i++) roadLen += Math.hypot(r.pts[i][0] - r.pts[i - 1][0], r.pts[i][1] - r.pts[i - 1][1]);
  mr.inventory = {
    heightRange: [Math.round(mn), Math.round(mx)], landPct: +((land / w.heights.length) * 100).toFixed(1), surfacePct: surf,
    buildings: w.buildings.length, buildingTypes: btypes, distinctBuildingSizes: sizes.size, roads: w.roads.length, roadKm: +(roadLen / 1000).toFixed(1),
    roadKinds: w.roads.reduce((o: any, r) => ((o[r.kind] = (o[r.kind] ?? 0) + 1), o), {}), bridges: w.bridges.length, tunnels: w.tunnels.length, piers: w.piers.length,
    airfields: w.airfields.length, trees: w.trees.length / 6, rocks: w.rocks.length / 5, landmarks: w.landmarks.map((l) => l.name),
    captures: w.captures.map((c) => `${c.id}:${c.kind}`),
  };
  // ------------------------------------------------------------------ land
  const match = new Match({ name: 'audit', map: m.id, mode: 'combined', objective: 'conquest', isPublic: false, maxPlayers: 1, teamSize: 1, bots: false } as any, () => {}, w);
  const spawnClear = [0, 1].map((t) => w.spawns[t].ground.map((g) => match.groundSpotClear(bigTank, g.x, g.z, g.heading)));
  // reachability grid
  const S = 10, N = Math.floor((HALF * 2) / S), idx = (i: number, j: number) => j * N + i;
  const hgt = new Float32Array(N * N), ok = new Uint8Array(N * N);
  const { r } = hullCapsule(bigTank);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = -HALF + (i + 0.5) * S, z = -HALF + (j + 0.5) * S;
    const h = w.groundAt(x, z); hgt[idx(i, j)] = h;
    // on a bridge deck or pier only the grade along the move counts (the deck edge is not a slope)
    const deck = h > w.heightAt(x, z) + 0.5;
    const sx = deck ? 0 : (w.groundAt(x + 3, z) - w.groundAt(x - 3, z)) / 6, sz = deck ? 0 : (w.groundAt(x, z + 3) - w.groundAt(x, z - 3)) / 6;
    ok[idx(i, j)] = w.inBounds(x, z, 40) && h > -1 && Math.hypot(sx, sz) <= 0.6 && w.circleClear(x, h + 0.3, z, r) ? 1 : 0;
  }
  const cellOf = (x: number, z: number) => [Math.floor((x + HALF) / S), Math.floor((z + HALF) / S)];
  // tunnels: link the cells at the two portals
  const links = new Map<number, number[]>();
  for (const tn of w.tunnels) {
    const [ai, aj] = cellOf(tn.x1, tn.z1), [bi, bj] = cellOf(tn.x2, tn.z2);
    const a = idx(ai, aj), b = idx(bi, bj);
    (links.get(a) ?? links.set(a, []).get(a)!).push(b); (links.get(b) ?? links.set(b, []).get(b)!).push(a);
  }
  const flood = (seeds: { x: number; z: number }[]) => {
    const seen = new Uint8Array(N * N), q: number[] = [];
    for (const s of seeds) { const [i, j] = cellOf(s.x, s.z); const k = idx(i, j); if (!seen[k]) { seen[k] = 1; q.push(k); } }
    let n = 0;
    while (q.length) {
      const k = q.pop()!; n++;
      const i = k % N, j = (k / N) | 0;
      const nb: number[] = [];
      if (i > 0) nb.push(k - 1); if (i < N - 1) nb.push(k + 1); if (j > 0) nb.push(k - N); if (j < N - 1) nb.push(k + N);
      for (const t of links.get(k) ?? []) nb.push(t);
      for (const t of nb) {
        if (seen[t] || !ok[t]) continue;
        if (Math.abs(hgt[t] - hgt[k]) / S > MAX_GRADE && !links.get(k)?.includes(t)) continue;
        seen[t] = 1; q.push(t);
      }
    }
    return { seen, n };
  };
  const nearReach = (seen: Uint8Array, x: number, z: number, rad: number) => {
    const [ci, cj] = cellOf(x, z), R = Math.ceil(rad / S);
    let hit = 0, tot = 0;
    for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) {
      if (di * di + dj * dj > R * R) continue; const i = ci + di, j = cj + dj; if (i < 0 || j < 0 || i >= N || j >= N) continue;
      if (ok[idx(i, j)]) { tot++; if (seen[idx(i, j)]) hit++; }
    }
    return tot ? +(hit / tot).toFixed(2) : 0;
  };
  let passable = 0; for (let k = 0; k < N * N; k++) if (ok[k]) passable++;
  mr.land = { spawnClear, teams: [] as any[] };
  for (let t = 0; t < 2; t++) {
    const f = flood(w.spawns[t].ground);
    const caps = w.captures.filter((c) => c.kind === 'land').map((c) => ({ id: c.id, reachShare: nearReach(f.seen, c.x, c.z, c.r) }));
    const svc = w.service.filter((s) => s.team === t && s.kind === 'ground').map((s) => nearReach(f.seen, s.x, s.z, s.r));
    const enemy = w.spawns[1 - t].ground.map((g) => nearReach(f.seen, g.x, g.z, 30));
    if (out && t === 0) {
      // picture (north up): green reachable, red passable but cut off, grey blocked (buildings, boulders, steep),
      // blue water; roads white where reachable, magenta where cut off; capture circles black, tunnels cyan
      const img = new Uint8Array(N * N * 3);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const k = idx(i, j), o = ((N - 1 - j) * N + i) * 3, h = hgt[k];
        let c: number[];
        if (h <= -1) c = [20, 60 + Math.max(0, 80 + h), 140 + Math.max(0, 60 + h)];
        else if (!ok[k]) c = [90, 90, 90];
        else if (f.seen[k]) { const v = Math.min(1, h / 900); c = [60 + v * 120, 150 + v * 60, 60 + v * 120]; }
        else c = [210, 60, 50];
        img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2];
      }
      const dot = (x: number, z: number, c: number[]) => { const [i, j] = cellOf(x, z); if (i < 0 || j < 0 || i >= N || j >= N) return; const o = ((N - 1 - j) * N + i) * 3; img[o] = c[0]; img[o + 1] = c[1]; img[o + 2] = c[2]; };
      for (const rd of w.roads) for (let q = 1; q < rd.pts.length; q++) { const [ax, az] = rd.pts[q - 1], [bx, bz] = rd.pts[q]; const L = Math.hypot(bx - ax, bz - az); for (let d = 0; d <= L; d += 4) { const x = ax + ((bx - ax) * d) / L, z = az + ((bz - az) * d) / L; const [i, j] = cellOf(x, z); const k = idx(i, j); dot(x, z, f.seen[k] ? [245, 245, 235] : ok[k] ? [230, 40, 200] : [120, 20, 110]); } }
      for (const tn of w.tunnels) for (let d = 0; d <= 1; d += 0.01) dot(tn.x1 + (tn.x2 - tn.x1) * d, tn.z1 + (tn.z2 - tn.z1) * d, [0, 230, 230]);
      for (const c of w.captures) for (let a = 0; a < 6.283; a += 0.01) dot(c.x + Math.cos(a) * c.r, c.z + Math.sin(a) * c.r, [0, 0, 0]);
      for (const g of w.spawns[0].ground) for (let a = 0; a < 6.283; a += 0.1) dot(g.x + Math.cos(a) * 25, g.z + Math.sin(a) * 25, [40, 90, 255]);
      for (const g of w.spawns[1].ground) for (let a = 0; a < 6.283; a += 0.1) dot(g.x + Math.cos(a) * 25, g.z + Math.sin(a) * 25, [255, 140, 0]);
      png(`${dirname(out)}/reach-${m.id}.png`, N, N, img);
    }
    mr.land.teams.push({ team: t, reachableKm2: +((f.n * S * S) / 1e6).toFixed(1), passableKm2: +((passable * S * S) / 1e6).toFixed(1), captures: caps, service: svc, enemySpawns: enemy });
  }
  // ------------------------------------------------------------------ sea
  const need = -(DRAFT + 1.5);
  const navalSpawns = [0, 1].map((t) => w.spawns[t].naval.map((n) => {
    const fp = footprintDepth(w, n.x, n.z, n.heading, SL, SB);
    return { x: Math.round(n.x), z: Math.round(n.z), footprintShallowest: +fp.toFixed(1), footprintOk: fp < need, clearRadius: clearRadius(w, n.x, n.z, need) };
  }));
  // the server's jitter (+-500 m, accepted when the centre is deeper than 20 m): how often the hull would touch ground
  let jitterTried = 0, jitterBad = 0;
  for (let t = 0; t < 2; t++) for (const n of w.spawns[t].naval) for (let k = 0; k < 120; k++) {
    const x = n.x + ((k * 37) % 101 / 100 - 0.5) * 1000, z = n.z + ((k * 61) % 103 / 102 - 0.5) * 1000;
    if (w.heightAt(x, z) > -20) continue;
    jitterTried++; if (footprintDepth(w, x, z, n.heading, SL, SB) >= need) jitterBad++;
  }
  // connectivity of deep water (20 m grid, a cell counts only when the half beam around it is deep too)
  const S2 = 20, N2 = Math.floor((HALF * 2) / S2), deep = new Uint8Array(N2 * N2);
  for (let j = 0; j < N2; j++) for (let i = 0; i < N2; i++) {
    const x = -HALF + (i + 0.5) * S2, z = -HALF + (j + 0.5) * S2;
    let d = w.inBounds(x, z, 60) && w.heightAt(x, z) < need;
    for (let k = 0; k < 8 && d; k++) { const a = (k / 8) * Math.PI * 2; if (w.heightAt(x + Math.cos(a) * SB, z + Math.sin(a) * SB) >= need) d = false; }
    deep[j * N2 + i] = d ? 1 : 0;
  }
  const comp = new Int32Array(N2 * N2).fill(-1); let nComp = 0; const compSize: number[] = [];
  for (let s = 0; s < N2 * N2; s++) {
    if (!deep[s] || comp[s] >= 0) continue;
    const q = [s]; comp[s] = nComp; let n = 0;
    while (q.length) { const k = q.pop()!; n++; const i = k % N2; for (const t of [k - 1, k + 1, k - N2, k + N2]) { if (t < 0 || t >= N2 * N2 || (t === k - 1 && i === 0) || (t === k + 1 && i === N2 - 1)) continue; if (deep[t] && comp[t] < 0) { comp[t] = nComp; q.push(t); } } }
    compSize.push(n); nComp++;
  }
  const compAt = (x: number, z: number) => { const i = Math.floor((x + HALF) / S2), j = Math.floor((z + HALF) / S2); for (let R = 0; R < 8; R++) for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const c = comp[(j + dj) * N2 + i + di]; if (c >= 0) return c; } return -1; };
  const fleetComp = [0, 1].map((t) => w.spawns[t].naval.map((n) => compAt(n.x, n.z)));
  const seaCaps = w.captures.filter((c) => c.kind === 'sea').map((c) => ({ id: c.id, comp: compAt(c.x, c.z) }));
  const main = fleetComp[0][0];
  mr.sea = {
    draftNeeded: -need, spawns: navalSpawns, jitter: { tried: jitterTried, hullAground: jitterBad },
    deepWaterKm2: main >= 0 ? +((compSize[main] * S2 * S2) / 1e6).toFixed(1) : 0,
    connected: fleetComp.flat().every((c) => c === main && c >= 0) && seaCaps.every((c) => c.comp === main),
    seaCaptures: seaCaps.map((c) => `${c.id}:${c.comp === main ? 'connected' : 'separate'}`),
    service: w.service.filter((s) => s.kind === 'naval').map((s) => ({ team: s.team, depth: +(-w.heightAt(s.x, s.z)).toFixed(1), connected: compAt(s.x, s.z) === main })),
  };
  // ------------------------------------------------------------------ air
  mr.air = {
    spawnsAGL: [0, 1].map((t) => w.spawns[t].air.map((a) => Math.round((a.y ?? 1500) - w.heightAt(a.x, a.z)))),
    highestTerrain: Math.round(mx), ceiling: 6000, skyAboveHighestTerrain: Math.round(6000 - mx),
    runways: w.airfields.map((af) => { const hs = [-0.45, 0, 0.45].map((f) => w.heightAt(af.x + Math.sin(af.heading) * af.length * f, af.z + Math.cos(af.heading) * af.length * f)); return { team: af.team, length: af.length, y: af.y, terrainUnder: hs.map((h) => +h.toFixed(1)) }; }),
  };
  report.maps.push(mr);
  console.log(`\n== ${m.name} (${buildMs} ms) h[${mn.toFixed(0)},${mx.toFixed(0)}] land ${mr.inventory.landPct}% bld ${w.buildings.length} (${sizes.size} sizes) roads ${mr.inventory.roadKm} km bridges ${w.bridges.length} tunnels ${w.tunnels.length}`);
  console.log(' ground spawn clear for', bigTank.id, JSON.stringify(spawnClear));
  for (const t of mr.land.teams) console.log(` team ${t.team}: reach ${t.reachableKm2}/${t.passableKm2} km2 captures ${t.captures.map((c: any) => c.id + '=' + c.reachShare).join(' ')} service ${t.service} enemy spawns ${t.enemySpawns}`);
  console.log(' naval spawns', JSON.stringify(navalSpawns.map((l) => l.map((s) => `${s.footprintOk ? 'ok' : 'AGROUND'} r${s.clearRadius}`))), 'jitter', JSON.stringify(mr.sea.jitter), 'connected', mr.sea.connected, mr.sea.seaCaptures.join(' '), 'deep', mr.sea.deepWaterKm2, 'km2');
  console.log(' air AGL', JSON.stringify(mr.air.spawnsAGL), 'sky above highest terrain', mr.air.skyAboveHighestTerrain);
}
if (out) writeFileSync(out, JSON.stringify(report, null, 1));
