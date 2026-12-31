import type {Group,Object3D} from 'three';

export type GearArtId='mig29'|'su25'|'a10'|'tornado'|'f5e'|'viggen'|'kf21'|'mig19'|
  'mig25'|'su24'|'yak38'|'su47'|'f100'|'a4'|'yf23';
export type GearArtView={open?:number;settle?:number;far?:boolean};
export interface ArtPoint {
  id:GearArtId;
  key:'nose'|'main';
  x:number;z:number;side:number;wx:number[];
  ceiling:number;ground:number;gap:number;r:number;dz:number;
  nose:boolean;twin:boolean;tandem:boolean;rows:number[];shift:number;
  panels:{sign:number;d:number;rise:number;zip:number}[];
}
export const skins:Readonly<Record<GearArtId,{label:string;sink:number;family:string;yaw:number;
  grooves:number;slots:number;rim:number;accent:number;coat:number;
  shell:number;notch:number;inset:number;stripe:number}>>;
export function samples(id:GearArtId,gear:Object3D):ArtPoint[];
export function gearStudy(id:GearArtId,gear:Object3D):{
  root:Group;
  fit:ArtPoint[];
  levels:{model:Group;pieces:{f:ArtPoint;rim:Group;pivot:Group;foot:Group;
    anchor:Group;doors:{door:Group;sign:number}[]}[]}[];
  show(view?:GearArtView):{offsetY:number;ground:number};
  dispose():void;
};
