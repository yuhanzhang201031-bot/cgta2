// Armory screen check on the real client: open the hangar armory for an aircraft, build a mixed-nationality loadout
// by clicking the catalogue, try incompatible stores (the reason shown to the player is recorded), save a preset,
// reload the page (restart) and confirm the custom loadout and preset persisted. Screenshots for the report.
// usage: npx tsx dev/armorycheck.ts <outdir> [url]
import { chromium } from 'playwright-core';
import { mkdirSync, writeFileSync } from 'fs';
const [out, url = 'http://localhost:5201/'] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1400, height: 860 } });
const errs: string[] = [];
p.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
await p.goto(url);
await p.evaluate(() => localStorage.setItem('steelhorizon.lang', 'en'));
await p.evaluate(() => localStorage.setItem('steelhorizon.settings.v1', JSON.stringify({ tutorialDone: true, lang: 'en', lineup: { jet: { vid: 'f16c', loadout: 0 } }, gfx: { preset: 'medium', renderScale: 0.8, antialias: false, shadows: 1024, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'high' } })));
await p.reload();
await p.waitForTimeout(1500);
const log: any = { steps: [] };
const step = (k: string, v: any) => { log.steps.push({ k, v }); console.log(k, JSON.stringify(v)); };
async function openArmory(vid: string) {
  await p.click('#b-hangar').catch(async () => { await p.click('text=Hangar'); });
  await p.waitForTimeout(600);
  await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(400);
  await p.click(`.vitem[data-v="${vid}"]`); await p.waitForTimeout(600);
  await p.click('.ar-edit'); await p.waitForTimeout(1200);
}
const state = () => p.evaluate(() => ({
  summary: (document.querySelector('#arsum') as HTMLElement)?.innerText,
  info: (document.querySelector('#arinfo') as HTMLElement)?.innerText,
  stored: JSON.parse(localStorage.getItem('steelhorizon.settings.v1') || '{}').armory,
  lineup: JSON.parse(localStorage.getItem('steelhorizon.settings.v1') || '{}').lineup,
  preview: (window as any).app?.ui?.preview?.vm?.storeInfo ?? null,
}));
// 1. F-16C: start from the factory preset, clear, then build a Chinese / Russian / European mix by clicking
await openArmory('f16c');
await p.screenshot({ path: `${out}/armory-1-f16-factory.jpg`, type: 'jpeg', quality: 85 });
await p.click('#clear'); await p.waitForTimeout(300);
for (const [id, n] of [['pl10', 2], ['r77m', 4], ['kd88', 2], ['meteor', 1]] as const) for (let i = 0; i < n; i++) { await p.click(`.arpick[data-id="${id}"]`); await p.waitForTimeout(150); }
await p.waitForTimeout(800);
step('f16 mixed', await state());
await p.screenshot({ path: `${out}/armory-2-f16-mixed.jpg`, type: 'jpeg', quality: 85 });
// incompatible: an over-capacity or no-station store, with the player-facing reason
await p.hover('.arpick[data-id="lrasm"]'); await p.waitForTimeout(300);
step('f16 reason lrasm', (await state()).info);
await p.screenshot({ path: `${out}/armory-3-f16-reason.jpg`, type: 'jpeg', quality: 85 });
// save to preset 1
await p.click('.us[data-k="0"]'); await p.waitForTimeout(300);
await p.click('#back'); await p.waitForTimeout(500);
// 2. F-22: internal bay only; a big store is rejected with the bay size reason; precision missile rejected (guidance)
await p.click('.ar-edit').catch(() => {});
await p.click('#back').catch(() => {});
await p.click('.vitem[data-v="f22"]'); await p.waitForTimeout(500);
await p.click('.ar-edit'); await p.waitForTimeout(1000);
await p.hover('.arpick[data-id="kh59"]'); await p.waitForTimeout(300); step('f22 reason kh59', (await state()).info);
await p.hover('.arpick[data-id="agm65"]'); await p.waitForTimeout(300); step('f22 reason agm65', (await state()).info);
await p.screenshot({ path: `${out}/armory-4-f22-bay-reason.jpg`, type: 'jpeg', quality: 85 });
await p.click('#back'); await p.waitForTimeout(400);
// 3. MiG-31: no bombing system
await p.click('.vitem[data-v="mig31"]'); await p.waitForTimeout(500);
await p.click('.ar-edit'); await p.waitForTimeout(1000);
await p.hover('.arpick[data-id="gbu12"]'); await p.waitForTimeout(300); step('mig31 reason gbu12', (await state()).info);
await p.click('#back'); await p.waitForTimeout(400);
// 4. restart: reload the page and reopen the F-16 armory
await p.reload(); await p.waitForTimeout(1500);
await openArmory('f16c');
const after = await state();
step('after restart', after);
await p.screenshot({ path: `${out}/armory-5-f16-after-restart.jpg`, type: 'jpeg', quality: 85 });
// 5. load factory preset then the saved preset again; then restore default
await p.click('.fp[data-i="1"]'); await p.waitForTimeout(400); step('factory strike', (await state()).summary.split('\n').slice(0, 8));
await p.click('.up[data-k="0"]'); await p.waitForTimeout(400); step('saved preset 1', (await state()).stored);
await p.click('#reset'); await p.waitForTimeout(400); step('restore default', { stored: (await state()).stored, lineup: (await state()).lineup });
await p.click('.up[data-k="0"]'); await p.waitForTimeout(400);
// 6. other languages render the armory text (no missing ids)
for (const lang of ['zh-CN', 'ja', 'en']) {
  await p.evaluate((l) => localStorage.setItem('steelhorizon.lang', l), lang);
  await p.reload(); await p.waitForTimeout(1500);
  await p.click('#b-hangar'); await p.waitForTimeout(500); await p.click('.tab[data-c="jet"]'); await p.waitForTimeout(300); await p.click('.vitem[data-v="f16c"]'); await p.waitForTimeout(400); await p.click('.ar-edit'); await p.waitForTimeout(1000);
  await p.screenshot({ path: `${out}/armory-6-${lang}.jpg`, type: 'jpeg', quality: 80 });
  step('lang ' + lang, (await state()).summary.slice(0, 200));
}
log.errors = errs;
writeFileSync(`${out}/armorycheck.json`, JSON.stringify(log, null, 1));
console.log('errors', errs);
await b.close();
