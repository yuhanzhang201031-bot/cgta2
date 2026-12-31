// Display-team liveries on every type that wears them: 3/4, top, side and underside views.
import fs from 'node:fs';
const { render } = await import('./raster');
const { TEAMS } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/liveries');
const { createCanvas } = await import('./dom');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
for (const [team, info] of Object.entries(TEAMS) as any) for (const vid of info.vehicles) {
  if (vid === 'mig29' || vid === 'f5e') continue; // new jets: not in V165 yet
  const views = ['hero', 'top', 'side', 'belly'] as const, TW = 560, TH = 360;
  const sheet = createCanvas(TW * 2, TH * 2), g = sheet.getContext('2d');
  views.forEach((v, i) => g.drawImage(render(vid, team, v, TW, TH), (i % 2) * TW, Math.floor(i / 2) * TH));
  fs.writeFileSync(`${out}/${team}-${vid}.png`, sheet.toBuffer('image/png')); console.log(team, vid);
}
