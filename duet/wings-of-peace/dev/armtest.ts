// End to end: Air vs CPU, offline-only airframe with its own station plan; deploy and fire every store.
import { chromium, Page } from 'playwright-core';
const out = '/home/claude/e2e', vid = process.argv[2] ?? 'h6k', lang = process.argv[3] ?? 'zh-CN';
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 760 } })).newPage();
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 200)); });
await p.goto('http://127.0.0.1:5201/#offline-missions/air-duel');
await p.evaluate((l) => { localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: l, gfx: { preset: 'low', shadows: 0, effects: 'low', renderScale: 0.6, viewDistance: 3000, clouds: 0, terrainDetail: 0 } })); localStorage.setItem('steelhorizon.lang', l); }, lang);
await p.reload(); await p.waitForSelector('#duel-go', { timeout: 60000 });
await p.selectOption('#duel-team', '2');
await p.click('#duel-go');
await p.waitForSelector('#spawn', { timeout: 180000 }); await p.waitForTimeout(800);
await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/${vid}-1-respawn.png` });
const btns = await p.$$eval('#rinfo .lo', (bs) => bs.map((b) => b.textContent));
console.log('loadout buttons:', btns.join(' | '));
console.log('weapons listed:', (await p.$$eval('#rinfo .wlist div', (d) => d.map((x) => x.textContent))).join(' / '));
await p.click('#rinfo .ar-edit'); await p.waitForSelector('.armory-screen', { timeout: 10000 }); await p.waitForTimeout(800);
console.log('quick presets:', (await p.$$eval('.qp', (d) => d.map((x) => x.textContent))).join(' | '));
console.log('stations:', (await p.$$eval('.arst-head', (d) => d.map((x) => x.textContent?.replace(/\s+/g, ' ')))).join(' || '));
await p.click(`.qp[data-r="${process.env.PRESET ?? 'sea'}"]`).catch(() => console.log('no sea preset')); await p.waitForTimeout(600);
// open the first station and pick the first store offered that differs
await p.click('.arst-head[data-g="0"]'); await p.waitForTimeout(400);
const opts = await p.$$eval('.arpick[data-g="0"]', (d) => d.map((x) => (x as HTMLElement).dataset.id + ':' + x.textContent?.replace(/\s+/g, ' ')));
console.log('station 0 options:', opts.length, opts.slice(0, 12).join(' | '));
const pick = process.argv[4] ?? (await p.$$eval('.arpick[data-g="0"]:not(.on)', (d) => (d.find((x) => (x as HTMLElement).dataset.id) as HTMLElement)?.dataset.id));
if (pick) await p.click(`.arpick[data-g="0"][data-id="${pick}"]`); await p.waitForTimeout(800);
if (process.env.PICK2) { const [g, id] = process.env.PICK2.split(':'); await p.click(`.arst-head[data-g="${g}"]`); await p.waitForTimeout(300); await p.click(`.arpick[data-g="${g}"][data-id="${id}"]`); await p.waitForTimeout(600); }
console.log('picked', pick, '-> stations:', (await p.$$eval('.arst-head', (d) => d.map((x) => x.textContent?.replace(/\s+/g, ' ')))).join(' || '));
console.log('loadout:', (await p.$$eval('.arline', (d) => d.map((x) => x.textContent?.replace(/\s+/g, ' ')))).join(' / '));
await p.screenshot({ path: `${out}/${vid}-2-armory.png` });
await p.click('#back'); await p.waitForSelector('#spawn'); await p.waitForTimeout(600);
console.log('respawn buttons now:', (await p.$$eval('#rinfo .lo.on', (bs) => bs.map((b) => b.textContent))).join(','));
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 30000 }); await p.waitForTimeout(2500);
const G = (f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
console.log('flying weapons:', await G(`g.weapons.map(w => w.name + ' x' + (w.count ?? w.ammo ?? ''))`));
console.log('own model stores:', await G(`(() => { const r = [...g.remotes.values()].find(r => r.owner === g.pid); return r?.model?.storeInfo?.code + ' art=' + r?.model?.root?.userData?.formalAirId; })()`));
await p.screenshot({ path: `${out}/${vid}-3-flying.png` });
// fire every weapon slot once (missiles/bombs need a press edge)
await p.waitForTimeout(3000);
console.log('practice', await p.evaluate('window.app.input.practice'), 'input enabled', await p.evaluate('window.app.input.enabled'), 'screen', await p.evaluate('window.app.ui.screen'), 'kind', await p.evaluate('window.app.input.kind'));
await p.mouse.click(640, 200); await p.waitForTimeout(300);
const n = await G('g.weapons.length');
for (let i = 1; i < n; i++) {
  await p.keyboard.press(String(i)); await p.waitForTimeout(300);
  for (let k = 0; k < 2; k++) { await p.mouse.down({ button: 'right' }); await p.waitForTimeout(150); if (k === 0) console.log('   fire2', await p.evaluate('window.app.input.c.fire2'), 'mouseR', await p.evaluate('window.app.input.mouseR')); await p.mouse.up({ button: 'right' }); await p.waitForTimeout(900); }
  console.log('  slot', i, 'sel', await G('g.ws ?? g.sel ?? g.selected'), 'ammo', await G(`(() => { const m = window.app.game.transport.room.match; const e = [...m.ents.values()].find(e => e.owner === g.pid && e.alive); return e ? e.wpn.map(w => w.ammo).join(',') + ' ws=' + e.inp?.ws : 'none'; })()`), 'stores', await G(`(() => { const r = [...g.remotes.values()].find(r => r.owner === g.pid); return r?.model?.storeInfo?.code; })()`));
}
await p.waitForTimeout(800);
console.log('after firing:', await G(`(() => { const r = [...g.remotes.values()].find(r => r.owner === g.pid); return r?.model?.storeInfo?.code; })()`));
await p.screenshot({ path: `${out}/${vid}-4-fired.png` });
console.log(errs.length ? 'ERRORS:\n' + errs.slice(0, 8).join('\n') : 'no page errors');
await b.close();
