// Trace air-to-surface stores in the real client (offline practice): one aircraft, one store type, fired at a
// target ship the same way dev/mixedfire.ts does, logging each store's flight every half second.
// usage: npx tsx dev/strikebrowser.ts <vid> <store> <outdir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [vid = 'f16c', store = 'kd88', out = '/tmp/strikebrowser', url = 'http://localhost:5201/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const c = { vid, items: [[store, 2]] as [string, number][] };
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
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
async function run() {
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
    const ship = M.addEnt(VEH.burke, 'veh', enemy, -1, P.x, 0, P.z, Math.PI / 2);
    ship.adAuto = false; ship.ad = ['none', 'none', 'none', 'none'];
    ship.wpn.forEach((x: any) => { x.ammo = 0; });
    const drone = M.addEnt(VEH.drone, 'drone', enemy, -1, P.x + 40, 1250, P.z - 2300, Math.PI);
    w.__tgt = { ship: ship.id, drone: drone.id };
    mf.put(P.x, 1250, P.z - 4200, 0, 230, false);
  }, rangeInfo);
  await p.waitForTimeout(1200);
  r.targets = await p.evaluate(() => (window as any).__tgt);
  const wi = r.server.weapons.findIndex((w: any) => w.kind === 'missile' || w.kind === 'bomb');
  const spec = await p.evaluate((i) => { const s = (window as any).mf.me().wpn[i].slot.missile; return { id: s.id, guidance: s.guidance }; }, wi);
  await p.evaluate(({ spec }: any) => {
    const w = window as any, mf = w.mf, M = mf.m(), t = M.ents.get(w.__tgt.ship);
    const dz = spec.guidance === 'gbu' ? -1600 : -4200;
    mf.put(t.s.x, spec.guidance === 'gbu' ? 1500 : 1250, t.s.z + dz, 0, 230, false);
    const g = w.app.game; g.lockTarget = t.id; g.manualLock = true;
    const me = mf.me().s; g.camPitch = Math.atan2(t.s.y - me.y, Math.hypot(t.s.x - me.x, t.s.z - me.z));
  }, { spec } as any);
  await p.evaluate((i) => { (window as any).app.game.ws = i; }, wi);
  const tid = r.targets.ship;
  r.lock = await p.waitForFunction((tid) => { const lk = (window as any).app.game.me?.lk; return lk && lk[0] === tid && lk[1] >= 1 ? lk : null; }, tid, { timeout: 8000 }).then((h) => h.jsonValue()).catch(() => null);
  // record every event the local match emits from now on
  await p.evaluate(() => { const w = window as any, M = w.mf.m(); w.__ev = []; const ev0 = M.event.bind(M); M.event = (e: any) => { w.__ev.push({ t: +M.t.toFixed(2), ...e }); return ev0(e); }; });
  await p.evaluate(() => (document.activeElement as HTMLElement | null)?.blur?.());
  await p.keyboard.down('Space'); await p.waitForTimeout(700); await p.keyboard.up('Space');
  r.trace = [];
  for (let k = 0; k < 50; k++) {
    await p.waitForTimeout(500);
    const snap = await p.evaluate((tid) => {
      const w = window as any, M = w.mf.m(), sh = M.ents.get(tid), me = w.mf.me();
      return { t: +M.t.toFixed(2), shipHp: sh ? Math.round(sh.hp) : null, ship: sh ? [Math.round(sh.s.x), +sh.s.y.toFixed(1), Math.round(sh.s.z)] : null, jet: [Math.round(me.s.x), Math.round(me.s.y), Math.round(me.s.z)],
        miss: M.miss.filter((m: any) => m.shooter === me.id).map((m: any) => ({ id: m.id, sp: m.spec.id, tgt: m.target, lost: m.lost, age: +m.age.toFixed(1), speed: Math.round(m.speed), pos: [Math.round(m.x), Math.round(m.y), Math.round(m.z)], dist: sh ? Math.round(Math.hypot(m.x - sh.s.x, m.y - sh.s.y, m.z - sh.s.z)) : null })) };
    }, tid);
    r.trace.push(snap);
    console.log(JSON.stringify(snap));
    if (k > 4 && !snap.miss.length) break;
  }
  r.events = await p.evaluate(() => (window as any).__ev.filter((e: any) => !['imp', 'shot', 'spot'].includes(e.k)).slice(0, 80));
  console.log('events', JSON.stringify(r.events));
  await p.screenshot({ path: `${out}/${vid}-${store}-end.jpg`, type: 'jpeg', quality: 80 });
  writeFileSync(`${out}/${vid}-${store}.json`, JSON.stringify(r, null, 1));
  await p.close();
}
await run();
await b.close();
