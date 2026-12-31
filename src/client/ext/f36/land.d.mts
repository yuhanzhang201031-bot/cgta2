import type {Mesh,Group,MeshStandardMaterial} from 'three';
import type {Vegetation,Species} from './index.mjs';
export function ground(x:number,z:number):number;
export function lane(z:number):number;
export function makeFieldMaterial():MeshStandardMaterial;
export function makeLand():{mesh:Mesh;dispose():void};
export function plantLandscape(group:Group,kit:Vegetation):Record<Species,number>;
