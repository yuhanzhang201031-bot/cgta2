// H-6N with a nuclear gravity bomb in Air vs CPU: release it and film the burst from the chase camera.
import { chromium } from 'playwright-core';
const out = '/home/claude/e2e', store = process.argv[2] ?? 'nukebomb', vid = process.argv[3] ?? 'h6n';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message));
await p.goto('http://127.0.0.1:5201/#offline-missions/air-duel');
await p.evaluate(([vid, store]) => {
  const plan = vid === 'h6n' ? ['', '', '', store, '', ''] : ['', store];
  localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'zh-CN', armory: { [vid]: { plan, lo: -1 } }, gfx: { preset: 'medium', shadows: 0, effects: 'high', renderScale: 0.7, viewDistance: 8000, clouds: 0.2, terrainDetail: 1 } }));
  localStorage.setItem('steelhorizon.lang', 'zh-CN'); localStorage.setItem('steel-horizon.offline-air.appearance.1', vid);
}, [vid, store]);
await p.reload(); await p.waitForSelector('#duel-go', { timeout: 60000 });
await p.selectOption('#duel-team', '4'); await p.click('#duel-go');
await p.waitForSelector('#spawn', { timeout: 180000 }); await p.waitForTimeout(1000);
console.log('weapons listed:', (await p.$$eval('#rinfo .wlist div', (d) => d.map((x) => x.textContent))).join(' / '));
const G0 = (f: string) => p.evaluate(`(() => { const g = window.app.game; const m = g.transport.room.match; return ${f}; })()`) as Promise<any>;
console.log('respawn nuke line (no lead):', await p.$eval('#rinfo', (r) => [...r.querySelectorAll('p.small')].map((x) => x.textContent).join(' | ')));
if (process.env.LEAD !== '0') {
  await G0(`(() => { const me = [...m.players.values()].find(p => !p.bot); m.tickets[1 - me.team] = Math.floor(m.maxTickets * 0.5); m.playersDirty = true; return m.tickets; })()`);
  await p.waitForTimeout(2500); await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(600);
  console.log('respawn nuke line (lead):', await p.$eval('#rinfo', (r) => [...r.querySelectorAll('p.small')].map((x) => x.textContent).join(' | ')));
}
await p.screenshot({ path: `${out}/nuke-respawn.png` });
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn'); await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 30000 });
const G = (f: string) => p.evaluate(`(() => { const g = window.app.game; const m = g.transport.room.match; return ${f}; })()`) as Promise<any>;
await p.waitForTimeout(5000);
console.log('flying:', await G(`g.weapons.map(w => w.name + ' x' + w.count)`), 'alt', await G('Math.round(g.local?.y ?? 0)'));
// hook events
await G(`(() => { window.__ev = []; const ev = m.event.bind(m); m.event = (e) => { if (e.k === 'nuke' || e.k === 'kill') window.__ev.push({ k: e.k, t: Math.round(m.t), r: e.r, by: e.by ?? e.s, v: e.v ?? e.tgt, w: e.w }); return ev(e); }; return 0; })()`);
const before = await G(`[...m.ents.values()].filter(e => e.alive).length`);
await p.mouse.click(640, 200); await p.waitForTimeout(300);
await p.keyboard.press('1'); await p.waitForTimeout(1500);
console.log('strike hud:', await p.evaluate(`document.querySelector('.strike-hud')?.innerText`));
await p.screenshot({ path: `${out}/nuke-dropbox.png` });
for (let k = 0; k < 3; k++) {
  await p.mouse.down({ button: 'right' }); await p.waitForTimeout(250);
  console.log('  hold: fire2', await p.evaluate('window.app.input.c.fire2'), 'ws', await G('g.ws'), 'slot', await G('g.weapons[g.ws]?.kind'), 'srv', await G(`(() => { const e = [...m.ents.values()].find(e => e.owner === g.pid && e.alive); const w = e?.wpn[1]; return e ? [w.ammo, w.nextFire.toFixed(1), m.t.toFixed(1), [...m.players.values()].find(q=>q.id===g.pid)?.trig, e.mods.launcher] : 'none'; })()`));
  await p.mouse.up({ button: 'right' }); await p.waitForTimeout(800);
}
console.log('released; ammo', await G(`[...m.ents.values()].find(e => e.owner === g.pid && e.alive)?.wpn.map(w=>w.ammo).join(',')`));
// keep the camera looking back toward the burst
for (let i = 0; i < 40; i++) {
  await p.waitForTimeout(1000);
  const ev = await p.evaluate('window.__ev');
  if (ev.some((e: any) => e.k === 'nuke')) {
    const n = ev.find((e: any) => e.k === 'nuke'); console.log('NUKE at sim t', n.t, 'r', n.r, 'after', i + 1, 's');
    await p.keyboard.down('KeyC').catch(() => {}); await p.keyboard.up('KeyC').catch(() => {});
    for (const [k, w] of [[1, 300], [2, 1500], [3, 4000], [4, 9000], [5, 16000]] as const) { await p.waitForTimeout(w - (k > 1 ? [0, 300, 1500, 4000, 9000][k - 1] : 0)); await p.screenshot({ path: `${out}/nuke-${store}-${k}.png` }); }
    break;
  }
}
const ev = await p.evaluate('window.__ev');
console.log('events:', JSON.stringify(ev).slice(0, 600));
console.log('alive before', before, 'after', await G(`[...m.ents.values()].filter(e => e.alive).length`), 'me alive', await G('g.alive'));
console.log(errs.length ? 'ERRORS ' + errs.slice(0, 5).join('\n') : 'no page errors');
await b.close();
