// 离线这边：真的 LocalTransport，画面帧率忽快忽慢（9 到 120 毫秒一帧）
import { LocalTransport } from '../../src/client/net';
import { OPTS, SEED, attach } from './parity-room';
export function run(steps: number) {
  const g = globalThis as unknown as { __matchSeed?: number; window: unknown; performance: unknown; setTimeout: unknown };
  g.__matchSeed = SEED;
  let now = 0, pump = () => {}, start = () => {};
  const real = globalThis.performance, later = globalThis.setTimeout;
  g.window = { setInterval: (f: () => void) => { pump = f; return 1; } };
  Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true, writable: true });
  g.setTimeout = (f: () => void) => { start = f; return 1; };
  const tr = new LocalTransport(OPTS, 'Tester');
  g.setTimeout = later;
  // 离线独有的两样玩法（炸机场、按时机放热焰弹完全躲开）会让两局走向不同，这里关掉，只比雷达
  tr.room.match.localAirframes = false; tr.room.match.localArcade = undefined;
  // 玩家编号要和服务器那边一样，不然队伍会不同
  tr.pid = 7;
  const rep = attach(tr.room, 7, steps);
  start();
  for (let k = 0; rep.steps < steps; k++) { now += [16.7, 9, 33.4, 16.6, 120, 16.7, 50][k % 7]; pump(); }
  Object.defineProperty(globalThis, 'performance', { value: real, configurable: true, writable: true });
  return rep;
}
