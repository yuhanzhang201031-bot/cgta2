// CPU gallery (software-only browsers): the livery must show as vertex colours, not as a tiled swatch.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { createCanvas } = createRequire('/opt/node-tools/node_modules/')('@napi-rs/canvas');
Object.assign(globalThis, { window: globalThis, document: { documentElement: { dataset: {} }, createElement: () => createCanvas(1, 1) } });
const { airStudyModel, studioPose } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/render/airStudyMesh');
const out = createCanvas(1536, 304), og = out.getContext('2d');
['tm-thunder', 'ani-sakura', 'commem'].forEach((s, i) => {
  const vid = s === 'commem' ? 'j10c' : 'f16c';
  const view = airStudyModel(vid, s), c = createCanvas(512, 304); view.model.draw(c, studioPose('gallery', true)); og.drawImage(c, i * 512, 0);
});
fs.writeFileSync(process.argv[2], out.toBuffer('image/png'));
console.log('ok');
