// In-game check that every drawn barrel's muzzle sits where the simulation fires from (barrelMuzzle), with the
// turrets trained to several bearings and elevations. Usage: npx tsx dev/muzzlecheck.ts <ids,...> [url]
import { chromium, Page } from 'playwright-core';
const ids = (process.argv[2] ?? 'iowa').split(','), url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 800, height: 450 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url);
await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'low', effects: 'low', shadows: 0 } })));
await p.reload(); await p.waitForTimeout(1200);
if (process.env.DBG) await p.evaluate(() => ((window as any).__dbg = 1));
await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
const G = (f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
async function deploy(vid: string, first: boolean) {
  if (!first && (await G('g.alive'))) { await G(`(window.app.transport.room.match.ents.get(g.myEnt).hp = 0, 1)`); }
  if (!first || !(await p.$('#spawn'))) { await p.waitForSelector('#spawn', { timeout: 60000 }); await p.waitForTimeout(600); }
  for (const c of ['battleship', 'cruiser', 'destroyer', 'frigate']) { const t = await p.$(`.tab[data-c="${c}"]`); if (!t) continue; await t.click(); await p.waitForTimeout(200); if (await p.$(`.vitem[data-v="${vid}"]`)) { await p.click(`.vitem[data-v="${vid}"]`); break; } }
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
  await p.click('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 30000 });
  // test harness only: the AI fleet keeps shooting during the check, so keep our ship afloat (offline match object)
  await G(`(() => { const e = window.app.transport.room.match.ents.get(g.myEnt); if (e) e.hp = e.maxHp = 1e7; return 1; })()`);
  await p.waitForTimeout(1500);
}
for (const vid of ids) {
  await deploy(vid, vid === ids[0]);
  // aim at several points round the ship and compare once the mounts have had time to train
  for (const [rel, el] of [[0.6, 0.05], [2.0, 0.2], [-2.4, 0.4], [3.0, 0.1]]) {
    await G(`(() => { g.__aimHold && clearInterval(g.__aimHold); g.__aimHold = setInterval(() => { const s = g.local; if (!s) return; const a = s.yaw + ${rel}; s.ax = s.x + Math.sin(a) * 12000; s.az = s.z + Math.cos(a) * 12000; s.ay = 12000 * Math.tan(${el}) * 0.3; }, 16); return 1; })()`);
    await p.waitForTimeout(9000);
    // our ship can still be lost (collision, map edge): deploy it again and repeat this bearing once
    if (!(await G('!!(g.alive && g.local && g.remotes.get(g.myEnt))'))) { console.log(vid, 'lost during the check; deploying again'); await deploy(vid, false); await p.waitForTimeout(9000); }
    const res = await G(`(() => {
      const T = window.THREE, P = window.PHYS, r = g.remotes.get(g.myEnt), s = g.local, def = g.myDef;
      if (!r || !s) return { lost: true };
      r.model.root.updateMatrixWorld(true);
      let worst = 0, n = 0, worstDir = 0; const bad = []; const out = new T.Vector3(), dir = new T.Vector3();
      def.weapons.forEach((w, wi) => { if (w.kind !== 'battery') return; w.turrets.forEach((m, mi) => { const gm = P.mountGeom(def, w, m); for (let b = 0; b < m.barrels; b++) {
        const bar = r.model.barrels.get(wi + ':' + mi + ':' + b); if (!bar) { worst = 999; continue; }
        // drawn muzzle and barrel axis from the model, with the barrel run out (no recoil)
        const z0 = bar.position.z; bar.position.z = 0; bar.updateMatrixWorld(true);
        const dm = bar.localToWorld(new T.Vector3(0, 0, gm.len)), db = bar.localToWorld(new T.Vector3(0, 0, 0)); bar.position.z = z0;
        // simulated muzzle with the model's hull pose (the drawn hull uses the snapshot pose, the sim the predicted one)
        const st = { ...s, x: r.model.root.position.x, y: r.model.root.position.y, z: r.model.root.position.z, q: r.model.root.quaternion.clone(), yaw: s.yaw };
        P.barrelMuzzle(st, def, wi, mi, b, out, dir);
        worst = Math.max(worst, dm.distanceTo(out)); n++;
        const dd = dm.clone().sub(db).normalize(), da = Math.acos(Math.min(1, dd.dot(dir))); worstDir = Math.max(worstDir, da);
        if (window.__dbg && wi === 0 && mi === 2 && b === 0) bad.push({ rotY: r.model.mounts[wi][mi].yaw.rotation.y, rot: r.model.mounts[wi][mi].yaw.rotation.toArray().slice(0,3).map((v) => +v.toFixed(2)), yawFwd: new T.Vector3(0, 0, 1).transformDirection(r.model.mounts[wi][mi].yaw.matrixWorld).toArray().map((v) => +v.toFixed(2)), pitchFwd: new T.Vector3(0, 0, 1).transformDirection(r.model.mounts[wi][mi].pitch.matrixWorld).toArray().map((v) => +v.toFixed(2)), barParent: bar.parent === r.model.mounts[wi][mi].pitch, barRot: bar.rotation.toArray().slice(0,3), rootFwd: new T.Vector3(0, 0, 1).transformDirection(r.model.root.matrixWorld).toArray().map((v) => +v.toFixed(2)), par: r.model.mounts[wi][mi].yaw.parent === r.model.root, pitchX: r.model.mounts[wi][mi].pitch.rotation.x, dm: dm.toArray().map((v) => v | 0), out: out.toArray().map((v) => v | 0), dd: dd.toArray().map((v) => +v.toFixed(2)), dir: dir.toArray().map((v) => +v.toFixed(2)), root: r.model.root.position.toArray().map((v) => v | 0), yawS: s.yaw, mp: s.mountsP[wi][mi] });
        if (dm.distanceTo(out) > 0.3 || da > 0.01) bad.push([wi, mi, b, +dm.distanceTo(out).toFixed(2), +(da * 57.3).toFixed(1), +(r.ship ? 1 : 0), +((s.mounts[wi] || [])[mi] || 0).toFixed(2), +((r.ship && r.ship.mounts[wi] || [])[mi] || 0).toFixed(2)]);
      } }); });
      return { n, worstMuzzleErr: +worst.toFixed(2), worstDirErrDeg: +(worstDir * 57.3).toFixed(2), bad: bad.slice(0, 12) };
    })()`);
    console.log(vid, 'aim', rel, el, JSON.stringify(res));
  }
}
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await b.close();
