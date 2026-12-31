// Visit one mode 4 times; report creation stacks of tracked GL objects made in visits 2-3 that are still alive.
const base = require('./scen_leak.js');
module.exports = async (h) => {
  h.clickText(/Skip intro/); await h.sleep(1500);
  const f = process.env.FLOW;
  for (let r = 0; r < 4; r++) {
    h.stats.epoch = r;
    h.click(h.q('#' + f)); await h.sleep(3500);
    for (let i = 0; i < 6 && !h.q('#b-offline'); i++) {
      const b = h.qa('button').find((e) => /^(←\s*|‹\s*)?(Back|Back to game|Back to missions|Close|Back ×|Leave battle|Exit)\b/i.test(e.textContent.trim()) && !e.closest('#cw-menu'));
      if (b) { h.click(b); await h.sleep(700); continue; }
      await h.tap('Escape', 50, h.w.document.activeElement || h.w.document.body); await h.sleep(700); }
    await h.sleep(800);
    h.log('round', r, JSON.stringify(h.snap().live || h.snap()));
  }
  const g = new Map();
  for (const o of h.stats.liveSet || []) if (o.__ep >= 1 && o.__ep <= 2) g.set(o.__sz + ' ' + o.__st.slice(0,0), (g.get(o.__st) || 0) + 1);
  for (const [k, v] of [...g].sort((a, b) => b[1] - a[1]).slice(0, 12)) h.log(v, k.slice(0, 900));
};
