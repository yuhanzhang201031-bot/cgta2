module.exports = async (h) => {
  await h.sleep(2000);
  h.log('texts', JSON.stringify(h.texts()).slice(0, 600));
  const btns = h.qa('button'); h.log('buttons', btns.length, btns.map((b) => b.textContent.trim()).slice(0, 30).join(' | '));
  for (const k of ['KeyW', 'KeyA', 'KeyD', 'Space', 'ShiftLeft', 'KeyM', 'KeyC', 'KeyF', 'KeyE', 'KeyR', 'Digit1', 'Digit2']) { await h.key(k, 400); }
  for (const b of btns.slice(0, 20)) { try { h.click(b); await h.sleep(400); } catch (e) { h.log('clickerr', e.message); } }
  await h.sleep(2000);
  h.log('after', JSON.stringify(h.texts()).slice(0, 400), JSON.stringify(h.snap()));
};
