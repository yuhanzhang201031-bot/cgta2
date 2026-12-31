module.exports = async (h) => {
  h.clickText(/Skip intro/); await h.sleep(1500);
  h.w.__gt = new Map();
  const f = process.env.FLOW;
  for (let r = 0; r < 4; r++) {
    h.w.__ep = r; h.stats.epoch = r;
    h.click(h.q('#' + f)); await h.sleep(3500);
    for (let i = 0; i < 6 && !h.q('#b-offline'); i++) {
      const b = h.qa('button').find((e) => /^(←\s*|‹\s*)?(Back|Back to game|Back to missions|Close|Back ×|Leave battle|Exit)\b/i.test(e.textContent.trim()) && !e.closest('#cw-menu'));
      if (b) { h.click(b); await h.sleep(700); continue; }
      await h.tap('Escape', 50, h.w.document.activeElement || h.w.document.body); await h.sleep(700); }
    await h.sleep(800);
  }
  const cnt = {}; for (const [k, v] of h.w.__gt) cnt[v.ep] = (cnt[v.ep] || 0) + 1; h.log('GT', h.w.__gt.size, JSON.stringify(cnt), 'rep', (h.w.__rep || []).length, 'gone', (h.w.__gone || []).length);
  { const g2 = new Map(); for (const o of h.stats.liveSet || []) if (o.__ep >= 1 && o.__ep <= 2) { const k = String(o.__tag); g2.set(k, (g2.get(k) || 0) + 1); } for (const [k, v] of [...g2].sort((a, b) => b[1] - a[1]).slice(0, 20)) h.log('LIVE', v, k); }
  const g = new Map();
  for (const [k, v] of h.w.__gt) if (v.ep >= 1 && v.ep <= 2) { const key = v.path + ' vis=' + v.vis + ' ' + v.mat + ' n=' + v.n; g.set(key, (g.get(key) || 0) + 1); }
  for (const x of (h.w.__rep || []).filter(x=>1).slice(0, 60)) h.log('REP', x);
  for (const x of (h.w.__gone || []).slice(0, 40)) h.log('GONE', x);
  for (const [k, v] of [...g].sort((a, b) => b[1] - a[1]).slice(0, 20)) h.log(v, k);
};
