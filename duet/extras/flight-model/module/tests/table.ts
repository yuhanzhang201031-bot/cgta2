import { readFileSync, writeFileSync } from 'node:fs';
import { AIRFRAMES } from '../src/airframes.ts';
const rows = JSON.parse(readFileSync('out/matrix.json', 'utf8'));
const LN: Record<string, string> = { full: '满油满弹', half: '半油半弹', clean: '半油空挂', light: '少油空挂' };
const CL: Record<string, string> = { tvc: '推力矢量', aero: '气动大迎角', hialpha: '大迎角操纵好', fcs: '飞控限迎角', heavy: '重型/无过失速', viff: '推力转向' };
const TV: Record<string, string> = { none: '无', '2d': '二维俯仰', canted: '外倾三维', swivel: '飞马四喷口' };
const y = (ok: boolean, a: number, extra = '') => (ok ? '能' : '不能') + `（${a}°${extra}）`;
const head = ['id', '机型', '载重', '类别', '推力矢量', '正常迎角上限°', '超机动迎角上限°', '进入超机动最高速度 km/h', '静推重比', '眼镜蛇', '钟形（尾冲）', '赫布斯特', 'Kulbit 筋斗', '落叶飘'];
const out = [head.join(',')];
for (const r of rows) {
  out.push([r.id, AIRFRAMES[r.id]?.name ?? r.id, LN[r.load], CL[r.cls], TV[r.tvc], r.aNormDeg, r.aPSTDeg, r.vPSTkmh, r.tw,
    y(r.cobra, r.cobraA), y(r.bell, r.bellA), y(r.herbst, r.herbstA, ` 转 ${r.herbstturn}°`), (r.kulbit ? '能' : '不能') + `（${(r.kulbitN || '').replace('pitched ', '转 ')}）`, (r.leaf ? '能' : '不能') + `（${r.leafN.replace('mean α', '平均迎角').replace('yaw reversals', '次偏航换向')}）`].map(v => String(v).includes(',') ? `"${v}"` : v).join(','));
}
writeFileSync(process.argv[2] ?? 'out/超机动能力表.csv', '\ufeff' + out.join('\n'));
const sum: Record<string, string[]> = {};
for (const m of ['cobra', 'bell', 'herbst', 'kulbit', 'leaf']) for (const L of ['full', 'half', 'clean', 'light']) sum[m + '/' + L] = rows.filter((r: any) => r.load === L && r[m]).map((r: any) => r.id);
console.log(JSON.stringify(sum, null, 0));
