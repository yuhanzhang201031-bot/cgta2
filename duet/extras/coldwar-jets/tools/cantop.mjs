const root = process.argv[2];
const { station } = await import(root + '/src/client/ext/newjets/buildJet.js');
const { SPECS } = await import(root + '/src/client/ext/coldwar/specs.js');
for (const s of SPECS) { const c = s.canopy; if (!process.argv.slice(3).includes(s.id)) continue;
  const v = [0, .1, .25, .5, .75, 1].map(u => { const d = c.zf0 + u * (c.zf1 - c.zf0), st = station(s.body, d / s.L); return (st.y + st.t).toFixed(3); });
  console.log(s.id, c.zf0, c.zf1, 'sill', c.ySill, 'body top', v.join(' ')); }
