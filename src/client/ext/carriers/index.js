import { Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

/** A4 • metres. +X forward, +Y up, +Z starboard. Ship origin at water, aircraft at ground. */
export const assets = Object.freeze({
  fujian:   { name: '福建舰', code: '18',  kind: 'carrier', length: 316, deck: 18.45, url: new URL('./models/fujian.glb', import.meta.url) },
  shandong: { name: '山东舰', code: '17',  kind: 'carrier', length: 305, deck: 17.2, url: new URL('./models/shandong.glb', import.meta.url) },
  ford:     { name: '福特号', code: '78',  kind: 'carrier', length: 333, deck: 18.7, url: new URL('./models/ford.glb', import.meta.url) },
  z20:      { name: '直-20', code: 'Z-20', kind: 'helicopter', url: new URL('./models/z20.glb', import.meta.url) },
  mh60r:    { name: 'MH-60R', code: 'MH-60R', kind: 'helicopter', url: new URL('./models/mh60r.glb', import.meta.url) },
  ka27:     { name: '卡-27', code: 'Ka-27', kind: 'helicopter', url: new URL('./models/ka27.glb', import.meta.url) }
})

/** Attach once per instance, including clones. update() takes elapsed seconds. */
export function bindRotors(root) {
  const parts = []
  root.traverse(node => {
    const { rotorAxis, rpm } = node.userData
    if (rotorAxis && rpm) parts.push({ node, axis: new Vector3(...rotorAxis).normalize(), rate: rpm * Math.PI / 30 })
  })
  return function update(dt, speed = 1) {
    for (const p of parts) p.node.rotateOnAxis(p.axis, dt * speed * p.rate)
  }
}

/** Example: const ship = await loadAsset('fujian'); scene.add(ship.root) */
export async function loadAsset(id, { loader = new GLTFLoader(), url = assets[id]?.url } = {}) {
  if (!Object.hasOwn(assets, id)) throw new RangeError('Unknown A4 model ' + id)
  const { scene: root } = await loader.loadAsync(String(url))
  root.name = 'A4_' + id
  return { root, update: bindRotors(root), info: assets[id] }
}

/** Call only when the last instance sharing these meshes and materials has been removed. */
export function disposeAsset(root) {
  const resources = new Set()
  root.removeFromParent()
  root.traverse(obj => {
    if (obj.geometry) resources.add(obj.geometry)
    if (obj.material) for (const mat of [].concat(obj.material)) {
      resources.add(mat)
      for (const item of Object.values(mat)) if (item?.isTexture) resources.add(item)
    }
  })
  for (const item of resources) item.dispose()
}
