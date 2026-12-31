// L13、L14 的检查：眼睛能看多远；电脑飞行员只用自己看到的，会丢、会去找，困难档会躲锁定；简单雷达和房主选项。
// 运行：npx tsx scripts/radar/radar-pilot-check.ts [整局每张图跑几秒，默认 90]
import { Room, sanitizeOpts } from '../../src/shared/room';
import type { RoomOpts } from '../../src/shared/protocol';
import type { Ent } from '../../src/shared/entity';
import { EYES } from '../../src/shared/radar/eyes';
import { decodeScreen } from '../../src/shared/radar/radarScreen';
import { isAir } from '../../src/shared/vehicles';

const secs = Number(process.argv[2] ?? 90), G = globalThis as unknown as { __matchSeed?: number }, D = Math.PI / 180;
let pass = 0, fail = 0;
const ok = (n: string, v: boolean, got: unknown = '') => { if (v) pass++; else { fail++; console.log('  没过', n, JSON.stringify(got)?.slice(0, 400)); } };
const base: RoomOpts = { name: 't', map: 'pacific', mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 4, teamSize: 8, bots: false, difficulty: 'hard', timeLimit: 900 };
function room(o: Partial<RoomOpts> = {}, code = 'LOCAL', seed = 7) { G.__matchSeed = seed; const r = new Room(code, sanitizeOpts({ ...base, ...o })); if (code === 'LOCAL') r.match.localAirframes = true; return r; }
/** 两架飞机，A 和 B；bot 为真时 A 由电脑开 */
function pair(my: string, foe: string, o: Partial<RoomOpts> = {}, skill = 0) {
  const r = room(o), m = r.match; r.join(1, 'A', 'x', () => {}); r.join(2, 'B', 'y', () => {}); for (let i = 0; i < 10; i++) m.step(1 / 40);
  const p = m.players.get(1)!, q = m.players.get(2)!; q.team = 1 - p.team; const look = (id: string) => (id === 'spitfire' ? 'f16c' : id);
  const a = m.spawnPlayer(p, look(my), 0, 'air' as any, undefined, undefined, undefined, my)!, b = m.spawnPlayer(q, look(foe), 0, 'air' as any, undefined, undefined, undefined, foe)!;
  if (skill) { p.bot = true; p.skill = skill; } return { r, m, p, q, a, b };
}
/** 摆好：位置、机头方向（0 是 +z，度）、速度 */
function put(e: Ent, x: number, y: number, z: number, yaw: number, speed = 220) { const s = e.s; s.x = x; s.y = y; s.z = z; s.q.set(0, Math.sin(yaw * D / 2), 0, Math.cos(yaw * D / 2)); s.vx = Math.sin(yaw * D) * speed; s.vy = 0; s.vz = Math.cos(yaw * D) * speed; s.speed = speed; }

console.log('L13 眼睛');
{
  /** 从远往近试，最远在哪里看得见 */
  const far = (o: Partial<RoomOpts>, set: (d: number, a: Ent, b: Ent) => void, foe = 'f16c', my = 'spitfire') => { const w = pair(my, foe, o), y = w.m.radar!.eyes; for (let d = 14000; d > 100; d -= 100) { set(d, w.a, w.b); if (y.look(w.a, w.b)) return d; } return 0; };
  const front = (y: number, yb = y, yaw = 180) => (d: number, a: Ent, b: Ent) => { put(a, 0, y, -d / 2, 0); put(b, 0, yb, d / 2, yaw); };
  const clear = far({}, front(1200)), side = far({}, front(1200, 1200, 90)), night = far({ tod: 'night' }, front(1200)), big = far({}, front(1200), 'b52h'), cloud = far({}, front(2600, 1200));
  const above = far({}, front(2600)), snow = far({ map: 'arctic' }, front(1200)), city = far({ map: 'metro' }, front(1200)), desert = far({ map: 'desert' }, front(1200));
  const behind = far({}, (d, a, b) => { put(a, 0, 1200, -d / 2, 180); put(b, 0, 1200, d / 2, 180); }), quarter = far({}, (d, a, b) => { put(a, 0, 1200, -d / 2, 140); put(b, 0, 1200, d / 2, 180); });
  const env = pair('spitfire', 'f16c').m.w.def.env, sun = far({}, (d, a, b) => { const h = Math.cos(env.sunElevation * D); put(a, 0, 1000, 0, env.sunAzimuth); put(b, Math.sin(env.sunAzimuth * D) * h * d, 1000 + Math.sin(env.sunElevation * D) * d, Math.cos(env.sunAzimuth * D) * h * d, env.sunAzimuth + 180); });
  const nosun = far({}, (d, a, b) => { const h = Math.cos(env.sunElevation * D), z = env.sunAzimuth + 90; put(a, 0, 1000, 0, z); put(b, Math.sin(z * D) * h * d, 1000 + Math.sin(env.sunElevation * D) * d, Math.cos(z * D) * h * d, z + 180); });
  console.log(`  太平洋图，F-16C 迎头 ${clear} 米，侧面 ${side}，B-52H ${big}；隔着云 ${cloud}（两架都在云上 ${above}）；夜里 ${night}；躲在太阳里 ${sun}（同样高度、不在太阳里 ${nosun}）；正后方 ${behind}，斜后方 ${quarter}`);
  console.log(`  别的图迎头：沙漠 ${desert}，城市 ${city}，北极 ${snow}`);
  ok('大飞机、侧面看得更远', big > clear * 1.3 && side > clear * 1.2, [clear, side, big]); ok('夜里近很多', night < clear * 0.6 && night > 1000, night); ok('隔着云近', cloud < above * 0.85, [cloud, above]);
  ok('太阳里来的更晚看见', sun < nosun * 0.6, [sun, nosun]); ok('正后方看不见，斜后方看得见', behind === 0 && quarter > 1500, [behind, quarter]); ok('雾大的图看得近', new Set([desert, city, snow, clear]).size > 1, [desert, city, snow, clear]);
  // 山后看不见
  const w = pair('spitfire', 'f16c', { map: 'alpine' }), W = w.m.w; let hid = 0, open = 0; for (let x = -5000; x <= 5000; x += 500) for (let z = -5000; z <= 3000; z += 500) { const y = Math.max(W.heightAt(x, z), W.heightAt(x, z + 2500), 0) + 120; put(w.a, x, y, z, 0); put(w.b, x, y, z + 2500, 180); const see = w.m.radar!.eyes.look(w.a, w.b), los = W.raycast(x, y + 2, z, x, y + 2, z + 2500, 15) < 0; if (!los) { if (see) hid++; } else if (see) open++; }
  ok('山后看不见', hid <= 1 && open > 50, [hid, open]);
  const s = pair('spitfire', 'f16c'); for (let i = 0; i < 40; i++) { put(s.a, 0, 1200, 0, 0); put(s.b, 0, 1200, 2500, 180); s.m.step(1 / 40); } const sc = decodeScreen(s.m.privateFor(s.p))!;
  ok('屏幕数据里有看得见的敌机和能看多远', sc.mode === 'none' && sc.sightings.join() === String(s.b.id) && sc.sightM > 2000, [sc.mode, sc.sightings, sc.sightM]);
}

console.log('L14 电脑守规矩');
const mind = (e: Ent) => e.brain as { target: number };
{
  // 背后的敌人：雷达和眼睛都看不到，不该回头打；关掉雷达规则就会
  for (const [n, on] of [['守规矩', true], ['以前的做法', false]] as const) { const w = pair('f16c', 'f15ex', {}, 0.95); if (!on) w.m.radar = null; let t = -1; for (let i = 0; i < 200; i++) { put(w.a, 0, 4000, 0, 0); put(w.b, 0, 4000, -3000, 0); w.b.lockTarget = -1; w.m.step(1 / 40); if (t < 0 && mind(w.a).target === w.b.id) t = i / 40; } ok(`背后 3 公里的敌人，${n}：${on ? '不知道' : '直接知道'}`, on ? t < 0 && w.a.lockTarget < 0 : t >= 0, t); }
  // 反应快慢
  const react = (skill: number) => { const w = pair('f16c', 'f15ex', {}, skill); for (let i = 0; i < 400; i++) { put(w.a, 0, 4000, 0, 0); put(w.b, 0, 4000, 3000, 180); w.m.step(1 / 40); if (w.a.lockTarget === w.b.id) return i / 40; } return 99; };
  const slow = react(0.25), fast = react(0.95); console.log(`  前方 3 公里出现敌机，开始瞄它：简单档 ${slow.toFixed(1)} 秒，王牌档 ${fast.toFixed(1)} 秒`); ok('简单档反应明显慢', slow > fast + 1 && slow < 7, [slow, fast]);
  // 看丢以后去最后看到的地方找：敌机突然搬到很远的背后，它应该继续往原来那里飞，不会转向真的位置
  const w = pair('f16c', 'f15ex', {}, 0.75); for (let i = 0; i < 160; i++) { put(w.a, 0, 4000, -5000, 0); put(w.b, 2000, 4000, -2500, 90, 60); w.m.step(1 / 40); }
  const had = mind(w.a).target === w.b.id; let near = 1e9, peek = 0, gave = -1, shots = w.m.miss.filter((x) => x.shooter === w.a.id).length; const spot = { x: 2000, z: -2500 }; w.m.miss = []; w.b.hp = w.b.def.hp; w.m.radar!.sight.blocked = () => true; for (let i = 0; i < 12; i++) { put(w.b, 2000 + i, 4000, -2500, 90, 60); w.m.step(1 / 40); }
  for (let i = 0; i < 40 * 25; i++) { put(w.b, -9000, 4000, 9000, 0, 60); w.b.hp = w.b.def.hp; w.m.step(1 / 40); const s = w.a.s, k = Math.hypot(w.b.s.x - s.x, w.b.s.z - s.z) || 1; near = Math.min(near, Math.hypot(s.x - spot.x, s.z - spot.z)); const t = w.m.radar!.pilots.picture(w.a, w.b.id); if (t && Math.hypot(t.s.x - w.b.s.x, t.s.z - w.b.s.z) < 3000) peek++; if (gave < 0 && mind(w.a).target !== w.b.id) gave = i / 40; void k; if (w.m.miss.some((x) => x.shooter === w.a.id)) shots += 1e6; }
  console.log(`  看丢以后：飞到离最后看到的地方 ${Math.round(near)} 米，${gave.toFixed(1)} 秒后放弃`); ok('看丢以后飞去最后看到的地方找', had && near < 1500, [had, near]); ok('不知道真的位置，也不再开火，找不到会放弃', peek === 0 && gave > 2 && shots < 1e6, [peek, gave, shots]);
}
{
  // 困难档躲锁定：我在 5 公里外锁着它
  const once = (skill: number, y: number) => { const w = pair('f16c', 'f16c', {}, skill), slot = w.b.wpn.findIndex((x) => x.slot.kind === 'missile' && x.slot.missile.guidance === 'radar'); for (const x of w.a.wpn) if (x.slot.kind === 'missile') x.ammo = 0; put(w.a, 0, y, 0, 0); let side = 0, n = 0, low = 1e9, broke = 0, locked = false;
    for (let i = 0; i < 40 * 14; i++) { const s = w.a.s, dx = s.x - w.b.s.x, dz = s.z - w.b.s.z; void dx; void dz; put(w.b, s.x * 0.2, 3000, s.z + 5200, 180, 200); const X = s.x - w.b.s.x, Z = s.z - w.b.s.z; w.b.s.q.set(0, Math.sin(Math.atan2(X, Z) / 2), 0, Math.cos(Math.atan2(X, Z) / 2)); w.q.ws = slot; w.b.lockTarget = w.a.id; w.b.hp = w.b.def.hp; w.m.step(1 / 40); const L = w.m.radar!.core.lockOf(w.b.id).locked; if (i > 120 && !L) broke++; void locked; locked = L;
      const v = Math.hypot(s.vx, s.vz) || 1, c = Math.abs(s.vx * X + s.vz * Z) / (v * Math.hypot(X, Z)); if (c < 0.35) side++; n++; low = Math.min(low, s.y - Math.max(0, w.m.w.heightAt(s.x, s.z))); } return { side: side / n, low, broke: broke / (n - 120) }; };
  const dodge = (k: number) => { const all = [1100, 1300, 1500, 1700, 1900, 2100].map((y) => once(k, y)); return { side: all.reduce((a, x) => a + x.side, 0) / 6, low: all.reduce((a, x) => a + x.low, 0) / 6, broke: all.reduce((a, x) => a + x.broke, 0) / 6 }; };
  const hard = dodge(0.75), easy = dodge(0.25); console.log(`  被锁住以后 14 秒，六种高度平均：困难档有 ${(hard.side * 100).toFixed(0)}% 的时间横着飞，平均最低 ${Math.round(hard.low)} 米，3 秒以后有 ${(hard.broke * 100).toFixed(0)}% 的时间没被锁住；简单档 ${(easy.side * 100).toFixed(0)}%，平均最低 ${Math.round(easy.low)} 米，${(easy.broke * 100).toFixed(0)}%`);
  ok('困难档会横着飞、会压低', hard.side > easy.side + 0.15 && hard.low < easy.low - 300 && hard.broke > easy.broke + 0.1, [hard, easy]);
}
{
  // 先还手：我在 5 公里外锁着它，它偏着头、还没看见我。困难档应该转过来打，多久打出第一枚
  const reply = (skill: number, yaw: number) => { const w = pair('f16c', 'f15ex', {}, skill), slot = w.b.wpn.findIndex((x) => x.slot.kind === 'missile' && x.slot.missile.guidance === 'radar'); put(w.a, 0, 2500, 0, yaw); for (let i = 0; i < 40 * 25; i++) { const s = w.a.s; const X0 = s.x - w.b.s.x, Z0 = s.z - w.b.s.z, R0 = Math.hypot(X0, Z0) || 1; if (!i) put(w.b, 0, 3000, 5000, 180, 60); else put(w.b, s.x - (X0 / R0) * 5000, 3000, s.z - (Z0 / R0) * 5000, Math.atan2(X0, Z0) / D, 60); w.q.ws = slot; w.b.lockTarget = w.a.id; w.b.hp = w.b.def.hp; w.m.step(1 / 40); if (w.m.miss.some((x) => x.shooter === w.a.id)) return i / 40; } return 99; };
  const t = [50, 130, 150].map((y) => reply(0.75, y)); console.log(`  F-16C 被锁住时机头偏开 50、130、150 度，多久打出第一枚：${t.map((x) => (x > 90 ? '25 秒里没打' : x.toFixed(1) + ' 秒')).join('，')}`); ok('困难档被锁住会先转过来还手', t[0]! < 8 && t[1]! < 20 && t[2]! < 25, t);
}
{
  // 整局：每一次开火，独立核对它是不是真的看见过目标
  const out = { shots: 0, blind: 0, guns: 0, gunBlind: 0, kills: 0, crash: 0, semi: 0, semiLost: 0 };
  for (const [map, seed, mode] of [['alpine', 11, 'air'], ['metro', 12, 'air'], ['desert', 13, 'combined']] as const) {
    const r = room({ map, bots: true, maxPlayers: 2, mode }, 'LOCAL', seed), m = r.match; r.join(1, 'A', 'x', () => {}); const last = new Map<string, number>(), done = new Set<number>(), lost = new Set<number>();
    const kill = (m as any).kill.bind(m); (m as any).kill = (e: Ent, by: number, w: unknown, ...a: unknown[]) => { if (isAir(e.def.cls)) { out.kills++; if (w === 'crash') out.crash++; } return kill(e, by, w, ...a); };
    for (let i = 0; i < secs * 40; i++) {
      m.step(1 / 40);
      for (const e of m.ents.values()) if (e.alive && e.kind === 'veh' && isAir(e.def.cls)) for (const t of m.ents.values()) if (t.alive && t.team !== e.team && (m.radar!.eyes.sees(e.id, t.id) || m.radar!.core.contactState(e.id, t.id) > 0)) last.set(e.id + ':' + t.id, i);
      for (const x of m.miss) { const e = m.ents.get(x.shooter); if (!e || !isAir(e.def.cls) || e.kind !== 'veh') continue; if (x.lost && !lost.has(x.id) && x.spec.id === 'aim7') { lost.add(x.id); out.semiLost++; } if (done.has(x.id)) continue; done.add(x.id); if (x.target < 0 || !m.players.get(e.owner)?.bot) continue; out.shots++; if (x.spec.id === 'aim7') out.semi++; if (i - (last.get(e.id + ':' + x.target) ?? -1e9) > 80) out.blind++; }
      for (const e of m.ents.values()) { const b = e.brain as any; if (e.alive && e.kind === 'veh' && isAir(e.def.cls) && b?.trig & 1 && b.target >= 0) { out.guns++; if (i - (last.get(e.id + ':' + b.target) ?? -1e9) > 80) out.gunBlind++; } }
    }
  }
  console.log(`  三张图各 ${secs} 秒：电脑打出导弹 ${out.shots} 枚，开炮 ${out.guns} 步，击落 ${out.kills}，撞地 ${out.crash}`); ok('电脑不会攻击它没见过的目标', out.blind === 0 && out.gunBlind === 0, out); ok('电脑还在打仗', out.shots >= 20 && out.kills >= 3, out); ok('没有因为低飞老撞地', out.crash <= Math.max(3, out.kills * 0.4), out);
}

console.log('简单雷达和房主选项');
{
  const see = (o: Partial<RoomOpts>) => { const w = pair('f15ex', 'f16c', o); let n = 0; for (let i = 0; i < 400; i++) { put(w.a, 0, 3000, 0, 0); put(w.b, 0, 300, 4500, 90); w.m.step(1 / 40); if (i > 200 && w.m.radar!.core.contactState(w.a.id, w.b.id) > 0) n++; } return [n / 199, decodeScreen(w.m.privateFor(w.p))!.simple] as const; };
  const real = see({}), simple = see({ radar: 'simple' }); console.log(`  贴地横飞的目标，看得见的时间：正常 ${(real[0] * 100).toFixed(0)}%，简单雷达 ${(simple[0] * 100).toFixed(0)}%`); ok('简单雷达不怕横飞和低空，屏幕数据也说明是简单雷达', simple[0] > 0.98 && real[0] < 0.6 && simple[1] && !real[1], [real, simple]);
  const has = (code: string, o: Partial<RoomOpts> = {}) => !!room(o, code).match.radar; ok('离线默认开，也能关', has('LOCAL') && !has('LOCAL', { radar: 'off' })); ok('联机默认关，房主能开', !has('ABCD') && has('ABCD', { radar: 'real' }) && room({ radar: 'simple' }, 'ABCD').match.radar!.core.simple);
  ok('没选的房间，选项里不多出东西', !('radar' in sanitizeOpts(base)) && !('radar' in sanitizeOpts({ ...base, radar: 'x' as any })));
}
console.log(`通过 ${pass}，没过 ${fail}`); process.exit(fail ? 1 : 0);
