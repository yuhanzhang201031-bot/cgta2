const { load } = require('./load.cjs');
const SH = load();
const id = process.argv[2] || 'burke';
const inst = SH.go(id);
const root = inst.root; root.updateMatrixWorld(true);
const rows = [];
let tv = 0, tt = 0, draws = 0;
root.traverse(o => {
  if (!o.isMesh) return;
  let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false;
  const g = o.geometry, m = o.material;
  const v = g.attributes.position.count, t = (g.index ? g.index.count : v) / 3;
  const path = []; for (let p = o; p && p !== root; p = p.parent) path.unshift(p.userData.role || p.name || p.type);
  rows.push([vis ? 'V' : '-', path.join('/').slice(0, 70), v, Math.round(t), (Array.isArray(m) ? 'multi' : m.type + ':' + (m.color ? m.color.getHexString() : '') + (m.vertexColors ? ':vc' : '') + (m.userData.skinSlot ? ':skin' : '') + (m.transparent ? ':tr' : '')), o.isInstancedMesh ? 'inst' + o.count : '', Object.keys(g.attributes).join(',')]);
  if (vis) { tv += v; tt += t; draws++; }
});
for (const r of rows) console.log(r.join('  '));
console.log('visible: draws', draws, 'verts', tv, 'tris', Math.round(tt));
console.log('inst keys', Object.keys(inst).filter(k => inst[k] != null && (!Array.isArray(inst[k]) || inst[k].length)).join(' '));
