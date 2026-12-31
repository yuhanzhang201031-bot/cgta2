import * as T from 'three'
import { builder,palette } from './surfaces.js'
import { styles,hangar,tower,outbuilding } from './architecture.js'
import { windsock,beacon,marker,trolley,canopy } from './props.js'

export const collections = Object.freeze(Object.fromEntries(Object.entries(styles).map(
  ([key,{name,town,id}])=>[key,Object.freeze({name,town,id})]
)))
const catalog = {
  hangar:[hangar,76,225], tower:[tower,63,184],
  service:[(b,s)=>outbuilding(b,s,false),43,142],
  warehouse:[(b,s)=>outbuilding(b,s,true),55,166],
  windsock:[windsock,24,87], beacon:[beacon,6,25],
  marker:[marker,15,44], trolley:[trolley,14,46],
  canopy:[canopy,19,57]
}
export const assetKinds=Object.freeze(Object.keys(catalog))

export function createAirbaseAsset(kind, {style='gb',detail='auto'}={}) {
  if(!Object.hasOwn(catalog,kind))throw new RangeError('Unknown visual asset '+kind)
  if(!Object.hasOwn(styles,style))throw new RangeError('Unknown collection '+style)
  const [build,mid,far]=catalog[kind]
  const root=new T.LOD(), paints=palette(), cloth=[]
  root.name='airbase/'+style+'/'+kind
  root.userData={kind,style}
  for(const level of [0,1,2]) {
    const b=builder(level,paints)
    const result=build(b,kind==='canopy'?paints:style)
    const g=result||b.finish(kind)
    root.addLevel(g,[0,mid,far][level],level===0?0:.08)
    if(kind==='canopy')cloth.push(g.children[0])
  }
  function setDetail(v) {
    if(!['auto',0,1,2].includes(v))throw new RangeError('Expected auto, 0, 1, or 2')
    root.autoUpdate=v==='auto'
    root.levels.forEach(({object},i)=>{object.visible=i===(root.autoUpdate?0:v)})
  }
  setDetail(detail)
  let disposed=false
  const asset={root,setDetail,dispose() {
    if(disposed)return
    disposed=true
    root.removeFromParent()
    root.traverse(node=>node.geometry?.dispose())
    paints.dispose()
    root.clear()
    root.levels.length=0
    cloth.length=0
  }}
  if(kind==='canopy')asset.setPose=(open)=>{
    if(!Number.isFinite(open))throw new TypeError('Expected a finite pose')
    for(const mesh of cloth)mesh.morphTargetInfluences[0]=1-Math.max(0,Math.min(1,open))
  }
  return asset
}
