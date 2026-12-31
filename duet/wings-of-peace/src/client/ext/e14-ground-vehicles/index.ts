/** Static civilian showcase API. No dependency on a game bootstrap, world,
 * routes or time. For an optional street hook, use detail.ts directly. */
import * as T from 'three';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import {smallCar} from '../../street/art';
import {harborSedan} from '../../street/harborSedan';
import {coach} from '../../street/railArt';
import {Shell,both,type Level} from './surface';
import {detailSedan,detailCoach} from './detail';
import {wheel} from './trim';
import {bus} from './bus';
import {freight} from './freight';
import {roller,forklift} from './yard';

export const ids=['sedan','parcel','bus','roller','forklift','port','cab','coach'] as const;
export type Civilian=typeof ids[number];
export type {Level} from './surface';
export {detailSedan,detailCoach} from './detail';
export const stock=(id:Civilian)=>id==='sedan'||id==='coach'||id==='cab';

/** Obtain one caller-owned batch for an asset. In the studio, the sedan has
 * four fixed display wheels to frame the body. Never add them to Traffic. */
export function geometry(id:Civilian,level:Level=0){
 if(id==='sedan'){
  const body=level===2?smallCar(0,false,true):level===1?harborSedan():detailSedan(harborSedan());
  const g=new Shell(level===2?2:0);
  for(const s of both)for(const t of both)wheel(g,s,.995,1.46*t,.346,.215,.321);
  const tyres=g.done(false);
  const all=mergeGeometries([body,tyres]);
  body.dispose();tyres.dispose();
  if(!all)throw new Error('E14 sedan batch');
  return all.translate(0,.025,0);
 }
 if(id==='cab'||id==='coach'){
  const cab=id==='cab';
  // The optional diff keeps an explicit base-art path so comparisons also work after applying it.
  const base:(cab:boolean,low:boolean,finish?:boolean)=>T.BufferGeometry=coach;
  const source=base(cab,level===2,false);
  return level===0?detailCoach(source,cab):source;
 }
 const g=new Shell(level);
 switch(id){
  case 'bus':bus(g);break;
  case 'roller':roller(g);break;
  case 'forklift':forklift(g);break;
  case 'port':case 'parcel':freight(g,id==='port');break;
  default:throw new Error('Unknown E14 asset');
 }
 return g.done();
}
export function material(id:Civilian){
 if(stock(id))return new T.MeshStandardMaterial({vertexColors:true,metalness:.035,roughness:.81});
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.49,metalness:.13});
 // Keep a single draw while distinguishing glass, rubber, satin and enamel.
 m.customProgramCacheKey=()=>'e14-coatings-v1';
 m.onBeforeCompile=s=>{
  s.vertexShader='attribute vec2 e14Finish; varying vec2 vCoat;\n'+s.vertexShader.replace(
   '#include <begin_vertex>','#include <begin_vertex>\nvCoat=e14Finish;');
  s.fragmentShader='varying vec2 vCoat;\n'+s.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=vCoat.x;')
   .replace('#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\nmetalnessFactor=vCoat.y;');
 };
 return m;
}
export function makeVehicle(id:Civilian,level:Level=0){
 const mesh=new T.Mesh(geometry(id,level),material(id));
 mesh.name='e14/'+id+'/'+level;
 mesh.castShadow=mesh.receiveShadow=true;
 return mesh;
}
export function makeVehicleLOD(id:Civilian){
 const lod=new T.LOD();
 const high=makeVehicle(id);
 high.geometry.computeBoundingSphere();
 const r=high.geometry.boundingSphere!.radius;
 lod.name='e14/'+id;
 lod.addLevel(high,0);
 lod.addLevel(makeVehicle(id,1),r*11,.1);
 lod.addLevel(makeVehicle(id,2),r*31,.1);
 return lod;
}
/** For unique, non-shared meshes created here. */
export function disposeVehicle(asset:ReturnType<typeof makeVehicle>|T.LOD){
 asset.traverse(o=>{
  if(o instanceof T.Mesh){
   o.geometry.dispose();
   for(const m of (Array.isArray(o.material)?o.material:[o.material]))m.dispose();
  }
 });
 asset.removeFromParent();
}
