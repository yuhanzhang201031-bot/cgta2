// Focused browser checks for localisation: detection, manual override, persistence, live switching in a match,
// untranslated ids on screen and text that overflows its button.
// Usage: npx tsx dev/i18n.ts <outdir> [url]
import { chromium, Page } from 'playwright-core';
const out = process.argv[2] ?? '/tmp/shots', url = process.argv[3] ?? 'http://localhost:5199/';
const b = await chromium.launch({ executablePath: '/opt/pw-browsers/chromium', args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let fails = 0;
const check = (name: string, ok: boolean, info: unknown = '') => { console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${info !== '' ? ' — ' + JSON.stringify(info) : ''}`); if (!ok) fails++; };
const errs: string[] = [];
const LOW = { gfx: { preset: 'low', renderScale: 0.5, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 5000, treeDensity: 0.3, particles: 1500, clouds: 0.35, terrainDetail: 2, detailNormals: false, effects: 'low' }, tutorialDone: true };
// visible text that looks like a raw id ("mm.online", "blk.range") means a missing translation
const RAW = `(() => { const t = document.body.innerText; const m = t.match(/\\b(tc|tg|grp|ads|w|n|blk|blks|warn|hud|tut|ui|ade|adp|add|nat|cls|st|mm|tu|br|cs|net|cr|mode|obj|diff|hg|se|q|ct|help|rs|gm|ch|sb|res|rc|ld|err|g|msg|hit|modn|mod|kc|k|ky|cap|fl|sh|u)\\.[a-zA-Z0-9]+\\b/g); return m ? [...new Set(m)].filter((x) => !/^\\d/.test(x)) : []; })()`;
// buttons whose text is clipped
const CLIP = `(() => [...document.querySelectorAll('button, .tbtn, .wb')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (e.scrollWidth > e.clientWidth + 2 || e.scrollHeight > e.clientHeight + 4); }).map((e) => (e.id || e.className) + ':' + e.textContent.trim().slice(0, 20)))()`;
const raw = (p: Page) => p.evaluate(RAW) as Promise<string[]>;
const clip = (p: Page) => p.evaluate(CLIP) as Promise<string[]>;

// 1. browser language detection (Chinese browser), main menu and the hangar
{
  const ctx = await b.newContext({ viewport: { width: 1366, height: 768 }, locale: 'zh-CN' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('zh: ' + e.message));
  await p.goto(url);
  await p.evaluate((s) => { localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)); localStorage.removeItem('steelhorizon.lang'); }, LOW);
  await p.reload(); await p.waitForTimeout(1200);
  check('Chinese browser starts in Chinese', (await p.textContent('#b-online')) === '在线游戏', await p.textContent('#b-online'));
  check('html lang follows the language', (await p.evaluate('document.documentElement.lang')) === 'zh-CN');
  check('main menu: no raw ids', (await raw(p)).length === 0, await raw(p));
  await p.screenshot({ path: `${out}/i18n-menu-zh.png` });
  // manual override to Japanese via the picker, remembered after reload
  await p.selectOption('#lang', 'ja'); await p.waitForTimeout(300);
  check('picker switches the menu to Japanese', (await p.textContent('#b-online')) === 'オンライン', await p.textContent('#b-online'));
  await p.reload(); await p.waitForTimeout(1000);
  check('manual choice survives a reload', (await p.textContent('#b-online')) === 'オンライン');
  for (const [sel, name] of [['#b-hangar', 'hangar'], ['#b-settings', 'settings'], ['#b-controls', 'controls'], ['#b-tut', 'tutorials'], ['#b-offline', 'create room']] as const) {
    await p.click(sel); await p.waitForTimeout(500);
    if (name === 'hangar') { await p.click('.tab[data-c="battleship"]'); await p.waitForTimeout(400); }
    const r = await raw(p), c = await clip(p);
    check(`ja ${name}: no raw ids`, r.length === 0, r);
    check(`ja ${name}: no clipped buttons`, c.length === 0, c);
    await p.screenshot({ path: `${out}/i18n-ja-${name.replace(' ', '-')}.png` });
    if (name === 'hangar') {
      const info = await p.textContent('#vinfo');
      check('ja hangar: ship name and description translated', /アイオワ級戦艦|大和型戦艦/.test(info ?? ''), (info ?? '').slice(0, 60));
      await p.click('.ad-edit'); await p.waitForTimeout(500);
      check('ja AD editor: no raw ids', (await raw(p)).length === 0, await raw(p));
      check('ja AD editor: no clipped buttons', (await clip(p)).length === 0, await clip(p));
      await p.screenshot({ path: `${out}/i18n-ja-adeditor.png` });
      await p.click('#back'); await p.waitForTimeout(300);
    }
    if (name === 'settings') {
      await p.selectOption('#lang', 'zh-CN'); await p.waitForTimeout(300);
      check('settings picker switches to Chinese in place', (await p.textContent('h2')) === '设置', await p.textContent('h2'));
      await p.selectOption('#lang', 'ja'); await p.waitForTimeout(300);
    }
    await p.click('#back'); await p.waitForTimeout(300);
  }
  await ctx.close();
}

// 2. live switching during an offline naval battle on a phone (HUD, weapon bar, touch buttons)
{
  const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'en-US' });
  const p = await ctx.newPage(); p.on('pageerror', (e) => errs.push('phone: ' + e.message));
  await p.goto(url);
  await p.evaluate((s) => { localStorage.setItem('steelhorizon.settings.v1', JSON.stringify(s)); localStorage.setItem('steelhorizon.lang', 'zh-CN'); }, LOW);
  await p.reload(); await p.waitForTimeout(1200);
  await p.tap('#b-offline'); await p.waitForTimeout(300);
  await p.selectOption('#mode', 'naval'); await p.tap('#go');
  await p.waitForSelector('#spawn', { timeout: 120000 }); await p.waitForTimeout(800);
  check('zh respawn screen: no raw ids', (await raw(p)).length === 0, await raw(p));
  await p.tap('.tab[data-c="destroyer"]'); await p.waitForTimeout(300);
  await p.waitForFunction(() => !(document.querySelector('#spawn') as HTMLButtonElement)?.disabled, null, { timeout: 30000 });
  await p.tap('#spawn');
  await p.waitForFunction(() => (window as any).app.game?.alive, null, { timeout: 20000 }); await p.waitForTimeout(2500);
  const fire = () => p.textContent('[data-k="fire"], .b-fire');
  check('zh touch FIRE label', (await fire())?.trim() === '开火', await fire());
  const wb = () => p.evaluate(`[...document.querySelectorAll('.wb')].map((e) => e.textContent).join('|')`) as Promise<string>;
  check('zh weapon bar shows Chinese group names', /主炮|防空|鱼雷|反舰/.test(await wb()), await wb());
  check('zh HUD: no raw ids', (await raw(p)).length === 0, await raw(p));
  check('zh HUD: no clipped controls', (await clip(p)).length === 0, await clip(p));
  await p.screenshot({ path: `${out}/i18n-zh-phone-hud.png` });
  const ent = await p.evaluate('window.app.game.myEnt');
  // switch from the in-battle menu without leaving the match
  await p.tap('.b-menu'); await p.waitForTimeout(400);
  await p.selectOption('#lang', 'ja'); await p.waitForTimeout(400);
  check('game menu redrawn in Japanese', (await p.textContent('#resume'))?.trim() === '再開', await p.textContent('#resume'));
  await p.tap('#resume'); await p.waitForTimeout(1500);
  check('same match continues after switching', (await p.evaluate('window.app.game?.myEnt')) === ent && (await p.evaluate('window.app.game.alive')));
  check('ja touch FIRE label', (await fire())?.trim() === '射撃', await fire());
  check('ja weapon bar relabelled', /主砲|対艦|魚雷|対空/.test(await wb()), await wb());
  check('ja HUD: no raw ids', (await raw(p)).length === 0, await raw(p));
  check('ja HUD: no clipped controls', (await clip(p)).length === 0, await clip(p));
  await p.screenshot({ path: `${out}/i18n-ja-phone-hud.png` });
  await ctx.close();
}

check('no page errors', errs.length === 0, errs);
console.log(fails ? `${fails} check(s) failed` : 'all checks passed');
await b.close();
process.exit(fails ? 1 : 0);
