import {pacificSceneTop} from '../shared/floatingScenery';
import { Surf, type Airfield, type World } from '../shared/world';

export const practiceCarriers = [
  { label:'fp.carrierNorth',strip:{team:-1,x:-770,z:-1890,y:16,heading:.1,length:326,width:63}, color:0x424e58, variant:0 },
  { label:'fp.carrierSouth',strip:{team:-1,x:-415,z:2290,y:19,heading:-.45,length:374,width:76}, color:0x435461, variant:1 }
] as const;
export type PracticeCarrier = Readonly<{label:string;strip:Airfield;color:number;variant:0|1}>;
export const pacificCarrier:PracticeCarrier={
  label:'fp.pacificDeck',strip:{team:-1,...pacificSceneTop},color:0x4b5661,variant:1
};
export const carriersByMap=(id:string):readonly PracticeCarrier[]=>id==='pacific'?[pacificCarrier]:id==='practice-isles'?practiceCarriers:[];

export function deckPoint(f:Airfield,x:number,z:number) {
  const dx=x-f.x,dz=z-f.z,c=Math.cos(f.heading),s=Math.sin(f.heading);
  return {side:dx*c-dz*s,along:dx*s+dz*c};
}
export function insideDeck(f: Airfield,x:number,z:number) {
  const p=deckPoint(f,x,z);
  return Math.abs(p.side)<f.width*.5 && Math.abs(p.along)<f.length*.5;
}
const decks = new WeakMap<Airfield,PracticeCarrier>();
export const carrierFor = (f:Airfield) => decks.get(f);
export function attachCarriers(world:World,carriers:readonly PracticeCarrier[]=carriersByMap(world.def.id)) {
  if(!carriers.length)return world;
  for(const carrier of carriers) {
    const f={...carrier.strip};
    decks.set(f,carrier);world.airfields.push(f);
  }
  const registered=world.airfields.filter(f=>decks.has(f));
  const ground=world.groundAt.bind(world), surf=world.surfAt.bind(world);
  const deck=(x:number,z:number)=>registered.find(f=>insideDeck(f,x,z));
  world.groundAt=(x,z,y)=>deck(x,z)?.y??ground(x,z,y);
  world.surfAt=(x,z)=>deck(x,z)?Surf.Runway:surf(x,z);
  return world;
}

/** Decorative bridges are visible to a chase camera collision probe only. */
export function carrierBlocksCamera(f:Airfield,x:number,y:number,z:number){
  const c=carrierFor(f);if(!c)return false;
  const {side,along}=deckPoint(f,x,z);
  const tall=Math.abs(side-f.width*.37)<f.width*.122 && Math.abs(along-f.length*(c.variant?.18:.09))<18;
  const small=c.variant&&Math.abs(side-f.width*.37)<5&&Math.abs(along-(f.length*.18-31))<9;
  return y>f.y-.1&&((tall&&y<f.y+17)||(small&&y<f.y+7));
}
