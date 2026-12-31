// Airfield strike rules on the in-page server of an Air vs CPU match: two bombing runs end the match, one nuclear
// burst ends it, losing a nuclear aircraft costs 60% of the team's points, and a nuke without the lead is removed.
import { chromium } from 'playwright-core';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const p = await (await b.newContext({ viewport: { width: 1100, height: 650 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
const start = async () => {
  await p.goto('http://127.0.0.1:5201/#offline-missions/air-duel');
  await p.evaluate(() => { localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'zh-CN', armory: { h6n: { plan: ['', '', '', 'nukebomb', '', ''], lo: -1 } }, gfx: { preset: 'low', shadows: 0 } })); localStorage.setItem('steel-horizon.offline-air.appearance.1', 'h6n'); });
  await p.reload(); await p.waitForSelector('#duel-go', { timeout: 60000 }); await p.selectOption('#duel-team', '2'); await p.click('#duel-go');
  await p.waitForSelector('#spawn', { timeout: 180000 }); await p.waitForTimeout(800);
};
const M = (f: string) => p.evaluate(`(() => { const g = window.app.game; const m = g.transport.room.match; const me = [...m.players.values()].find(q => !q.bot); const enemyAf = m.w.airfields.find(a => a.team !== me.team); return ${f}; })()`) as Promise<any>;
await start();
// 1) denied without lead
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 }); await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 30000 }); await p.waitForTimeout(1500);
console.log('1 no lead -> loadout:', await M(`[...m.ents.values()].find(e => e.owner === me.id && e.alive)?.customCode`), 'aboard', await M(`[...m.ents.values()].find(e => e.owner === me.id && e.alive)?.nukeAboard`));
// 2) one bombing run, then another 5 s later -> match ends for us
await M(`(m.airfieldHit(enemyAf.x, enemyAf.z, me.team), 0)`);
console.log('2 after run 1:', await M(`[m.afHits.join('/'), m.state]`));
await M(`(m.airfieldHit(enemyAf.x + 30, enemyAf.z, me.team), 0)`);
console.log('  run within 4 s counted?', await M(`m.afHits.join('/')`));
await M(`(m.t += 5, m.airfieldHit(enemyAf.x, enemyAf.z + 40, me.team), 0)`);
console.log('  after run 2:', await M(`[m.afHits.join('/'), m.state, m.result?.rc, m.result?.winner === me.team]`));
await p.waitForTimeout(1500);
console.log('  end screen:', (await p.evaluate(`document.body.innerText`)).split('\n').filter((l: string) => /机场|胜|败/.test(l)).slice(0, 4).join(' | '));
// 3) nuclear burst over the airfield in a fresh match
await start();
await M(`(m.tickets[1 - me.team] = Math.floor(m.maxTickets * 0.5), m.playersDirty = true, 0)`); await p.waitForTimeout(2200);
await p.click('.vitem[data-v="h6n"]'); await p.waitForTimeout(500);
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 }); await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 30000 }); await p.waitForTimeout(1500);
console.log('3 with lead -> loadout:', await M(`[...m.ents.values()].find(e => e.owner === me.id && e.alive)?.customCode`), 'aboard', await M(`[...m.ents.values()].find(e => e.owner === me.id && e.alive)?.nukeAboard`));
// 4) shot down with the nuke aboard
const before = await M(`m.tickets[me.team]`);
await M(`(() => { const e = [...m.ents.values()].find(e => e.owner === me.id && e.alive); e.protectUntil = 0; m.damageRaw(e, 1e6, -1, 'test'); return 0; })()`);
console.log('4 points before', before, 'after loss', await M(`m.tickets[me.team]`));
await p.waitForTimeout(1200);
console.log('  hud note seen:', (await p.evaluate(`document.body.innerText`)).includes('核弹机被击落'));
// 5) nuclear burst over the enemy airfield
await M(`(() => { const spec = [...(window.__specs = [])], fake = { spec: { radius: 1200, dmg: 9000, name: 'test', nuke: true }, shooter: -1, team: me.team, id: -5, x: 0, y: 0, z: 0 }; m.nukeBlast(enemyAf.x + 500, enemyAf.y + 420, enemyAf.z + 300, fake); return 0; })()`);
console.log('5 after nuclear burst:', await M(`[m.afHits.join('/'), m.state, m.result?.rc, m.result?.winner === me.team]`));
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no page errors');
await b.close();
