// Mixed-nationality loadouts in real gameplay (offline practice on the real client and the real match server):
// for each case, save the loadout through the armory settings, spawn with it, check the weapons the server gave,
// fly to a test range (teleport), lock and fire every store type at a target, and record ammunition and the stores
// drawn on the aircraft before and after each launch. Then park on the airfield service apron and let the normal
// service cycle rearm the aircraft, and check the stores come back. Screenshots for the report.
// usage: npx tsx dev/mixedfire.ts <outdir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, url = 'http://localhost:5201/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const CASES: { vid: string; items: [string, number][] }[] = [
  { vid: 'f16c', items: [['pl10', 2], ['r77m', 4], ['kd88', 2]] },        // US airframe: Chinese, Russian, Chinese
  { vid: 'su35', items: [['aim9x', 2], ['meteor', 4], ['exocet', 2]] },   // Russian airframe: US, European, French
  { vid: 'j10c', items: [['irist', 2], ['aim120', 2], ['gbu12', 2]] },    // Chinese airframe: European, US, US bomb
];
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const results: any[] = [];
const HELPERS = `(() => {
  const w = window, app = w.app;
  w.mf = {
    g: () => app.game, m: () => app.game.transport.room.match,
    me: () => app.game.transport.room.match.ents.get(app.game.myEnt),
    model: () => app.game.remotes.get(app.game.myEnt)?.model,
    drawn: () => { const m = w.mf.model(); const c = {}; m?.stores?.traverse((o) => { if (o.userData.store && o.visible) c[o.userData.store] = (c[o.userData.store] || 0) + 1; }); return c; },
    ammo: () => (app.game.me?.am ?? []).slice(),
    // a calm stretch of open sea: the player 4 km south of a target ship, 1200 m up, heading north
    range: () => {
      const W = w.mf.m().w;
      for (let r = 2000; r < 14000; r += 500) for (let a = 0; a < 6.28; a += 0.3) {
        const x = Math.cos(a) * r, z = Math.sin(a) * r;
        let ok = true; for (let k = -6; k <= 1; k++) if (W.heightAt(x, z + k * 800) > -25) ok = false;
        if (ok) return { x, z };
      }
      return { x: 0, z: 0 };
    },
    // move our aircraft: the server entity and the client state together (the server rejects client-only jumps)
    put: (x, y, z, heading, speed, ground) => {
      const sv = w.mf.me().s;
      for (const s of [app.game.local, sv]) {
        s.x = x; s.y = y; s.z = z; s.vx = Math.sin(heading) * speed; s.vy = 0; s.vz = Math.cos(heading) * speed;
        s.speed = speed; s.yaw = heading; s.q.set(0, Math.sin(heading / 2), 0, Math.cos(heading / 2));
        s.onGround = !!ground; s.gear = !!ground; s.thr = ground ? 0 : 0.8;
      }
      app.game.camYaw = heading; app.game.throttle = ground ? 0 : 0.8;
    },
  };
})()`;
async function run(c: typeof CASES[number]) {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs: string[] = [];
  p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await p.goto(url);
  await p.evaluate((c) => {
    localStorage.setItem('steelhorizon.lang', 'en');
    localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lineup: { jet: { vid: c.vid, loadout: -1 } }, armory: { [c.vid]: { cur: c.items } }, gfx: { preset: 'medium', renderScale: 0.7, antialias: false, shadows: 1024, waterReflections: 'sky', viewDistance: 6000, treeDensity: 0.3, particles: 3000, clouds: 0.3, terrainDetail: 2, detailNormals: false, effects: 'high' } }));
  }, c);
  await p.reload(); await p.waitForTimeout(1200);
  await p.click('#b-offline'); await p.waitForTimeout(400);
  await p.uncheck('#bots').catch(() => {});
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 });
  await p.waitForTimeout(600);
  await p.click('.tab[data-c="jet"]').catch(() => {}); await p.waitForTimeout(500);
  await p.click('.at[data-at="air"]').catch(() => {}); await p.waitForTimeout(300);
  await p.screenshot({ path: `${out}/${c.vid}-0-respawn.jpg`, type: 'jpeg', quality: 80 });
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app?.game?.alive && (window as any).app.game.local, null, { timeout: 30000 });
  await p.waitForTimeout(1500);
  await p.evaluate(HELPERS);
  const r: any = { vid: c.vid, items: c.items, shots: [], errors: errs };
  // what the server gave us
  r.server = await p.evaluate(() => { const e = (window as any).mf.me(); return { custom: e.custom, weapons: e.wpn.map((w: any) => ({ name: w.slot.name, kind: w.slot.kind, ammo: w.ammo, stores: w.slot.stores ?? null })), storeCode: e.storeCode() }; });
  r.client = await p.evaluate(() => ({ custom: (window as any).app.game.custom, weapons: (window as any).app.game.weapons.map((w: any) => w.name), drawn: (window as any).mf.drawn() }));
  // test range over open sea; target ship ahead and a target drone for the air-to-air missiles
  const rangeInfo = await p.evaluate(() => {
    const mf = (window as any).mf, M = mf.m(), me = mf.me(), app = (window as any).app;
    const P = mf.range();
    const enemy = 1 - me.team;
    return { P, team: me.team, enemy };
  });
  r.range = rangeInfo;
  await p.evaluate(async ({ P, enemy }) => {
    const w = window as any, mf = w.mf, M = mf.m();
    const V = await import('/src/shared/vehicles.ts' as any);
    const VEH = { burke: V.VEHICLES.burke, drone: V.DRONE }; w.__VEH = VEH; w.__enemy = enemy;
    // the map's fixed air-defence sites (a laser and SAM sites) shoot down stores diving on the target ship from
    // altitude, which is what made the KD-88 and GBU-12 look harmless in the first run: take them off the test range
    w.__sites = [...M.ents.values()].filter((e: any) => e.kind === 'site').map((e: any) => e.def.id);
    for (const e of [...M.ents.values()]) if ((e as any).kind === 'site') M.ents.delete((e as any).id);
    const ship = M.addEnt(VEH.burke, 'veh', enemy, -1, P.x, 0, P.z, Math.PI / 2);
    ship.adAuto = false; ship.ad = ['none', 'none', 'none', 'none'];
    ship.wpn.forEach((x: any) => { x.ammo = 0; });
    const drone = M.addEnt(VEH.drone, 'drone', enemy, -1, P.x + 40, 1250, P.z - 2300, Math.PI);
    w.__tgt = { ship: ship.id, drone: drone.id };
    mf.put(P.x, 1250, P.z - 4200, 0, 230, false);
  }, rangeInfo);
  await p.waitForTimeout(1200);
  r.targets = await p.evaluate(() => (window as any).__tgt);
  r.removedSites = await p.evaluate(() => (window as any).__sites);
  const weapons: { name: string; kind: string }[] = r.server.weapons;
  for (let i = 0; i < weapons.length; i++) {
    const wp = weapons[i];
    if (wp.kind !== 'missile' && wp.kind !== 'bomb') continue;
    const spec = await p.evaluate((i) => { const s = (window as any).mf.me().wpn[i].slot.missile; return { id: s.id, guidance: s.guidance, targets: s.targets }; }, i);
    const air = spec.targets === 'air';
    // fresh pass at the target for each store type
    await p.evaluate(({ air, spec }: any) => {
      const w = window as any, mf = w.mf, M = mf.m();
      let t = M.ents.get(air ? w.__tgt.drone : w.__tgt.ship);
      if (air && (!t || !t.alive)) { t = M.addEnt(w.__VEH.drone, 'drone', w.__enemy, -1, 0, 1250, 0, Math.PI); w.__tgt.drone = t.id; }
      if (!t || !t.alive) return;
      if (air) { t.s.x = mf.me().s.x + 30; t.s.z = mf.me().s.z + 2200; t.s.y = 1250; }
      // bombs: release from above the ship; missiles: from 4 km out, nose on the target
      const dz = air ? -2200 : spec.guidance === 'gbu' ? -1600 : -4200;
      mf.put(t.s.x - (air ? 30 : 0), spec.guidance === 'gbu' ? 1500 : 1250, t.s.z + dz, 0, 230, false);
      const g = w.app.game; g.lockTarget = t.id; g.manualLock = true;
      // look at the target as a player would with the mouse (surface seekers lock along the line of sight)
      const me = mf.me().s; g.camPitch = Math.atan2(t.s.y - me.y, Math.hypot(t.s.x - me.x, t.s.z - me.z));
    }, { air, spec } as any);
    const before = { ammo: (await p.evaluate(() => (window as any).mf.ammo()))[i], drawn: await p.evaluate(() => (window as any).mf.drawn()) };
    await p.evaluate((i) => { (window as any).app.game.ws = i; }, i);
    // wait for the lock (radar, imaging and anti-ship seekers need it; IR and bombs fire without)
    const tid = await p.evaluate((air) => { const w = window as any; return air ? w.__tgt.drone : w.__tgt.ship; }, air);
    const lock = await p.waitForFunction((tid) => { const lk = (window as any).app.game.me?.lk; return lk && lk[0] === tid && lk[1] >= 1 ? lk : null; }, tid, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => null);
    // hold the trigger long enough for several rendered frames (software rendering here runs at a few frames per second)
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
    await p.keyboard.down('Space'); await p.waitForTimeout(700); await p.keyboard.up('Space');
    await p.waitForTimeout(450);
    const inFlight = await p.evaluate(() => [...(window as any).app.game.missiles.values()].map((m: any) => m.spec?.id));
    await p.screenshot({ path: `${out}/${c.vid}-${i}-${spec.id}-launch.jpg`, type: 'jpeg', quality: 82 });
    await p.waitForTimeout(1800);
    const after = { ammo: (await p.evaluate(() => (window as any).mf.ammo()))[i], drawn: await p.evaluate(() => (window as any).mf.drawn()) };
    const shot = { slot: i, store: spec.id, guidance: spec.guidance, lock, before, after, inFlight };
    r.shots.push(shot);
    console.log(c.vid, JSON.stringify(shot));
  }
  // events: what happened to the launched missiles (hits); anti-ship missiles and bombs need a few seconds to arrive.
  // Meanwhile our aircraft holds high over open sea so it cannot fly into the island ahead.
  await p.evaluate(() => { const w = window as any, mf = w.mf, P = mf.m().ents.get(w.__tgt.ship)?.s; if (P) mf.put(P.x - 3000, 3000, P.z - 3000, Math.PI, 220, false); });
  await p.waitForFunction(() => { const w = window as any, s = w.mf.m().ents.get(w.__tgt.ship); return !s || !s.alive || s.hp < s.maxHp; }, null, { timeout: 20000 }).catch(() => null);
  r.hits = await p.evaluate(() => { const w = window as any, M = w.mf.m(); const s = M.ents.get(w.__tgt.ship), d = M.ents.get(w.__tgt.drone); return { shipHp: s ? [Math.round(s.hp), s.maxHp, s.alive] : null, droneAlive: d ? d.alive : false }; });
  await p.screenshot({ path: `${out}/${c.vid}-8-after-firing.jpg`, type: 'jpeg', quality: 82 });
  // rearm: park on our airfield's service apron (normal service cycle: on the ground, slow, about 10 s)
  await p.evaluate(() => {
    const w = window as any, mf = w.mf, M = mf.m(), me = mf.me();
    const sv = M.w.service.find((s: any) => s.team === me.team && s.kind === 'air');
    const af = M.w.airfields.find((a: any) => a.team === me.team);
    mf.put(sv.x, af.y + 1.9, sv.z, af.heading, 0, true);
  });
  const beforeRearm = { ammo: await p.evaluate(() => (window as any).mf.ammo()), drawn: await p.evaluate(() => (window as any).mf.drawn()) };
  await p.waitForTimeout(1500);
  await p.screenshot({ path: `${out}/${c.vid}-9a-apron-empty.jpg`, type: 'jpeg', quality: 82 });
  const svc = await p.waitForFunction(() => { const w = window as any; const e = w.mf.me(); return e.wpn.every((x: any) => x.ammo >= (x.slot.count ?? 0) - 0.01) ? true : null; }, null, { timeout: 25000 }).then(() => true).catch(() => false);
  await p.waitForTimeout(1200);
  const afterRearm = { ammo: await p.evaluate(() => (window as any).mf.ammo()), drawn: await p.evaluate(() => (window as any).mf.drawn()), storeCode: await p.evaluate(() => (window as any).mf.me().storeCode()) };
  r.rearm = { serviced: svc, beforeRearm, afterRearm };
  await p.screenshot({ path: `${out}/${c.vid}-9b-rearmed.jpg`, type: 'jpeg', quality: 82 });
  console.log(c.vid, 'rearm', JSON.stringify(r.rearm));
  results.push(r);
  await p.close();
}
const only = process.env.CASES?.split(',');
for (const c of CASES) { if (only && !only.includes(c.vid)) continue; try { await run(c); } catch (e) { console.log('FAILED', c.vid, String(e)); results.push({ vid: c.vid, failed: String(e) }); } }
writeFileSync(`${out}/mixedfire.json`, JSON.stringify(results, null, 1));
await b.close();
