import fs from 'node:fs';
const { render } = await import('./raster');
const { createCanvas } = await import('./dom');
const jobs: [string, string][] = (process.argv[3] ?? 'm1a2:dig-desert,t90m:woodland81,leo2a7:ani-sakura,type99a:ani-sora,burke:dig-navy,iowa:ani-yoru,yamato:blocks,k2:dig-wood').split(',').map((x) => x.split(':') as [string, string]);
const sheet = createCanvas(480 * 4, 320 * Math.ceil(jobs.length / 4)), g = sheet.getContext('2d');
jobs.forEach(([v, s], i) => { try { g.drawImage(render(v, s, 'hero', 480, 320), (i % 4) * 480, Math.floor(i / 4) * 320); } catch (e) { console.log(v, s, (e as Error).message); } });
fs.writeFileSync(process.argv[2], sheet.toBuffer('image/png'));
