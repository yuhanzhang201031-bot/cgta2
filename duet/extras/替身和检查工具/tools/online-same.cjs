// 同 scripts/duelair/online-same.ts，但读编译好的 CommonJS 目录：node online-same.cjs <build> [秒] [模式]
const { createHash } = require('crypto'); const path = require('path');
const root = path.resolve(process.argv[2]), secs = Number(process.argv[3] ?? 60), modes = (process.argv[4] ?? 'air,combined,ground,naval').split(',');
const { Match, TICK_HZ } = require(root + '/src/shared/match'), { MAPS } = require(root + '/src/shared/maps');
for (const mode of modes) for (const map of MAPS) {
  let k = 1; Math.random = () => { k = (k * 48271) % 2147483647; return k / 2147483647; };
  globalThis.__matchSeed = 5; const h = createHash('sha256'); let n = 0, refused = '';
  const m = new Match({ name: 't', map: map.id, mode, objective: 'capture', isPublic: true, maxPlayers: 8, teamSize: 5, bots: true, difficulty: 'normal', timeLimit: 900 }, (p, msg) => { h.update(p + JSON.stringify(msg)); n++; });
  m.addPlayer(1, 'A'); const vids = { air: 'f16c', combined: 'f22', ground: 'm1a2', naval: 'burke' };
  for (let i = 0; i < secs * TICK_HZ; i++) {
    if (i === 10) { const e = m.spawnPlayer(m.players.get(1), 'spitfire', 0, 'air'); refused = e ? 'SPITFIRE ACCEPTED' : 'spitfire refused'; }
    if (i === 20) m.spawnPlayer(m.players.get(1), vids[mode], 0, mode === 'naval' ? 'naval' : mode === 'ground' ? 'ground' : 'air');
    m.step(1 / TICK_HZ);
  }
  console.log(mode, map.id, n, h.digest('hex').slice(0, 20), refused);
}
