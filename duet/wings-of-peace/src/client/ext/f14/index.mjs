/** Optional asset lookup for an isolated art consumer. No registration or loads on import. */
export const f14 = Object.freeze({
  y20:Object.freeze({name:'运-20',near:new URL('./f14-y20-near.glb',import.meta.url).href,
    far:new URL('./f14-y20-far.glb',import.meta.url).href}),
  c17:Object.freeze({name:'C-17',near:new URL('./f14-c17-near.glb',import.meta.url).href,
    far:new URL('./f14-c17-far.glb',import.meta.url).href}),
  il76:Object.freeze({name:'伊尔-76',near:new URL('./f14-il76-near.glb',import.meta.url).href,
    far:new URL('./f14-il76-far.glb',import.meta.url).href})
});
/** Pass a GLTFLoader instance. The caller owns the returned static scene. */
export async function loadF14Shell(loader,id,level='near') {
  if (!Object.hasOwn(f14,id) || !['near','far'].includes(level))
    throw new RangeError('Unknown F14 shell or LOD');
  return (await loader.loadAsync(f14[id][level])).scene;
}
