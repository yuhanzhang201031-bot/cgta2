import { createRequire } from 'node:module';
import fs from 'node:fs';
const { createCanvas } = createRequire('/opt/node-tools/node_modules/')('@napi-rs/canvas');
const { drawCamo } = await import('/home/user/r2/base/Steel-Horizon-V165-full/src/client/render/camoGen');
const S = 256, sheet = createCanvas(S * 2 * 4 + 30, S * 2), sg = sheet.getContext('2d');
const sets: [any, string[], number[]][] = [
  ['digital', ['#556b3a', '#3b4a2a', '#7a6a45', '#22261c'], [0.45, 0.3, 0.15, 0.1]],
  ['digital', ['#c9b48a', '#a68d63', '#8a7350', '#d9cba8'], [0.45, 0.3, 0.15, 0.1]],
  ['woodland', ['#6a7a46', '#3f4a2c', '#6b5236', '#1d1e19'], [0.35, 0.3, 0.2, 0.15]],
  ['blocks', ['#7d858b', '#5c646a', '#a3a9ad', '#3b4146'], [0.4, 0.25, 0.2, 0.15]],
];
sets.forEach(([k, c, sh], i) => { const t = createCanvas(S, S), g = t.getContext('2d'); const t0 = Date.now(); drawCamo(g, S, k, c, sh, 1234 + i); console.log(k, Date.now() - t0, 'ms');
  for (const ox of [0, S]) for (const oy of [0, S]) sg.drawImage(t, i * (S * 2 + 10) + ox, oy); });
fs.writeFileSync('/home/user/r2/out/camo.png', sheet.toBuffer('image/png'));
