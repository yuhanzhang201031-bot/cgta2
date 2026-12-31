// Close-up of the own-ship fade: the chase camera looking down so the mast crosses the aiming circle, once with the
// fade as the game runs it and once with it switched off. Usage: npx tsx dev/fadeshot.ts <outdir> <id> [pitch] [url]
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', vid = process.argv[3] ?? 'type45', pitch = Number(process.argv[4] ?? -0.3), url = process.argv[5] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const G = (f: string) => p.evaluate(`(() => { const g = window.app.game; return ${f}; })()`) as Promise<any>;
await p.goto(url);
await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, gfx: { preset: 'medium', shadows: 1, effects: 'medium' } })));
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300); await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
for (const c of ['battleship', 'cruiser', 'destroyer', 'frigate']) {
  await p.click(`.tab[data-c="${c}"]`).catch(() => 0); await p.waitForTimeout(300);
  if (await p.$(`.vitem[data-v="${vid}"]`)) { await p.click(`.vitem[data-v="${vid}"]`); break; }
}
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 60000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 30000 });
await G(`(setInterval(() => { const e = window.app.transport.room.match.ents.get(g.myEnt); if (e) e.hp = e.def.hp; }, 300), document.querySelector('.hud')?.classList.add('x'), 1)`);
const hold = `(g.camYaw = g.local.yaw, g.camPitch = ${pitch}, 1)`;
await G(hold); await p.waitForTimeout(3000); await G(hold); await p.waitForTimeout(600);
const clip = { x: 1280 / 2 - 260, y: 720 / 2 - 200, width: 520, height: 400 };
await p.screenshot({ path: `${out}/fade-${vid}-on.png`, clip });
console.log('fadeK', await G('g.fadeK'));
await G(`(g.__uof = g.updateOwnFade, g.updateOwnFade = function () { this.ownFade.u.uFadeK.value = 0; }, 1)`);
await G(hold); await p.waitForTimeout(800);
await p.screenshot({ path: `${out}/fade-${vid}-off.png`, clip });
await b.close();
