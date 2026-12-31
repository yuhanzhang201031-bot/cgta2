import { FlightBody } from '../src/body.ts';
import { LOADS } from '../src/profile.ts';
import { gameAero } from './gameaero.ts';
import { fromEulerYXZ, DEG } from '../src/vec.ts';
const id = process.argv[2] ?? 'su35';
const b = new FlightBody(gameAero(id), LOADS.clean);
const V0 = +(process.argv[3] ?? 120);
b.reset({ x: 0, y: 1500, z: 0 }, fromEulerYXZ(0, 0, 0), { x: 0, y: 0, z: V0 }, 0.8);
const dt = 1 / 60;
for (let i = 0; i < 60 * 12; i++) {
  const t = i * dt;
  const inp = { pitch: t > 2 && t < 2 + +(process.env.HOLD ?? 2) ? 1 : 0, roll: 0, yaw: 0, throttle: +(process.env.THR ?? 1), ab: process.env.AB !== "0", pst: true };
  const o = b.step(inp, dt);
  if (i % 15 === 0) console.log(t.toFixed(2), 'a', (o.alpha / DEG).toFixed(1), 'V', o.V.toFixed(1), 'y', b.pos.y.toFixed(0), 'g', o.nz.toFixed(2), 'gam', (o.gamma / DEG).toFixed(1), 'q', (b.w.y / DEG).toFixed(0), 'np', (o.nozP / DEG).toFixed(1), 'lim', (o.alphaLimit/DEG).toFixed(0));
}
console.log(b.p.aPST / DEG, b.p.vPST);
