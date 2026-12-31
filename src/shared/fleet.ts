// Cosmetic members of the fictional Meridian Fleet. The existing hull family is
// deliberately reused so that each new ship inherits its original game balance.
export const MERIDIAN = [
  { id: 'sh_sundog', parent: 'fremm', name: 'Sundog', role: 'Polar frigate', desc: 'An ice-blue frigate with an amber rescue arch and a survey pod.', camo: 'shIce' },
  { id: 'sh_petrel', parent: 'type45', name: 'Petrel', role: 'Ocean destroyer', desc: 'Twin swept fins and a split observation deck rise from a dark hull.', camo: 'shInk' },
  { id: 'sh_solace', parent: 'type055', name: 'Solace', role: 'Expedition destroyer', desc: 'A silver destroyer with a terraced glass gallery and a raised dome.', camo: 'shMist' },
  { id: 'sh_vesper', parent: 'kirov', name: 'Vesper', role: 'Fleet cruiser', desc: 'A long cruiser with an elevated skybridge and twin lantern towers.', camo: 'shSlate' },
] as const;

// Artistic single-player variants. Fictional game profiles only.
export const COAST = [
  { id:'sh_tico', parent:'burke', cls:'cruiser', nation:'usa', name:'Ticonderoga-class', role:'American cruiser', desc:'Stepped bridge, twin lattice masts and paired uptakes.', camo:'coastSilver' },
  { id:'sh_sejong', parent:'atago', cls:'destroyer', nation:'korea', name:'Sejong the Great-class', role:'Korean destroyer', desc:'Faceted bridge, raked mast and twin hangar.', camo:'coastBlue' },
  { id:'sh_sachsen', parent:'fremm', cls:'frigate', nation:'germany', name:'Sachsen-class', role:'German frigate', desc:'Compact hull, tapered tower and open aft deck.', camo:'coastGrey' }
] as const;
// New sunlit expedition variants. Keep them last even in the offline
// roster so every previous stable vehicle number and save ID survives.
export const TIDELINE = [
  {id:'sh_auriga',parent:'fremm',name:'Auriga',role:'Beacon frigate',desc:'A suspended amber observation pod between two hooped arches.',camo:'shOchre'},
  {id:'sh_headland',parent:'type055',name:'Headland',role:'Polar destroyer',desc:'A pair of cobalt collector wings flanks the terraced observation deck.',camo:'shReef'}
] as const;
// Fictional, unarmed work vessels, appended to preserve every previous vehicle ID.
export const WORKBOATS = [
 {id:'sh_ternlight',name:'Ternlight',cls:'frigate',role:'Harbor rescue ship',desc:'Unarmed. A compact red rescue ship with a forward bridge and open recovery deck.',camo:'shRescue',form:{L:98,B:17,H:5.3,draft:3.8,bowStart:.59,bowFine:1.32,transom:.69,rake:.06}},
 {id:'sh_lanternreef',name:'Lantern Reef',cls:'destroyer',role:'Reef survey ship',desc:'Unarmed. A long jade survey ship with a tall twin-leg sampling gantry.',camo:'shSurvey',form:{L:124,B:19.7,H:5.8,draft:4.2,bowStart:.65,bowFine:1.64,transom:.83,rake:.035}},
 {id:'sh_borealis',name:'Borealis',cls:'cruiser',role:'Polar supply ship',desc:'Unarmed. A broad polar supply ship with split funnels and a stepped white bridge.',camo:'shSupply',form:{L:145,B:25,H:6.8,draft:5.5,bowStart:.53,bowFine:1.14,transom:.91,rake:.08}}
] as const;
const workboatIds = new Set<string>(WORKBOATS.map(v=>v.id));
export const isWorkboat = (id:string) => workboatIds.has(id);
const offlineHulls = new Set<string>([...COAST,...MERIDIAN,...TIDELINE,...WORKBOATS].map(v=>v.id));
export const offlineHull = (id:string) => offlineHulls.has(id);

export const fleetPlans = {
  survey: ['sh_auriga','sh_headland','sh_sundog','sh_petrel','sh_solace'],
  coast: ['sh_tico','sh_sejong','sh_sachsen','sh_sundog','sh_vesper'],
  mixed: ['sh_sundog', 'sh_petrel', 'sh_solace', 'sh_vesper', 'iowa', 'atago'],
  sprint: ['sh_petrel', 'sh_sundog', 'fremm', 'sh_solace', 'burke'],
  heavy: ['sh_vesper', 'iowa', 'yamato', 'kirov', 'sh_solace']
};
export function roster(key: string, count: number): string[] {
  if (!Object.prototype.hasOwnProperty.call(fleetPlans, key)) return [];
  const ids = fleetPlans[key as keyof typeof fleetPlans];
  return Array.from({ length: Math.max(0, count) }, (_, n) => ids[n % ids.length]);
}
