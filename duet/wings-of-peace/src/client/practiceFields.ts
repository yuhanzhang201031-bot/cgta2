// One local landscape, so changing fields doesn't rebuild the renderer or join a room.
// These are fictional practice strips and never enter the shared map catalogue.
import { attachCarriers } from './carrierPractice';
import { MAPS } from '../shared/maps';
import { lerp, smoothstep } from '../shared/noise';
import { buildWorld, Surf, type Airfield, type MapDef, type WorldGen } from '../shared/world';

const cove = { team: -1, x: -2350, z: -400, y: 12, heading: 0, length: 2100, width: 60 };
const vale = { team: -1, x: 2110, z: 350, y: 106, heading: -.24, length: 1500, width: 44 };
export const practiceFields = [
  { label: 'fp.cove', strip: cove },
  { label: 'fp.vale', strip: vale },
] as const;

function layStrip(g: WorldGen, f: Airfield) {
  // Do not call the team airfield generator. Only the painted strip and its
  // edge lights, windsock and a small civilian apron are needed here.
  g.w.airfields.push({ ...f });
  const { x, z, heading, length, width, y } = f;
  const c = Math.cos(heading), s = Math.sin(heading);
  const point = (side: number, along: number): [number, number] =>
    [x + c * side + s * along, z - s * side + c * along];
  // Keep a level shoulder around the windsock, and a clear extension off both ends.
  g.flattenRect(x, z, width + 150, length + 200, heading, y, 130);
  g.flattenRect(x, z, width, length, heading, y, 40, Surf.Runway);
  g.markOcc(x, z, width + 120, length + 1300, heading, 4);
  const apron = point(159, -80);
  g.flattenRect(...apron, 165, 380, heading, y, 85, Surf.Urban);
  g.markOcc(...apron, 190, 400, heading, 8);
  const color = f === cove ? 0xdce5e3 : 0xba6147;
  for (const along of [-192, -118, -44]) {
    g.building(...point(195, along), 48, 36, 13, heading + Math.PI / 2, 'hangar', color);
  }
  g.building(...point(179, 58), 14, 14, 27, heading, 'control', 0xe8d8b8);
  if (f === cove) {
    const beacon = point(-210, 535);
    g.flattenCircle(...beacon, 32, 16, 55);
    g.building(...beacon, 10, 10, 36, 0, 'lighthouse', 0xf4eee6);
  }
}

const practice: MapDef = {
  id: 'practice-isles', name: 'Practice Isles', description: 'Solo landing practice', seed: 3107,
  env: { sunElevation: 50, sunAzimuth: 165, turbidity: 4, rayleigh: 1.6, fogColor: 0xb7d5e4,
    fogDensity: .0001, exposure: .68, cloudCover: .31, laserWeather: 1, weatherName: 'Clear', rain: 0 },
  palette: { grass: 0x749953, grass2: 0xa0aa63, forest: 0x345940, sand: 0xe3ce9a, rock: 0x777675,
    snow: 0xe9f0f5, dirt: 0x947359, urban: 0x9b9991, seabed: 0xd6bd8f, water: 0x288c9d, waterDeep: 0x11436c },
  generate(g) {
    const c = Math.cos(vale.heading), s = Math.sin(vale.heading);
    g.heightField((x, z) => {
      const coast = g.n.fbm(x * .0018, z * .0018, 3);
      // A low sandy spit with open water beside the long runway.
      const bay = Math.hypot((x - cove.x - 490) / 980, (z - cove.z) / 2350) + coast * .14;
      const hills = smoothstep(285, 1180, x - cove.x);
      const shore = lerp(cove.y + coast * 9 + hills * (110 + coast * 95), -52, smoothstep(.75, 1.14, bay));
      // Two broken, unequal ridges frame the short runway. The valley floor
      // stays open along the runway axis all the way to the sea.
      const side = (x - vale.x) * c - (z - vale.z) * s;
      const along = (x - vale.x) * s + (z - vale.z) * c;
      const island = Math.hypot(side / 1840, along / 2850) + coast * .12;
      const slope = smoothstep(230, side < 0 ? 990 : 1300, Math.abs(side));
      const ridge = g.n2.ridged(x * .0013, z * .0013, 4);
      const peaks = vale.y + slope * (230 + 630 * ridge + 150 * coast);
      return Math.max(shore, lerp(peaks, -52, smoothstep(.72, 1.06, island)));
    });
    for (const { strip } of practiceFields) layStrip(g, strip);
    g.finalize({ beach: 6, snowLine: 645, base: (_x, _z, h, slope) =>
      slope > .53 ? Surf.Rock : h > 155 ? Surf.Forest : Surf.Grass });
    g.scatterTrees(9000, (_x, _z, h, slope) => h > 6 && h < 550 && slope < .31 ? .85 : 0,
      (x, _z, h) => x > 0 ? 2 : h < 19 ? 0 : 1, [.9, 1.55]);
  },
};

const mistStrip:Airfield={team:-1,x:-2180,z:-1150,y:23,heading:.40,length:1830,width:52};
const mist:MapDef={
  ...practice,id:'mist-strait',name:'Mist Strait',description:'Quiet island chain with a single airstrip',
  seed:5317,env:{...practice.env,sunElevation:19,sunAzimuth:242,cloudCover:.55,fogDensity:.000147,fogColor:0xacbec3,exposure:.72},
  palette:{...practice.palette,grass:0x526957,grass2:0x729078,sand:0xbbb7a6,rock:0x6c7979,water:0x477883,waterDeep:0x193948},
  generate(g){
    const islands=[[-2140,-970,980,1650,100],[570,1190,710,1590,490],[2210,-365,830,1630,435],[3350,2240,255,530,108],[-300,-2800,415,690,188]];
    g.heightField((x,z)=>{
      const noise=g.n.fbm(x*.0019,z*.0019,4);
      return Math.max(-70,...islands.map(([a,b,w,d,h])=>{
        const r=Math.hypot((x-a)/w,((z-b)+.25*(x-a))/d)+noise*.18;
        return lerp(-66,12+h*(1-smoothstep(.08,1.05,r)),1-smoothstep(.68,1.04,r));
      }));
    });
    layStrip(g,mistStrip);
    g.finalize({beach:6,snowLine:795,base:(_x,_z,h,s)=>s>.50?Surf.Rock:h>98?Surf.Forest:Surf.Grass});
    g.scatterTrees(6100,(_x,_z,h,s)=>h>10&&s<.40?.87:0,()=>2,[.7,1.2]);
    g.scatterRocks(420,(_x,_z,h,s)=>h>3&&h<240&&s>.25?.54:0);
  },
};
const snow:MapDef={...mist,id:'snow-strait',name:'Snow Ridge',seed:6384,
  palette:{...mist.palette,grass:0xd0d7d8,grass2:0xc4cfd1,forest:0x596464,snow:0xeaf0f1},
  env:{...mist.env,fogColor:0xb8cad4,fogDensity:.000113,cloudCover:.69,sunElevation:28},
  generate(g){
    const s=Math.sin(mistStrip.heading),c=Math.cos(mistStrip.heading);
    g.heightField((x,z)=>{
      const a=(x-mistStrip.x)*s+(z-mistStrip.z)*c,b=(x-mistStrip.x)*c-(z-mistStrip.z)*s;
      const shelf=Math.hypot(a/2320,b/1490)+g.n.fbm(x*.0019,z*.0018,3)*.1;
      const ridge=(1-smoothstep(.58,1.05,shelf))*smoothstep(210,1050,Math.abs(b));
      return lerp(22+ridge*(380+310*g.n2.ridged(x*.0014,z*.0014,4)), -63,smoothstep(.80,1.06,shelf));
    });
    layStrip(g,mistStrip);
    g.finalize({beach:4,snowLine:1250,base:(_x,_z,h,slope)=>h<8?Surf.Dirt:slope>.58?Surf.Rock:Surf.Snow});
    g.scatterTrees(3100,(_x,_z,h,slope)=>h>32&&h<370&&slope<.32?.65:0,()=>2,[.67,1.31]);
  }};
export type PracticeRegion='isles'|'pacific'|'mist'|'snow';
export function buildPracticeWorld(withCarriers=false,region:PracticeRegion='isles') {
  const map=region==='pacific'?MAPS.find(m=>m.id==='pacific')!:region==='mist'?mist:region==='snow'?snow:practice;
  const world=buildWorld(map, true);
  return withCarriers?attachCarriers(world):world;
}
