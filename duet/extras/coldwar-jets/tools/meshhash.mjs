// Hash of every vertex position the builder makes for each spec (new jets + Cold War), to prove an edit changes nothing.
import crypto from 'node:crypto';
const root = process.argv[2];
const { buildJet } = await import(root + '/src/client/ext/newjets/buildJet.js');
const nj = await import(root + '/src/client/ext/newjets/specs.js');
const cw = await import(root + '/src/client/ext/coldwar/specs.js');
const list = [...(nj.NEW_JET_SPECS || nj.SPECS || nj.default), ...cw.SPECS];
for (const s of list) {
  const e = buildJet(s), h = crypto.createHash('sha1'); let n = 0;
  e.root.updateMatrixWorld(true);
  e.root.traverse(o => { if (!o.isMesh) return; const p = o.geometry.attributes.position.array; h.update(Buffer.from(new Float32Array(p).buffer)); h.update(o.name || ''); n += p.length / 3; });
  console.log(s.id.padEnd(8), n, h.digest('hex').slice(0, 12));
}
