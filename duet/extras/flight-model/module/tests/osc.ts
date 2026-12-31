import { FlightBody } from '../src/body.ts';
import { LOADS } from '../src/profile.ts';
import { gameAero } from './gameaero.ts';
import { fromEulerYXZ, DEG } from '../src/vec.ts';
const id = process.argv[2] ?? 'f16c', V0 = +(process.argv[3] ?? 80), stick = +(process.argv[4] ?? 0);
const b = new FlightBody(gameAero(id), LOADS.clean);
b.reset({ x: 0, y: 500, z: 0 }, fromEulerYXZ(0, 0, 0), { x: 0, y: 0, z: V0 }, 0.55);
for (let i = 0; i < 60 * 8; i++) {
  const o = b.step({ pitch: i > 120 && i < 140 ? stick : 0, roll: 0, yaw: 0, throttle: +(process.env.THR ?? 0.55), ab: false, pst: !!process.env.PST }, 1 / 60);
  if (i % 6 === 0) console.log((i / 60).toFixed(2), 'a', (o.alpha / DEG).toFixed(1), 'q', (b.w.y / DEG).toFixed(1), 'e', o.elev.toFixed(2), 'np', (o.nozP/DEG).toFixed(1), 'lim', (o.alphaLimit/DEG).toFixed(0), 'V', o.V.toFixed(1), 'vy', b.vel.y.toFixed(2));
}
