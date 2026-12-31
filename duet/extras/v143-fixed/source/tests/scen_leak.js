// Enter and leave each mode repeatedly from the main menu; snapshot resources at the main menu each time.
module.exports = async (h) => {
  h.clickText(/Skip intro/); await h.sleep(1500);
  const base = h.snap(); h.log('base', JSON.stringify(base));
  const flows = (process.env.FLOWS || 'b-hangar,b-flight-practice,b-ground-practice,b-rotor-practice,b-tut,b-settings').split(',');
  const backToMenu = async () => {
    for (let i = 0; i < 6; i++) {
      if (h.q('#b-offline')) return true;
      const b = h.qa('button').find((e) => /^(←\s*|‹\s*)?(Back|Back to game|Back to missions|Close|Back ×|Leave battle|Exit)\b/i.test(e.textContent.trim()) && !e.closest('#cw-menu'));
      if (b) { h.click(b); await h.sleep(700); continue; }
      await h.tap('Escape', 50, h.w.document.activeElement || h.w.document.body); await h.sleep(700);
    }
    return !!h.q('#b-offline');
  };
  for (const f of flows) {
    for (let r = 0; r < 3; r++) {
      const b = h.q('#' + f); if (!b) { h.log('missing', f); break; }
      h.click(b); await h.sleep(3500);
      const ok = await backToMenu(); await h.sleep(800);
      h.log(f, 'round', r, ok ? '' : 'NOT BACK ' + JSON.stringify(h.texts()).slice(0, 200), JSON.stringify(h.snap()));
    }
  }
};
