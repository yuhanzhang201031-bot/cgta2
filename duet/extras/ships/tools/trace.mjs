// usage: node --enable-source-maps tools/trace.mjs <id> x y z [radius]  -> geometry adds whose bbox contains the point (part-local == world for hull parts)
import { THREE } from './env165.mjs';
import { installProvenance } from './provenance.mjs';
const R = process.env.V165 || '/tmp/v165/Steel-Horizon-V165';
const log = await installProvenance(R);
const { createModel } = await import(R + '/src/client/render/models.ts');
const [id, x, y, z, rad = '0.3'] = process.argv.slice(2);
createModel(id);
const p = [+x, +y, +z], r = +rad;
const hits = log.filter((e) => e.min.every((m, i) => m - r <= p[i]) && e.max.every((m, i) => m + r >= p[i]));
for (const h of hits.slice(0, 40)) console.log(h.where.join(' < '), h.skin ? 'SKIN' : h.mat, 'min', h.min.map((v) => v.toFixed(2)).join(','), 'max', h.max.map((v) => v.toFixed(2)).join(','));
console.log(hits.length, 'of', log.length);
