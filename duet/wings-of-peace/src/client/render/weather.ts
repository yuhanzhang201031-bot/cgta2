import { clamp, lerp, smoothstep } from '../../shared/noise';

export type VisualWeatherPhase = 'map' | 'clear' | 'overcast' | 'squall';
type Climate = Readonly<{cloudCover:number;rain:number;fogDensity:number}>;
type Look = Readonly<{ cloud:number; rain:number; fog:number; dim:number; chop:number }>;
export type VisualWeather = Look & Readonly<{ phase:VisualWeatherPhase }>;
const looks:Record<Exclude<VisualWeatherPhase,'map'>,Look>={
  clear:{cloud:.24,rain:0,fog:.81,dim:0,chop:.66},
  overcast:{cloud:.70,rain:.23,fog:1.22,dim:.23,chop:1.15},
  squall:{cloud:.96,rain:.92,fog:1.98,dim:.57,chop:1.88},
};
const sifts = [
  ['clear','overcast','squall'],
  ['overcast','clear','squall'],
  ['clear','squall','overcast'],
  ['squall','overcast','clear'],
  ['overcast','squall','clear'],
  ['squall','clear','overcast'],
] as const;
function mixHash(n:number){
  n=Math.imul(n^(n>>>16),0x21f0aaad);
  n=Math.imul(n^(n>>>15),0x735a2d97);
  return (n^(n>>>15))>>>0;
}
const rand=(seed:number,n:number)=>mixHash(seed^Math.imul(n+1,0x9e3779b1))/4294967296;
export function visualWeatherSeed(room:string) {
  let hash=0x811c9dc5;
  for(let i=0;i<room.length;i++)hash=Math.imul(hash^room.charCodeAt(i),0x01000193);
  return mixHash(hash);
}
const blendLook=(a:Look,b:Look,t:number):Look => ({
  cloud:lerp(a.cloud,b.cloud,t), rain:lerp(a.rain,b.rain,t), fog:lerp(a.fog,b.fog,t),
  dim:lerp(a.dim,b.dim,t),chop:lerp(a.chop,b.chop,t),
});

/** Pure render-only schedule. Match time comes from snapshots, so rejoining does
 * not restart the cloud cycle. Terrain and shared simulation inputs are unmodified.
 */
export function weatherAt(seed:number|string, matchTime:number, base:Climate):VisualWeather {
  if(typeof seed==='string')seed=visualWeatherSeed(seed);
  const anchor:Look={cloud:base.cloudCover,rain:base.rain,fog:1,dim:0,chop:.9+base.rain*.37};
  let previous=anchor, current=anchor;
  let phase:VisualWeatherPhase='map', previousPhase:VisualWeatherPhase='map';
  // Each seeded schedule opens on the original map look, then cycles through
  // each weather band with jittered arrival and duration.
  let start=0, end=15+rand(seed,0)*12, i=0;
  const clock=Number.isFinite(matchTime)?clamp(matchTime,0,21600):0;
  while(clock>=end){
    previous=current;previousPhase=phase;start=end;
    const group=Math.floor(i/3), offset=i%3;
    // Anchor the permutation per room. The same phase cannot repeat across
    // group boundaries, but its holding time is independently jittered.
    phase=sifts[Math.floor(rand(seed,1)*sifts.length)][offset];
    current=looks[phase];
    end+=38+rand(seed,7+group*3+offset)*22;
    i++;
  }
  const t=i===0?1:smoothstep(0,8,clock-start);
  return { ...blendLook(previous,current,t),phase:t<.5?previousPhase:phase };
}
