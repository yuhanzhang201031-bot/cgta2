/** Optional GLTFLoader entry. No registration or changes to the host scene. */
export const id = 'f11_tidefold';
export const sources = Object.freeze({
  near: new URL('./tidefold-near.glb',import.meta.url).href,
  mid: new URL('./tidefold-mid.glb',import.meta.url).href,
  far: new URL('./tidefold-far.glb',import.meta.url).href
});
export async function loadTidefold(loader, level='near') {
  if (!Object.hasOwn(sources,level)) throw new RangeError('Unknown F11 level');
  const {scene}=await loader.loadAsync(sources[level]);
  scene.name=id+'_'+level;
  return scene;
}
