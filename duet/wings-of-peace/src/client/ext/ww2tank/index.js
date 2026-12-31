// 和平之翼 A2 · ES module · Three.js r186
// 模型署名及修改记录见同目录 SOURCES.md 和 LICENSE-Muster.txt。
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

// 显式列出资源地址，便于构建工具将 GLB 复制到产物目录。
const urls = {
  'su-t34-76': [new URL('./models/su-t34-76.glb', import.meta.url), new URL('./models/lod1/su-t34-76.glb', import.meta.url)],
  'su-kv-1': [new URL('./models/su-kv-1.glb', import.meta.url), new URL('./models/lod1/su-kv-1.glb', import.meta.url)],
  'su-t70': [new URL('./models/su-t70.glb', import.meta.url), new URL('./models/lod1/su-t70.glb', import.meta.url)],
  'su-churchill-iv': [new URL('./models/su-churchill-iv.glb', import.meta.url), new URL('./models/lod1/su-churchill-iv.glb', import.meta.url)],
  'de-panzer-iii': [new URL('./models/de-panzer-iii.glb', import.meta.url), new URL('./models/lod1/de-panzer-iii.glb', import.meta.url)],
  'de-panzer-iv': [new URL('./models/de-panzer-iv.glb', import.meta.url), new URL('./models/lod1/de-panzer-iv.glb', import.meta.url)],
  'de-panther-d': [new URL('./models/de-panther-d.glb', import.meta.url), new URL('./models/lod1/de-panther-d.glb', import.meta.url)],
  'de-tiger-i': [new URL('./models/de-tiger-i.glb', import.meta.url), new URL('./models/lod1/de-tiger-i.glb', import.meta.url)],
};

export const tankIds = Object.freeze(Object.keys(urls));

/** 从标准 GLTFLoader 输出的场景或其克隆中取得控制节点。角度单位为弧度。 */
export function bindTank(root) {
  const [hull, turret, gun, muzzle] = ['Hull', 'Turret', 'Gun', 'Muzzle'].map(name => root.getObjectByName(name));
  if (!hull || turret?.parent !== hull || gun?.parent !== turret || muzzle?.parent !== gun) {
    throw new Error('缺少 A2 坦克节点或节点层级不符');
  }
  return {
    root, hull, turret, gun, muzzle,
    setPose(yaw = 0, elevation = 0) {
      turret.rotation.y = yaw;
      gun.rotation.x = -elevation;
      root.updateWorldMatrix(true, true);
    },
    clone() {
      return bindTank(root.clone(true));
    }
  };
}

/** lod 取 0 或 1。传入的 loader 可自带 LoadingManager 或自定义资源管理策略。 */
export async function loadTank(id, { lod = 0, loader = new GLTFLoader(), shadows = true } = {}) {
  if (!tankIds.includes(id)) throw new RangeError('未知车型 ' + id);
  if (lod !== 0 && lod !== 1) throw new RangeError('lod 只能为 0 或 1');
  const gltf = await loader.loadAsync(urls[id][lod].href);
  gltf.scene.traverse(node => {
    if (node.isMesh) node.castShadow = node.receiveShadow = shadows;
  });
  return bindTank(gltf.scene);
}

