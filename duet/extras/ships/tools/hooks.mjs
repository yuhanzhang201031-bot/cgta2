// ESM hooks: transpile V165 .ts with the global typescript, map 'three' to the harvested shim.
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ts = require('/opt/node-tools/node_modules/typescript');
const SHIM = new URL('./three-shim.mjs', import.meta.url).href;
const STUB = new URL('./stub-addon.mjs', import.meta.url).href;
export async function resolve(spec, ctx, next) {
  if (process.env.REAL_THREE && (spec === 'three' || spec.startsWith('three/'))) return next(spec, { ...ctx, parentURL: 'file:///home/user/ships/v165/src/x.ts' });
  if (spec === 'three') return { url: SHIM, shortCircuit: true };
  if (spec.startsWith('three/examples/jsm/utils/BufferGeometryUtils')) return { url: SHIM, shortCircuit: true };
  if (spec.startsWith('three/')) return { url: STUB, shortCircuit: true };
  if ((spec.startsWith('.') || spec.startsWith('/')) && ctx.parentURL && ctx.parentURL.startsWith('file:')) {
    const base = path.dirname(fileURLToPath(ctx.parentURL));
    const p = path.resolve(base, spec);
    for (const c of [p, p + '.ts', p.replace(/\.js$/, '.ts'), path.join(p, 'index.ts')]) {
      if (existsSync(c) && !c.endsWith('/') && !require('node:fs').statSync(c).isDirectory()) return { url: pathToFileURL(c).href, shortCircuit: true };
    }
  }
  return next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url.endsWith('.ts')) {
    const src = readFileSync(fileURLToPath(url), 'utf8');
    const out = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022, verbatimModuleSyntax: false, isolatedModules: true, inlineSourceMap: true, inlineSources: false }, fileName: fileURLToPath(url) });
    return { format: 'module', source: out.outputText, shortCircuit: true };
  }
  if (url.endsWith('.json')) return { format: 'json', source: readFileSync(fileURLToPath(url), 'utf8'), shortCircuit: true };
  if (/\.(png|jpe?g|webp|svg|glb|bin|mp3|ogg)$/.test(url)) return { format: 'module', source: `export default ${JSON.stringify(url)};`, shortCircuit: true };
  return next(url, ctx);
}
