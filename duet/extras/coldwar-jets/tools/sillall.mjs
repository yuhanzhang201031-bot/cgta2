const root = process.argv[2];
const { station } = await import(root + '/src/client/ext/newjets/buildJet.js');
const { SPECS } = await import(root + '/src/client/ext/coldwar/specs.js');
for (const s of SPECS) { const c = s.canopy;
  const v = [0, .25, .5, .75, 1].map(u => { const d = c.zf0 + u * (c.zf1 - c.zf0), st = station(s.body, d / s.L); return (c.ySill ?? (st.y + st.t * .78)).toFixed(3); });
  console.log(s.id, c.zf0, c.zf1, c.w.toFixed(3), c.h.toFixed(3), v.join(' ')); }
