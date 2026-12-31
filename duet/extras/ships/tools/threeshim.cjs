// Build a three.js r186 namespace from the classes inlined in the V143 game bundle (no npm install).
'use strict';
const fs = require('fs');
const { loadWith } = require('./load.cjs');
const B = '/tmp/v143/Steel-Horizon-V143-Fixed/source/game/bundle.original.min.js';
function harvest() {
  const s = fs.readFileSync(B, 'utf8');
  const ids = new Set(['wn', 'Wt', 'Sa']);
  for (const m of s.matchAll(/(?<![\w$.])([\w$]+)=class(?: [\w$]+)?(?: extends [\w$]+)?\{/g)) ids.add(m[1]);
  const inj = 'globalThis.__C={};' + [...ids].map((n) => `try{__C[${JSON.stringify(n)}]=${n}}catch(e){}`).join('');
  const SH = loadWith(inj);
  const C = SH.__C;
  const T = {};
  const want = (name, fn) => { if (!T[name] && fn) T[name] = fn; };
  for (const [k, v] of Object.entries(C)) {
    if (typeof v !== 'function') continue;
    const proto = v.prototype || {};
    let inst = null;
    try { inst = new v(); } catch (e) {}
    const flags = new Set();
    for (const src of [inst, proto]) if (src) for (const key of Object.getOwnPropertyNames(src)) if (/^is[A-Z]/.test(key) && src[key] === true) flags.add(key.slice(2));
    // prefer exact: instance.type, then the flag that is set on this class itself but not its parent
    const parent = Object.getPrototypeOf(v);
    let pflags = new Set();
    if (parent && parent.prototype) { let pi = null; try { pi = new parent(); } catch (e) {} for (const src of [pi, parent.prototype]) if (src) for (const key of Object.getOwnPropertyNames(src)) if (/^is[A-Z]/.test(key) && src[key] === true) pflags.add(key.slice(2)); }
    if (inst && typeof inst.type === 'string' && /^[A-Z]/.test(inst.type)) {
      const pt = (() => { try { return new parent().type; } catch (e) { return null; } })();
      if (inst.type !== pt) want(inst.type, v);
    }
    for (const f of flags) if (!pflags.has(f)) want(f, v);
  }
  T.ShapeUtils = C.wn; T.MathUtils = C.Wt; T.mergeGeometries = C.Sa;
  return { T, SH };
}
module.exports = { harvest };
if (require.main === module) {
  const { T } = harvest();
  console.log(Object.keys(T).sort().join(' '));
}
