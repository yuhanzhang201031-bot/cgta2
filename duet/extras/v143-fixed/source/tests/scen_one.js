module.exports = async (h) => {
  const V = process.env.V || 'f35a', C = process.env.C || 'jet';
  h.clickText(/Skip intro/); await h.sleep(1000);
  h.q('#b-offline').click(); await h.sleep(800);
  h.q('#go').click();
  for (let i = 0; i < 40 && !h.q('.respawn'); i++) await h.sleep(250);
  if (process.env.FIRST) { h.q(`.respawn .tab[data-c="${C}"]`).click(); await h.sleep(200); h.q(`#rlist .vitem[data-v="${process.env.FIRST}"]`).click(); await h.sleep(200); h.click(h.q('#spawn')); await h.sleep(2500); await h.tap('Escape',50,h.w.document.body); await h.sleep(300); h.click(h.q('#hangar')); for (let i = 0; i < 40 && !h.q('.respawn'); i++) await h.sleep(250); for (let i = 0; i < 40 && /\d/.test(h.q('#rwait')?.textContent||''); i++) await h.sleep(250);}
  h.q(`.respawn .tab[data-c="${C}"]`).click(); await h.sleep(200);
  h.q(`#rlist .vitem[data-v="${V}"]`).click(); await h.sleep(300);
  h.log('rinfo', h.q('#rinfo')?.textContent.replace(/\s+/g,' ').slice(0, 600));
  h.log('spawn btn', h.q('#spawn')?.outerHTML.slice(0,200), 'rwait', h.q('#rwait')?.textContent);
  h.click(h.q('#spawn'));
  for (let i = 0; i < 12; i++) { await h.sleep(500); h.log((i+1)/2+'s', h.q('.respawn') ? 'still respawn: ' + h.q('#spawn')?.textContent + ' / ' + h.q('#rwait')?.textContent : 'SPAWNED hud=' + h.q('#hud').innerHTML.length); if (!h.q('.respawn')) break; }
  const toasts = h.qa('.toast, [role=status], [aria-live]').map(e=>e.textContent.trim()).filter(Boolean); h.log('toasts', JSON.stringify(toasts).slice(0,400));
};
