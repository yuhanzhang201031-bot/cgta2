import fs from 'node:fs';
const { render } = await import('./raster');
const { createCanvas } = await import('./dom');
const jobs: [string, string][] = [['mig29','tm-swifts'],['f5e','tm-suisse'],['f5e','tm-stars'],['su47','ani-sora'],['f104','commem'],['a10','tiger'],['mig21','polar'],['mig29','factory']];
const sheet = createCanvas(480*4, 320*2), g = sheet.getContext('2d');
jobs.forEach(([v,s],i)=>{ try { g.drawImage(render(v,s,'hero',480,320),(i%4)*480,Math.floor(i/4)*320); } catch(e){ console.log(v,s,(e as Error).message); } });
fs.mkdirSync('/home/user/r2/out',{recursive:true}); fs.writeFileSync('/home/user/r2/out/t-newjets.png', sheet.toBuffer('image/png'));
