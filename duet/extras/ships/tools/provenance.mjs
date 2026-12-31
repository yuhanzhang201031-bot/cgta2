// Record where each geometry piece is added (source file:line) with its bbox, for tracing audit findings to code.
export async function installProvenance(R) {
  const kit = await import(R + '/src/client/render/kit.ts');
  const log = [];
  const orig = kit.Part.prototype.add;
  kit.Part.prototype.add = function (mat, g, color) {
    const st = new Error().stack.split('\n').slice(2).map((l) => l.trim()).filter((l) => l.includes('/src/') && !l.includes('/kit.ts'));
    const where = st.slice(0, 3).map((l) => (l.match(/src\/(.+?):(\d+):\d+/) || []).slice(1, 3).join(':')).filter(Boolean);
    g.computeBoundingBox();
    const b = g.boundingBox;
    const rec = { where, min: b.min.toArray(), max: b.max.toArray(), skin: !!mat.userData.skinSlot, mat: mat.name || mat.type, part: this };
    log.push(rec);
    return orig.call(this, mat, g, color);
  };
  return log;
}
