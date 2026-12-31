// 服务器这边：和 src/server/index.ts 一样用 Room，按 40 次每秒的节奏推进
import { Room, sanitizeOpts } from '../../src/shared/room';
import { OPTS, SEED, attach } from './parity-room';
export function run(steps: number, trace = false) {
  (globalThis as { __matchSeed?: number }).__matchSeed = SEED;
  const room = new Room('PARIT', sanitizeOpts(OPTS)), rep = attach(room, 7, steps, trace);
  room.join(7, 'Tester', 'x', () => {});
  while (rep.steps < steps) room.advance(1 / 40);
  return rep;
}
