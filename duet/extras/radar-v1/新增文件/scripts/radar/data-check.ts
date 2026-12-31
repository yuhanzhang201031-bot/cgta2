// 检查飞机历史、空空导弹、对面导弹的数据表。用法：npx tsx scripts/radar/data-check.ts air | missiles | strike
import { GAME_AAMS, GAME_IDS, NEW_IDS } from './ids';
const which = process.argv[2];
const bad: string[] = [];
const err = (s: string) => bad.push(s);
const eraOf = (y: number) => y < 1925 ? '1910-1925' : y < 1940 ? '1925-1940' : y < 1955 ? '1940-1955' : y < 1970 ? '1955-1970' : y < 1985 ? '1970-1985' : '1985-';
function sourced(where: string, s: any, lo: number, hi: number, nullable = true) {
  if (!s || typeof s !== 'object') return err(`${where}：缺`);
  if (typeof s.src !== 'string' || s.src.trim().length < 4) err(`${where}：没写来源`);
  if (s.v === null) { if (!nullable) err(`${where}：不能为空`); return; }
  if (typeof s.v !== 'number' || !Number.isFinite(s.v) || s.v < lo || s.v > hi) err(`${where}：${s.v} 不在 ${lo} 到 ${hi} 之间`);
  if (!s.est && !/https?:\/\//.test(s.src)) err(`${where}：不是估计值就要写来源网址`);
}
function unique(ids: string[]) { const d = ids.filter((x, i) => ids.indexOf(x) !== i); if (d.length) err('id 重复：' + d.join(' ')); }
async function main() {
  if (which === 'air') {
    const file = '../../src/shared/data/airHistory', { AIR_HISTORY } = await import(file) as { AIR_HISTORY: any[] };
    unique(AIR_HISTORY.map((a) => a.id));
    for (const id of [...GAME_IDS, ...NEW_IDS]) if (!AIR_HISTORY.some((a) => a.id === id)) err(`缺 ${id}`);
    for (const a of AIR_HISTORY) {
      const w = a.id;
      if (!a.name || !a.nameZh || !a.nation) err(`${w}：缺名字或国家`);
      if (!(a.firstFlight >= 1910 && a.firstFlight <= 2026)) err(`${w}：首飞年份不对`);
      // 时代按服役年份，没服役的按首飞年份；苏-27UB 这类改型可以在 note 里说明例外
      const y = a.inService ?? a.firstFlight; if (a.era !== eraOf(y) && !a.note) err(`${w}：时代 ${a.era} 和 ${y} 年对不上，又没写说明`);
      sourced(`${w}.emptyKg`, a.emptyKg, 1000, 150000, false); sourced(`${w}.maxTakeoffKg`, a.maxTakeoffKg, 2000, 260000, false);
      if (a.emptyKg?.v >= a.maxTakeoffKg?.v) err(`${w}：空重不小于最大起飞重量`);
      sourced(`${w}.fuelKg`, a.fuelKg, 300, 150000); sourced(`${w}.ceilingM`, a.ceilingM, 5000, 30000); sourced(`${w}.maxMach`, a.maxMach, .5, 3.6, false);
      sourced(`${w}.dryMach`, a.dryMach, .5, 3.6); sourced(`${w}.gLimit`, a.gLimit, 1.5, 12);
      if (a.dryMach?.v > a.maxMach?.v) err(`${w}：不开加力比开加力还快`);
      if (a.radar) {
        const r = a.radar; if (!['mechanical', 'pesa', 'aesa', 'ranging'].includes(r.scan)) err(`${w}：扫描方式不对`);
        sourced(`${w}.radar.antennaM`, r.antennaM, .1, 4); sourced(`${w}.radar.peakKW`, r.peakKW, .1, 10000); sourced(`${w}.radar.azimuthDeg`, r.azimuthDeg, 1, 180); sourced(`${w}.radar.detectKm`, r.detectKm, 1, 600);
        if (r.detectKm?.v && !r.detectRcsM2) err(`${w}：探测距离没写是对多大的目标`);
      } else if (a.radar !== null) err(`${w}：没有雷达请写 null`);
      sourced(`${w}.rcs.clean`, a.rcs?.clean, .00001, 200); if (a.rcs?.bayOpen) sourced(`${w}.rcs.bayOpen`, a.rcs.bayOpen, .00001, 200); if (a.rcs?.external) sourced(`${w}.rcs.external`, a.rcs.external, .00001, 200);
      if (!Array.isArray(a.aams)) err(`${w}：aams 要是数组`);
    }
    const has = (id: string, m: string) => AIR_HISTORY.find((a) => a.id === id)?.aams?.includes(m);
    if (has('j10a', 'pl15')) err('歼-10A 不能有 PL-15'); if (has('j10c', 'pl12')) err('按计划歼-10C 不用 PL-12');
    console.log(`${AIR_HISTORY.length} 架`);
  } else if (which === 'missiles') {
    const file = '../../src/shared/data/airMissiles', { AIR_MISSILES } = await import(file) as { AIR_MISSILES: any[] };
    unique(AIR_MISSILES.map((m) => m.id));
    for (const id of GAME_AAMS) if (!AIR_MISSILES.some((m) => m.id === id)) err(`缺 ${id}`);
    if (AIR_MISSILES.length < 60) err(`只有 ${AIR_MISSILES.length} 种，至少 60 种`);
    for (const m of AIR_MISSILES) {
      const w = m.id; if (!/^[a-z0-9]+$/.test(w)) err(`${w}：id 只用小写字母和数字`);
      if (!m.name || !m.nation || !(m.year >= 1945 && m.year <= 2026)) err(`${w}：缺名字、国家或年份`);
      if (!['ir', 'sarh', 'arh', 'beam'].includes(m.guidance)) err(`${w}：制导方式不对`);
      if (m.guidance === 'ir' && !m.aspect) err(`${w}：红外弹要写能打的角度`);
      if (m.guidance === 'arh' && !m.activeKm) err(`${w}：主动雷达弹要写末段距离`);
      sourced(`${w}.rangeKm`, m.rangeKm, 1, 500, false); sourced(`${w}.minRangeKm`, m.minRangeKm, .1, 20); sourced(`${w}.maxMach`, m.maxMach, 1, 8); sourced(`${w}.gLimit`, m.gLimit, 3, 80);
      if (m.activeKm) sourced(`${w}.activeKm`, m.activeKm, 1, 100);
      sourced(`${w}.warheadKg`, m.warheadKg, 1, 200); sourced(`${w}.massKg`, m.massKg, 30, 1200, false); sourced(`${w}.lengthM`, m.lengthM, 1, 8, false); sourced(`${w}.diameterM`, m.diameterM, .08, .6, false);
    }
    console.log(`${AIR_MISSILES.length} 种`);
  } else if (which === 'strike') {
    const file = '../../src/shared/data/strikeMissiles', { STRIKE_MISSILES } = await import(file) as { STRIKE_MISSILES: any[] };
    unique(STRIKE_MISSILES.map((m) => m.id));
    if (STRIKE_MISSILES.length < 60) err(`只有 ${STRIKE_MISSILES.length} 种，至少 60 种`);
    if (STRIKE_MISSILES.filter((m) => m.id.startsWith('yj')).length < 6) err('鹰击系列少于 6 种');
    for (const m of STRIKE_MISSILES) {
      const w = m.id; if (!/^[a-z0-9]+$/.test(w)) err(`${w}：id 只用小写字母和数字`);
      if (!m.name || !m.nameZh || !m.nation || !(m.year >= 1940 && m.year <= 2026)) err(`${w}：缺名字、国家或年份`);
      if (!m.launch?.length || !m.targets?.length || !m.carriers?.length) err(`${w}：缺发射平台、目标或载机载舰`);
      sourced(`${w}.rangeKm`, m.rangeKm, .5, 3000, false); sourced(`${w}.cruiseMach`, m.cruiseMach, .2, 12); sourced(`${w}.terminalMach`, m.terminalMach, .2, 15);
      sourced(`${w}.warheadKg`, m.warheadKg, 2, 1500); sourced(`${w}.massKg`, m.massKg, 8, 8000, false); sourced(`${w}.lengthM`, m.lengthM, .8, 12, false); sourced(`${w}.diameterM`, m.diameterM, .08, 1.2, false);
    }
    console.log(`${STRIKE_MISSILES.length} 种`);
  } else { console.log('用法：npx tsx scripts/radar/data-check.ts air | missiles | strike'); process.exit(2); }
  if (bad.length) { console.log(bad.slice(0, 60).join('\n')); console.log(`不通过：${bad.length} 处`); process.exit(1); }
  console.log('通过');
}
main().catch((e) => { console.log('读不到数据表：' + e.message.split('\n')[0]); process.exit(1); });
