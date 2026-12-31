// Test stand-in for the game's render/kit Part (not shipped). Same calls as the
// draft uses: add(material, geometry, colour) then build(group, castShadow).
import * as T from 'three';
export class Part{
  private items:{m:T.Material;g:T.BufferGeometry;c:number}[]=[];
  add(m:T.Material,g:T.BufferGeometry,c:number){this.items.push({m,g,c});}
  build(group:T.Object3D,_shadow:boolean){
    for(const {m,g,c} of this.items){const mesh=new T.Mesh(g,m);mesh.userData.color=c;group.add(mesh);}
  }
}
