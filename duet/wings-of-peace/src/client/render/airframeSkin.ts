// Rivets, panel seams and access hatches on aircraft paint (ext/airframe, the procedural detail shader).
// Prototype stage: every near-LOD paint vertex gets its place on the skin (attribute aSkin) once per aircraft type.
// Instance stage (createModel): the painted skin material is wrapped with the detail shader, chained after the
// game's own paint shader (grime and soot stay; its older generic seam lines are switched off so seams are not drawn
// twice). Nothing here adds triangles; low graphics leave it off entirely.
import * as THREE from 'three';
import { applyAirframeDetail, makeDetailMaterial, type DetailParams } from '../ext/airframe/airframeDetail.js';
import { settings } from '../settings';

/** Medium and high effects (phones on low keep the plain paint). Read when an aircraft type is first built. */
export const airframeDetailOn = () => settings.gfx.effects !== 'low';

/** The game's skinned paint (swapped per livery in createModel) and the new jets' vertex-colour paint. */
const isAirPaint = (m: THREE.Material) => !!m?.userData?.skinSlot || m?.name === 'jet:paint';

/** Classify the near-LOD paint vertices of a freshly built aircraft (initial pose). spec: its exterior data. */
export function prepareAirframeDetail(root: THREE.Object3D, spec: unknown) {
  const near = root.children.find((c) => c.name === 'near' || c.userData?.role === 'lod');
  try { applyAirframeDetail(root, spec, { near, materialTest: isAirPaint }); }
  catch (e) { console.warn('airframe detail skipped', e); delete root.userData.airframeDetail; }
}

const cache = new WeakMap<THREE.Material, Map<DetailParams, THREE.Material>>();
/** Detail version of a skinned paint material for one aircraft type (cached; same program for all types). */
export function detailPaint(base: THREE.Material, P: DetailParams): THREE.Material {
  let byP = cache.get(base); if (!byP) cache.set(base, byP = new Map());
  let m = byP.get(P); if (m) return m;
  m = makeDetailMaterial(base, P);
  const detailCompile = m.onBeforeCompile.bind(m), baseCompile = base.onBeforeCompile;
  const baseKey = base.customProgramCacheKey(), detailKey = m.customProgramCacheKey();
  if (baseKey !== THREE.Material.prototype.customProgramCacheKey.call(base)) {
    m.onBeforeCompile = (sh, r) => {
      baseCompile.call(base, sh, r);
      if (sh.uniforms.uLine) sh.uniforms.uLine = { value: 0 };
      detailCompile(sh, r);
    };
    m.customProgramCacheKey = () => detailKey + '|' + baseKey;
  }
  byP.set(P, m);
  return m;
}

/** Params stored on the prototype root by prepareAirframeDetail, if the type has detail. */
export const detailParamsOf = (root: THREE.Object3D): DetailParams | undefined => root.userData.airframeDetail?.params;
