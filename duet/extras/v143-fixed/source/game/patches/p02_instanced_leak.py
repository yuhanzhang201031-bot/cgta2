# Flight practice and helicopter practice left the GPU buffers of their instanced meshes
# (instance matrices) behind on every exit: about 14 and 2 buffers per visit. Dispose them on exit.
PATCHES = [
 ('for(let e of this.ships)QW(e);this.scene.clear()',
  'for(let e of this.ships)QW(e);this.scene.traverse(e=>{e.isInstancedMesh&&e.dispose()}),this.scene.clear()'),
 ('this.scene.traverse(i=>{if(i instanceof Pe){e.add(i.geometry);',
  'this.scene.traverse(i=>{if(i.isInstancedMesh&&i.dispose(),i instanceof Pe){e.add(i.geometry);'),
]
