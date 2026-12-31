// Bot tanks (or ships) in an offline battle in the browser: start an offline battle, deploy, let the bots move for a
// while, log how far each bot is from where it was first seen, and photograph the one that has gone furthest from a
// camera behind and above it. Usage: npx tsx dev/botwatch.ts <outdir> [map=metro] [seconds=90] [url]
// MODE=naval CLS=destroyer watches bot ships instead.
import { chromium } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/botwatch', map = process.argv[3] ?? 'metro', secs = Number(process.argv[4] ?? 90);
const url = process.argv[5] ?? 'http://localhost:5201/';
const naval = process.env.MODE === 'naval', cls = process.env.CLS ?? (naval ? 'destroyer' : 'tank');
const watch = naval ? ['battleship', 'cruiser', 'destroyer', 'frigate'] : ['tank', 'atgm'];
const back = naval ? 420 : 40, up = naval ? 130 : 18, ahead = naval ? 60 : 8;
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await (await b.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
const errs: string[] = [];
p.on('pageerror', (e) => errs.push(e.message));
await p.goto(url);
await p.evaluate(`localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ gfx: { preset: 'medium' }, tutorialDone: true }))`);
await p.reload(); await p.waitForTimeout(1200);
await p.click('#b-offline'); await p.waitForTimeout(300);
await p.click(`.mapcard[data-map="${map}"]`);
await p.selectOption('#mode', naval ? 'naval' : 'ground');
await p.selectOption('#tod', 'day');
await p.click('#go');
await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
await p.click(`.tab[data-c="${cls}"]`).catch(() => {});
await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
await p.click('#spawn');
await p.waitForFunction(() => (window as any).app.game?.alive && (window as any).app.game?.local, null, { timeout: 20000 });
// bot ground vehicles in the in-browser match: id, team, position, and the match clock
const BOTS = `(() => { const m = window.app.transport.room.match; return { t: m.t, bots: [...m.ents.values()].filter((e) => e.alive && e.kind === 'veh' && e.brain && ${JSON.stringify(watch)}.includes(e.def.cls)).map((e) => ({ id: e.id, team: e.team, v: e.def.id, x: e.s.x, y: e.s.y, z: e.s.z, yaw: e.s.yaw })) }; })()`;
const first = new Map<number, { x: number; z: number }>();
const t0 = Date.now();
let last: any = null;
while (Date.now() - t0 < secs * 1000) {
  last = await p.evaluate(BOTS);
  for (const e of last.bots) if (!first.has(e.id)) first.set(e.id, { x: e.x, z: e.z });
  await p.waitForTimeout(5000);
}
const rows = last.bots.map((e: any) => ({ ...e, d: Math.hypot(e.x - first.get(e.id)!.x, e.z - first.get(e.id)!.z) })).sort((a: any, c: any) => c.d - a.d);
console.log(`match clock ${last.t.toFixed(0)} s after ${secs} s of wall time`);
for (const r of rows) console.log(`team ${r.team} #${r.id} ${r.v.padEnd(10)} ${r.d.toFixed(0)} m from where first seen, at (${r.x.toFixed(0)}, ${r.z.toFixed(0)})`);
const f = rows[0];
if (f) {
  // follow the bot for a few frames (it keeps driving), then take the picture straight after the last camera move
  const AIM = `(() => { const m = window.app.transport.room.match, e = m.ents.get(${f.id}); if (!e) return 0; const bx = e.s.x - Math.sin(e.s.yaw) * ${back}, bz = e.s.z - Math.cos(e.s.yaw) * ${back}; window.app.game.photo = { world: true, off: [bx, e.s.y + ${up}, bz], look: [e.s.x + Math.sin(e.s.yaw) * ${ahead}, e.s.y + 1, e.s.z + Math.cos(e.s.yaw) * ${ahead}], fov: 55 }; return 1; })()`;
  for (let i = 0; i < 6; i++) { await p.evaluate(AIM); await p.waitForTimeout(400); }
  await p.evaluate(AIM); await p.waitForTimeout(150);
  await p.screenshot({ path: `${out}/${map}-bot-${f.v}.jpg`, type: 'jpeg', quality: 85 });
  console.log(`photo: ${out}/${map}-bot-${f.v}.jpg`);
}
console.log(errs.length ? 'page errors:\n' + errs.join('\n') : 'no page errors');
await b.close();
