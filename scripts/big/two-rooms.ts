// 同一张大地图开两个联机房间，互不干扰地形加载。
//
// 每张大地图在服务器上只有一份 BigStore，所有房间共用。这里查：
//   一、规则（不用地图数据，几秒跑完）：用一份假地块（细地形高 10 米、粗地形高 0 米，一眼看出用的是哪种）和
//       手动放行的后台读盘，逐条查：需要的地块取并集、排队的读取只清自己的、两个房间都要的地块不会被一边取消、
//       内存上限按所有房间算、别的房间在用的地块不会被当成旧的丢掉、关房间后记录和排队清干净、浏览器用法不变。
//   二、对局（要 200 公里图的数据）：两个真的联机房间（Room，带电脑、雷达开着），一个在地图西南，一个在东北，
//       每间有四架贴地快飞的飞机和一辆坦克一直在走，再加挪到同一带的电脑。每一步都查每个单位脚下是不是细地形，
//       并和另一份全部当场读的地形比高度。跑到一半关掉第二间：第一间不受影响，第二间的记录要清掉。
//
// 用法：npx tsx scripts/big/two-rooms.ts [秒=60]          只有第一部分不需要地图数据
//       MAPS_DIR=/path/to/maps npx tsx scripts/big/two-rooms.ts [秒=60]   两部分都跑
//       --disk=200：后台读一块地要 200 毫秒（默认；0 = 这台机器有多快就多快）
//       --tiles=160：内存里留多少块（默认和服务器一样；调小就像同时开了更多房间）
//       加 --rules 只跑第一部分。没有数据又没写 --rules 时，第二部分算没跑，退出码 2。
import { Room, sanitizeOpts } from '../../src/shared/room';
import { TICK_HZ } from '../../src/shared/match';
import { isAir, isNaval } from '../../src/shared/vehicles';
import { openBigMap } from '../../src/server/bigmaps';
import { BIG_MAPS } from '../../src/shared/maps';
import { BigStore, type TileSource } from '../../src/shared/big/store';
import { BASE_N, CANOPY_N, LAND_N, LAND_SIDE, LAND_SIZE, ROOT_HALF, SURF_N, type BigManifest } from '../../src/shared/big/format';
import { KEEP_EVERY } from '../../src/shared/big/keepNear';
import { warmGunnery } from '../../src/shared/mapFit';

const args = process.argv.slice(2), secs = Number(args.find((a) => !a.startsWith('--')) ?? 60), rulesOnly = args.includes('--rules');
/** 后台读一块地要多久（对局里的毫秒，按步算）。刚开机、网盘或同时很忙的硬盘就是这个样子；0 = 有多快读多快 */
const opt = (k: string, d: number) => Number(args.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d);
const diskMs = opt('disk', 200);
/** 内存里留多少块细地形（服务器用 160）；调小就像同时开了更多房间 */
const keepTiles = opt('tiles', 160);
let failed = 0;
const check = (ok: boolean, what: string, got: unknown = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'} ${what}${got === '' ? '' : `（${got}）`}`); };
const tick = () => new Promise((r) => setImmediate(r));

// ---------------------------------------------------------------------------------------------------- 一、规则
const FINE = 10, RAW = (() => {
  const W = LAND_N + 1, raw = new Uint8Array(20 + W * W * 2 + SURF_N * SURF_N + CANOPY_N * CANOPY_N);
  raw[0] = 1; raw[20] = FINE * 10 * 2; // 版本 1；第一个高度 100 分米（zigzag 后 200），后面的差都是 0
  return raw;
})();
const all = (side: number) => ({ side, bits: Buffer.alloc(side * side / 8, 255).toString('base64') });
const mid = (i: number) => (i + 0.5) * LAND_SIZE - ROOT_HALF; // 第 i 块地的正中
interface Pt { x: number; z: number; r: number }
/** 一排 n 块地，从 (x, z) 往东 */
const row = (x: number, z: number, n: number, r = 100) => Array.from({ length: n }, (_, i) => ({ x: mid(x + i), z: mid(z), r }));

/** 假地块：后台读的先扣着，finish() 才放行；当场读的马上给 */
function fake(capacity: number) {
  const waiting: { path: string; go: () => void }[] = [], sync: string[] = [];
  const src: TileSource = { sync: (p) => { sync.push(p); return RAW; }, load: (p) => new Promise((ok) => waiting.push({ path: p, go: () => ok(RAW) })) };
  const m: BigManifest = { version: 1, id: 'fake', bytes: 0, files: 0, airfields: [], has: { land: all(LAND_SIDE) }, attribution: [] };
  const st = new BigStore(m, new Int16Array((BASE_N + 1) ** 2), src, capacity);
  const finish = async (n = Infinity) => { for (let k = 0; k < n && waiting.length; k++) { waiting.shift()!.go(); await tick(); await tick(); } };
  return { st, waiting, sync, finish };
}
/** 改之前的 keepNear 不分房间；照旧的叫法调，这个文件拷回旧代码里就能复现原来的问题 */
const near = (st: BigStore, who: object, need: Pt[], want: Pt[] = []) => (st as any).release ? st.keepNear(who, need, want) : (st as any).keepNear(need, want);
const loaded = (st: BigStore, pts: { x: number; z: number }[]) => pts.filter((p) => st.ready(p.x, p.z)).length;

async function rules() {
  console.log('一、规则（假地块）');
  const A = { name: 'A' }, B = { name: 'B' }, none: Pt[] = [];
  {
    const { st } = fake(48), a = row(10, 10, 1), b = row(100, 100, 1);
    near(st, A, a); near(st, B, b);
    check(st.height(a[0].x, a[0].z) === FINE && st.height(b[0].x, b[0].z) === FINE, '两个房间的单位脚下都用细地形', `A ${st.height(a[0].x, a[0].z)} 米，B ${st.height(b[0].x, b[0].z)} 米，细地形是 ${FINE} 米`);
  }
  {
    const { st, finish } = fake(48), a = row(10, 10, 20), b = row(80, 100, 3);
    near(st, A, none, a); near(st, B, none, b); await finish();
    check(loaded(st, a) === 20 && loaded(st, b) === 3, 'B 更新后，A 排队的读取还在', `A 读进来 ${loaded(st, a)}/20，B ${loaded(st, b)}/3`);
  }
  {
    // 前 6 块占满同时读取的名额，第 7 块两边都要，在排队
    const { st, finish } = fake(48), busy = row(10, 10, 6), both = row(60, 60, 1, 1);
    near(st, A, none, [...busy, ...both]); near(st, B, none, both); near(st, A, none, busy); await finish();
    check(loaded(st, both) === 1, '两边都要的地块，A 走开后仍会为 B 读进来');
  }
  {
    const { st, finish } = fake(48), a1 = row(10, 10, 20), a2 = row(10, 40, 2);
    near(st, A, none, a1); near(st, A, none, a2); await finish();
    check(loaded(st, a2) === 2 && loaded(st, a1) === 6, '自己不再要的排队读取照旧取消', `旧的只读了已经开始的 ${loaded(st, a1)} 块`);
  }
  {
    const { st, finish } = fake(12), a = row(10, 10, 20), b = row(80, 100, 20);
    for (let k = 0; k < 3; k++) { near(st, A, none, a); await finish(); near(st, B, none, b); await finish(); }
    near(st, A, none, a); // A 又更新一次：B 的地块还没轮到它更新，也不能丢
    const own = [loaded(st, a), loaded(st, b)];
    check(own[0] === 20 && own[1] === 20, '两个房间在用的地块都不会被丢掉', `上限起步 12 块，各要 20 块；留着 A ${own[0]}、B ${own[1]}，现在上限 ${st.capacity}`);
    st.release?.(B);
    check(!!st.release && loaded(st, a) === 20 && st.land.size <= st.capacity && st.capacity < 40, '关掉 B：A 的地块都在，上限和内存降下来', `留 ${st.land.size} 块，上限 ${st.capacity}`);
    st.release?.(A);
    check(!!st.release && st.capacity === 12 && st.land.size <= 12, '全部关掉：回到起步的上限', `留 ${st.land.size} 块，上限 ${st.capacity}`);
  }
  {
    const { st, finish, waiting } = fake(48), a = row(10, 10, 10), b = row(80, 100, 10);
    near(st, A, none, a); near(st, B, none, b); st.release?.(B);
    const before = waiting.length; await finish();
    check(!!st.release && st.roomCount() === 1 && loaded(st, b) === 0 && loaded(st, a) === 10, '关掉 B：记录没了，B 排队的读取取消，A 的照常', `当时正在读 ${before} 块；记录 ${st.roomCount?.()} 个，A 读进来 ${loaded(st, a)}/10，B ${loaded(st, b)}/10`);
    st.release?.(A);
    check(!!st.release && st.roomCount() === 0 && st.height(b[0].x, b[0].z) === FINE, '没有房间时，任何地块都当场读（和从没开过房间一样）');
  }
  {
    // 浏览器：没有房间，focus() 每次都清掉全部排队的，包括画面要的
    const { st, finish } = fake(48); delete st.source.sync;
    const a = row(10, 10, 6), b = row(80, 100, 2), c = row(40, 40, 1);
    st.focus(a); st.landTile(40, 40, 10); st.flush(); st.focus(b); await finish();
    check(loaded(st, b) === 2 && loaded(st, c) === 0 && st.height(c[0].x, c[0].z) === 0, '浏览器用法不变：focus 清掉所有旧请求，没读到的先用粗地形');
  }
}

// ---------------------------------------------------------------------------------------------------- 二、对局
/** 每间房的地方：离得最近也有 100 公里以上 */
const PLACES = [{ name: '第一间（西南）', x: -65000, z: 45000 }, { name: '第二间（东北）', x: 75000, z: -45000 }];

/** 每间房里由测试推着走的单位数 */
const TOUR = 5, tour = (e: any) => e.owner >= 1 && e.owner <= TOUR;

async function rooms() {
  const dir = process.env.MAPS_DIR ?? 'maps', def = BIG_MAPS[0];
  console.log(`\n二、对局（${def.id}，${secs} 秒，跑到一半关掉第二间）`);
  const truth = openBigMap(def.tiles!, dir, 400), opened = openBigMap(def.tiles!, dir, keepTiles); // 后开的那份给房间用；truth 从不设房间，永远当场读细地形
  if (!truth || !opened) { console.log(`没跑：${dir}/${def.tiles} 里没有地图数据，设置 MAPS_DIR`); return false; }
  const st: BigStore = opened;
  warmGunnery();
  // 后台读盘按步数落地，结果不随这台机器的快慢变
  let now = 0; const later: { at: number; go: () => void }[] = [], load0 = st.source.load;
  st.source.load = async (p) => { const raw = await load0(p); if (diskMs > 0) await new Promise<void>((go) => later.push({ at: now + Math.round(diskMs / 1000 * TICK_HZ), go })); return raw; };
  const make = (code: string, seed: number, at: { name: string; x: number; z: number }) => {
    (globalThis as any).__matchSeed = seed;
    const room = new Room(code, sanitizeOpts({ name: code, map: def.id, mode: 'combined', objective: 'capture', teamSize: 6, bots: true, timeLimit: 3600, radar: 'real' }));
    const m = room.match as any;
    // 几个“真人”：位置由这里推着走（联机时真人的位置也是客户端报上来的）。四架飞机贴地快飞，各绕各的圈；一辆坦克来回穿一条地块的边
    const units = ['f16c', 'f16c', 'f16c', 'f16c', 'm1a2'].map((vid, i) => {
      m.addPlayer(i + 1, 'P' + i);
      const p = m.players.get(i + 1), jet = i < TOUR - 1, e = m.spawnPlayer(p, vid, 0, jet ? 'air' : 'ground');
      if (!e) throw new Error('没能出车 ' + vid);
      return { e, jet, R: 6000 + i * 3500, v: jet ? 420 : 25, up: jet ? 60 : 0, turn: i % 2 ? -1 : 1 };
    });
    const edge = Math.round((at.x + ROOT_HALF) / LAND_SIZE) * LAND_SIZE - ROOT_HALF;
    const steer = (t: number) => {
      units.forEach((u, i) => {
        const s = u.e.s;
        if (u.jet) {
          const w = u.turn * u.v / u.R, a = w * t + i * 1.6;
          s.x = at.x + Math.cos(a) * u.R; s.z = at.z + Math.sin(a) * u.R; s.vx = -Math.sin(a) * u.v * u.turn; s.vz = Math.cos(a) * u.v * u.turn; s.onGround = false;
        } else {
          const leg = 24, k = t % (leg * 2), dir = k < leg ? 1 : -1;
          s.x = edge - 300 + (k < leg ? k : leg * 2 - k) * u.v; s.z = at.z; s.vx = dir * u.v; s.vz = 0;
        }
        s.vy = 0; s.speed = u.v; s.y = Math.max(u.jet ? 0 : -99, truth.height(s.x, s.z)) + u.up; u.e.hp = u.e.maxHp;
        if (!u.e.alive) throw new Error('测试用的单位被打掉了');
      });
    };
    return { room, m, at, steer, bad: 0, badTour: 0, seen: 0, worst: 0, crossed: new Set<string>(), open: true };
  };
  const rs = PLACES.map((p, i) => make('ROOM' + (i + 1), 3 + i, p));
  let k = 11; const rnd = () => { k = (k * 48271) % 2147483647; return k / 2147483647; };
  /** 把几个电脑挪到这间房的地方去，让它们从那里往回赶 */
  const scatter = (r: (typeof rs)[number]) => {
    let n = 0;
    for (const e of r.m.ents.values()) {
      if (!e.alive || e.kind !== 'veh' || tour(e) || n >= 5) continue;
      for (let t = 0; t < 60; t++) {
        const x = r.at.x + (rnd() - 0.5) * 24000, z = r.at.z + (rnd() - 0.5) * 24000, h = truth.height(x, z);
        if (isNaval(e.def.cls) ? h > -40 : !isAir(e.def.cls) && (h < 8 || h > 700)) continue;
        e.s.x = x; e.s.z = z; if (!isNaval(e.def.cls)) e.s.y = Math.max(0, h) + (isAir(e.def.cls) ? 700 : 1); if (isAir(e.def.cls)) e.s.onGround = false; n++; break;
      }
    }
  };
  // 两间房不是同一刻开的：第二间比第一间晚 5 步，更新“有人的地方”的时刻就错开了
  for (let i = 0; i < 5; i++) { rs[0].steer(0); rs[0].m.step(1 / TICK_HZ); await tick(); }
  const total = Math.round(secs * TICK_HZ), half = total >> 1; let peak = 0, peakCap = 0, slow = 0; const ms: number[] = [];
  for (let i = 0; i < total; i++) {
    if (i === half) {
      const kept = [...st.land.keys()], b = rs[1];
      b.open = false; (b.room as any).close?.();
      const n = (st as any).roomCount?.();
      check(n === 1, '关掉第二间：它的记录清掉了', n === undefined ? '没有按房间的记录' : `还剩 ${n} 个房间的记录`);
      console.log(`     关之前内存里 ${kept.length} 块，关之后 ${st.land.size} 块，上限 ${st.capacity}`);
    }
    for (const r of rs) {
      if (!r.open) continue;
      if (i > 8 * TICK_HZ && i % (12 * TICK_HZ) < KEEP_EVERY && r.m.tick % KEEP_EVERY === 0) scatter(r); // 只在它马上要更新“有人的地方”时挪，免得把“瞬移”算成漏读
      r.steer(i / TICK_HZ);
      const a = performance.now(); r.m.step(1 / TICK_HZ); const took = performance.now() - a; ms.push(took); slow = Math.max(slow, took);
      // 脚下：先问 ready（不触发读盘），再比高度
      for (const e of r.m.ents.values()) {
        if (!e.alive || e.kind !== 'veh') continue;
        const { x, z } = e.s; r.seen++;
        if (tour(e)) r.crossed.add(e.owner + ':' + Math.floor((x + ROOT_HALF) / LAND_SIZE) + '_' + Math.floor((z + ROOT_HALF) / LAND_SIZE));
        const off = Math.abs(st.height(x, z) - truth.height(x, z));
        if (!st.ready(x, z)) { r.bad++; if (tour(e)) r.badTour++; r.worst = Math.max(r.worst, off); }
        else if (off > 1e-6) { r.bad++; r.worst = Math.max(r.worst, off); }
      }
      peak = Math.max(peak, st.land.size); peakCap = Math.max(peakCap, st.capacity);
    }
    now = i; for (let j = later.length - 1; j >= 0; j--) if (later[j].at <= now) later.splice(j, 1)[0].go();
    await tick(); // 服务器两步之间会空出来，后台读盘在这里落地
  }
  for (const r of rs) check(r.bad === 0, `${r.at.name}：单位脚下始终是细地形`, `不是的 ${r.bad}/${r.seen} 次，其中测试推着走的单位 ${r.badTour} 次；高度最多差 ${r.worst.toFixed(1)} 米；它们走过 ${r.crossed.size} 块地`);
  (rs[0].room as any).close?.();
  check((st as any).roomCount?.() === 0, '第一间也关掉：没有留下记录');
  ms.sort((a, b) => a - b);
  console.log(`     内存里最多 ${peak} 块（上限最高到 ${peakCap}），粗地形回答远处 ${st.farStats.coarse} 次，身边当场读 ${st.farStats.nearReads} 块；一步 中位 ${ms[ms.length >> 1].toFixed(1)}、99% ${ms[Math.floor(ms.length * 0.99)].toFixed(1)}、最慢 ${slow.toFixed(0)} ms`);
  return true;
}

async function main() {
  await rules();
  const ran = rulesOnly || await rooms();
  console.log(failed ? `\n${failed} 项不过` : ran ? '\n全部通过' : '\n规则通过；对局没跑');
  process.exit(failed ? 1 : ran ? 0 : 2);
}
main();
