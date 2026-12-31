// The four battle maps. Each generator sculpts the heightfield and places structures deterministically.
import { clamp, lerp, smoothstep } from './noise';
import { HALF, MapDef, Surf, WorldGen } from './world';
import { FRONT_MAPS } from './airfrontMaps';

const gauss = (d: number, r: number) => Math.exp(-(d * d) / (r * r));

// ------------------------------------------------------------------------------------------------
// Map 1: Pacific Island
const pacific: MapDef = {
  id: 'pacific', name: 'Pacific Island', seed: 1201,
  description: 'Volcanic jungle island with beaches, cliffs, a harbor town and two opposing airfields.',
  env: { sunElevation: 38, sunAzimuth: 140, turbidity: 6, rayleigh: 1.6, fogColor: 0xa9c6dc, fogDensity: 0.000085, exposure: 0.62, cloudCover: 0.45, laserWeather: 0.85, weatherName: 'Humid tropical', rain: 0 },
  palette: { grass: 0x4f7a2e, grass2: 0x3b6324, forest: 0x2c4f1c, sand: 0xd9c89a, rock: 0x5a524a, snow: 0xffffff, dirt: 0x7a6040, urban: 0x8a8680, seabed: 0xc2b48a, water: 0x1e7a8c, waterDeep: 0x0a3550 },
  generate(g) {
    const n = g.n;
    g.heightField((x, z) => {
      const ang = Math.atan2(z, x);
      const R = 3500 + n.fbm(Math.cos(ang) * 1.7 + 3, Math.sin(ang) * 1.7, 3) * 650;
      const d = Math.hypot(x, z * 1.05);
      const t = clamp(1 - d / R, -1, 1);
      let h: number;
      if (t > 0) {
        h = 6 + Math.pow(t, 0.9) * 170 + n.fbm(x * 0.0009, z * 0.0009, 5) * 70 * t + n.ridged(x * 0.0016, z * 0.0016, 4) * 40 * smoothstep(0.1, 0.5, t);
        // east coast cliffs
        const cliff = smoothstep(1200, 2600, x) * smoothstep(0.0, 0.08, t);
        h += cliff * 60;
      } else {
        h = 6 + t * 900; // drop to seafloor
        h = Math.max(h, -140 + n.fbm(x * 0.001, z * 0.001) * 20);
      }
      // volcano with crater
      const dv = Math.hypot(x - 500, z - 1500);
      h += 640 * gauss(dv, 1000) * (1 + n.fbm(x * 0.003, z * 0.003, 3) * 0.15) - 130 * gauss(dv, 170);
      // southern bay for the harbor
      h -= 90 * gauss(Math.hypot(x - 0, z + 3400), 650);
      return h;
    });
    // structures
    // both airfields sit below the surrounding hills: a long ramp (not a 1:1 wall) lets ground vehicles drive
    // down to the apron service point
    g.airfield(0, -2550, -300, 0.05, 22, 1500, 320);
    g.airfield(1, 2650, -350, -0.06, 26, 1500, 320);
    g.harbor(0, -3000, 0, 3, 3.5);
    g.flattenRect(0, -2860, 600, 160, 0, 3.5, 80, Surf.Urban);
    g.town(0, -2550, 360, 0, 85, 'village', 6);
    g.town(-200, -900, 330, 0.3, 80, 'village');
    // roads
    g.road([[-2380, -1100], [-1900, -1700], [-1100, -1500], [-400, -1000], [0, -900]], 12);
    g.road([[0, -900], [600, -1000], [1300, -1500], [2000, -1600], [2480, -1150]], 12);
    g.road([[0, -900], [-100, -1500], [0, -2100], [0, -2700]], 12);
    g.road([[-2380, 500], [-1900, 1600], [-1100, 2700], [-300, 3150], [600, 3200], [1600, 2700], [2400, 1700], [2500, 500]], 10);
    // coast tracks to the harbour run along the hillside above the bay and stop at the shore (they used to cut across the water)
    g.road([[-2600, -2100], [-2000, -2450], [-1500, -2650], [-1000, -2800], [-760, -2860]], 9, 'dirt');
    g.road([[760, -2860], [1000, -2800], [1500, -2650], [2000, -2450], [2600, -2100]], 9, 'dirt');
    g.town(-350, 3100, 220, 0.5, 70, 'village');
    g.building(560, 1490, 30, 30, 8, 0, 'bunker', 0x6a6a64, g.w.heightAt(560, 1490) + 0);
    g.building(-1200, -3300, 10, 10, 26, 0, 'lighthouse', 0xf0f0f0);
    // gameplay markers
    g.addCapture('A', 'Harbor', 0, -2850, 170);
    g.addCapture('B', 'Jungle Village', -200, -900, 160);
    g.addCapture('C', 'North Beach', -350, 3150, 160);
    g.addCapture('D', 'Southern Strait', 0, -4300, 800, 'sea');
    g.w.service.push({ team: 0, x: -1600, z: -3700, r: 300, kind: 'naval' }, { team: 1, x: 1600, z: -3700, r: 300, kind: 'naval' });
    g.spawnZone(0, -2150, -1300, 1.2);
    g.spawnZone(1, 2250, -1300, -1.2);
    g.w.spawns[0].naval.push({ x: -4500, z: -3800, heading: 1.3 }, { x: -4300, z: -4300, heading: 1.3 }, { x: -4700, z: -3200, heading: 1.3 });
    g.w.spawns[1].naval.push({ x: 4500, z: -3800, heading: -1.3 }, { x: 4300, z: -4300, heading: -1.3 }, { x: 4700, z: -3200, heading: -1.3 });
    g.w.spawns[0].air.push({ x: -4800, z: 0, y: 1400, heading: Math.PI / 2 }, { x: -4800, z: 600, y: 1600, heading: Math.PI / 2 });
    g.w.spawns[1].air.push({ x: 4800, z: 0, y: 1400, heading: -Math.PI / 2 }, { x: 4800, z: 600, y: 1600, heading: -Math.PI / 2 });
    g.w.landmarks.push({ x: 500, z: 1500, name: 'Volcano' });
    g.finalize({ beach: 9, base: (x, z, h, s) => (h > 420 ? Surf.Rock : h > 300 && s > 0.3 ? Surf.Dirt : n.noise(x * 0.002, z * 0.002) > 0.2 ? Surf.Forest : Surf.Grass) });
    g.scatterTrees(16000, (x, z, h, s) => (h < 8 ? 0 : h > 420 ? 0 : s > 0.7 ? 0.1 : 0.55 + 0.45 * n.noise(x * 0.002, z * 0.002)), (x, z, h) => (h < 30 ? 0 : h > 250 ? 1 : n.noise(x * 0.01, z * 0.01) > 0.3 ? 5 : n.noise(x * 0.004, z * 0.01) > -0.2 ? 1 : 0), [0.9, 1.5]);
    g.scatterTrees(1800, (x, z, h) => (h > 2 && h < 14 ? 0.9 : 0), () => 0, [0.9, 1.3]);
    g.scatterRocks(900, (x, z, h, s) => (h < -2 ? 0 : s > 0.45 ? 0.8 : h < 6 ? 0.2 : 0.05));
  },
};

// ------------------------------------------------------------------------------------------------
// Map 2: Desert Frontier
const desert: MapDef = {
  id: 'desert', name: 'Desert Frontier', seed: 2207,
  description: 'Dunes and rocky canyons around a frontier town, an industrial zone, two airfields and a coastal port.',
  env: { sunElevation: 52, sunAzimuth: 200, turbidity: 9, rayleigh: 1.1, fogColor: 0xd7c7a8, fogDensity: 0.00007, exposure: 0.55, cloudCover: 0.12, laserWeather: 0.9, weatherName: 'Dry, light dust', rain: 0 },
  palette: { grass: 0xc8a46a, grass2: 0xb88f58, forest: 0x8a7a4a, sand: 0xdcc08a, rock: 0x8e6a4a, snow: 0xffffff, dirt: 0xa07a50, urban: 0xa49a88, seabed: 0xcdb98a, water: 0x2a8a98, waterDeep: 0x0c3c5a },
  generate(g) {
    const n = g.n, n2 = g.n2;
    const coast = (x: number) => -2700 + n.fbm(x * 0.0006, 7.3, 3) * 380;
    g.heightField((x, z) => {
      const cz = coast(x);
      const land = smoothstep(cz - 150, cz + 350, z);
      let h = 28 + n.fbm(x * 0.0004, z * 0.0004, 4) * 30;
      // dunes: anisotropic ridges
      const dune = n2.ridged(x * 0.0022 + z * 0.0006, z * 0.0009, 3);
      h += dune * 26 * smoothstep(-1500, 0, z) * (1 - gauss(Math.hypot(x, z - 200), 900));
      // northern mesas and rocky plateau
      const mesa = smoothstep(0.15, 0.3, n.fbm(x * 0.0007 + 11, z * 0.0007 - 4, 4));
      h += mesa * 70 * smoothstep(-600, 1500, z);
      h += smoothstep(2600, 4400, z) * 140 * (0.6 + 0.4 * n.ridged(x * 0.001, z * 0.001, 4));
      // canyon from north to the coast, west of town
      const cx = -900 + Math.sin(z * 0.0012) * 260 + n.fbm(z * 0.001, 3.3) * 120;
      const cw = Math.abs(x - cx);
      const canyon = 1 - smoothstep(60, 190, cw);
      h = Math.max(Math.min(h, 7), h - canyon * 62 * smoothstep(-2300, -1600, z));
      // second canyon branch to the east
      const cx2 = 1900 + Math.sin(z * 0.0016 + 2) * 200;
      h -= (1 - smoothstep(50, 170, Math.abs(x - cx2))) * 48 * smoothstep(-200, 600, z) * (1 - smoothstep(3200, 3800, z));
      return lerp(-70 + n.fbm(x * 0.001, z * 0.001) * 10 + (z - cz) * 0.02, h, land);
    });
    g.airfield(0, -3300, 1300, 0.12, 40);
    g.airfield(1, 3300, 1400, -0.1, 42);
    g.harbor(1500, -2620, 0, 3, 4);
    g.flattenRect(1500, -2450, 700, 220, 0, 4, 120, Surf.Urban);
    g.town(0, 250, 620, 0.12, 95, 'desert', 34);
    g.town(1450, -1650, 420, 0.0, 120, 'industrial', 14);
    g.town(-2400, -1500, 230, -0.2, 80, 'desert');
    // highway and roads
    g.road([[-3100, 1150], [-2300, 700], [-1500, 400], [-600, 300], [600, 250], [1500, 500], [2300, 800], [3100, 1250]], 16, 'highway', 2);
    g.road([[0, 250], [200, -500], [700, -1100], [1300, -1500], [1500, -2300]], 13, 'road', 2);
    // The old polyline went beside the canyon deck. Link each end to
    // the bridge itself, and keep the valley floor intact underneath it.
    const westY=g.w.heightAt(-1320,-986)+.2,eastY=g.w.heightAt(-905,-1102)+.2;
    g.road([[-600,300],[-900,-500],[-786,-847],[-774,-1020],[-823,-1122],[-905,-1102]],11,'road',2,{pinEnd:eastY,grade:.09,maxGrade:.15});
    g.road([[-1320,-986],[-1468,-946],[-1760,-1008],[-2140,-1322],[-2400,-1500]],11,'road',2,{pinStart:westY,grade:.09,maxGrade:.15});
    g.road([[-2400, -1500], [-1500, -2350], [-200, -2420], [900, -2450]], 9, 'dirt', 3, {banks:true});
    g.road([[600, 250], [900, 1200], [1100, 2400]], 9, 'dirt', 2);
    g.road([[-1500, 400], [-1200, 1600], [-1300, 2800]], 9, 'dirt', 2);
    // canyon bridge spans rim to rim, deck ends level with each rim
    g.bridge(-1320,-986,-905,-1102,westY,eastY,12);
    // oil tanks / industry details
    for (let i = 0; i < 6; i++) g.building(2050 + (i % 3) * 45, -1900 + Math.floor(i / 3) * 45, 34, 34, 18, 0, 'tank', 0xd8d4c8);
    g.building(1150, -1300, 10, 10, 60, 0, 'chimney', 0x8a7a6a);
    g.building(0, 250, 30, 30, 26, 0, 'dome', 0xe0d0a0, 34);
    g.addCapture('A', 'Frontier Town', 0, 250, 190);
    g.addCapture('B', 'Refinery', 1450, -1650, 180);
    g.addCapture('C', 'Canyon Bridge', -1000, -1080, 160);
    g.addCapture('D', 'Port Approaches', 0, -3700, 800, 'sea');
    g.w.service.push({ team: 0, x: -2500, z: -3900, r: 320, kind: 'naval' }, { team: 1, x: 3200, z: -3900, r: 320, kind: 'naval' });
    g.spawnZone(0, -2800, 300, 1.6);
    g.spawnZone(1, 2800, 300, -1.6);
    g.w.spawns[0].naval.push({ x: -4400, z: -4200, heading: 1.4 }, { x: -4200, z: -4600, heading: 1.4 }, { x: -4600, z: -3700, heading: 1.4 });
    g.w.spawns[1].naval.push({ x: 4400, z: -4200, heading: -1.4 }, { x: 4200, z: -4600, heading: -1.4 }, { x: 4600, z: -3700, heading: -1.4 });
    g.w.spawns[0].air.push({ x: -4800, z: 1500, y: 1500, heading: Math.PI / 2 }, { x: -4800, z: 2100, y: 1700, heading: Math.PI / 2 });
    g.w.spawns[1].air.push({ x: 4800, z: 1500, y: 1500, heading: -Math.PI / 2 }, { x: 4800, z: 2100, y: 1700, heading: -Math.PI / 2 });
    g.finalize({ beach: 5, base: (x, z, h, s) => (s > 0.42 ? Surf.Rock : h > 120 && s > 0.2 ? Surf.Rock : n.noise(x * 0.003, z * 0.003) > 0.35 ? Surf.Dirt : Surf.Sand) });
    g.scatterTrees(1200, (x, z, h) => (h > 2 && h < 10 ? 0.6 : Math.hypot(x, z - 250) < 900 ? 0.25 : 0.02), (x, z, h) => (h < 12 || Math.hypot(x, z - 250) < 900 ? 0 : g.rng.chance(0.5) ? 4 : 3), [0.8, 1.3]);
    g.scatterTrees(3000, (x, z, h, s) => (s < 0.3 ? 0.4 : 0), () => 3, [0.5, 1.0]);
    g.scatterRocks(2200, (x, z, h, s) => (s > 0.35 ? 0.9 : 0.1));
  },
};

// ------------------------------------------------------------------------------------------------
// Map 3: Alpine Coast
const alpine: MapDef = {
  id: 'alpine', name: 'Alpine Coast', seed: 3313,
  description: 'Steep forested mountains, valleys, bridges and a tunnel above a deep-water fjord harbor.',
  env: { sunElevation: 26, sunAzimuth: 120, turbidity: 3.5, rayleigh: 2.2, fogColor: 0xb8c6d4, fogDensity: 0.00011, exposure: 0.6, cloudCover: 0.65, laserWeather: 0.7, weatherName: 'Overcast, damp air', rain: 0.25 },
  palette: { grass: 0x5d7a3a, grass2: 0x4a6a30, forest: 0x2c4424, sand: 0xb8ac90, rock: 0x6a6662, snow: 0xf4f6f8, dirt: 0x6a5a44, urban: 0x8a8884, seabed: 0x6a6a5a, water: 0x1c5a70, waterDeep: 0x082a40 },
  generate(g) {
    const n = g.n;
    const fjordX = (z: number) => 700 + Math.sin(z * 0.0011) * 180;
    g.heightField((x, z) => {
      const coastZ = -2100 + n.fbm(x * 0.0005, 2.1, 3) * 300;
      const land = smoothstep(coastZ - 250, coastZ + 300, z);
      // mountains rising to the north
      const north = smoothstep(-1800, 3500, z);
      let h = 20 + north * 320 + n.fbm(x * 0.0006, z * 0.0006, 5) * 120;
      h += Math.pow(n.ridged(x * 0.0007, z * 0.0007, 5), 1.6) * (180 + north * 900);
      // central river valley running north-south into the fjord
      const vx = fjordX(z) + n.fbm(z * 0.0008, 9.1) * 160;
      const vd = Math.abs(x - vx);
      h = lerp(h, 15 + north * 140, 1 - smoothstep(150, 700, vd));
      // western and eastern valleys for airfields
      h = lerp(h, 70 + north * 60, gauss(Math.hypot((x + 3000) * 0.6, z - 700), 900));
      h = lerp(h, 120, gauss(Math.hypot((x - 3300) * 0.6, z - 300), 800));
      // ridge crossed by the tunnel
      h += 240 * gauss(x - 2250, 220) * smoothstep(-900, -300, z) * (1 - smoothstep(1300, 1800, z));
      let out = lerp(-90 + n.fbm(x * 0.001, z * 0.001) * 20, h, land);
      // fjord
      const fd = Math.abs(x - fjordX(z));
      const fj = (1 - smoothstep(120, 360, fd)) * (1 - smoothstep(-400, 100, z));
      out = lerp(out, -60, fj);
      return out;
    });
    g.airfield(0, -3050, 700, 0.0, 72);
    g.airfield(1, 3300, 300, 0.05, 120, 1400);
    g.harbor(fjordX(-150) + 260, -260, Math.PI / 2, 2, 4);
    // the harbor town sits on the flat valley floor at the head of the fjord (it used to hang on the 35-degree
    // hillside east of the quay, where its streets stepped by up to 20 m and tanks could not reach the capture point)
    g.town(760, 260, 170, 0.05, 70, 'alpine');
    // Mountain Pass village on a terrace cut into the saddle between the western plateau and the valley
    g.flattenCircle(-350, 1250, 170, 410, 110);
    g.town(-1500, -1250, 320, 0.25, 80, 'alpine');
    g.town(1900, -1350, 280, -0.2, 80, 'alpine');
    g.town(-350, 1250, 165, 0.4, 70, 'alpine');
    // roads: coastal road with the fjord bridge, valley road, tunnel road
    const bz = -1200, bx1 = fjordX(bz) - 330, bx2 = fjordX(bz) + 330;
    // the deck runs from the end of the coast road down to the far bank, so neither end meets a step
    const coastRd = g.road([[-2900, -100], [-2400, -800], [-1500, -1250], [-800, -1300], [bx1 - 150, bz]], 11);
    const by1 = coastRd.ys![coastRd.ys!.length - 1], by2 = Math.max(42, g.w.heightAt(bx2 + 150, bz));
    g.bridge(bx1 - 150, bz, bx2 + 150, bz, by1, by2, 13);
    g.road([[bx2 + 150, bz], [1300, -1300], [1900, -1350]], 11, 'road', 1.5, { pinStart: by2 });
    g.road([[1900, -1350], [2100, -800], [2000, -300]], 11, 'road', 1.5, { pinEnd: 180, grade: 0.1 });
    const ty = 125;
    // approach descends to the tunnel floor, then turns east on a 24 m radius onto the tunnel's line and meets the
    // west portal head-on (it used to end at the portal at right angles, its outer edge climbing the portal face);
    // no banks on the last stretch so the portal's hillside stays
    g.road([[2000, -300], [1996, 240]], 11, 'road', ty, { fixedYs: [180, ty] });
    g.road([[1996, 240], [1996, 276], [1997.8, 285.2], [2003, 293], [2010.8, 298.2], [2020, 300]], 11, 'road', ty, { fixedYs: [ty, ty], banks: false });
    g.tunnel(2020, 300, 2480, 300, ty, ty, 12);
    g.road([[2480, 300], [2900, 300], [3150, 300]], 11, 'road', ty, { pinStart: ty });
    // mountain roads are graded (no stretch steeper than 1 in 5) so every vehicle can reach the pass
    // harbor road: from the east end of the fjord bridge along the bank to the quay, then up to the town
    g.road([[bx2 + 150, bz], [1080, -950], [1040, -650], [1000, -470]], 10, 'road', 1.5, { pinStart: by2, grade: 0.15, maxGrade: 0.15 });
    g.road([[980, -120], [900, 60], [800, 150]], 10, 'road', 1.5, { maxGrade: 0.15 });
    g.road([[760, 430], [850, 800], [550, 1000], [150, 950], [-150, 1100], [-350, 1250]], 10, 'road', 1.5, { maxGrade: 0.22 });
    const westRd = g.road([[-350, 1250], [-800, 1100], [-1300, 1050], [-1900, 1000], [-2400, 950], [-2900, 900]], 10, 'road', 1.5, { maxGrade: 0.2 });
    // the dirt road from the west village meets the pass road at its own level (no step at the junction)
    const jy = westRd.ys![westRd.pts.findIndex(([x, z]) => Math.hypot(x + 800, z - 1100) < 6)];
    g.road([[-1500, -1250], [-1200, 0], [-900, 700], [-800, 1100]], 9, 'dirt', 1.5, { maxGrade: 0.2, pinEnd: jy, grade: 0.2, bankUntil: 0.97 });
    // flatten tunnel portals
    g.flattenRect(2009, 261.5, 36, 113, 0, ty, 25, Surf.Road);
    g.flattenRect(2512, 300, 60, 28, 0, ty, 14, Surf.Road);
    g.building(-350, 1270, 14, 24, 16, 0.4, 'church', 0xf0ece0);
    g.addCapture('A', 'Fjord Harbor', 820, 60, 200);
    g.addCapture('B', 'West Village', -1500, -1250, 170);
    g.addCapture('C', 'East Village', 1900, -1350, 160);
    g.addCapture('D', 'Mountain Pass', -350, 1250, 160);
    g.addCapture('E', 'Fjord Mouth', 0, -3300, 800, 'sea');
    g.w.service.push({ team: 0, x: -2600, z: -3600, r: 320, kind: 'naval' }, { team: 1, x: 2600, z: -3600, r: 320, kind: 'naval' });
    g.spawnZone(0, -2700, -300, 2.2);
    g.spawnZone(1, 2900, 300, -1.6);
    g.w.spawns[0].naval.push({ x: -4400, z: -4200, heading: 1.3 }, { x: -4100, z: -4600, heading: 1.3 }, { x: -4600, z: -3700, heading: 1.3 });
    g.w.spawns[1].naval.push({ x: 4400, z: -4200, heading: -1.3 }, { x: 4100, z: -4600, heading: -1.3 }, { x: 4600, z: -3700, heading: -1.3 });
    g.w.spawns[0].air.push({ x: -4800, z: -1000, y: 1800, heading: Math.PI / 2 }, { x: -4800, z: -400, y: 2000, heading: Math.PI / 2 });
    g.w.spawns[1].air.push({ x: 4800, z: -1000, y: 1800, heading: -Math.PI / 2 }, { x: 4800, z: -400, y: 2000, heading: -Math.PI / 2 });
    g.w.landmarks.push({ x: 1990, z: 300, name: 'Tunnel' });
    g.finalize({ beach: 3, snowLine: 900, base: (x, z, h, s) => (s > 0.55 ? Surf.Rock : h > 700 ? (s > 0.35 ? Surf.Rock : Surf.Dirt) : n.noise(x * 0.002, z * 0.002) > -0.1 && h > 40 ? Surf.Forest : Surf.Grass) });
    g.scatterTrees(17000, (x, z, h, s) => (h < 5 || h > 950 || s > 0.8 ? 0 : (0.55 + 0.45 * n.noise(x * 0.002, z * 0.002)) * (h > 700 ? 0.4 : 1)), (x, z, h) => (h < 120 && n.noise(x * 0.006, z * 0.006) > 0.25 ? 1 : 2), [0.9, 1.6]);
    g.scatterRocks(1800, (x, z, h, s) => (s > 0.5 ? 0.8 : h > 800 ? 0.4 : 0.05));
  },
};

// ------------------------------------------------------------------------------------------------
// Map 4: East Asian Coastal Metropolis
const metro: MapDef = {
  id: 'metro', name: 'Coastal Metropolis', seed: 4421,
  description: 'Fictional East Asian harbor city: skyline, expressways, an industrial port, suburbs, islands and two airfields.',
  env: { sunElevation: 14, sunAzimuth: 250, turbidity: 7, rayleigh: 2.6, fogColor: 0xd8b8a0, fogDensity: 0.0001, exposure: 0.55, cloudCover: 0.35, laserWeather: 0.8, weatherName: 'Evening haze', rain: 0 },
  palette: { grass: 0x5a7a3e, grass2: 0x4a6a34, forest: 0x34502a, sand: 0xc8b890, rock: 0x6a645c, snow: 0xffffff, dirt: 0x75634a, urban: 0x7c7a78, seabed: 0x6a6a58, water: 0x245a6a, waterDeep: 0x0a2a3e },
  generate(g) {
    const n = g.n;
    g.heightField((x, z) => {
      // mainland in the north-west, sea to the south and east
      const coastZ = -1750 + n.fbm(x * 0.0007, 1.7, 3) * 220 + smoothstep(1800, 3200, x) * 1400;
      const coastX = 2700 + n.fbm(z * 0.0007, 4.4, 3) * 200;
      const landA = smoothstep(coastZ - 120, coastZ + 220, z) * (1 - smoothstep(coastX - 220, coastX + 120, x));
      let h = 6 + n.fbm(x * 0.0005, z * 0.0005, 4) * 12;
      h += smoothstep(1800, 4200, z) * (120 + n.ridged(x * 0.0012, z * 0.0012, 4) * 260);
      h += 140 * gauss(Math.hypot(x + 3300, z - 3600), 900);
      let out = lerp(-55 + n.fbm(x * 0.001, z * 0.001) * 8, h, landA);
      // islands: the large reclaimed airfield island and two small ones
      const isl = Math.max(
        1 - smoothstep(0, 1, Math.hypot((x - 3900) / 520, (z + 3000) / 1050)),
        1 - smoothstep(0, 1, Math.hypot((x - 900) / 380, (z + 3800) / 300)),
        1 - smoothstep(0, 1, Math.hypot((x - 4200) / 300, (z - 1500) / 380)),
      );
      if (isl > 0) out = Math.max(out, lerp(-55, 14 + n.fbm(x * 0.003, z * 0.003) * 20, smoothstep(0, 0.35, isl)));
      return out;
    });
    g.airfield(0, -3700, 1200, 0.0, 12);
    g.airfield(1, 3900, -3000, Math.PI, 8, 1500);
    g.town(450, 100, 1150, 0.0, 150, 'city', 8);
    g.town(-2300, 0, 800, 0.15, 110, 'suburb', 10);
    g.town(-200, -1350, 420, 0.0, 130, 'industrial', 5);
    g.harbor(900, -1700, 0, 4, 4);
    g.flattenRect(900, -1520, 820, 220, 0, 4, 80, Surf.Urban);
    g.town(-1300, 2300, 330, -0.2, 80, 'suburb');
    // expressways
    g.road([[-3500, 500], [-2300, -900], [-1200, -950], [-200, -900], [900, -1050], [1900, -1100], [2400, -1250]], 20, 'highway', 6);
    g.road([[-3600, 1000], [-2300, 950], [-900, 1350], [500, 1400], [1800, 1200], [2500, 600], [2550, -500], [2400, -1250]], 20, 'highway', 6);
    g.road([[-1200, -950], [-1250, 400], [-1300, 2300], [-1400, 3200]], 14, 'road', 6);
    // sea bridge to the airfield island
    // ramps up to the bridge deck
    g.road([[2400, -1250], [2650, -1500]], 18, 'highway', 8, { pinEnd: 26, grade: 0.065 });
    g.bridge(2650, -1500, 3500, -2350, 26, 26, 18);
    g.road([[3500, -2350], [3700, -2550]], 18, 'highway', 8, { pinStart: 26, grade: 0.075 });
    g.building(-3300, 3600, 26, 26, 22, 0.3, 'temple', 0xa83a2a);
    g.building(500, 100, 40, 40, 300, 0.0, 'skyscraper', 0x9ab0c8, 8);
    g.building(-200, -1700, 10, 10, 70, 0, 'chimney', 0x8a7a70);
    g.w.landmarks.push({ x: 500, z: 100, name: 'Sky Tower' }, { x: -3300, z: 3600, name: 'Temple' });
    g.addCapture('A', 'Downtown', 450, 100, 200);
    g.addCapture('B', 'Container Port', 700, -1450, 190);
    g.addCapture('C', 'Suburbs', -2300, 0, 190);
    g.addCapture('D', 'Bridgehead', 3600, -2450, 150);
    g.addCapture('E', 'Harbor Channel', 1200, -3300, 800, 'sea');
    g.w.service.push({ team: 0, x: -2200, z: -3900, r: 320, kind: 'naval' }, { team: 1, x: 4300, z: 300, r: 320, kind: 'naval' });
    g.spawnZone(0, -3300, -300, 1.6);
    g.spawnZone(1, 2300, 1600, -2.0);
    g.w.spawns[0].naval.push({ x: -3200, z: -4300, heading: 1.4 }, { x: -2800, z: -4700, heading: 1.4 }, { x: -3600, z: -3900, heading: 1.4 });
    g.w.spawns[1].naval.push({ x: 4700, z: -800, heading: -2.6 }, { x: 4700, z: -300, heading: -2.6 }, { x: 4500, z: 400, heading: -2.6 });
    g.w.spawns[0].air.push({ x: -4800, z: 2000, y: 1500, heading: 2.2 }, { x: -4800, z: 2600, y: 1700, heading: 2.2 });
    g.w.spawns[1].air.push({ x: 4800, z: -4600, y: 1500, heading: -0.8 }, { x: 4600, z: -4800, y: 1700, heading: -0.8 });
    g.finalize({ beach: 3, base: (x, z, h, s) => (s > 0.6 ? Surf.Rock : h > 150 ? Surf.Forest : Math.hypot(x - 450, z - 100) < 1250 ? Surf.Urban : n.noise(x * 0.003, z * 0.003) > 0.1 ? Surf.Grass : Surf.Dirt) });
    g.scatterTrees(9000, (x, z, h, s) => (h < 3 ? 0 : h > 120 ? 0.8 : Math.hypot(x - 450, z - 100) < 1200 ? 0.15 : 0.35), (x, z, h) => (h > 120 ? 2 : g.rng.chance(0.3) ? 5 : 1), [0.8, 1.3]);
    g.scatterRocks(500, (x, z, h, s) => (s > 0.4 ? 0.6 : 0.02));
  },
};

/** The generated 10 km maps. */
export const MAPS: MapDef[] = [pacific, desert, alpine, metro];
/** Maps streamed from data tiles (big/); offered only where the tiles are installed. */
export const BIG_MAPS: MapDef[] = [{
  id: 'strait200', name: 'Twin Strait 200 km', seed: 20260, tiles: 'map200',
  description: 'Two mountainous islands across a stormy strait, 204.8 km from side to side, with real terrain, towns and seven airfields.',
  env: { sunElevation: 41, sunAzimuth: 325, turbidity: 3.2, rayleigh: 1.5, fogColor: 0xb4cbdd, fogDensity: 0.0000165, exposure: 0.6, cloudCover: 0.32, laserWeather: 0.9, weatherName: 'Clear sea air', rain: 0 },
  palette: { grass: 0x66793f, grass2: 0x7f8650, forest: 0x35502b, sand: 0xc8bb98, rock: 0x77746c, snow: 0xf2f5f7, dirt: 0x8d7c5c, urban: 0x8c8a84, seabed: 0x8f8e74, water: 0x1f7f92, waterDeep: 0x0b3a57 },
  generate() { /* read from tiles, see big/bigworld.ts */ },
}];
export const MAP_BY_ID: Record<string, MapDef> = Object.fromEntries([...MAPS, ...BIG_MAPS, ...FRONT_MAPS].map((m) => [m.id, m]));
export { HALF };
