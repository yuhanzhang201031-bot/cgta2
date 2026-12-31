/** A read-only receipt of the game server's own player snapshot.
 * No changes to selection, availability, weapons or other players. */
import {customWeapons,itemsFromCode} from '../shared/armory';
import {isAir,isNaval,weaponsFor,type VehicleDef} from '../shared/vehicles';

type Capture = {ent?:number;lo?:number;cl?:string;adl?:string[];am?:unknown[]};
export function manifestIdentity(m:Capture) {
  return JSON.stringify([m.ent,m.lo,m.cl,m.adl]);
}
export function confirmedManifest(d:VehicleDef,m:Capture) {
  if(!Number.isInteger(m.lo)||m.ent===undefined||m.ent<0) return null;
  // The existing game parser and catalogs already agree on these IDs. Do not
  // guess from hangar preferences, visuals or how many weapon buttons fit.
  const custom=isAir(d.cls)&&typeof m.cl==='string'&&m.cl?itemsFromCode(m.cl):null;
  const slots=custom?customWeapons(d,custom):weaponsFor(d,m.lo,isNaval(d.cls)?m.adl:undefined);
  const variant=custom?'custom':isNaval(d.cls)?'naval':'preset';
  const title=variant==='preset'?d.loadouts?.[m.lo!]?.name??'': '';
  return {variant,title,slots:slots.map((w,i)=>({index:i,name:w.name,kind:w.kind,sys:w.kind==='ad'?w.sys:undefined,
    countable:['gun','missile','torpedo','bomb'].includes(w.kind)||w.kind==='ad'}))};
}
export function snapshotCount(m:Capture,i:number) {
  const a=m.am?.[i];
  return typeof a==='number'&&Number.isFinite(a)&&a>=0?String(Math.trunc(a)):'—';
}
