module.exports = async (h) => {
  h.clickText(/Skip intro/); await h.sleep(1500);
  h.q('#b-offline').click(); await h.sleep(1500);
  h.log('offline screen:', JSON.stringify(h.texts()).slice(0, 2500));
  h.log(h.q('#ui').innerHTML.slice(0, 4000));
};
