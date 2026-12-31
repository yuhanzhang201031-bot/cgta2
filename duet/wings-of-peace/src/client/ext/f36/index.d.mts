import type {BufferGeometry,Camera,CanvasTexture,ColorRepresentation,InstancedMesh,Vector3} from 'three';

export type Species='araucaria'|'cecropia'|'foxtail'|'sunflower'|'sorghum';
export type Band=0|1|2;
export interface Placement {
  x?:number; y?:number; z?:number; yaw?:number; size?:number;
  width?:number; tint?:ColorRepresentation;
}
export interface PatchOptions {
  x?:number; z?:number; rows?:number; columns?:number; spacing?:[number,number];
  seed?:number; ground?:(x:number,z:number)=>number;
}
export interface Planting {
  mesh:InstancedMesh;
  id:Species;
  readonly band:Band|'source';
  setBand(band:Band):void;
  update(eye:Vector3):void;
  dispose():void;
}
export interface Vegetation {
  atlas:CanvasTexture;
  plant(id:Species,points:Placement[],options?:{
    distances?:[number,number]; variant?:number; source?:boolean;
  }):Planting;
  update(camera:Camera,band?:Band|'auto'):void;
  dispose():void;
}
export const species:readonly Species[];
export function createVegetation():Vegetation;
export function geometry(id:Species,band:Band,variant?:number):BufferGeometry;
export function geometry(id:'araucaria'|'cecropia',band:'source'):BufferGeometry;
export function patch(id:Species,options?:PatchOptions):Placement[];
