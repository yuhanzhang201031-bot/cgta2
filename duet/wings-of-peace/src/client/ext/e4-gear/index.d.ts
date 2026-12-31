import type {Group,Object3D} from 'three';

export type GearArtId='f14d'|'su35'|'av8b'|'f117'|'mig21';
export type GearArtView={open?:number;settle?:number;far?:boolean};
export interface ArtPoint {
  id:GearArtId;
  key:'nose'|'main'|'tip';
  x:number;z:number;side:number;wx:number[];
  ceiling:number;ground:number;gap:number;r:number;dz:number;
  nose:boolean;twin:boolean;tip:boolean;
}
export const skins:Readonly<Record<GearArtId,{label:string;sink:number;
  grooves:number;slots:number;rim:number;accent:number;coat:number;
  shell:number;notch:number;inset:number;stripe:number}>>;
export function samples(id:GearArtId,gear:Object3D):ArtPoint[];
export function gearStudy(id:GearArtId,gear:Object3D):{
  root:Group;
  closure:Group;
  fit:ArtPoint[];
  levels:{model:Group;pieces:{f:ArtPoint;rim:Group;pivot:Group;foot:Group;
    anchor:Group;doors:{door:Group;sign:number}[]}[]}[];
  show(view?:GearArtView):{offsetY:number;ground:number};
  dispose():void;
};
