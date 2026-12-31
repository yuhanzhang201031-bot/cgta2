import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'fs';
const [out, cols, w, ...files] = process.argv.slice(2);
const C = +cols, W = +w; const imgs = await Promise.all(files.map(f => loadImage(f)));
const H = Math.round(W * imgs[0].height / imgs[0].width); const R = Math.ceil(imgs.length / C);
const cv = createCanvas(C * W, R * (H + 22)); const g = cv.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, cv.width, cv.height);
imgs.forEach((im, i) => { const x = (i % C) * W, y = Math.floor(i / C) * (H + 22); g.drawImage(im, x, y + 22, W, H); g.fillStyle = '#ddd'; g.font = '16px sans-serif'; g.fillText(files[i].split('/').pop()!.replace('.jpg', ''), x + 6, y + 17); });
writeFileSync(out, cv.toBuffer('image/jpeg', 85));
