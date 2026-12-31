// 重放：把一局里喂给雷达的数原样再喂一遍。没有对局、没有 three，任何 JS 引擎都能跑，用来比不同的浏览器引擎。
import { RadarCore } from '../../src/shared/radar/core';
import type { RadarUnit } from '../../src/shared/radar/core';
import type { Report } from './parity-room';
export function replay(trace: NonNullable<Report['trace']>, backdropM: number): string[] {
  let los = '', li = 0, ground: number[] = [], gi = 0;
  const core = new RadarCore({ blocked: () => los[li++] === '1', ground: () => ground[gi++], backdropM });
  return trace.map((f) => {
    const [a, b] = f.los.split('|'); los = a; li = 0; ground = b ? b.split(',').map(Number) : []; gi = 0;
    for (const id of f.chaff) core.chaff(id);
    core.step(f.u.map((v) => { const n = v as number[], [radar, jammer, bay, stores, width, tilt] = JSON.parse(v[17] as string); return { id: n[0], team: n[1], alive: !!n[2], onGround: !!n[3], x: n[4], y: n[5], z: n[6], qx: n[7], qy: n[8], qz: n[9], qw: n[10], vx: n[11], vy: n[12], vz: n[13], stealth: n[14], rwr: !!n[15], want: n[16], radar, jammer, bay, stores, width, tilt } as RadarUnit; }));
    return core.digest();
  });
}
