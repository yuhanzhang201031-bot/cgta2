// Module hooks for tools/import-legacy.ts: load the V165 TypeScript sources read-only.
// - V165 imports siblings without an extension ('./world'): resolve them to the .ts file.
// - V165 imports types without `import type`, which Node's type stripping cannot handle, so V165 files are
//   transpiled with the TypeScript compiler (a global or local `typescript` install; nothing is written to disk).
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execSync } from 'node:child_process';

let ts = null;
function compiler() {
  if (ts) return ts;
  const req = createRequire(import.meta.url);
  try { ts = req('typescript'); } catch {
    const globalRoot = execSync('npm root -g').toString().trim();
    ts = createRequire(globalRoot + '/noop.js')('typescript');
  }
  return ts;
}

export async function resolve(specifier, context, next) {
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[cm]?[jt]s$/.test(specifier) && context.parentURL?.startsWith('file:')) {
    const url = new URL(specifier + '.ts', context.parentURL);
    if (existsSync(fileURLToPath(url))) return next(url.href, context);
  }
  if (specifier === 'three' && !process.env.LEGACY_ALLOW_THREE) throw new Error('import-legacy: a V165 module that needs three.js was pulled in (' + context.parentURL + ')');
  return next(specifier, context);
}

export async function load(url, context, next) {
  if (url.startsWith('file:') && url.endsWith('.ts') && process.env.LEGACY_ROOT && fileURLToPath(url).startsWith(process.env.LEGACY_ROOT)) {
    const src = readFileSync(fileURLToPath(url), 'utf8');
    const T = compiler();
    const out = T.transpileModule(src, { compilerOptions: { module: T.ModuleKind.ESNext, target: T.ScriptTarget.ES2022 }, fileName: fileURLToPath(url) });
    return { format: 'module', source: out.outputText, shortCircuit: true };
  }
  return next(url, context);
}
