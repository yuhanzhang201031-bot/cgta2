// 每张地图自动打完一局：照游戏自己开房的办法建房（room.ts 的 sanitizeOpts + Room），电脑补满两边，一直打到这局结束。
// 看四件事：
//   1) 不报错：step() 抛错就记下来，这局算不过。
//   2) 不停住：一步算多久（中位、99%、最慢）；连续 90 秒双方积分不动、也没有任何单位挪动，算“停住”。
//   3) 分出胜负：结束时 winner 是 0 或 1；平局（-1）或到点没结束都算不过。
//   4) 电脑单位走得正常：飞机撞山/撞楼/掉海（没被打过就摔的）、起飞后飞起来、降落；坦克卡住（想走却 20 秒挪不到 3 米，
//      分开记桥上和别处）；军舰搁浅（在浅水或岸边 20 秒走不动）。数字写进 JSON，阈值在下面 LIMITS。
// 用法：npx tsx scripts/mapplay/whole-match.ts <地图> <模式> [房间=local|online] [种子=1] [时长秒，默认房间的 900] [输出.json]
//   地图：pacific desert alpine metro strait200（要 MAPS_DIR 指到大地图数据）kursk:<地图> britain iwojima
//   模式：combined air ground naval（kursk 固定 ground，britain/iwojima 固定 air）
// 新地图：地图 id 写进 maps.ts 以后直接用这个脚本跑，不用改脚本。
import { writeFileSync } from 'node:fs';
import { Room, sanitizeOpts } from '../../src/shared/room';
import { TICK_HZ } from '../../src/shared/match';
import { isAir, isGround, isNaval } from '../../src/shared/vehicles';
import { MAP_BY_ID } from '../../src/shared/maps';
import { openBigMap } from '../../src/server/bigmaps';
import * as mapFit from '../../src/shared/mapFit';

export const LIMITS = {
  /** 一步最慢多少毫秒还算不卡（服务器 40 Hz，一步 25 ms） */
  worstStepMs: 250,
  /** 99% 的步要在这之内 */
  p99StepMs: 25,
  /** 这么多秒积分不变、没有单位动，算停住 */
  frozenS: 90,
  /** 坦克想走却挪不到 3 米，超过这么多秒算卡住一次 */
  tankStuckS: 20,
  /** 军舰在浅水/岸边走不动超过这么多秒算搁浅一次 */
  shipAgroundS: 20,
};

const [mapArg = 'pacific', modeArg = 'combined', roomArg = 'local', seedArg = '1', secsArg, outArg] = process.argv.slice(2);
(globalThis as any).__matchSeed = Number(seedArg);
let front: any, map = mapArg, mode = modeArg;
if (mapArg.startsWith('kursk')) { front = 'kursk'; map = mapArg.split(':')[1] ?? 'pacific'; mode = 'ground'; }
if (mapArg === 'britain' || mapArg === 'iwojima') { front = mapArg; mode = 'air'; }
// 大地图：像服务器一样从 MAPS_DIR 读数据块（没有数据时 sanitizeOpts 会退回 pacific，输出里会写明）
const bigDef = MAP_BY_ID[map];
if (bigDef?.tiles) openBigMap(bigDef.tiles, process.env.MAPS_DIR ?? 'maps');
const opts = sanitizeOpts({ name: 'auto', map, mode, objective: 'capture', isPublic: false, maxPlayers: 1, teamSize: 8, bots: true, difficulty: 'normal', ...(secsArg ? { timeLimit: Number(secsArg) } : {}), ...(front ? { front, frontSide: 0 } : {}) });
const code = roomArg === 'online' ? 'AUTO1' : 'LOCAL';
// 联机房间：服务器启动时已经算好舰炮弹道表（server/index.ts）
if (code !== 'LOCAL') (mapFit as any).warmGunnery?.();
const room = new Room(code, opts);
const m = room.match;
if (code === 'LOCAL') m.localAirframes = true;
// 一个不出击的真人占一个位置，和 simtest 一样；电脑把其余位置补满
room.join(1, 'Watcher', 'auto', () => {});

const out: any = { map: opts.map, asked: mapArg, mode: opts.mode, room: code, seed: Number(seedArg), timeLimit: opts.timeLimit, error: null as null | string };
if (opts.map !== map && !front) out.note = `地图 ${map} 没有被接受，房间退回 ${opts.map}`;

// --- 单位跟踪
interface Track { cls: string; kind: string; team: number; airborne: boolean; tookOff: boolean; landed: number; lastX: number; lastZ: number; still: number; stuckN: number; bridgeStuckN: number; agroundN: number; spawnGround: boolean }
const tr = new Map<number, Track>();
const cnt = { air: 0, ground: 0, naval: 0, airTakeoffs: 0, airFromRunway: 0, airLandings: 0, crashTerrain: 0, crashBuilding: 0, crashSea: 0, crashShot: 0, tankStuck: 0, tankStuckBridge: 0, tankCrowd: 0, shipAground: 0, tankKm: 0, shipKm: 0 };
const where: any = { crashTerrain: [], crashBuilding: [], crashSea: [], tankStuck: [], tankStuckBridge: [], shipAground: [] };
const pin = (k: string, x: number, z: number, extra = '') => { if (where[k].length < 12) where[k].push(`${Math.round(x)},${Math.round(z)}${extra ? ' ' + extra : ''}`); };
const onBridge = (x: number, z: number) => m.w.bridges.some((b) => { const dx = b.x2 - b.x1, dz = b.z2 - b.z1, L = Math.hypot(dx, dz) || 1, t = ((x - b.x1) * dx + (z - b.z1) * dz) / (L * L); if (t < -0.08 || t > 1.08) return false; return Math.hypot(b.x1 + dx * t - x, b.z1 + dz * t - z) < b.width / 2 + 12; });

/** 在据点里和别的车挤在一起（抢点时正常），不算地图问题 */
function inCapCrowd(e: any) {
  const s = e.s;
  if (!m.caps.some((c) => c.kind === 'land' && Math.hypot(c.x - s.x, c.z - s.z) < c.r + 30)) return false;
  for (const o of m.ents.values()) if (o !== e && o.alive && o.kind === 'veh' && isGround(o.def.cls) && Math.hypot(o.s.x - s.x, o.s.z - s.z) < 9) return true;
  return false;
}
/** 卡住的样子：旁边有车、贴着楼、前面是陡坡、在隧道里、在水里 */
function stuckWhy(e: any) {
  const s = e.s, r: string[] = [];
  let near = 1e9; for (const o of m.ents.values()) if (o !== e && o.alive && o.kind === 'veh' && isGround(o.def.cls)) near = Math.min(near, Math.hypot(o.s.x - s.x, o.s.z - s.z));
  if (near < 9) r.push('挨车' + Math.round(near));
  if (!m.w.circleClear(s.x, s.y + 1, s.z, 4)) r.push('贴楼或石');
  const fx = Math.sin(s.yaw), fz = Math.cos(s.yaw), h0 = m.w.groundAt(s.x, s.z, s.y + 2), h1 = m.w.groundAt(s.x + fx * 6, s.z + fz * 6, s.y + 2);
  if (Math.abs(h1 - h0) > 2.4) r.push('坡' + (h1 - h0).toFixed(1));
  if (m.w.inTunnel(s.x, s.z, s.y)) r.push('隧道');
  if (m.w.heightAt(s.x, s.z) < 0.5) r.push('水' + m.w.heightAt(s.x, s.z).toFixed(1));
  if (e.brain?.reverse > 0) r.push('倒车中');
  return r.join('/') || '看不出';
}
const kill0 = m.kill.bind(m);
m.kill = (e: any, by: number, cause: string) => {
  if (e.alive && cause === 'crash' && e.kind === 'veh' && isAir(e.def.cls)) {
    const shot = e.lastDamager >= 0 && m.t - e.lastDamageTime < 25;
    const s = e.s, g = m.w.heightAt(s.x, s.z);
    if (shot) cnt.crashShot++;
    else if (m.w.pointInBuilding(s.x, s.y, s.z) || m.w.pointInBuilding(s.x, s.y + 1, s.z) || m.w.buildingTopNear(s.x, s.z, 15) > g + 3 && s.y < m.w.buildingTopNear(s.x, s.z, 15) + 2) { cnt.crashBuilding++; pin('crashBuilding', s.x, s.z, e.def.id); }
    else if (g < 0.5) { cnt.crashSea++; pin('crashSea', s.x, s.z, e.def.id); }
    else { cnt.crashTerrain++; pin('crashTerrain', s.x, s.z, `${e.def.id} h${Math.round(g)}`); }
  }
  return kill0(e, by, cause);
};

const steps: number[] = [];
let frozen = 0, frozenMax = 0, lastTk = '', lastMoveSig = 0;
const total = (opts.timeLimit + 30) * TICK_HZ;
const dt = 1 / TICK_HZ;
let i = 0;
const t00 = performance.now();
try {
  for (; i < total && m.state === 'playing'; i++) {
    const a = performance.now();
    m.step(dt);
    steps.push(performance.now() - a);
    if (i % TICK_HZ) continue;
    // 每秒看一次
    let moveSig = 0;
    for (const e of m.ents.values()) {
      if (e.kind !== 'veh') continue;
      let t = tr.get(e.id);
      const s = e.s, cls = e.def.cls;
      if (!t) {
        t = { cls, kind: isAir(cls) ? 'air' : isGround(cls) ? 'ground' : isNaval(cls) ? 'naval' : 'other', team: e.team, airborne: !s.onGround, tookOff: false, landed: 0, lastX: s.x, lastZ: s.z, still: 0, stuckN: 0, bridgeStuckN: 0, agroundN: 0, spawnGround: !!s.onGround };
        tr.set(e.id, t);
        if (t.kind in cnt) (cnt as any)[t.kind]++;
        if (t.kind === 'air' && s.onGround) cnt.airFromRunway++;
      }
      if (!e.alive) continue;
      const moved = Math.hypot(s.x - t.lastX, s.z - t.lastZ);
      moveSig += moved;
      if (t.kind === 'air') {
        const agl = s.y - Math.max(0, m.w.heightAt(s.x, s.z));
        if (!t.airborne && agl > 30) { t.airborne = true; if (t.spawnGround && !t.tookOff) { t.tookOff = true; cnt.airTakeoffs++; } }
        if (t.airborne && s.onGround) { t.airborne = false; t.landed++; cnt.airLandings++; }
      } else if (t.kind === 'ground') {
        cnt.tankKm += moved / 1000;
        const wants = Math.abs(e.inp.throttle ?? 0) > 0.2;
        if (wants && moved < 3) t.still++; else t.still = 0;
        if (t.still === LIMITS.tankStuckS && inCapCrowd(e)) { cnt.tankCrowd++; } else if (t.still === LIMITS.tankStuckS) { const br = onBridge(s.x, s.z), why = stuckWhy(e); if (br) { cnt.tankStuckBridge++; t.bridgeStuckN++; pin('tankStuckBridge', s.x, s.z, e.def.id + ' ' + why); } else { cnt.tankStuck++; t.stuckN++; pin('tankStuck', s.x, s.z, e.def.id + ' ' + why); } }
      } else if (t.kind === 'naval') {
        cnt.shipKm += moved / 1000;
        const shallow = m.w.heightAt(s.x, s.z) > -6 || m.w.pierAt(s.x, s.z, 8);
        if (shallow && moved < 2 && Math.abs(e.inp.throttle ?? 0) > 0.2) t.still++; else t.still = 0;
        if (t.still === LIMITS.shipAgroundS) { cnt.shipAground++; t.agroundN++; pin('shipAground', s.x, s.z, `${e.def.id} 深${Math.round(-m.w.heightAt(s.x, s.z))}`); }
      }
      t.lastX = s.x; t.lastZ = s.z;
    }
    const tk = m.tickets.map((v) => Math.round(v)).join('/');
    if (tk === lastTk && moveSig < 1) frozen++; else frozen = 0;
    frozenMax = Math.max(frozenMax, frozen);
    lastTk = tk; lastMoveSig = moveSig;
  }
} catch (err: any) {
  out.error = String(err?.stack ?? err).split('\n').slice(0, 6).join('\n');
}
const wall = performance.now() - t00;
steps.sort((a, b) => a - b);
const q = (p: number) => steps.length ? steps[Math.min(steps.length - 1, Math.floor(steps.length * p))] : 0;
let nan = 0;
for (const e of m.ents.values()) if (!isFinite(e.s.x + e.s.y + e.s.z)) nan++;
Object.assign(out, {
  simS: Math.round(m.t), wallS: Math.round(wall / 1000), state: m.state, result: m.result ? { winner: m.result.winner, rc: m.result.rc, tickets: m.result.tickets.map((v: number) => Math.round(v)) } : null,
  tickets: m.tickets.map((v) => Math.round(v)), caps: m.caps.map((c) => c.id + ':' + c.owner).join(' '),
  stepMs: { median: +q(0.5).toFixed(2), p99: +q(0.99).toFixed(2), worst: +q(1).toFixed(1) }, frozenMaxS: frozenMax, nan,
  units: { ...cnt, tankKm: Math.round(cnt.tankKm), shipKm: Math.round(cnt.shipKm) }, where,
});
const why: string[] = [];
if (out.error) why.push('报错');
if (m.state !== 'ended') why.push('没结束');
else if (!m.result || m.result.winner < 0) why.push('平局');
if (out.stepMs.worst > LIMITS.worstStepMs || out.stepMs.p99 > LIMITS.p99StepMs) why.push('卡');
if (frozenMax >= LIMITS.frozenS) why.push('停住');
if (nan) why.push('坐标坏了');
out.pass = why.length === 0;
out.why = why;
const moveWhy: string[] = [];
if (cnt.crashTerrain) moveWhy.push(`撞山${cnt.crashTerrain}`);
if (cnt.crashBuilding) moveWhy.push(`撞楼${cnt.crashBuilding}`);
if (cnt.crashSea) moveWhy.push(`掉海${cnt.crashSea}`);
if (cnt.tankStuck) moveWhy.push(`坦克卡${cnt.tankStuck}`);
// 据点里挤着的只记数，不算问题：out.units.tankCrowd
if (cnt.tankStuckBridge) moveWhy.push(`桥上卡${cnt.tankStuckBridge}`);
if (cnt.shipAground) moveWhy.push(`搁浅${cnt.shipAground}`);
if (cnt.airFromRunway && !cnt.airTakeoffs) moveWhy.push('跑道上的飞机一架也没飞起来');
out.moveWhy = moveWhy;
const line = `${out.pass ? 'PASS' : 'FAIL'} ${mapArg}/${opts.mode}/${code} 种子${seedArg}: ${m.state === 'ended' ? `第 ${out.simS} 秒结束，${m.result?.winner === -1 ? '平局' : (m.result?.winner === 0 ? '蓝方' : '红方') + '胜'}（${m.result?.rc}，${out.result?.tickets.join('/')}）` : `没结束，第 ${out.simS} 秒`}；一步 中位 ${out.stepMs.median} / 99% ${out.stepMs.p99} / 最慢 ${out.stepMs.worst} ms；最长不动 ${frozenMax} 秒${out.error ? '；报错 ' + out.error.split('\n')[0] : ''}；走动：${moveWhy.join('、') || '正常'}（飞机 ${cnt.air}，起飞 ${cnt.airTakeoffs}/${cnt.airFromRunway}，落地 ${cnt.airLandings}；坦克 ${cnt.ground}，${Math.round(cnt.tankKm)} 公里；军舰 ${cnt.naval}，${Math.round(cnt.shipKm)} 公里）`;
console.log(line);
out.line = line;
if (outArg) writeFileSync(outArg, JSON.stringify(out, null, 1));
process.exit(0);
