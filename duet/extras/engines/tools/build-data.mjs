// Writes the data tables (CSV, UTF-8 with BOM so Excel opens Chinese correctly).
// Usage: node tools/build-data.mjs <dataDir>
import fs from 'node:fs';
import { AIRCRAFT, ENGINE_CLASSES } from '../src/engineData.js';
import { performance, LOAD_PRESETS, gameParams, massOf, EXISTING_GAME_TW } from '../src/enginePerf.js';
import { feasibility } from '../src/supermaneuver.js';
import { exhaustState } from '../src/exhaust.js';

const dir = process.argv[2] || 'data';
fs.mkdirSync(dir, { recursive: true });
const q = v => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
const write = (f, rows) => fs.writeFileSync(`${dir}/${f}`, '\ufeff' + rows.map(r => r.map(q).join(',')).join('\n') + '\n');
const tvcText = t => ({ none: '无', '2d': `二维俯仰 ±${t.pitch}°`, canted: `单平面外倾 ${t.cant}°，±${t.pitch}°`, swivel: `四喷口转向 0–${t.pitch}°` })[t.type];
const mark = (a, f, v) => (a.est.includes(f) ? `${v}*` : v);

write('engines.csv', [
  ['序号', 'id', '机型', '发动机', '台数', '发动机类型', '单台军推kN', '单台加力kN', '总推力kN(最大)', '空重kg', '正常起飞kg', '最大起飞kg', '内油kg', '满弹估算kg', '过载上限g', '最大马赫', '推力矢量', '尾焰马赫环', '资料来源', '说明（带*的数字是估算）'],
  ...AIRCRAFT.map(a => [a.no, a.id, a.name, a.eng, a.n, ENGINE_CLASSES[a.cls].label, mark(a, 'dry', a.dry), a.ab ? mark(a, 'ab', a.ab) : '无加力',
    +((a.ab ?? a.dry) * a.n).toFixed(1), mark(a, 'empty', a.empty), mark(a, 'gross', a.gross), mark(a, 'mtow', a.mtow), mark(a, 'fuel', a.fuel), `${a.payload}*`, mark(a, 'g', a.g), mark(a, 'mach', a.mach),
    tvcText(a.tvc) + (a.est.some(e => e.startsWith('tvc')) && a.tvc.type !== 'none' ? '（角度/速度部分估算）' : ''),
    ENGINE_CLASSES[a.cls].diamonds ? '开加力时有' : '没有', a.src.join('；').replace(/W:/g, '英文维基百科 '), a.note]),
]);

const loads = Object.entries(LOAD_PRESETS);
const perfRows = [['id', '机型', '载重状态', '燃油%', '挂载%', '总重kg', '静推重比(加力)', '静推重比(军推)', '4km最大速度km/h(加力)', '4km最大速度km/h(军推)', '海平面最大速度km/h', '4km/0.8M稳定盘旋°/s', '稳定过载g', '允许过载g', '失速速度km/h', '游戏tw参数', '游戏现有tw']];
for (const a of AIRCRAFT) for (const [k, l] of loads) {
  const p = performance(a, l);
  perfRows.push([a.id, a.name, l.label, l.fuel * 100, l.stores * 100, p.mass, p.twAB, p.twMIL, p.vmax4, p.vmax4mil, p.vmax0, p.turnSus, p.nSus, p.gLimit, p.stall, k === 'half' ? gameParams(a).tw : '', k === 'half' ? EXISTING_GAME_TW[a.id] ?? '' : '']);
}
write('performance-by-load.csv', perfRows);

// Feasibility is read from the scripted sim runs (tools/sim-test.mjs must run first),
// so the table says what the model actually does, not what a class label promises.
const runs = fs.readFileSync('preview/supermaneuver/supermaneuver-runs.csv', 'utf8').replace(/^\ufeff/, '').trim().split('\n').slice(1).map(l => l.split(','));
const R = (id, lk, mv) => { const r = runs.find(x => x[0] === id && x[1] === lk && x[2] === mv); return r && { peak: +r[3], minV: +r[4], rot: +r[6], rec: r[7] === 'true' }; };
const fz = [['id', '机型', '超机动类别', '载重状态', '常规迎角上限°', '超机动迎角上限°', '推重比', '推力放开系数', '眼镜蛇(峰值迎角°)', '筋斗(Kulbit)', '落叶飘(峰值迎角°)', 'J 转(峰值迎角°)', '推力转向(VIFF)']];
const SMN = { tvc: '矢量超机动', aero: '气动大迎角', hialpha: '大迎角操纵好', fcs: '飞控限迎角', heavy: '重型/无过失速', viff: '推力转向' };
const LK = { full: 'full', half: 'half', halfClean: null, low: 'low' };
for (const a of AIRCRAFT) for (const [k, l] of loads) {
  if (!LK[k]) continue;
  const f = feasibility(a.id, l);
  const c = R(a.id, k, 'cobra'), ku = R(a.id, k, 'kulbit'), fl = R(a.id, k, 'fallingLeaf'), j = R(a.id, k, 'jturn');
  fz.push([a.id, a.name, SMN[a.sm], l.label, f.aNorm, f.aSM, f.tw, f.thrustGate,
    c.peak >= 70 && c.rec ? `能（${c.peak}）` : `做不出（${c.peak}）`,
    ku.rot >= 330 ? '能' : '—',
    fl.peak >= 40 ? `能（${fl.peak}）` : `—（${fl.peak}）`,
    j.peak >= 60 ? `能（${j.peak}）` : `—（${j.peak}）`,
    a.sm === 'viff' ? '能' : '—']);
}
write('supermaneuver-feasibility.csv', fz);

const ex = [['id', '机型', '状态', '高度m', '喷流马赫数', '马赫环个数', '马赫环间距(喷口半径倍数)', '火焰长度(喷口半径倍数)']];
for (const a of AIRCRAFT) for (const [tag, s, alt] of [['加力', { spool: 1, ab: 1 }, 0], ['军推', { spool: 1, ab: 0 }, 0], ['加力', { spool: 1, ab: 1 }, 10000]]) {
  const st = exhaustState(a.id, { ...s, alt, mach: .8 });
  ex.push([a.id, a.name, tag, alt, st.jetMach, st.diamonds.strength > .05 ? st.diamonds.count : 0, st.diamonds.strength > .05 ? st.diamonds.spacing.toFixed(2) : '', st.length.toFixed(1)]);
}
write('exhaust-shock-diamonds.csv', ex);
console.log('ok', AIRCRAFT.length);
