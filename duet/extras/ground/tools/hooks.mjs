import fs from 'node:fs'; import path from 'node:path'; import {fileURLToPath,pathToFileURL} from 'node:url';
import {transform} from '/tmp/tools/node_modules/sucrase/dist/index.js';
export async function resolve(spec, ctx, next){
  if(spec==='three') return {url:pathToFileURL('/tmp/tools/node_modules/three/build/three.module.js').href,shortCircuit:true};
  if(spec.startsWith('three/')) return {url:pathToFileURL('/tmp/tools/node_modules/'+spec).href,shortCircuit:true};
  if((spec.startsWith('.')||spec.startsWith('/')) && ctx.parentURL){
    const base=path.resolve(path.dirname(fileURLToPath(ctx.parentURL)),spec);
    for(const c of [base, base+'.ts', base+'/index.ts']) if(fs.existsSync(c)&&fs.statSync(c).isFile()) return {url:pathToFileURL(c).href, shortCircuit:true};
  }
  return next(spec, ctx);
}
export async function load(url, ctx, next){ if(process.env.DBG)console.error('load',url);
  if(url.endsWith('.ts')){const src=fs.readFileSync(fileURLToPath(url),'utf8');
    const out=transform(src,{transforms:['typescript'],filePath:fileURLToPath(url),disableESTransforms:true});
    let n=0;const code=out.code.replace(/^import\s*\{([^}]*)\}\s*from\s*(['"][^'"]+['"]);?/gm,(m,names,from)=>{const id='__imp'+(n++);const parts=names.split(',').map(x=>x.trim()).filter(Boolean).map(x=>x.replace(/^type\s+/,'')).map(x=>{const mm=x.split(/\s+as\s+/);return mm.length>1?mm[0]+': '+mm[1]:x});return `import * as ${id} from ${from}; const {${parts.join(', ')}} = ${id};`});
    return {format:'module',source:code,shortCircuit:true};}
  return next(url, ctx);
}
