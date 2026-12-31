import * as T from 'three';
import {species,geometry} from './botany.mjs';
import {makeSheet,rng} from './pigment.mjs';
export {species,geometry};

const tree=id=>id==='araucaria'||id==='cecropia';
const defaults={
  araucaria:[38,88],cecropia:[30,78],foxtail:[6,19],
  sunflower:[9,29],sorghum:[8,24]
};

/**
 * Local Y-up decoration. No world state, gameplay imports, loaders, or tick loop.
 * Everything except the scene and camera belongs to this factory.
 */
export function createVegetation(){
  const atlas=makeSheet();
  const mat=new T.MeshLambertMaterial({map:atlas,vertexColors:true,
    side:T.DoubleSide,alphaTest:.32,alphaToCoverage:true});
  mat.name='F36 / cutouts';
  const cache=new Map(),batches=new Set();
  let disposed=false;
  function model(id,band,variant){
    const key=[id,band,variant].join('/');
    if(!cache.has(key))cache.set(key,geometry(id,band,variant));
    return cache.get(key);
  }
  // Each collection is one draw per LOD-selected patch. Reuse candidate transforms
  // and swap only the shared geometry pointer. Caller may place any number of patches.
  function plant(id,placements,{distances=defaults[id],variant=0,source=false}={}){
    if(disposed)throw Error('F36 disposed');
    if(!species.includes(id)||!placements.length||!(distances[1]>distances[0]&&distances[0]>0))
      throw RangeError('F36 plant arguments');
    if(source&&!tree(id))throw RangeError('Only trees have a source mesh');
    const obj=new T.Object3D(),color=new T.Color(),bounds=new T.Box3();
    let level=source?'source':1;
    const mesh=new T.InstancedMesh(model(id,level,variant),mat,placements.length);
    mesh.name='F36 / '+id;
    mesh.receiveShadow=true;mesh.castShadow=true;
    const bound=new T.Box3();
    placements.forEach(({x=0,y=0,z=0,yaw=0,size=1,width=1,tint=0xffffff},i)=>{
      if(![x,y,z,yaw,size,width].every(Number.isFinite)||size<=0||width<=0)
        throw RangeError('Invalid planting transform');
      obj.position.set(x,y,z);obj.rotation.y=yaw;
      obj.scale.set(size*width,size,size*width);
      obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);mesh.setColorAt(i,color.set(tint));
      bound.copy(mesh.geometry.boundingBox).applyMatrix4(obj.matrix);
      bounds.union(bound);
    });
    // Fixed conservative volume shared across all levels avoids stale instance bounds.
    const maxScale=placements.reduce((a,p)=>Math.max(a,(p.size??1)*Math.max(1,p.width??1)),1);
    bounds.expandByScalar(maxScale*(tree(id)?3:.65));
    mesh.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    mesh.boundingBox=bounds.clone();
    const local=bounds.getCenter(new T.Vector3()),world=new T.Vector3();
    function select(next){
      if(source||level===next)return;
      mesh.geometry=model(id,next,variant);
      mesh.castShadow=next<2||tree(id);level=next;
    }
    const item={
      mesh,id,get band(){return level},
      setBand(b){
        if(![0,1,2].includes(b))throw RangeError('F36 band 0, 1 or 2');
        select(b);
      },
      update(eye){
        if(source)return;
        mesh.updateWorldMatrix(true,false);
        const distance=world.copy(local).applyMatrix4(mesh.matrixWorld).distanceTo(eye)
          /Math.max(1e-6,mesh.matrixWorld.getMaxScaleOnAxis());
        const [a,b]=distances;
        select(distance<a*(level===0?1.08:.96)?0:distance<b*(level===2?.94:1.06)?1:2);
      },
      dispose(){
        if(batches.delete(item)){mesh.removeFromParent();mesh.dispose()}
      }
    };
    batches.add(item);return item;
  }
  return {
    plant,atlas,
    update(camera,band='auto'){
      const p=camera.getWorldPosition(new T.Vector3());
      for(const b of batches)band==='auto'?b.update(p):b.setBand(band);
    },
    dispose(){
      if(disposed)return;
      for(const b of batches)b.dispose();
      for(const g of cache.values())g.dispose();
      cache.clear();mat.dispose();atlas.dispose();disposed=true;
    }
  };
}

// Compact stand or field generator. Coordinates and sampled heights are caller-local.
export function patch(id,{x=0,z=0,rows=6,columns=7,spacing,seed=36,ground=()=>0}={}){
  const gen=rng(seed),flora=tree(id),tall=id==='araucaria',grass=id==='foxtail';
  const [dx,dz]=spacing??(flora?[tall?8:4,tall?8:4]:grass?[.54,.48]:[.85,.57]);
  const spread=(flora||grass)?.86:.22,points=[];
  for(let i=0;i<rows;i++)for(let j=0;j<columns;j++){
    const X=x+dx*(j-(columns-1)/2+spread*(gen()-.5));
    const Z=z+dz*(i-(rows-1)/2+spread*(gen()-.5));
    points.push({x:X,z:Z,y:ground(X,Z),size:.79+gen()*.34,width:.91+.22*gen(),
      yaw:id==='sunflower'?(gen()-.5)*1.13:gen()*Math.PI*2,
      tint:new T.Color(.8+gen()*.31,.85+gen()*.2,.76+gen()*.28)});
  }
  return points;
}
