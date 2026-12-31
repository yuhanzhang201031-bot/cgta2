// Pull a few aircraft shape specs (plain object literals) out of the V143 bundle.
// usage: node extract_specs.mjs <bundle> <out.js> id=var ...
import fs from 'node:fs';
import vm from 'node:vm';
const [bundle, out, ...pairs] = process.argv.slice(2);
const s = fs.readFileSync(bundle, 'utf8');
function literal(name) {
  const re = new RegExp('[,;{(]' + name.replace('$', '\\$') + '=\\{L:', 'g');
  const m = re.exec(s); if (!m) throw new Error('not found ' + name);
  let i = m.index + name.length + 2, depth = 0, q = null;
  const start = i;
  for (; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c === '\\') { i++; continue; } if (c === q) q = null; continue; }
    if (c === '"' || c === "'" || c === '`') { q = c; continue; }
    if (c === '{' || c === '[' || c === '(') depth++;
    else if (c === '}' || c === ']' || c === ')') { depth--; if (depth === 0) return s.slice(start, i + 1); }
  }
}
const ki = rows => rows.map(([f, w, t, b, n, y, nb]) => ({ f, w, t, b, n: n ?? 2.2, y: y ?? 0, nb: nb ?? n ?? 2.2 }));
const ctx = vm.createContext({ ki, Math });
const res = {};
for (const p of pairs) {
  const [id, v] = p.split('=');
  const src = literal(v);
  res[id] = vm.runInContext('(' + src + ')', ctx, { timeout: 1000 });
  res[id].id = id;
  console.log(id, v, src.length, 'chars', Object.keys(res[id]).join(','));
}
fs.writeFileSync(out, '// shape specs copied from the V143 bundle (for preview only)\nexport const SPECS = ' + JSON.stringify(Object.values(res)) + ';\n');
