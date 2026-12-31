// Static factory finish for the unmodified v0 loft. No changes to silhouettes,
// positions, indices, local transforms, cameras or distance thresholds.
import { CanvasTexture, Float32BufferAttribute, Mesh, MeshStandardMaterial,
  SRGBColorSpace, RepeatWrapping, Vector3 } from 'three';
import { schemes } from './schemes.js';
import { paintAtlas } from './paint.js';

const coats = new WeakMap();
function newCoat(spec, design, tools) {
  const sheet = paintAtlas(spec,design,tools);
  if(!sheet) return null;
  const map = new CanvasTexture(sheet);
  map.name = 'e8/' + spec.id;
  map.colorSpace = SRGBColorSpace;
  map.flipY = false;
  map.wrapT = RepeatWrapping;
  map.anisotropy = 2;
  const alloy = design.surface==='alloy', gloss = design.surface==='gloss';
  const mat = new MeshStandardMaterial({name:'jet:paint', map,
    metalness: alloy?.35:.175, roughness: alloy?.41:gloss?.39:.64});
  mat.addEventListener('dispose',()=>map.dispose());
  return mat;
}

export function coatHistory(spec, geo, group, tools, radial) {
  if (!Object.hasOwn(schemes,spec.id) || typeof document==='undefined') return false;
  const owner = group.parent;
  let material = coats.get(owner);
  if (!material) {
    material = newCoat(spec,schemes[spec.id],tools);
    if(!material) return false;
    coats.set(owner, material);
  }
  const {position:p,normal:n} = geo.attributes, stride=radial+1;
  const uv = new Float32Array(p.count*2);
  const ringEnd = p.count - p.count%stride;
  const a = new Vector3(), b = new Vector3();
  for(let i=0;i<p.count;i++){
    uv[i*2]=(tools.zN-p.getZ(i))/tools.Lb;
    uv[i*2+1]=i<ringEnd ? .25+(i%stride)/radial : .5;
    // v0 loft duplicates the two seam vertices. Average only their shading.
    if(i<ringEnd && i%stride===0){
      a.fromBufferAttribute(n,i).add(b.fromBufferAttribute(n,i+radial)).normalize();
      n.setXYZ(i,a.x,a.y,a.z); n.setXYZ(i+radial,a.x,a.y,a.z);
    }
  }
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  const body = new Mesh(geo, material);
  body.name='paint'; body.userData.e8Fuselage=spec.id;
  body.castShadow=body.receiveShadow=true;
  group.add(body);
  return true;
}
