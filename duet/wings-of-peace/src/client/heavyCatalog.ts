/** Display metadata for the unarmed museum roster. This does not set flight characteristics. */
export const heavyAir = {
  t4: {zh:'苏霍伊 T-4',en:'Sukhoi T-4',ja:'スホーイ T-4',artScale:43,finish:'foxhound'},
  h6k: {zh:'轰-6K',en:'H-6K',ja:'H-6K',artScale:33,finish:'grey'},
  h6n: {zh:'轰-6N',en:'H-6N',ja:'H-6N',artScale:34,finish:'pla'},
  tu22m: {zh:'图-22M3 · 逆火',en:'Tu-22M3 · Backfire',ja:'Tu-22M3・バックファイア',artScale:43,finish:'foxhound'},
  b1a: {zh:'B-1A · 原型',en:'B-1A · Prototype',ja:'B-1A・試作機',artScale:43,finish:'grey'},
  b1b: {zh:'B-1B · 枪骑兵',en:'B-1B · Lancer',ja:'B-1B・ランサー',artScale:43,finish:'raptor'},
  b2: {zh:'B-2 · 幽灵',en:'B-2 · Spirit',ja:'B-2・スピリット',artScale:24,finish:'stealthgrey'},
  b21: {zh:'B-21 · 突袭者',en:'B-21 · Raider',ja:'B-21・レイダー',artScale:23,finish:'navygrey'}
} as const;
export type HeavyMuseumId=keyof typeof heavyAir;
export const heavyIds=Object.keys(heavyAir) as HeavyMuseumId[];
export const museumHeavy = (id:string):id is HeavyMuseumId=>Object.hasOwn(heavyAir,id);
export const museumSweep=(id:string)=>id==='b1a'||id==='b1b'||id==='tu22m';
