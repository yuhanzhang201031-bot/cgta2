// per-station canopy sill from the body (what the game uses for the glass and rails) next to the seat's sill
const root = process.argv[2];
const { station } = await import(root + '/src/client/ext/newjets/buildJet.js');
const { SPECS } = await import(root + '/src/client/ext/coldwar/specs.js');
for (const s of SPECS) { if (!process.argv.slice(3).includes(s.id)) continue; const c = s.canopy;
  const v = [0, .25, .5, .75, 1].map(u => { const d = c.zf0 + u * (c.zf1 - c.zf0), st = station(s.body, d / s.L); return (st.y + st.t * .78).toFixed(3); });
  console.log(s.id, 'seat sill', c.ySill, 'glass sill', v.join(' ')); }
