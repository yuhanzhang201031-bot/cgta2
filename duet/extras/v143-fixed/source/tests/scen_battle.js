module.exports = async (h) => {
  const map = process.env.MAP || 'pacific', mode = process.env.MODE || 'combined';
  h.clickText(/Skip intro/); await h.sleep(1000);
  h.q('#b-offline').click(); await h.sleep(800);
  h.q(`[data-map=${map}]`).click();
  const set = (id, v) => { const s = h.q(id); if (!s) return; s.value = v; s.dispatchEvent(new h.w.Event('change', { bubbles: true })); };
  set('#mode', mode); set('#ts', process.env.TS || '6'); if (process.env.TOD) set('#tod', process.env.TOD); if (process.env.OBJ) set('#obj', process.env.OBJ);
  if (process.env.NOBOTS) { const c = h.q('#bots'); c.checked = false; c.dispatchEvent(new h.w.Event('change', { bubbles: true })); }
  await h.sleep(200);
  h.q('#go').click();
  for (let i = 0; i < 40 && !h.q('.respawn'); i++) await h.sleep(250);
  const tabs = h.qa('.respawn .tab').map((t) => t.dataset.c);
  h.log(map, mode, 'tabs', tabs.join(','));
  const only = process.env.TABS ? process.env.TABS.split(',') : tabs;
  let n = 0;
  for (const c of only) {
    const tab0 = h.q(`.respawn .tab[data-c="${c}"]`); if (!tab0) { h.log('no tab', c); continue; }
    tab0.click(); await h.sleep(200);
    const items = h.qa('#rlist .vitem').map((v) => v.dataset.v);
    const pick = process.env.ALL ? items : [...new Set([items[0], items[items.length - 1]])];
    for (const v of pick) {
      for (let i = 0; i < 40 && !h.q('.respawn'); i++) await h.sleep(250);
      const t2 = h.q(`.respawn .tab[data-c="${c}"]`); if (!t2) { h.log('lost respawn screen', JSON.stringify(h.texts()).slice(0, 200)); return; }
      t2.click(); await h.sleep(150);
      const it = h.q(`#rlist .vitem[data-v="${v}"]`); if (!it) { h.log('missing item', v); continue; }
      it.click(); await h.sleep(150);
      for (let i = 0; i < 40; i++) { const sp = h.q('#spawn'); if (sp && !sp.disabled && !/\d/.test(h.q('#rwait')?.textContent || '')) break; await h.sleep(250); }
      const d0 = h.stats.draws, f0 = h.stats.frames, t0 = Date.now();
      h.log('deploying', c, v, Date.now() % 100000); h.click(h.q('#spawn')); await h.sleep(+(process.env.SPW || 2000));
      if (h.q('.respawn')) { h.log(c, v, 'DID NOT SPAWN', h.q('#rwait')?.textContent, h.q('#spawn')?.textContent); continue; }
      const cv = h.q('#view');
      for (const k of ['KeyW', 'ShiftLeft', 'Space', 'KeyA', 'KeyF', 'KeyE', 'KeyQ', 'KeyR', 'KeyC', 'KeyV', 'Digit1', 'Digit2', 'Digit3', 'KeyX', 'KeyS', 'KeyD', 'KeyG', 'KeyT', 'KeyB', 'KeyZ', 'KeyH', 'KeyL', 'KeyN', 'KeyY']) await h.tap(k, 60, cv);
      cv.dispatchEvent(new h.w.MouseEvent('mousedown', { bubbles: true, button: 0 })); await h.sleep(300); cv.dispatchEvent(new h.w.MouseEvent('mouseup', { bubbles: true, button: 0 }));
      cv.dispatchEvent(new h.w.MouseEvent('mousedown', { bubbles: true, button: 2 })); await h.sleep(300); cv.dispatchEvent(new h.w.MouseEvent('mouseup', { bubbles: true, button: 2 }));
      for (let i = 0; i < 5; i++) cv.dispatchEvent(new h.w.MouseEvent('mousemove', { bubbles: true, movementX: 30, movementY: -8 }));
      cv.dispatchEvent(new h.w.WheelEvent('wheel', { bubbles: true, deltaY: 100 }));
      await h.sleep(1200);
      const fr = h.stats.frames - f0;
      h.log(c, v, 'draws/frame', Math.round((h.stats.draws - d0) / Math.max(1, fr)), 'fps~', Math.round(fr / ((Date.now() - t0) / 1000)), 'tris/frame', '');
      n++;
      await h.tap('Escape', 50, h.w.document.body); await h.sleep(300);
      if (h.q('#hangar')) { h.click(h.q('#hangar')); } else { h.log('no hangar btn; texts', JSON.stringify(h.texts()).slice(0, 300)); }
      for (let i = 0; i < 40 && !h.q('.respawn'); i++) await h.sleep(250);
    }
  }
  h.log('spawned', n, JSON.stringify(h.snap()));
  await h.tap('Escape', 50, h.w.document.body); await h.sleep(300);
  const lv = h.q('#leave'); if (lv) { h.click(lv); await h.sleep(1500); h.log('left battle; at menu=', !!h.q('#b-offline'), JSON.stringify(h.snap())); }
};
