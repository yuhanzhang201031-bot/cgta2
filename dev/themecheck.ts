// Special skin themes in the real client: offered only on the vehicles each theme lists, picked in the hangar
// (preview rebuilt with the markings, selected state shown), saved, still selected after a reload, worn by the
// vehicle deployed in battle with its markings, and no change to the vehicle's stats.
// usage: npx tsx dev/themecheck.ts <outdir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, url = 'http://localhost:5201/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0; const log: any[] = [];
const check = (name: string, ok: boolean, info: unknown = '') => { const l = `${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`; console.log(l); log.push(l); if (!ok) fails++; };
const LOW = { lang: 'en', tutorialDone: true, gfx: { preset: 'medium', renderScale: 0.7, antialias: false, shadows: 1024, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'high' } };
const p = await b.newPage({ viewport: { width: 1280, height: 760 } });
const errs: string[] = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/favicon|404/.test(m.text())) errs.push(m.text()); });
await p.goto(url);
await p.evaluate((s) => { localStorage.setItem('steelhorizon.lang', 'en'); localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)); }, LOW);
await p.reload(); await p.waitForTimeout(1500);
const skins = () => p.evaluate(`JSON.parse(localStorage.getItem('steelhorizon.settings.v1')).skins || {}`) as Promise<Record<string, string>>;
const offered = () => p.evaluate(`[...document.querySelectorAll('#vinfo .skin')].map((x) => x.dataset.s)`) as Promise<string[]>;
const onBtn = () => p.evaluate(`document.querySelector('#vinfo .skin.on')?.dataset.s`) as Promise<string>;
const previewDecals = () => p.evaluate(`(() => { const v = window.app.ui.preview?.vm; let n = 0; v?.root.traverse((o) => { if (o.userData.decal) n++; }); return { skin: window.app.ui.preview?.skin ?? null, decals: n }; })()`) as Promise<any>;
for (const [tab, vid, theme, other] of [['jet', 'f16c', 'anniv', 'f22'], ['tank', 't90m', 'arctic', 'm1a2']] as const) {
  await p.click('#b-hangar'); await p.waitForTimeout(600);
  await p.click(`.tab[data-c="${tab}"]`); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${other}"]`); await p.waitForTimeout(500);
  check(`${other} does not offer the ${theme} theme`, !(await offered()).includes(theme), await offered());
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(600);
  const list = await offered();
  check(`${vid} offers the ${theme} theme next to the standard finishes`, list.includes(theme) && list[0] === 'factory', list);
  check(`${vid} theme button carries its name`, (await p.evaluate((th) => (document.querySelector(`#vinfo .skin[data-s="${th}"] span`) as HTMLElement)?.innerText, theme)).length > 3);
  await p.click(`#vinfo .skin[data-s="${theme}"]`); await p.waitForTimeout(1500);
  check(`picking ${theme} saves it for ${vid}`, (await skins())[vid] === theme, await skins());
  check(`${vid} button shows the selected state`, (await onBtn()) === theme, await onBtn());
  const pv = await previewDecals();
  check(`${vid} hangar preview rebuilt with the theme markings`, pv.skin === theme && pv.decals > 0, pv);
  await p.screenshot({ path: `${out}/hangar-${vid}-${theme}.jpg`, type: 'jpeg', quality: 85 });
  await p.reload(); await p.waitForTimeout(1500);
  await p.click('#b-hangar'); await p.waitForTimeout(600);
  await p.click(`.tab[data-c="${tab}"]`); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(600);
  check(`${vid} ${theme} still selected after a reload`, (await onBtn()) === theme, await onBtn());
  await p.goto(url); await p.waitForTimeout(1500);
}
// deploy both in battle
for (const [tab, vid, theme] of [['tank', 't90m', 'arctic'], ['jet', 'f16c', 'anniv']] as const) {
  await p.goto(url); await p.waitForTimeout(1500);
  await p.click('#b-offline'); await p.waitForTimeout(400);
  await p.uncheck('#bots').catch(() => {});
  await p.click('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  await p.click(`.tab[data-c="${tab}"]`); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(500);
  if (tab === 'jet') await p.click('.at[data-at="air"]').catch(() => {});
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.click('#spawn'); await p.waitForTimeout(3500);
  const g = await p.evaluate(`(() => { const a = window.app, g = a.game, e = a.transport.room.match.ents.get(g.myEnt); const m = g.remotes.get(g.myEnt)?.model; let n = 0; m?.root.traverse((o) => { if (o.userData.decal) n++; });
    const V = e.def; return { server: e?.skin, model: m?.skin ?? null, decals: n, hp: e.hp, maxHp: e.maxHp, defHp: V.hp, maxSpeed: V.maxSpeed, armor: JSON.stringify(V.armor ?? null).length, weapons: e.wpn.map((w) => w.slot.name + ':' + w.ammo) }; })()`) as any;
  check(`${vid} deployed in battle wears ${theme} with its markings`, g.server === theme && g.model === theme && g.decals > 0, { server: g.server, model: g.model, decals: g.decals });
  check(`${vid} stats unchanged by the theme (hp ${g.hp}/${g.maxHp} = definition ${g.defHp})`, g.maxHp === g.defHp, g);
  await p.screenshot({ path: `${out}/battle-${vid}-${theme}.jpg`, type: 'jpeg', quality: 85 });
  await p.evaluate(() => (window as any).app.endGame?.()).catch(() => {});
}
check('no page errors', errs.length === 0, errs);
writeFileSync(`${out}/themecheck.json`, JSON.stringify({ log, errors: errs }, null, 1));
await b.close();
console.log(fails ? `${fails} FAILED` : 'all checks passed');
