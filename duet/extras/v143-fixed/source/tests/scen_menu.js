module.exports = async (h) => {
  h.clickText(/Skip intro/);
  await h.sleep(3000);
  h.log('buttons:', JSON.stringify(h.texts()));
  h.log('stats', JSON.stringify(h.stats));
  h.log('ui', h.q('#ui').innerHTML.slice(0, 3000));
};
