// Run with Node.js and the pinned, unmodified AC3D file. No network access.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const file = readFileSync(process.argv[2]);
const sha = createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex');
if (sha !== 'a25f1ebe0ee7a0bfe784865b96913a066b8ac457') throw new Error('Unexpected AC3D blob');
const extract = (ac)=>{
 const read=(ac)=>ac.split('OBJECT poly\n').slice(1).map(x=>{let name=x.match(/name "(.*)"/)[1],v=x.split('numvert ')[1].split('numsurf')[0].trim().split('\n').slice(1).map(a=>a.split(' ').map(Number)),f=x.split('\nkids ')[0].split('SURF ').slice(1).map(y=>y.split('refs ')[1].trim().split('\n').slice(1).map(k=>parseInt(k)));return {name,v,f}});
 const names=/^(?:01(?:\.\d+)?|13(?:\.\d+)?|14|15(?:\.\d+)?|19(?:\.\d+)?|Door|Ruchka|Bano_.*|Antenna|wings\.\d+|Flaps_.*|GO|Kolpak_AV|(?:Left|Right)_(?:wings_verx.*|koleso|os)|Lopast_\d|Nakladki.*|Object0[12].*|Podkos_.*|Podnogka|RV_.*|Rastagki|Stvorka_\d|Vilka|Vtulka_AV|Xvost_.*|glass|kil)$/;
 const objects=read(ac).filter(o=>names.test(o.name));
 const rows=arr=>arr.map((x,i)=>((i%8===0?'\n ':'')+JSON.stringify(x))).join(',');
 const fmt=({name,v,f})=>{const vertices=v.map(([x,y,z])=>[z,y-.34,5.5-x].map(n=>Math.round(n*5200)));
 return '['+JSON.stringify(name)+',['+rows(vertices)+'],['+rows(f)+']]';};
 return '// SPDX-License-Identifier: GPL-2.0-or-later\n// A. Yemelianov (DUST) • FlightGear port © 2010 Yurik V. Nikiforoff.\n// 2026-12-26 F17: edited exterior only, reoriented and quantised. See NOTICE.md.\n// [source object name, vertex triplets in 1/10000 art units, polygon index lists]\nexport const exterior = [\n'+objects.map(fmt).join(',\n')+'\n];';
};
console.log(extract(file.toString('utf8')));
