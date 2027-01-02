// 电脑喷气机回自己的机场降落（地图配合：“起飞降落都行”）。只在离线房间（Match.mapFit）用。
// 原来电脑飞机只会起飞、从不降落：弹打光或者受了重伤也一直在天上转，直到被打下来或摔掉。
// 现在：导弹和炸弹都打光、或者剩下不到 35% 的血，就回自己的机场：先飞到跑道延长线 6 公里外、400 米高，
// 再沿 3.5 度下滑道对正跑道下降，放起落架，离地十来米拉平接地，刹车停在跑道中段（那里在机场修理区里），
// 地勤修好、补满弹以后照常起飞（起飞还是 ai.ts jetBot 原来那段）。
// 进近方向：跑道两头、三种下滑角（3.5、5、6.5 度）各试一次，用最缓的那个能过的；都撞山就不降，接着打
// （实测雪山两个机场就是这样，跑道两头都是山，要拐弯进近，这里没有做）。
import { Vector3 } from 'three';
import type { Ent } from './entity';
import type { Match } from './match';
import type { Airfield } from './world';
import { clamp } from './noise';
import { airAutopilot, forwardOf } from './physics';
import { isAir } from './vehicles';

export const LANDING = {
  /** 剩下多少血就回去 */
  hpFrac: 0.35,
  /** 下滑角，度：先试最缓的，跑道两头有山时换陡一点的 */
  glideDeg: [3.5, 5, 6.5],
  /** 最后进近从多远开始，米：最远这么多，但起点要在地图里（10 公里的图上常常只有 3 公里左右） */
  finalM: 6000, finalMinM: 1500, edgeM: 900,
  /** 绕回来对正用的那一段，米（这一段加最后进近都要在地图里） */
  backM: 1500,
  /** 接地点离跑道中心多远（朝来的方向），按跑道长度算 */
  touchFrac: 0.3,
  /** 进近速度：失速速度的几倍 */
  speedK: 1.55,
  /** 下滑道离地面至少多高，米：离接地点 1200 米以外要 30 米，以内 8 米（跑道头本来就低） */
  clearM: 30, clearNearM: 8, nearM: 1200,
  /** 偏得太多就复飞：离中线多远（米），离下滑道多高（米） */
  abortSideM: 60, abortHighM: 120,
  /** 修好以后滑回跑道端，离端头多远停下对正起飞，米 */
  lineUpM: 60,
};

interface LandBrain { rtb?: { af: number; dir: 1 | -1; tan: number; fin: number; phase: 'back' | 'out' | 'final' | 'roll'; t0: number; taxi?: boolean; go?: boolean; up?: boolean }; rtbCd?: number }

const empty = (e: Ent) => !e.wpn.some((w) => (w.slot.kind === 'missile' || w.slot.kind === 'bomb') && w.ammo > 0);

/** 有敌方雷达锁着它，或者 6 公里内有导弹朝它飞 */
function threatened(m: Match, e: Ent) {
  for (const ms of m.miss) if (ms.target === e.id && !ms.lost && Math.hypot(ms.x - e.s.x, ms.y - e.s.y, ms.z - e.s.z) < 6000) return true;
  if (m.radar) return !!m.radar.core.locker(e.id);
  for (const o of m.ents.values()) if (o.alive && o.team !== e.team && o.lockTarget === e.id) return true;
  return false;
}

function enemyNear(m: Match, e: Ent, r: number) {
  for (const o of m.ents.values()) if (o.alive && o.team !== e.team && o.kind === 'veh' && isAir(o.def.cls) && Math.hypot(o.s.x - e.s.x, o.s.z - e.s.z) < r) return true;
  return false;
}

/** 这一步由这里飞就返回 true */
export function landingPilot(m: Match, e: Ent, brain: unknown, dt: number): boolean {
  const b = brain as LandBrain, s = e.s, inp = e.inp, def = e.def;
  if (e.striker || e.kind !== 'veh') return false;
  b.rtbCd = Math.max(0, (b.rtbCd ?? 0) - dt);
  // 被锁住或者有弹飞过来：交回原来的电脑去躲（横着飞、压低），躲开了再回去降落
  if (!s.onGround && threatened(m, e)) { if (b.rtb && b.rtb.phase !== 'roll') { b.rtb = undefined; b.rtbCd = 15; } return false; }
  if (!b.rtb) {
    if (s.onGround || b.rtbCd > 0) return false;
    // 8 公里内还有敌机：先交给原来的电脑（打或者躲），远了再回去
    if (enemyNear(m, e, 8000)) return false;
    if (!(empty(e) || e.hp < e.maxHp * LANDING.hpFrac)) return false;
    const pick = approachFor(m, e);
    if (!pick) { b.rtbCd = 30; return false; }
    b.rtb = { af: pick.af, dir: pick.dir, tan: pick.tan, fin: pick.fin, phase: 'back', t0: m.t };
  }
  const R = b.rtb, af = m.w.airfields[R.af];
  if (!af) { b.rtb = undefined; return false; }
  const stall = def.stall ?? 50, vRef = stall * LANDING.speedK;
  const ux = Math.sin(af.heading) * R.dir, uz = Math.cos(af.heading) * R.dir; // 降落的方向
  const tdx = af.x - ux * af.length * LANDING.touchFrac, tdz = af.z - uz * af.length * LANDING.touchFrac; // 接地点
  const along = (s.x - tdx) * ux + (s.z - tdz) * uz; // 过了接地点为正
  const side = -(s.x - tdx) * uz + (s.z - tdz) * ux;
  const tan = R.tan;
  const ground = (x: number, z: number) => Math.max(0, m.w.heightAt(x, z));
  const agl = s.y - ground(s.x, s.z);
  inp.ab = false; inp.steer = 0; inp.yaw = 0; e.lockTarget = -1;
  const fwd = forwardOf(s.q, new Vector3());
  inp.ax = s.x + fwd.x * 2000; inp.ay = s.y + fwd.y * 2000; inp.az = s.z + fwd.z * 2000;

  if (s.onGround) {
    // 滚行：先刹停；再沿跑道中线滑到正对停机坪的地方修理补弹；补满后滑回降落那头的跑道端，对正跑道方向再交回 jetBot 起飞。
    // （以前停在停机坪上交回去，jetBot 朝着机库方向起飞就撞机库）
    R.phase = 'roll';
    inp.throttle = 0; inp.brake = true; inp.pitch = 0; inp.roll = 0;
    // 300 秒还没修好补满（修理区不给修之类）：不再等，照样滑回跑道端起飞
    const ready = (e.hp >= e.maxHp && !empty(e)) || m.t - R.t0 > 300;
    const aAt = ready ? -(af.length / 2 - LANDING.lineUpM) : 0; // 跑道上的目标点（沿降落方向，跑道中点为 0）
    const gx = af.x + ux * aAt, gz = af.z + uz * aAt;
    const toG = Math.hypot(gx - s.x, gz - s.z);
    const turn = (want: number) => { let d = want - s.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    if (R.go || (ready && toG <= 25)) {
      // 到了跑道端：自己开始起飞滑跑，朝跑道中线前方 150 米的点转，对正前小油门兜过来；快到起飞速度再交给 jetBot 拉起
      R.go = true;
      const a2 = (s.x - af.x) * ux + (s.z - af.z) * uz;
      const px = af.x + ux * (a2 + 150), pz = af.z + uz * (a2 + 150);
      const d = turn(Math.atan2(px - s.x, pz - s.z));
      inp.steer = clamp(-d * 2, -1, 1); inp.brake = false;
      inp.throttle = Math.abs(d) < 0.4 ? 1 : s.speed < 3 ? 0.12 : 0; inp.ab = Math.abs(d) < 0.2;
      if (s.speed > (def.stall ?? 50) * 1.05 && Math.abs(d) < 0.2) { b.rtb = undefined; b.rtbCd = 20; return false; }
    } else if (toG > 25) {
      if (s.speed < 3 || R.taxi) {
        R.taxi = true;
        const d = turn(Math.atan2(gx - s.x, gz - s.z));
        inp.steer = clamp(-d * 2, -1, 1); inp.brake = false;
        inp.throttle = s.speed > 9 ? 0 : Math.abs(d) < 0.6 ? 0.12 : 0.06;
      } else {
        // 还在减速：轻轻对正中线
        inp.steer = clamp(-turn(Math.atan2(ux - side * 0.002 * uz, uz + side * 0.002 * ux)) * 2, -1, 1);
      }
    } else R.taxi = false;
    if (m.t - R.t0 > 480) { b.rtb = undefined; b.rtbCd = 60; inp.brake = false; return false; } // 滑行也出了问题：交回去
    return true;
  }
  if (R.phase === 'roll') { b.rtb = undefined; b.rtbCd = 20; return false; } // 刚离地（被推起来或复飞），交回去
  const dir = new Vector3();
  if (R.phase === 'back' || R.phase === 'out') {
    // back：离跑道近、或者机头不朝跑道时，在延长线旁边 1200 米顺着往外飞（像起落航线的三边），飞够远再转回来；
    // out：从外面朝跑道飞，按离中线多远斜着切过去（最多斜 50 度左右），切上中线、对上下滑道就进最后进近。
    const fy = af.y + R.fin * tan;
    const head = fwd.x * ux + fwd.z * uz;
    const outer = -(R.fin + LANDING.backM * 0.6); // 飞到这么远（along）再转回来
    if (R.phase === 'back') {
      const off = (side >= 0 ? 1 : -1) * 1200;
      const bx = tdx + ux * outer - uz * off, bz = tdz + uz * outer + ux * off;
      dir.set(bx - s.x, 0, bz - s.z).normalize();
      if (along < outer + 200) R.phase = 'out';
    } else {
      const cut = clamp(-side / 900, -0.9, 0.9);
      dir.set(ux * Math.cos(cut) - uz * Math.sin(cut), 0, uz * Math.cos(cut) + ux * Math.sin(cut));
      if (along > -400 || (head < 0 && along > -R.fin)) R.phase = 'back'; // 冲过去了或者方向反了：再绕
      // 还高得会被最后进近马上判复飞就先不进（原来这样会每一步来回切，一直转不下来）
      if (Math.abs(side) < 120 && head > 0.9 && along < -600 && s.y - (af.y + -along * tan + 2) < LANDING.abortHighM * 0.8) R.phase = 'final';
    }
    // 高度：跟着下滑道在这个距离上该有的高度（进最后进近时正好在道上），绕三边时不低于离地 250 米，切中线时 150 米
    const onPath = af.y + Math.max(0, -along) * tan + 2;
    dir.y = clamp((Math.max(Math.min(onPath, fy + 150), ground(s.x, s.z) + (R.phase === 'back' ? 250 : 150)) - s.y) / 600, -0.2, 0.3);
    if (m.t - R.t0 > 240) { b.rtb = undefined; b.rtbCd = 60; return false; } // 四分钟还没对上，放弃
    inp.throttle = clamp(0.5 + (vRef * 1.5 - s.speed) * 0.06, 0.15, 1);
    inp.ab = s.speed < vRef * 1.05;
    s.gear = false; inp.brake = s.speed > vRef * 1.9; // 太快就开减速板，转弯半径小一些
    // 刚复飞、还很低：先沿跑道方向直着爬到 150 米再转弯（原来贴着坡就转，雪山上会撞山）
    if (R.up) {
      if (agl > 150 || along > af.length * 2) R.up = false;
      else { dir.set(ux, 0.3, uz); inp.throttle = 1; inp.ab = true; inp.brake = false; glideControl(s, inp, dir); return true; }
    }
  } else {
    // 最后进近：沿中线、下滑道
    const toTd = -along; // 离接地点还有多远
    const gy = af.y + Math.max(0, toTd) * tan + 2;
    const above = s.y - gy;
    if (Math.abs(side) > (toTd < 800 ? 50 : 200) || above > LANDING.abortHighM || above < -25 || toTd < -af.length * 0.35) {
      // 复飞：重新绕回去
      R.phase = 'back'; R.up = true; R.t0 = m.t; inp.throttle = 1; inp.ab = true; s.gear = false;
      const c = airAutopilot(s, new Vector3(fwd.x, 0.25, fwd.z).normalize()); inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw;
      return true;
    }
    // 往中线切：和 out 段差不多的斜率，再按横向速度提前收。原来 side / 150 切得太猛，重的飞机（米格-31、F-4E）
    // 摆到另一边 50 多米，800 米处就被判复飞，一圈圈永远落不下来
    const drift = -s.vx * uz + s.vz * ux;
    const cut = clamp(-side / 420 - drift / Math.max(60, s.speed) * 0.9, -0.25, 0.25);
    dir.set(ux + uz * -cut, 0, uz - ux * -cut).normalize();
    const sink = -tan + clamp(-above / 150, -0.05, 0.1); // 高了只多压一点（最多再陡 3 度），免得冲下去
    dir.y = sink;
    // 拉平：离地 25 米以下按高度定下沉率（20 米时每秒 7 米，5 米时 1.8 米），接地时不超过每秒 7.5 米（physics.ts 的限度）
    if (agl < 25) dir.y = Math.max(dir.y, -Math.max(1.5, agl * 0.35) / Math.max(30, s.speed));
    // 6.5 度下滑来得快，接地前收得不够（歼-20 在雪山以每秒 9 米砸在跑道上）：跑道附近早一点、多收一点
    if (tan > 0.1 && toTd < 400 && agl < 30) dir.y = Math.max(dir.y, -Math.max(1.5, agl * 0.25) / Math.max(30, s.speed));
    if (toTd < 4500) s.gear = true;
    // 放了起落架阻力大，要带着油门：按速度差调
    inp.throttle = clamp(0.7 + (vRef - s.speed) * 0.08, 0.15, 1);
    inp.ab = s.speed < vRef * 0.85;
    inp.brake = s.speed > vRef * 1.25; // 空中减速板
    if (agl < 6) inp.throttle = 0;
  }
  // 前方有山：先拉起来再说
  // 最后进近时只管 3 秒内真会撞上的（跑道两头本来就是坡，下滑道离坡只有十来米）
  const fin = R.phase === 'final';
  for (let k = fin ? 1 : 2; k <= (fin ? 3 : 10); k += fin ? 1 : 2) {
    const px = s.x + s.vx * k, pz = s.z + s.vz * k;
    if (Math.abs(px) < m.w.half && Math.abs(pz) < m.w.half && ground(px, pz) + (fin ? 2 : 120) > s.y + s.vy * k) {
      // 碰到的是跑道本身就是接地，不拉起、不复飞
      const ra = (px - af.x) * ux + (pz - af.z) * uz, rs = -(px - af.x) * uz + (pz - af.z) * ux;
      if (fin && Math.abs(ra) < af.length / 2 + 60 && Math.abs(rs) < af.width) break;
      dir.y = Math.max(dir.y, 0.3);
      if (fin) { R.phase = 'back'; R.up = true; R.t0 = m.t; }
      break;
    }
  }
  // 快飞出地图了：先往里转（地图外待 12 秒会被判出界）
  if (R.phase !== 'final' && !m.w.inBounds(s.x + s.vx * 8, s.z + s.vz * 8, 300)) {
    const cx = -s.x, cz = -s.z, l = Math.hypot(cx, cz) || 1, y = dir.y;
    dir.set(cx / l, 0, cz / l); dir.y = y;
  }
  // 掉高度太快（大坡度转弯时机头往下栽）：先改平、拉起来
  if (s.vy < -20 && agl < 600) dir.y = Math.max(dir.y, 0.25);
  if (R.phase === 'final') { glideControl(s, inp, dir); return true; }
  // 绕航线用 airAutopilot，但目标方向最多偏机头 70 度：目标在身后时它会倒过来往下拉（实测米格-31 从 1500 米栽进海里）
  const fh = Math.hypot(fwd.x, fwd.z) || 1, fx = fwd.x / fh, fz = fwd.z / fh;
  const dh = Math.hypot(dir.x, dir.z) || 1, hx = dir.x / dh, hz = dir.z / dh;
  const off = Math.atan2(hx * fz - hz * fx, hx * fx + hz * fz); // 目标在左为正
  if (Math.abs(off) > 1.2) {
    const a = Math.sign(off) * 1.2, c0 = Math.cos(a), s0 = Math.sin(a), y = dir.y;
    dir.set(fx * c0 + fz * s0, 0, fz * c0 - fx * s0).normalize(); dir.y = Math.max(y, 0.02);
  }
  const c = airAutopilot(s, dir.normalize());
  inp.pitch = c.pitch; inp.roll = c.roll; inp.yaw = c.yaw;
  if (agl < 400 || s.vy < -20) inp.roll = clamp(inp.roll, -0.45, 0.45);
  return true;
}

/** 选机场、进近方向和下滑角：自己的机场；先找最缓能过的下滑角，同样缓的选净空大的那头；都过不了就不降 */
export function approachFor(m: Match, e: { team: number }, only = -1): { af: number; dir: 1 | -1; tan: number; deg: number; margin: number; fin: number } | null {
  for (const deg of LANDING.glideDeg) {
    const tan = Math.tan(deg * Math.PI / 180);
    let best: { af: number; dir: 1 | -1; tan: number; deg: number; margin: number; fin: number } | null = null;
    m.w.airfields.forEach((af: Airfield, i: number) => {
      if (af.team !== e.team || (only >= 0 && i !== only)) return;
      for (const dir of [1, -1] as const) {
        const ux = Math.sin(af.heading) * dir, uz = Math.cos(af.heading) * dir;
        const tdx = af.x - ux * af.length * LANDING.touchFrac, tdz = af.z - uz * af.length * LANDING.touchFrac;
        // 最后进近的起点要在地图里
        let fin = LANDING.finalM;
        const ok = (f: number) => m.w.inBounds(tdx - ux * (f + LANDING.backM), tdz - uz * (f + LANDING.backM), LANDING.edgeM);
        while (fin > LANDING.finalMinM && !ok(fin)) fin -= 100;
        if (!ok(fin)) continue;
        let margin = Infinity;
        for (let d = 300; d <= fin; d += 150) {
          const x = tdx - ux * d, z = tdz - uz * d;
          const top = Math.max(0, m.w.heightAt(x, z), m.w.buildingTopNear(x, z, 10));
          margin = Math.min(margin, af.y + d * tan - top - (d < LANDING.nearM ? LANDING.clearNearM : LANDING.clearM));
        }
        if (margin >= 0 && (!best || margin > best.margin)) best = { af: i, dir, tan, deg, margin, fin };
      }
    });
    if (best) return best;
  }
  return null;
}

/**
 * 最后进近专用的操纵：airAutopilot 是“压坡度转弯”的打法，目标在机头下方时会先滚到九十度以上再拉，
 * 下滑时就翻过去往下栽（实测滚到 -118 度）。这里改成小坡度：坡度最多 25 度，跟着航向差；俯仰跟着要的下滑角。
 */
function glideControl(s: { q: { x: number; y: number; z: number; w: number }; vy: number; speed: number }, inp: { pitch: number; roll: number; yaw: number }, dir: Vector3) {
  const maxBank = 0.44;
  const q = s.q as any;
  const fwd = new Vector3(0, 0, 1).applyQuaternion(q), right = new Vector3(-1, 0, 0).applyQuaternion(q), up = new Vector3(0, 1, 0).applyQuaternion(q);
  const bank = Math.atan2(-right.y, up.y); // 右翼往下为正（和 airAutopilot 一样）
  const h = Math.hypot(dir.x, dir.z) || 1, hx = dir.x / h, hz = dir.z / h;
  const fh = Math.hypot(fwd.x, fwd.z) || 1;
  const rh = Math.hypot(right.x, right.z) || 1;
  const err = Math.atan2((hx * right.x + hz * right.z) / rh, (hx * fwd.x + hz * fwd.z) / fh); // 目标在右边为正
  const bankT = clamp(err * 1.6, -maxBank, maxBank);
  inp.roll = clamp((bankT - bank) * 2.5, -1, 1);
  const gamma = Math.asin(clamp(s.vy / Math.max(1, s.speed), -1, 1)), gammaT = Math.atan2(dir.y, h);
  const theta = Math.asin(clamp(fwd.y, -1, 1)), thetaT = gammaT + 0.08; // 机头比航迹高一点（迎角）
  // 姿态和航迹一起看，光看航迹会上下摆（实测 ±20 度）
  inp.pitch = clamp((thetaT - theta) * 2.5 + (gammaT - gamma) * 1.5, -0.6, 0.6) + Math.min(0.2, Math.abs(bank) * 0.3); // 带坡度时多拉一点
  inp.yaw = clamp(err * 1.5, -0.5, 0.5);
}
