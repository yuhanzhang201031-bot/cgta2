module.exports = async (h) => {
  const id = process.env.BTN;
  h.clickText(/Skip intro/); await h.sleep(1200);
  const b = h.q('#' + id); if (!b) throw new Error('no button ' + id);
  const d0 = h.stats.draws, f0 = h.stats.frames;
  h.click(b); await h.sleep(+(process.env.WAIT || 6000));
  h.log(id, 'draws/frame', Math.round((h.stats.draws - d0) / Math.max(1, h.stats.frames - f0)), 'texts', JSON.stringify(h.texts()).slice(0, 900));
  const ui = h.w.document.body.innerText || h.w.document.body.textContent; 
  h.log('dialogs', h.qa('dialog[open]').length, 'iframes', h.qa('iframe').length);
};
