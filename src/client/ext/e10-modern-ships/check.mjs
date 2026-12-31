// Optional standalone geometry check. Uses the game's existing esbuild + Three.js.
// No site entry, no browser, no model database. The fixture is an inert colour swatch.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
const here = dirname(fileURLToPath(import.meta.url));
const source = `
  import * as T from 'three';
  import { finishes } from './paint';
  import { coatShell } from './coat';
  import { fitGlazing } from './glazing';
  import { marineBuild, middleOf } from '../../render/marinePack';

  function check(ok, text) { if (!ok) throw Error(text); }
  const wall = { x: .3, z0: -6, z1: 6, base: 7, top: 11, w: 13, cf: 1.7, cb: 1.2, lean: .074 };
  const makeSwatch = () => {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute([5,0,0,5,.23,5,5,4,2],3));
    g.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(9).fill(1),3));
    return g;
  };
  const triangles = g => {
    if (!g) return 0;
    const {position,normal,color} = g.attributes;
    check(position.count === normal.count && normal.count === color.count,'attribute length');
    check(g.index && g.index.count % 3 === 0 && g.index.array.every(i=>i<position.count),'index range');
    check([position,normal,color].every(a=>a.array.every(Number.isFinite)),'nonfinite geometry');
    check(color.array.every(v=>v>=0 && v<=1),'tint out of bounds');
    g.computeBoundingBox();
    check(g.boundingBox.min.y > 0,'detail below water');
    check(g.boundingBox.max.y <= 11.01,'window overshoot');
    check(Math.max(Math.abs(g.boundingBox.min.z),g.boundingBox.max.z) <= 60,'longitudinal span');
    return g.index.count/3;
  };
  let cases=0;
  for (const id of Object.keys(finishes)) {
    for (const lean of [-.06,0,.12]) for (const corners of [false,true]) marineBuild(()=>{
      const full=makeSwatch(), reduced=makeSwatch(), p=[], dp=[];
      const c={def:{id}, L:120, B:16, dy:z=>5+z*z*.0002, hb:(z,y)=>7+.05*y-.0017*z*z,
        p:{add:(m,g)=>p.push(g)},dp:{add:(m,g)=>dp.push(g)}};
      const original=full.attributes.position.array.slice();
      coatShell(c,full,reduced,41,60);
      check(full.attributes.position.array.every((x,i)=>x===original[i]),'surface displaced');
      check(full.attributes.color.getX(1)===1 && full.attributes.color.getX(2)<1,'coating extent');
      check(full.attributes.color.array.every((x,i)=>x===reduced.attributes.color.array[i]),'wash mismatch');
      check(fitGlazing(c,{...wall,lean},9.6,1,corners),'glazing fallback');
      const count=list=>list.reduce((sum,g)=>sum+triangles(g),0);
      const near=count(p), detail=near+count(dp), mid=count(p.map(middleOf));
      check(detail>near && near>mid && mid>0,'LOD order');
      const n=p.length+dp.length;
      check(!fitGlazing(c,wall,wall.top,1,true),'narrow wall fallback failed');
      check(p.length+dp.length===n,'fallback wrote geometry');
      cases++;
    });
  }
  for(const id of ['toString','__proto__','unknown']) {
    const g=makeSwatch(), c={def:{id},L:120,B:16};
    coatShell(c,g,g,41,60);
    check(!fitGlazing(c,wall,9.6,1,true) && g.attributes.color.getX(2)===1,'out-of-scope id');
  }
  console.log('E10 checked', cases, 'window and coat variants and 3 excluded IDs');
`;
const bundle = await build({
  stdin: {contents: source, resolveDir: here, loader:'js'},
  format: 'esm', bundle:true, write:false, platform:'node', metafile:true,
});
for (const file of Object.keys(bundle.metafile.inputs)) {
  const path=file.replaceAll('\\','/');
  if (path.includes('node_modules/') || path==='<stdin>') continue;
  if (!/(^|\/)(e10-modern-ships\/(coat|paint|glazing)|render\/(boatyard|louvre|marinePack))\.ts$/.test(path))
    throw Error('Unexpected dependency '+path);
}
await import('data:text/javascript;base64,'+Buffer.from(bundle.outputFiles[0].contents).toString('base64'));
