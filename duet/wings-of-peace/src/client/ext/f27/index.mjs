import {makeSurface} from './surface.mjs';
import {shape} from './shape.mjs';

export const catalogItem=Object.freeze({
  id:'f27-ztq15', title:'15 式', aliases:Object.freeze(['ZTQ-15','ZTQ15','Type 15','15式']),
  group:'f27', category:'static-art'
});

/**
 * Caller owns the returned object. Pass the host's Three module.
 * "switchAt" is a viewer distance in arbitrary scene units.
 */
export function createType15(T,{switchAt=24}={}) {
  if(!Number.isFinite(switchAt)||switchAt<=0)throw new RangeError('Expected positive LOD distance.');
  const material=makeSurface(T);
  const root=new T.LOD();
  root.name=catalogItem.id;
  function level(close){
    const mesh=new T.Mesh(shape(T,close),material);
    mesh.name=catalogItem.id+(close?'-near':'-far');
    mesh.userData.role=close?'lod':'lodfar';
    mesh.castShadow=mesh.receiveShadow=true;
    mesh.visible=close;
    root.addLevel(mesh,close?0:switchAt,close?0:.08);
    return mesh;
  }
  const near=level(true),far=level(false);
  let released=false;
  return {root,near,far,dispose(){
    if(released)return;
    released=true;
    root.removeFromParent();
    near.geometry.dispose();far.geometry.dispose();
    material.map.dispose();material.dispose();
  }};
}
