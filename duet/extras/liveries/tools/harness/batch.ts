// One preview sheet per aircraft: every V166 livery in the 3/4 view, plus the factory finish for comparison.
import fs from 'node:fs';
const { render } = await import('./raster');
const { skinsFor } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/skins');
const { isLivery } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/liveries');
const { localAircraft } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/flightRoster');
const { VEHICLES } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/vehicles');
const { createCanvas } = await import('./dom');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const stats: any = {};
for (const vid of process.argv.slice(3)) {
  const def = localAircraft[vid] ?? VEHICLES[vid];
  const list = ['factory', ...skinsFor(def).filter((s: string) => isLivery(s))];
  const TW = 480, TH = 320, cols = 4, rows = Math.ceil(list.length / cols);
  const sheet = createCanvas(TW * cols, TH * rows + 40), g = sheet.getContext('2d');
  g.fillStyle = '#20262d'; g.fillRect(0, 0, sheet.width, sheet.height);
  g.fillStyle = '#fff'; g.font = '700 22px "Noto Sans", sans-serif'; g.fillText(`${def.name} (${vid}) · V166 liveries · offline CPU render of the game model`, 12, 28);
  const t0 = Date.now(); const errs: string[] = [];
  list.forEach((s: string, i: number) => {
    try {
      const c = render(vid, s, 'hero', TW, TH);
      fs.mkdirSync(`${out}/${vid}`, { recursive: true });
      fs.writeFileSync(`${out}/${vid}/${s}.png`, c.toBuffer('image/png'));
      g.drawImage(c, (i % cols) * TW, 40 + Math.floor(i / cols) * TH);
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect((i % cols) * TW, 40 + Math.floor(i / cols) * TH, 160, 26);
      g.fillStyle = '#fff'; g.font = '600 17px "Noto Sans", sans-serif'; g.fillText(s, (i % cols) * TW + 8, 40 + Math.floor(i / cols) * TH + 19);
    } catch (e) { errs.push(s + ': ' + (e as Error).message); }
  });
  fs.writeFileSync(`${out}/${vid}-sheet.png`, sheet.toBuffer('image/png'));
  stats[vid] = { liveries: list.length - 1, ms: Date.now() - t0, errors: errs };
  console.log(vid, list.length - 1, Date.now() - t0, 'ms', errs.join('; '));
}
fs.writeFileSync(`${out}/stats-${process.pid}.json`, JSON.stringify(stats));
