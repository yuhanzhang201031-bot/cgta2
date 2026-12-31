module.exports = async (h) => {
  const idx = +process.env.IDX;
  h.clickText(/Skip intro/); await h.sleep(1200);
  h.click(h.q('#b-missions')); await h.sleep(800);
  const cards = h.qa('#ui button').filter((b) => !/^Back$/.test(b.textContent.trim()));
  const c = cards[idx]; h.log('mission', c.textContent.trim().slice(0, 50));
  const d0 = h.stats.draws, f0 = h.stats.frames;
  h.click(c); await h.sleep(5000);
  h.log('texts', JSON.stringify(h.texts()).slice(0, 700));
  // try start buttons
  const start = h.qa('button').find((b) => /^(Start|Begin|Fly|Go|Enter|Start flight)/i.test(b.textContent.trim()));
  if (start) { h.log('clicking', start.textContent.trim()); h.click(start); await h.sleep(4000); h.log('texts2', JSON.stringify(h.texts()).slice(0, 500)); }
  const cv = h.q('#view');
  for (const k of ['ArrowUp', 'KeyW', 'ArrowLeft', 'KeyA', 'KeyE', 'KeyX', 'Space', 'KeyD', 'ArrowRight', 'KeyS', 'ArrowDown']) await h.tap(k, 300, h.w.document.activeElement || cv);
  await h.sleep(1500);
  h.log('draws/frame', Math.round((h.stats.draws - d0) / Math.max(1, h.stats.frames - f0)), 'maxDraws', h.stats.maxDraws, 'iframes', h.qa('iframe').length);
  await h.tap('Escape', 60, h.w.document.activeElement || h.w.document.body); await h.sleep(1500);
  h.log('after esc', JSON.stringify(h.texts()).slice(0, 400));
};
