// A1 • three.js ES module. See CREDITS.md for per-model licensing.
import { Group, LOD } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Literal URLs let bundlers track and fingerprint each GLB.
const sources = {
  spitfire: [
    new URL('./models/spitfire.glb', import.meta.url).href,
    new URL('./models/spitfire-low.glb', import.meta.url).href,
  ],
  hurricane: [
    new URL('./models/hurricane.glb', import.meta.url).href,
    new URL('./models/hurricane-low.glb', import.meta.url).href,
  ],
  defiant: [
    new URL('./models/defiant.glb', import.meta.url).href,
    new URL('./models/defiant-low.glb', import.meta.url).href,
  ],
  blenheim: [
    new URL('./models/blenheim.glb', import.meta.url).href,
    new URL('./models/blenheim-low.glb', import.meta.url).href,
  ],
  bf109: [
    new URL('./models/bf109.glb', import.meta.url).href,
    new URL('./models/bf109-low.glb', import.meta.url).href,
  ],
  bf110: [
    new URL('./models/bf110.glb', import.meta.url).href,
    new URL('./models/bf110-low.glb', import.meta.url).href,
  ],
  ju87: [
    new URL('./models/ju87.glb', import.meta.url).href,
    new URL('./models/ju87-low.glb', import.meta.url).href,
  ],
  he111: [
    new URL('./models/he111.glb', import.meta.url).href,
    new URL('./models/he111-low.glb', import.meta.url).href,
  ],
}
export const aircraftIds = Object.freeze(Object.keys(sources))

export function aircraftURL(id, level = 'near') {
  if (!aircraftIds.includes(id)) throw new RangeError('Unknown aircraft ' + id)
  if (!['near', 'far'].includes(level)) throw new RangeError('Unknown level ' + level)
  return sources[id][level === 'near' ? 0 : 1]
}

function release(scenes) {
  const objects = new Set()
  const bitmaps = new Set()
  for (const scene of scenes) scene.traverse(node => {
    if (!node.isMesh) return
    objects.add(node.geometry)
    for (const material of [node.material].flat()) {
      objects.add(material)
      if (material.map) {
        objects.add(material.map)
        bitmaps.add(material.map.image)
      }
    }
  })
  for (const resource of objects) resource.dispose()
  for (const image of bitmaps) image?.close?.()
}

/**
 * Load one level or both. Objects returned by clone() share GPU resources.
 * Call update(dtSeconds, rpm) for each visible aircraft and dispose() when retired.
 */
export async function loadAircraft(id, {
  level = 'near', distance = 110, loader = new GLTFLoader()
} = {}) {
  if (!Number.isFinite(distance) || distance <= 0) throw new RangeError('Invalid LOD distance')
  const levels = level === 'auto' ? ['near', 'far'] : [level]
  const urls = levels.map(key => aircraftURL(id, key))
  const results = await Promise.allSettled(urls.map(url => loader.loadAsync(url)))
  const templates = results.filter(r => r.status === 'fulfilled').map(r => r.value.scene)
  const error = results.find(r => r.status === 'rejected')
  if (error) {
    release(templates)
    throw error.reason
  }
  let users = 0
  function create() {
    const root = templates.length > 1 ? new LOD() : new Group()
    root.name = 'A1_' + id
    const props = []
    templates.forEach((template, i) => {
      const model = template.clone(true)
      model.traverse(node => {
        if (/^Prop_[CLR]$/.test(node.name)) props.push(node)
      })
      if (root.isLOD) root.addLevel(model, i ? distance : 0, i ? 0.12 : 0)
      else root.add(model)
    })
    let retired = false
    let phase = 0
    users++
    return {
      root, props,
      update(dtSeconds, rpm = 720) {
        if (retired) return
        phase = (phase - dtSeconds * rpm * Math.PI / 30) % (Math.PI * 2)
        for (const prop of props) prop.rotation.z = phase
      },
      clone() {
        if (retired) throw new Error('This aircraft has been disposed')
        return create()
      },
      dispose() {
        if (retired) return
        retired = true
        root.removeFromParent()
        if (--users === 0) release(templates)
      },
    }
  }
  return create()
}

