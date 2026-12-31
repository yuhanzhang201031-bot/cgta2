import './dom';
import fs from 'node:fs';
const { skinSwatch } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/render/skins');
const { skinsFor } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/skins');
const { VEHICLES } = await import('/home/user/work/src/Steel-Horizon-V165/src/shared/vehicles');
const { ZH } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/lang/zh');
const { createCanvas } = await import('./dom') as any;
import { createRequire } from 'node:module';
const { loadImage } = createRequire('/opt/node-tools/node_modules/')('@napi-rs/canvas');
const rows = ['f16c', 'su35', 'j10c'];
const sheet = createCanvas(15 * 120, rows.length * 90 + 10), g = sheet.getContext('2d'); g.fillStyle = '#1b2129'; g.fillRect(0, 0, sheet.width, sheet.height);
for (const [r, vid] of rows.entries()) {
  const list = skinsFor(VEHICLES[vid]);
  for (const [i, s] of list.entries()) {
    const url = skinSwatch(VEHICLES[vid], s); const img = await loadImage(Buffer.from(url.split(',')[1], 'base64'));
    g.drawImage(img, 12 + i * 120, 10 + r * 90, 96, 48);
    g.fillStyle = '#dfe6ee'; g.font = '13px "WenQuanYi Zen Hei"'; g.fillText((ZH['skin.' + s] ?? s).slice(0, 9), 12 + i * 120, 10 + r * 90 + 66);
  }
}
fs.writeFileSync(process.argv[2], sheet.toBuffer('image/png'));
