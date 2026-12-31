import { boot } from './harness.mjs';
/** menu -> offline air duel -> deploy, by clicking the page's own buttons */
export async function duel(o = {}) {
  const H = await boot({ repo: o.repo ?? '/home/user/m8', hash: '#offline-missions/air-duel', settings: { gfx: { preset: 'low', renderScale: 1, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 9000, treeDensity: 0.4, particles: 1500, clouds: 0.35, terrainDetail: 3, detailNormals: false }, ...(o.settings ?? {}) }, storage: o.look ? { 'steel-horizon.offline-air.appearance.1': o.look } : {}, ...o });
  const doc = H.w.document;
  await H.mod('/src/client/main.ts');
  for (let i = 0; i < 40 && !doc.querySelector('#duel-go'); i++) { await H.settle(300); const b = [...doc.querySelectorAll('button')].find((b) => /skip|跳过|进入|开始/i.test(b.id + b.className + b.textContent)); if (b && !doc.querySelector('#duel-go')) H.click(b); await H.run(0.5); }
  if (!doc.querySelector('#duel-go')) throw new Error('no duel screen: ' + doc.body.innerHTML.slice(0, 1500));
  for (const [k, v] of Object.entries(o.form ?? {})) { const e = doc.querySelector(k); if (!e) throw new Error('no field ' + k); e.value = v; e.dispatchEvent(new H.w.Event('change', { bubbles: true })); }
  H.click('#duel-go');
  for (let i = 0; i < 400 && !doc.querySelector('#spawn'); i++) { await H.run(0.2); await new Promise((r) => H.realST(r, 2)); }
  H.app = globalThis.app;
  // the software renderer is slow: draw only the frames that are looked at
  const R = H.app.renderer, render = R.render.bind(R); R.render = (...a) => { if (H.draw) render(...a); }; H.draw = false;
  if (o.touch) { H.w.dispatchEvent(new H.w.Event('touchstart')); }
  return H;
}
