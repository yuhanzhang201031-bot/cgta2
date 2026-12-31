import './dom';
const { createModel } = await import('/home/user/work/src/Steel-Horizon-V165/src/client/render/models');
const res: any = {};
for (const id of ['f16c', 'su35', 'fa18e', 'j10c', 'f22', 'b1b']) {
  createModel(id, 'factory', false, false);
  const t = Date.now(); const m = createModel(id, 'ani-sora', false, false); const ms = Date.now() - t;
  let bytes = 0, decalTex = new Set<any>(), decalMeshes = 0;
  m.root.traverse((o: any) => { if (o.isMesh && o.geometry.attributes.aLv) bytes += o.geometry.attributes.aLv.array.byteLength * 2; if (o.isMesh && o.material?.userData?.decal) { decalMeshes++; decalTex.add(o.material.map); } });
  let texBytes = 0; for (const t of decalTex) texBytes += t.image.width * t.image.height * 4;
  res[id] = { firstLiveryBuildMs: ms, bakedKB: Math.round(bytes / 1024), decalMeshes, decalTextures: decalTex.size, decalTexKB: Math.round(texBytes / 1024) };
}
console.log(JSON.stringify(res, null, 1));
