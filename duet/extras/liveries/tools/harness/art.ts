import { createRequire } from 'node:module';
const req = createRequire('/opt/node-tools/node_modules/');
const { createCanvas } = req('@napi-rs/canvas');
import fs from 'node:fs';
const { drawLiveryArt } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/render/liveryArt');
const out = process.argv[2]; fs.mkdirSync(out, { recursive: true });
const items: [string, number, number][] = [];
for (const k of ['sora','sakura','yoru']) items.push([`ani-${k}-wing`,512,512],[`ani-${k}-fin`,512,512],[`ani-${k}-side`,512,96],[`ani-${k}-nose`,256,256]);
items.push(['num-tm-thunder-1',256,256],['nose-tm-blue-4',256,128],['commem-fin-china-1949',512,512],['commem-side-usa-1947',512,64],['commem-fin-europe-',512,512],['cross-belly',256,256],['stars-fin',256,256]);
const sheet = createCanvas(1600, 1400), sg = sheet.getContext('2d'); sg.fillStyle = '#7a8a96'; sg.fillRect(0,0,1600,1400);
let x=10,y=10,rowH=0;
for (const [id,W,H] of items) {
  const c = createCanvas(W,H), g = c.getContext('2d');
  if(!drawLiveryArt(id, g as any, W, H)) console.log('unknown', id);
  fs.writeFileSync(`${out}/${id}.png`, c.toBuffer('image/png'));
  const s = W>300?0.6:0.8, w=W*s, h=H*s; if(x+w>1590){x=10;y+=rowH+10;rowH=0;}
  sg.drawImage(c,x,y,w,h); x+=w+10; rowH=Math.max(rowH,h);
}
fs.writeFileSync(`${out}/_sheet.png`, sheet.toBuffer('image/png'));
