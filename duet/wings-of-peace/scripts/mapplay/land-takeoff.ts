// 电脑喷气机在每张图的每个机场：能降落、地勤修好补满弹、再起飞。
// 每个机场、每种测试机型各来一次：一架电脑飞机在机场外 9 公里、1500 米高出现，导弹炸弹清空（这样它会回去），
// 天上没有敌人（激光防空站也撤掉），看它 540 秒内（修好后要滑回跑道端对正再起飞）能不能落地、补满弹（svc 事件）、重新飞到离地 150 米以上；摔了算不过。
// 只在离线房间有这个本事（Match.mapFit，见 src/shared/landingAi.ts），联机房间不变。
// 用法：npx tsx scripts/mapplay/land-takeoff.ts [地图,地图|all] [机型,机型]
// 新地图：在 maps.ts 登记以后写进第一个参数即可。
import { Room, sanitizeOpts } from '../../src/shared/room';
import { TICK_HZ } from '../../src/shared/match';
import { MAPS, MAP_BY_ID } from '../../src/shared/maps';
import { openBigMap } from '../../src/server/bigmaps';
import { approachFor } from '../../src/shared/landingAi';

const maps = !process.argv[2] || process.argv[2] === 'all' ? MAPS.map((m) => m.id) : process.argv[2].split(',');
const jets = (process.argv[3] ?? 'f16c,su35,f35a,mig31,f4e').split(',');
let fails = 0, runs = 0, blocked = 0;
const rows: string[] = [];
for (const map of maps) {
  const def = MAP_BY_ID[map];
  if (def?.tiles) openBigMap(def.tiles, process.env.MAPS_DIR ?? 'maps');
  const probe = new Room('LOCAL', sanitizeOpts({ name: 'p', map, mode: 'air', objective: 'tdm', bots: false, timeLimit: 3600 }));
  const fields = probe.match.w.airfields.map((a, i) => ({ a, i }));
  for (const { a, i } of fields) {
   // 跑道两头的下滑道都被山挡住：电脑本来就不会降，单独记，不算失败
   if (!approachFor(probe.match, { team: a.team }, i)) { blocked++; rows.push(`SKIP ${map} ${a.team === 0 ? '蓝' : '红'}方机场${i}：跑道两头 3.5 到 6.5 度的下滑道都碰山，直线进近降不了（要改跑道方向，或者以后做拐弯进近）`); continue; }
   for (const vid of jets) {
    (globalThis as any).__matchSeed = 1;
    const room = new Room('LOCAL', sanitizeOpts({ name: 'l', map, mode: 'air', objective: 'tdm', bots: false, timeLimit: 3600, difficulty: 'normal' }));
    const m = room.match;
    m.localAirframes = true;
    const p = m.addPlayer(2, 'Pilot', true);
    p.team = a.team as 0 | 1;
    const e = m.spawnPlayer(p, vid, 0, 'air');
    if (!e) { rows.push(`${map} 机场${i} ${vid}：出不来`); continue; }
    e.brain = null;
    for (const w of e.wpn) if (w.slot.kind === 'missile' || w.slot.kind === 'bomb') w.ammo = 0;
    // 机场外 9 公里（侧后方，要绕一下才能对上跑道），1500 米高
    const ang = a.heading + 2.2;
    e.s.x = Math.max(-m.w.half + 1500, Math.min(m.w.half - 1500, a.x + Math.sin(ang) * 9000));
    e.s.z = Math.max(-m.w.half + 1500, Math.min(m.w.half - 1500, a.z + Math.cos(ang) * 9000));
    e.s.y = Math.max(0, m.w.heightAt(e.s.x, e.s.z)) + 1500;
    let landed = -1, serviced = -1, up = -1, crashed = '', cause = '';
    // 天上没有敌人：两边的激光防空站也撤掉，只看起降本身
    for (const o of [...m.ents.values()]) if (o.kind === 'site') m.despawn(o);
    const k0 = m.kill.bind(m); m.kill = (x: any, by: number, c: string) => { if (x === e) cause = c; return k0(x, by, c); };
    const rearmed = () => e.wpn.some((w) => (w.slot.kind === 'missile' || w.slot.kind === 'bomb') && w.ammo > 0);
    for (let k = 0; k < 540 * TICK_HZ; k++) {
      m.step(1 / TICK_HZ);
      if (!e.alive) { crashed = `第 ${Math.round(m.t)} 秒${cause === 'crash' ? '摔了' : '没了（' + cause + '）'}（${Math.round(e.s.x)},${Math.round(e.s.z)}）`; break; }
      if (landed < 0 && e.s.onGround) landed = m.t;
      // TRACE=1：落地以后每 5 秒打一行位置、朝向、速度，查滑行问题用
      if (process.env.TRACE && landed > 0 && k % (5 * TICK_HZ) === 0) { const R = (e.brain as any)?.rtb; console.log(`  t${Math.round(m.t)} ${Math.round(e.s.x)},${Math.round(e.s.z)} yaw${e.s.yaw.toFixed(2)} v${e.s.speed.toFixed(1)} ${R ? R.phase + (R.taxi ? ' 滑行' : '') : '交回'} 弹${rearmed() ? '满' : '空'} 血${Math.round(e.hp)}/${e.maxHp}`); }
      if (landed > 0 && serviced < 0 && rearmed()) serviced = m.t;
      if (serviced > 0 && !e.s.onGround && e.s.y - Math.max(0, m.w.heightAt(e.s.x, e.s.z)) > 150) { up = m.t; break; }
    }
    runs++;
    const ok = !crashed && landed > 0 && serviced > 0 && up > 0;
    if (!ok) fails++;
    rows.push(`${ok ? 'PASS' : 'FAIL'} ${map} ${a.team === 0 ? '蓝' : '红'}方机场${i} ${vid}：${crashed || (landed > 0 ? `第 ${Math.round(landed)} 秒落地` : '没落地') + (serviced > 0 ? `，${Math.round(serviced)} 秒修好补满` : landed > 0 ? '，没补上弹' : '') + (up > 0 ? `，${Math.round(up)} 秒重新起飞` : serviced > 0 ? '，没再起飞' : '')}`);
  }
  }
}
console.log(rows.join('\n'));
console.log(`${runs - fails}/${runs} 次落地、补弹、再起飞都成了；${blocked} 个机场直线进近被山挡着，没试`);
process.exit(fails ? 1 : 0);
