/**
 * 和平之翼 · A8   |   Three.js ESM
 * 机头 −Z，机顶 +Y，右翼 +X，单位 m。模型来源和保留声明见 SOURCES.md。
 */
import { LOD, Group } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const ids = Object.freeze(['p51d', 'f4u1d', 'f6f5', 'tbm3', 'a6m5', 'd4y2', 'b6n2', 'g4m2']);
const home = new URL('./', import.meta.url);
export const getCatalog = async (base = home) => {
  const response = await fetch(new URL('aircraft.json', base));
  if (!response.ok) throw new Error('A8 catalog HTTP ' + response.status);
  return response.json();
};

/** 在同一场景中需要很多架同型机时，先加载模板，再调用模板的 clone()。 */
export async function loadAircraft(id, { quality = 'main', switchAt = 130, base = home, loader = new GLTFLoader() } = {}) {
  if (!ids.includes(id)) throw new RangeError('Unknown aircraft ' + id);
  if (!['main', 'low', 'auto'].includes(quality)) throw new RangeError('Use main, low or auto');
  if (!Number.isFinite(switchAt) || switchAt <= 0) throw new RangeError('Invalid switchAt');
  const load = async dir => {
    const { scene } = await loader.loadAsync(new URL(dir + '/' + id + '.glb', base).href);
    return scene;
  };
  let root;
  if (quality === 'auto') {
    const [near, far] = await Promise.all([load('models'), load('lod')]);
    root = new LOD();
    root.addLevel(near, 0);
    root.addLevel(far, switchAt, 0.1);
    far.visible = false;
  } else {
    root = new Group();
    root.add(await load(quality === 'low' ? 'lod' : 'models'));
  }
  root.name = 'A8_' + id;
  return bindAircraft(root);
}

/** 把 GLTFLoader 已经载入的场景或其副本接入桨轴控制。 */
export function bindAircraft(root) {
  const props = [];
  root.traverse(o => {
    if (/^Propeller(?:_[LR])?$/.test(o.name)) props.push(o);
  });
  return {
    root, props,
    update(seconds, rpm = 960) {
      const turn = rpm * seconds * (Math.PI / 30);
      for (const prop of props) prop.rotation.z = (prop.rotation.z - turn) % (2 * Math.PI);
    },
    clone() { return bindAircraft(root.clone(true)); }
  };
}

/** 模板与所有副本共用几何体、材质和贴图。整批退场后仅对模板调用一次。 */
export function disposeAircraft(root) {
  const resources = new Set();
  root.traverse(o => {
    if (!o.isMesh) return;
    resources.add(o.geometry);
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      resources.add(m);
      if (m.map) resources.add(m.map);
    }
  });
  for (const r of resources) {
    if (r.isTexture) r.source?.data?.close?.();
    r.dispose();
  }
  root.removeFromParent();
}
