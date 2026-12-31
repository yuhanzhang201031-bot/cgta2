import { boot } from './harness.mjs';
/** menu -> offline missions -> front card -> brief -> respawn, by clicking the page's buttons */
export async function front(name, o = {}) {
  const H = await boot({ repo: o.repo ?? '/home/user/w/wop', settings: { gfx: { preset: 'low', renderScale: 1, antialias: false, shadows: 0, waterReflections: 'sky', viewDistance: 9000, treeDensity: .6, particles: 1500, clouds: .4, terrainDetail: 2, detailNormals: false, ...(o.gfx ?? {}) }, ...(o.settings ?? {}) }, hash: '#offline-missions/air-duel', ...o });
  const doc = H.w.document; await H.mod('/src/client/main.ts');
  for (let i = 0; i < 40 && !doc.querySelector('#duel-back'); i++) { await H.settle(300); const b = [...doc.querySelectorAll('button')].find((b) => /skip|跳过|进入|开始/i.test(b.id + b.className + b.textContent)); if (b && !doc.querySelector('#duel-back')) H.click(b); await H.run(.5); }
  H.click('#duel-back'); await H.run(.3);
  H.cards = [...doc.querySelectorAll('#mission-cards button b')].map((b) => b.textContent);
  H.click('#b-' + name); await H.run(.3); H.brief = doc.querySelector('#ui')?.textContent.replace(/\s+/g, ' ');
  for (const [k, v] of Object.entries(o.form ?? {})) { const e = doc.querySelector(k); if (!e) throw new Error('no field ' + k); e.value = v; e.dispatchEvent(new H.w.Event('change', { bubbles: true })); }
  H.click('#front-go');
  for (let i = 0; i < 600 && !doc.querySelector('#spawn'); i++) { await H.run(.2); await new Promise((r) => H.realST(r, 2)); }
  H.roster = [...doc.querySelectorAll('#rlist .vitem')].map((b) => b.dataset.v + ':' + b.querySelector('b').textContent);
  H.app = globalThis.app;
  const R = H.app.renderer, render = R.render.bind(R); R.render = (...a) => { if (H.draw) render(...a); }; H.draw = false;
  return H;
}
