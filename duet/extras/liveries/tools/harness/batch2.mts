// Round 2 preview sheets: every added / Cold War jet with all its skins, and every ground vehicle and ship with the
// new camouflage and anime skins. Each cell is labelled with the skin id.
import fs from 'node:fs';
const { render } = await import('./raster');
const { createCanvas } = await import('./dom');
const B = '/home/user/r2/base/Steel-Horizon-V165-full/src';
const { skinsFor } = await import(B + '/shared/skins');
const { VEHICLES } = await import(B + '/shared/vehicles');
const { localAircraft } = await import(B + '/client/flightRoster');
const OUT = process.argv[2]; const which = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
const CW = 300, CH = 200;
function sheet(name: string, cells: [string, string][], cols = 5) {
  const c = createCanvas(CW * cols, CH * Math.ceil(cells.length / cols)), g = c.getContext('2d');
  g.fillStyle = '#dfe5ec'; g.fillRect(0, 0, c.width, c.height);
  cells.forEach(([v, s], i) => {
    const x = (i % cols) * CW, y = Math.floor(i / cols) * CH;
    try { g.drawImage(render(v, s, 'hero', CW, CH), x, y); } catch (e) { console.log('ERR', v, s, (e as Error).message); }
    g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(x, y + CH - 20, CW, 20); g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.fillText(`${v} · ${s}`, x + 6, y + CH - 6);
  });
  fs.writeFileSync(`${OUT}/${name}.png`, c.toBuffer('image/png'));
}
const t0 = Date.now();
if (which === 'jets') {
  const ids = (process.argv[4] ?? '').split(',').filter(Boolean);
  for (const id of ids) { const def = localAircraft[id] ?? VEHICLES[id]; sheet(id, skinsFor(def).map((s: string) => [id, s])); console.log(id, skinsFor(def).length, Date.now() - t0); }
} else {
  const NEW = ['dig-wood', 'dig-desert', 'woodland81', 'blocks', 'dig-navy', 'ani-sora', 'ani-sakura', 'ani-yoru'];
  for (const cls of ['ground', 'naval']) {
    const defs = Object.values(VEHICLES).filter((d: any) => (cls === 'naval') === (d.domain === 'sea' || ['destroyer','cruiser','battleship','carrier','frigate','boat','sub'].includes(d.cls)) && !['jet','heli','drone'].some((k) => String(d.cls).includes(k)));
    for (const d of defs as any[]) { const sk = skinsFor(d).filter((s: string) => s === 'factory' || NEW.includes(s)); if (sk.length > 1) { sheet(`${cls}-${d.id}`, sk.map((s: string) => [d.id, s]), 5); console.log(d.id, d.cls, sk.length, Date.now() - t0); } }
  }
}
