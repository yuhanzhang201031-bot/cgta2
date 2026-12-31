// Convert only the children's names on the display-art allowlist from a local, pinned AC3D asset.
// No XML, scripts, runtime or system files are needed. Run from this directory.
// Usage: node select.mjs F-15J /path/to/F-15J_ADTW.ac > myCopy.js
import {readFileSync} from "node:fs";
function isolate(data, model) {
  // Accept named exterior art groups only. Skip mechanisms, interiors, gear, hardware and all rig data.
  const allowed = model==='F-15J'
    ? /^(?:aileron-|canopy-(?:frame|glass)|eng-housing-|titanium|flap-|fuselage-|housing-side-|intake-|rudder-|tailron-|vartical-fin-|wing-|airbrake|nose-gear-pnl|main-gear-pnl|refuel-hatch)/i
    : /^(?:flap-|fuselage(?!-fwd-inn)|aileron-|canopy-(?:door|glass)|ramp-|rudder|slat-|speedbrake-|spoiler-|stabilator|sub-intake-|titanium|tunnel-|v-tail|wind-shield|wing-|nose-gear-(?:door|hatch)|gear-outer)/i;
  const lines=data.replaceAll('\r','').split('\n');
  let pos=lines.findIndex(s=>s.startsWith('OBJECT '));
  const groups=[];
  function read(offset){
    let name='', verts=[], faces=[], shift=offset,children=0;
    while(pos<lines.length) {
      const line=lines[pos++].trim();
      if(line.startsWith('name '))name=line.split('"')[1];
      if(line.startsWith('loc '))shift=line.split(/\s+/).slice(1).map((x,i)=>+x+offset[i]);
      if(line.startsWith('rot '))throw Error('Non-identity art group');
      if(line.startsWith('numvert ')) {
        const count=+line.split(' ')[1];
        if(allowed.test(name))for(let v=0;v<count;v++)verts.push(lines[pos++].trim().split(/\s+/).map((x,i)=>+x+shift[i]));
        else pos+=count;
      }
      if(line.startsWith('refs ')) {
        const count=+line.split(' ')[1],refs=[];
        if(verts.length&&count>=3){for(let j=0;j<count;j++)refs.push(parseInt(lines[pos++]));faces.push(refs);}
        else pos+=count;
      }
      if(line.startsWith('kids ')){children=+line.split(' ')[1];break;}
    }
    if(verts.length&&faces.length)groups.push({name,verts,faces});
    for(let k=0;k<children;k++)read(shift);
  }
  read([0,0,0]);
  const vs=groups.flatMap(g=>g.verts), lo=[0,1,2].map(i=>vs.reduce((m,p)=>Math.min(m,p[i]),Infinity)),hi=[0,1,2].map(i=>vs.reduce((m,p)=>Math.max(m,p[i]),-Infinity));
  const size=Math.max(...hi.map((v,i)=>v-lo[i]));
  // Normalize, deliberately change the proportions and quantize the display shape.
  for(const g of groups) g.verts=g.verts.map(v=>v.map((x,i)=>Math.round(10000*(x-(lo[i]+hi[i])*.5)/size*[1,1.085,1.045][i])));
  return groups;
}
function exterior(groups){
  return groups.filter(g=>!/^gear-outer|^(canopy-glass|wind-shield).*\.00/.test(g.name));
}
function emit(groups,id){
  return '// Copyright (C) 2019 Uchi craft room / Hitoshi Uchida\n// SPDX-License-Identifier: GPL-2.0-or-later\n// F5 display adaptation, 2026-12-26. Isolated shell groups, altered proportions, normalized, rounded, no rigging.\nexport default [\n'+exterior(groups).map(g=>JSON.stringify(g)).join(',\n')+'\n];\n'
}
const [, ,model, source]=process.argv;
if (!['F-15J','F-4EJ'].includes(model) || !source) throw TypeError('Expected a model key and local .ac file');
process.stdout.write(emit(isolate(readFileSync(source,'utf8'),model),model));
