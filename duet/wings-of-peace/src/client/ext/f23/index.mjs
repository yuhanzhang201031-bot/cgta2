import { paint } from './surface.mjs'
import { gorshkov, kuznetsov, slava } from './vessels.mjs'

export const catalog = Object.freeze([
  {id:'f23-gorshkov', title:'戈尔什科夫', english:'Gorshkov', kind:'护卫舰', number:'01'},
  {id:'f23-kuznetsov', title:'库兹涅佐夫', english:'Kuznetsov', kind:'航空母舰', number:'02'},
  {id:'f23-slava', title:'光荣级', english:'Slava', kind:'巡洋舰', number:'03'}
].map(Object.freeze))
const artists=[gorshkov,kuznetsov,slava]

export function createGeometry(id, level='near') {
  const index=catalog.findIndex(row=>row.id===id)
  if (index<0 || !['near','far'].includes(level)) throw new RangeError('F23: unknown artwork or detail level')
  const b=paint(level==='far')
  artists[index](b)
  return b.groups.filter(g=>g.position.length>0).map((g,i)=>({
    position:new Float32Array(g.position),color:new Float32Array(g.color),
    name:['paint','trim','glazing'][i],roughness:[.726,.49,.226][i],metalness:[.105,.32,.25][i]
  }))
}

// Inject the renderer namespace. Importing this module has no side effects.
export function createShip(T, id, level='near') {
  const root=new T.Group()
  root.name=id+'-'+level
  for(const part of createGeometry(id,level)) {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.BufferAttribute(part.position,3))
    geo.setAttribute('color',new T.BufferAttribute(part.color,3))
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
    const mat = new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,
      metalness:part.metalness,roughness:part.roughness})
    if(part.name==='glazing') mat.emissive.setHex(0x092530)
    const mesh=new T.Mesh(geo,mat)
    mesh.name=part.name
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  return root
}
export function createShipLOD(T,id,switchAt=260) {
  if(!Number.isFinite(switchAt)||switchAt<=0) throw new RangeError('F23: invalid LOD distance')
  const group=new T.LOD()
  group.name=id
  group.addLevel(createShip(T,id,'near'),0)
  group.addLevel(createShip(T,id,'far'),switchAt,.08)
  return group
}
export function disposeShip(group) {
  group.traverse(m=>{if(m.isMesh){m.geometry.dispose();m.material.dispose()}})
  group.removeFromParent()
}
