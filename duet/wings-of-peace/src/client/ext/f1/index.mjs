// ESM bridge for an isolated art viewer. This module never imports the game.
import './airframes.js';
export const {cards,build}=globalThis[Symbol.for('WingsOfPeace.F1.exhibit.1')];

// The caller supplies the project's Three.js instance. No scene mutations occur.
export function createExhibit(THREE,id,lod='near') {
  const source=build(id,lod), group=new THREE.Group();
  group.name=id+'/'+lod;
  const materials={skin:[.43,.28],glass:[.16,.47],enamel:[.54,.13],alloy:[.34,.62]};
  for(const batch of source.groups){
    const geometry=new THREE.BufferGeometry();
    const colors=new THREE.BufferAttribute(batch.colors,3);
    const swatch=new THREE.Color();
    for(let i=0;i<colors.count;i++){
      swatch.fromBufferAttribute(colors,i).convertSRGBToLinear();
      colors.setXYZ(i,swatch.r,swatch.g,swatch.b);
    }
    geometry.setAttribute('position',new THREE.BufferAttribute(batch.positions,3));
    geometry.setAttribute('normal',new THREE.BufferAttribute(batch.normals,3));
    geometry.setAttribute('color',colors);
    geometry.setIndex(new THREE.BufferAttribute(batch.indices,1));
    geometry.computeBoundingSphere();
    const [roughness,metalness]=materials[batch.material];
    const material=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,metalness,roughness});
    const mesh=new THREE.Mesh(geometry,material);
    mesh.name=id+'/'+batch.material;
    group.add(mesh);
  }
  // Viewer convention is -Z forward, Y up.
  group.rotation.y=-Math.PI/2;
  return group;
}

export function disposeExhibit(group) {
  for(const mesh of group.children) {mesh.geometry.dispose();mesh.material.dispose()}
  group.clear();
}
