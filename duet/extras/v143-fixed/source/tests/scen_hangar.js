module.exports = async (h) => {
  h.clickText(/Skip intro/); await h.sleep(1000);
  h.q('#b-offline').click(); await h.sleep(800);
  h.q('#go').click(); await h.sleep(5000);
  h.clickText(/^Deploy$/); await h.sleep(2500);
  h.log('alive hud', h.q('#hud').innerHTML.length, 'ui', JSON.stringify(h.texts()).slice(0,200));
  await h.tap('Escape', 60, h.w.document.body); await h.sleep(400);
  h.log('menu', JSON.stringify(h.texts()).slice(0,300));
  h.click(h.q('#hangar'));
  for (let i = 0; i < 16; i++) { await h.sleep(500); const r = h.q('.respawn'); h.log((i+1)*0.5+'s', r ? 'RESPAWN ' + (h.q('#rwait')?.textContent) : 'ui: ' + JSON.stringify(h.texts()).slice(0,120)); if (r && i>2) break; }
};
