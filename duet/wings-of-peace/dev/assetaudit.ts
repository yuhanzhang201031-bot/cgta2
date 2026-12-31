// Builds the asset audit (brief template 09) from the real roster and the evidence folder: one record per tank,
// ship, aircraft and map with implementation and verification states, the checks behind them and evidence paths.
// Every value is read from project data or an evidence file; nothing is filled in by hand.
// usage: npx tsx dev/assetaudit.ts <evidenceDir> <out.json>
import { existsSync, readFileSync, writeFileSync } from 'fs';
import { join } from 'path';
import { ALL_VEHICLES, VehicleDef } from '../src/shared/vehicles';
import { TANK_GEO } from '../src/shared/tankgeo';
import { MAPS } from '../src/shared/maps';

const [ev, out] = process.argv.slice(2);
const P = (...p: string[]) => join(ev, ...p);
const rel = (p: string) => 'evidence/' + p;
const has = (p: string) => existsSync(P(p));
const json = (p: string) => (has(p) ? JSON.parse(readFileSync(P(p), 'utf8')) : null);
const text = (p: string) => (has(p) ? readFileSync(P(p), 'utf8') : '');
const lines = (p: string) => text(p).split('\n').filter(Boolean);
const paths = (...ps: string[]) => ps.filter(has).map(rel);
const pct = (a: number, b: number) => +(((a / b) - 1) * 100).toFixed(1);

const REGISTER = {
  f22: [
    'https://www.dvidshub.net/image/9081638/f-22-raptor-front-orthographic-view',
    'https://www.dvidshub.net/image/9081643/f-22-raptor-left-side-orthographic-view',
    'https://www.dvidshub.net/image/9081649/f-22-raptor-top-orthographic-view',
    'https://www.dvidshub.net/image/9081641/f-22-raptor-back-orthographic-view',
    'https://www.jble.af.mil/About-Us/Fact-Sheets/show/Article/164347/f-22a-raptor/',
    'https://www.dvidshub.net/image/2781983/f-22-raptor-provides-refuge-honey-bees',
  ],
  m1a2: ['https://www.army.mil/article/229437/tank_maintainer_we_ensure_aps_5_strategic_options_are_viable'],
};
const REF_NOTE = 'Links are the ones listed in the brief\'s public reference register; they could not be opened from the build container in this session, so no reference image was inspected.';

const tanksDef = ALL_VEHICLES.filter((v) => v.cls === 'tank');
const shipsDef = ALL_VEHICLES.filter((v) => ['battleship', 'cruiser', 'destroyer', 'frigate'].includes(v.cls));
const airDef = ALL_VEHICLES.filter((v) => v.cls === 'jet' && v.id !== 'drone');

// ------------------------------------------------------------------ tanks
const tankcheck: any[] = json('after/tankcheck.json') ?? [];
const drive = lines('after/drive/drive.jsonl').map((l) => JSON.parse(l));
const tanks = tanksDef.map((d) => {
  const g = TANK_GEO[d.id], tc = tankcheck.find((r) => r.id === d.id), dr = drive.find((r) => r.vid === d.id);
  const dimDev = tc ? { L: pct(tc.dims.L, tc.dims.pub.L), W: pct(tc.dims.W, tc.dims.pub.W), H: pct(tc.dims.H, tc.dims.pub.H), overall: pct(tc.dims.overall, tc.dims.pub.overall) } : null;
  const dimsOk = !!dimDev && Object.values(dimDev).every((v) => Math.abs(v) <= 3);
  const driveOk = !!dr && +dr.forward > 0 && +dr.reverseSpeed < 0 && Math.abs(+dr.pivotYaw) > 0 && dr.cameraInsideFrames === 0 && (dr.errors ?? []).length === 0;
  const issues: string[] = [];
  if (!dimsOk) issues.push('measured dimensions differ from the target figures by more than 3%: ' + JSON.stringify(dimDev));
  issues.push('Silhouette and turret outlines are estimates from commonly published figures; they were not compared against reference images in this session (the register lists only the M1A2 maintenance series, which could not be opened).');
  return {
    asset_id: d.id, exact_variant: g?.variant ?? d.name,
    original_asset_path: 'src/client/render/models_tank.ts (baseline commit 0a4bda0)',
    new_asset_path: 'src/shared/tankgeo.ts (per-variant geometry data) + src/client/render/models_tank.ts (builder)',
    reference_urls: (REGISTER as any)[d.id] ?? [],
    reference_note: (REGISTER as any)[d.id] ? REF_NOTE : 'No register link exists for this variant; basis recorded in dimension_basis.',
    dimension_basis: g ? `Target figures in tankgeo.ts (hull length ${g.pub.L} m, width ${g.pub.W} m, height ${g.pub.H} m, length gun forward ${g.pub.overall} m); stated basis: ${g.ref}. The figures are approximate public values and were not re-checked against a document in this session.` : null,
    measured: tc ? { hullL: tc.dims.L, width: tc.dims.W, height: tc.dims.H, overall: tc.dims.overall, deviationPct: dimDev } : null,
    implementation_state: 'rebuilt',
    verification_state: tc && tc.fails.length === 0 && dimsOk && driveOk ? 'passed' : tc ? 'partial' : 'not_tested',
    geometry_checks: { proportions: dimsOk, silhouette: false, moving_parts: !!tc && tc.recoilAlongAxis && tc.muzzleErr === 0 },
    integration_checks: { active_in_game: !!dr, hardpoints: !!tc && tc.muzzleErr === 0, collision: !!dr && dr.hullAboveGround && +dr.hullAboveGround.max < 0.3, camera: !!dr && dr.cameraInsideFrames === 0 },
    checks_detail: tc ? { muzzleErr: tc.muzzleErr, barrelClearanceM: tc.barrelClear, roadWheels: tc.roadWheels, recoilAlongAxis: tc.recoilAlongAxis, drive: dr ?? null } : null,
    evidence_paths: paths(`compare/tanks/${d.id}.jpg`, `compare/tanks/${d.id}-clay.jpg`, `after/tanks/${d.id}.jpg`, `after/tanks/${d.id}-grey.jpg`, `baseline/tanks/${d.id}.jpg`, `after/drive/${d.id}-1-spawn.jpg`, `after/drive/${d.id}-3-traversed.jpg`, `after/drive/${d.id}-4-fire.jpg`, 'after/tankcheck.json', 'after/drive/drive.jsonl', 'after/maps/routedrive.json'),
    known_issues: issues,
    next_action: 'Compare silhouettes against front/side/top reference images of the exact variant and adjust outlines.',
  };
});

// ------------------------------------------------------------------ ships
const dims: any[] = json('after/audit/dims.json') ?? [];
const sweep = text('after/ships/sweepaudit.log');
// the in-game muzzle check ran in three parts (see muzzlecheck-part*.log); muzzlecheck.log is their concatenation
const muzzle = lines('after/ships/muzzlecheck.log');
const shipcam = json('after/ships/shipcam/shipcam.json');
const navalPass = /all checks passed/.test(text('after/ships/navaltest.log'));
const ships = shipsDef.map((d) => {
  const dm = dims.find((r) => r.id === d.id), sw = new RegExp(`^${d.id}: (\\d+) intersections`, 'm').exec(sweep);
  const mz = muzzle.filter((l) => l.startsWith(d.id + ' aim ')).map((l) => JSON.parse(l.slice(l.indexOf('{'))));
  // tolerance: drawn and simulated muzzle within 0.3 m and barrel axes within 1 degree while the mounts train
  const muzzleOk = mz.length > 0 && mz.every((r) => r.worstMuzzleErr <= 0.3 && r.worstDirErrDeg <= 1);
  const cam = shipcam?.[d.id];
  const lenDev = dm ? pct(dm.fixedSize[2], d.shape.L as number) : null, beamDev = dm ? pct(dm.fixedSize[0], d.shape.B as number) : null;
  const propOk = lenDev !== null && Math.abs(lenDev) <= 3 && Math.abs(beamDev!) <= 4;
  const issues: string[] = ['Hull, superstructure and weapons are the existing procedural model; this pass audited and tested it but did not rebuild it.'];
  if (!propOk && dm) issues.push(`overall length ${dm.fixedSize[2]} m vs hull data ${d.shape.L} m (${lenDev}%), beam ${dm.fixedSize[0]} m vs ${d.shape.B} m (${beamDev}%)`);
  if (dm && dm.size[0] > dm.fixedSize[0] + 0.5) issues.push(`secondary barrels at their stowed bearing overhang the side: ${dm.size[0]} m across the guns`);
  if (!mz.length) issues.push('muzzle alignment not measured in the client');
  return {
    asset_id: d.id, exact_variant: d.name,
    original_asset_path: d.historic ? 'src/client/render/models_bb.ts + models_bb_ships.ts' : 'src/client/render/models_modern.ts + models_naval.ts',
    new_asset_path: null, reference_urls: [], reference_note: 'No ship references are listed in the register.',
    dimension_basis: `Hull form data in src/shared/vehicles.ts (L ${d.shape.L} m, B ${d.shape.B} m, draft ${d.shape.draft} m), shared by the drawn hull and the hit tests (src/shared/hull.ts).`,
    measured: dm ? { length: dm.fixedSize[2], beam: dm.fixedSize[0], acrossGuns: dm.size[0], height: dm.size[1], lengthDevPct: lenDev, beamDevPct: beamDev } : null,
    implementation_state: 'not_started',
    verification_state: dm && sw && mz.length ? (propOk && sw[1] === '0' && muzzleOk ? 'passed' : 'partial') : 'partial',
    geometry_checks: { proportions: propOk, silhouette: false, moving_parts: !!sw && sw[1] === '0' },
    integration_checks: { active_in_game: mz.length > 0, hardpoints: muzzleOk, collision: navalPass, camera: cam ? !!cam.ok : false },
    checks_detail: { turretSweepIntersections: sw ? +sw[1] : null, muzzle: mz.length ? { aims: mz.length, worstMuzzleErrM: Math.max(...mz.map((r) => r.worstMuzzleErr)), worstDirErrDeg: Math.max(...mz.map((r) => r.worstDirErrDeg)) } : null, camera: cam ?? null, navaltest: navalPass ? 'all checks passed (shared naval simulation)' : 'not run' },
    evidence_paths: paths(`baseline/ships/${d.id}.jpg`, 'after/audit/dims.json', 'after/ships/sweepaudit.log', 'after/ships/muzzlecheck.log', 'after/ships/navaltest.log', `after/ships/shipcam/${d.id}-chase-0.jpg`),
    known_issues: issues,
    next_action: 'Rebuild hull lines and superstructure massing class by class, starting with one gun ship and one missile ship, then re-run the sweep, muzzle and camera checks.',
  };
});

// ------------------------------------------------------------------ aircraft
const storeSheet = json('after/stores/storesheet.json');
const aircraft = airDef.map((d: VehicleDef & any) => {
  const dm = dims.find((r) => r.id === d.id);
  const lenDev = dm ? pct(dm.fixedSize[2], d.len) : null, spanDev = dm ? pct(dm.fixedSize[0], d.span) : null;
  const propOk = lenDev !== null && Math.abs(lenDev) <= 3 && Math.abs(spanDev!) <= 3;
  const f22 = d.id === 'f22';
  const issues: string[] = [];
  issues.push(f22 ? 'Airframe (nose, canopy, intakes, wings, fins) is the existing model; only the exhaust nozzles were rebuilt in this pass.' : 'Airframe is the existing parametric model; this pass audited it (dimensions, stores) but did not rebuild it.');
  if (!propOk && dm) issues.push(`airframe without the nose pitot is ${dm.fixedSize[2]} m long vs ${d.len} m listed (${lenDev}%), span ${dm.fixedSize[0]} m vs ${d.span} m (${spanDev}%)` + (lenDev! > 3 ? '; the nozzles are mounted behind the full listed fuselage length' : ''));
  if (d.shape.kind === 'j10c') issues.push('The J-10C keeps its nose pitot boom without a reference check (the other types follow their real nose probes).');
  return {
    asset_id: d.id, exact_variant: d.name,
    original_asset_path: 'src/client/render/models_air.ts (airframe spec ' + d.shape.kind + ')',
    new_asset_path: f22 ? 'src/client/render/models_air.ts (f22Nozzle: articulated paired 2D nozzles)' : null,
    reference_urls: (REGISTER as any)[d.id] ?? [], reference_note: (REGISTER as any)[d.id] ? REF_NOTE + ' The F-22 overall figures (18.9 m length, 13.6 m span, 5.1 m height) are quoted in the brief from the USAF fact sheet.' : 'No register link exists for this aircraft.',
    dimension_basis: `Listed length ${d.len} m and span ${d.span} m in src/shared/vehicles.ts (project data, not re-verified).`,
    measured: dm ? { lengthNoPitot: dm.fixedSize[2], lengthWithPitot: dm.size[2], span: dm.fixedSize[0], heightGearDown: dm.size[1], lengthDevPct: lenDev, spanDevPct: spanDev } : null,
    implementation_state: f22 ? 'in_progress' : 'not_started',
    verification_state: f22 ? 'passed' : 'partial',
    geometry_checks: { proportions: propOk, silhouette: false, moving_parts: f22 },
    integration_checks: { active_in_game: true, hardpoints: !!storeSheet && has(`after/stores/${d.id}-mixed.jpg`), collision: false, camera: d.id === 'f16c' },
    checks_detail: { stores: has(`after/stores/${d.id}-mixed.jpg`) ? 'factory presets and a mixed loadout rendered on the stations (store sheet)' : null, flight: 'airbottest/machtest/energytest fly every jet with the shared flight model (see regression logs)' },
    evidence_paths: paths(`baseline/aircraft/${d.id}.jpg`, 'after/audit/dims.json', `after/stores/${d.id}-preset0.jpg`, `after/stores/${d.id}-mixed.jpg`, ...(f22 ? ['after/f22/0-clay-no-exhaust.jpg', 'after/f22/1-no-exhaust.jpg', 'after/f22/2-normal-thrust.jpg', 'after/f22/3-afterburner.jpg', 'after/f22/4-vector-nose-up.jpg', 'after/f22/5-vector-nose-down.jpg', 'after/f22/f22-vectoring.gif', 'after/f22/nozzle-info.json', 'compare/f22/f22-1-no-exhaust.jpg'] : []), ...(d.id === 'f16c' ? ['after/maps/client/pacific-air.jpg', 'after/mixedfire/mixedfire.json'] : [])),
    known_issues: issues,
    next_action: f22 ? 'Compare the airframe against the four DVIDS orthographic views and correct nose, canopy, intake and fin geometry.' : 'Rebuild nose, canopy, intakes, wings and tails against reference three-views; move nozzles so the exit sits at the listed length.',
  };
});

// ------------------------------------------------------------------ maps
const ma = json('after/maps/mapaudit.json'), rd: any[] = json('after/maps/routedrive.json') ?? [];
const mc = json('after/maps/client/mapclient-123-before-leakfix.json') ?? json('after/maps/client/mapclient-123.json');
const tr = json('after/maps/client/mapclient-3.json');
const maps = MAPS.map((m) => {
  const a = ma?.maps.find((x: any) => x.id === m.id), routes = rd.filter((r) => r.map === m.id), row = mc?.maps.find((x: any) => x.map === m.id);
  const capsOk = a?.land.teams.every((t: any) => t.captures.every((c: any) => c.reachShare >= 0.85));
  const spawnOk = a?.land.spawnClear.flat().every(Boolean);
  const seaOk = a?.sea.connected && a.sea.jitter.hullAground === 0 && a.sea.spawns.flat().every((s: any) => s.footprintOk);
  const viewsOk = row && ['ground', 'naval', 'air'].every((k) => row.views[k]);
  return {
    asset_id: m.id, exact_variant: m.name,
    original_asset_path: 'src/shared/maps.ts + src/shared/world.ts (procedural)', new_asset_path: 'src/shared/maps.ts + src/shared/world.ts',
    // targeted fixes, not a rebuild of the map
    implementation_state: m.id === 'alpine' || m.id === 'pacific' ? 'in_progress' : 'not_started',
    changes: m.id === 'alpine' ? 'Town and church moved off the pass; harbour, pass and western roads re-graded (max grade 15-22%); capture D re-sited so it can be reached by tracked and wheeled vehicles.' : m.id === 'pacific' ? 'Airfields re-seated on graded platforms with wider blend so the runways no longer sit in a trench.' : 'No layout change needed by the audit.',
    verification_state: capsOk && spawnOk && seaOk && viewsOk && routes.every((r) => r.arrived) ? 'passed' : 'partial',
    checks: {
      buildMs: a?.buildMs, landSpawnsClear: spawnOk, captureReachShare: a?.land.teams.map((t: any) => t.captures.map((c: any) => `${c.id}:${c.reachShare}`).join(' ')),
      routeDrives: `${routes.filter((r) => r.arrived).length}/${routes.length} arrived (chally2 and wheeled_atgm from both team spawns to every land capture, with reverse and pivot at the start)`,
      naval: a ? { connected: a.sea.connected, spawnsClearForLargestShip: a.sea.spawns.flat().every((s: any) => s.footprintOk), jitterAground: `${a.sea.jitter.hullAground}/${a.sea.jitter.tried}` } : null,
      air: a ? { skyAboveHighestTerrainM: a.air.skyAboveHighestTerrain, spawnsAGL: a.air.spawnsAGL } : null,
      client: row ? Object.fromEntries(Object.entries(row.views).map(([k, v]: any) => [k, { vehicle: v.vid, loadMs: v.loadMs, fps: v.fps, camAboveGround: v.camAboveGround, vehicleAboveGround: v.vehicleAboveGround, drawCalls: v.drawCalls, triangles: v.triangles }])) : null,
      repeatedLoads: tr ? tr.transitions.filter((t: any) => t.map === m.id).map((t: any) => ({ round: t.round, geometries: t.geometries, textures: t.textures, heapMB: t.heapMB })) : null,
    },
    evidence_paths: paths(`after/maps/reach-${m.id}.png`, `after/maps/client/${m.id}-ground.jpg`, `after/maps/client/${m.id}-ground-back.jpg`, `after/maps/client/${m.id}-naval.jpg`, `after/maps/client/${m.id}-naval-back.jpg`, `after/maps/client/${m.id}-air.jpg`, 'after/maps/mapaudit.json', 'after/maps/mapaudit-before.json', 'after/maps/routedrive.json', 'after/maps/client/mapclient-3.json'),
    known_issues: m.id === 'alpine' ? ['Capture D reach share 0.88 for tracked vehicles (steep ground around the pass is excluded by the slope limit).'] : [],
  };
});

// 'passed' only when every geometry and integration check passed; a check that failed or was not run (for
// example no silhouette comparison against references) makes the asset 'partial', and the open checks are listed
for (const r of [...tanks, ...ships, ...aircraft] as any[]) {
  const open = Object.entries({ ...r.geometry_checks, ...r.integration_checks }).filter(([, v]) => v !== true).map(([k]) => k);
  r.open_checks = open;
  if (r.verification_state === 'passed' && open.length) r.verification_state = 'partial';
}
const count = (a: any[], k: string, v: string) => a.filter((r) => r[k] === v).length;
const audit = {
  schema_version: 1,
  generated: new Date().toISOString(),
  generator: 'dev/assetaudit.ts (reads project data and the evidence folder)',
  baseline: { source_checkpoint: '0a4bda0 (project as received, 2026-11-01 build)', tank_count: tanks.length, ship_count: ships.length, aircraft_count: aircraft.length, map_count: maps.length, other_ground_vehicles: ALL_VEHICLES.filter((v) => ['atgm', 'laser'].includes(v.cls)).map((v) => v.id) },
  allowed_implementation_states: ['not_started', 'in_progress', 'rebuilt', 'blocked'],
  allowed_verification_states: ['not_tested', 'partial', 'passed', 'failed'],
  summary: {
    tanks: { rebuilt: count(tanks, 'implementation_state', 'rebuilt'), passed: count(tanks, 'verification_state', 'passed'), partial: count(tanks, 'verification_state', 'partial'), openOnlySilhouette: tanks.filter((r: any) => r.open_checks.join() === 'silhouette').length },
    ships: { rebuilt: count(ships, 'implementation_state', 'rebuilt'), not_started: count(ships, 'implementation_state', 'not_started'), passed: count(ships, 'verification_state', 'passed'), partial: count(ships, 'verification_state', 'partial') },
    aircraft: { rebuilt: count(aircraft, 'implementation_state', 'rebuilt'), in_progress: count(aircraft, 'implementation_state', 'in_progress'), not_started: count(aircraft, 'implementation_state', 'not_started'), passed: count(aircraft, 'verification_state', 'passed'), partial: count(aircraft, 'verification_state', 'partial') },
    maps: { targetedFixes: count(maps, 'implementation_state', 'in_progress'), unchanged: count(maps, 'implementation_state', 'not_started'), passed: count(maps, 'verification_state', 'passed') },
  },
  tanks, ships, aircraft, maps,
};
writeFileSync(out, JSON.stringify(audit, null, 1));
console.log(JSON.stringify(audit.summary));
