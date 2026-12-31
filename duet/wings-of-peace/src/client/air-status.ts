// Presentation only: the snapshot reports both wings as one module and does not
// identify a wing side. The frame readout is global integrity, not a hit location.
const labels = {
  en: ['Aircraft condition', 'Wing pair', 'Controls', 'Engine', 'Overall', 'OK', 'Damaged', 'Offline', 'Unknown'],
  'zh-CN': ['飞机状态', '机翼整体', '操纵', '引擎', '整体', '正常', '受损', '失效', '未知'],
  ja: ['機体状態', '主翼全体', '操縦系', 'エンジン', '機体全体', '正常', '損傷', '停止', '不明'],
} as const;
const wingNote = {
  en: 'One shared wing status. It does not report whether a wing has detached or which side is affected.',
  'zh-CN': '左右机翼合并显示，无法判断哪一侧受损或是否脱落。',
  ja: '左右の主翼の総合状態です。どちら側の損傷か、翼が脱落したかは区別できません。',
} as const;
const state = (v: number | undefined) => v === undefined || !Number.isFinite(v) ? 'unknown' : v <= 0 ? 'off' : v < 1 ? 'hurt' : 'ok';

export function aircraftStatus(mods: Readonly<Record<string, number>> | undefined, hp: number, lang: keyof typeof labels) {
  const [title, wings, ctr, engine, integrity, ok, hurt, off, unknown] = labels[lang];
  // A partial snapshot is not confirmation that an absent module is healthy.
  const W = state(mods?.wing);
  const C = state(mods?.control);
  const E = state(mods?.engine);
  // Colour-independent status marks on the combined icon only. The snapshot
  // never says a particular wing is missing, even when the module is offline.
  const marks = W === 'hurt' || W === 'off'
    ? `<path fill="none" stroke-width="3.25" stroke-linecap="round" d="M14 44.5L21 37.5M48 44.5L41 37.5${W === 'off' ? 'M14 37.5L21 44.5M48 37.5L41 44.5' : ''}"/>`
    : '';
  const words = { ok, hurt, off, unknown };
  const row = (name: string, s: keyof typeof words) => `<li><span>${name}</span><b class="${s}">${words[s]}</b></li>`;
  const pct = Number.isFinite(hp) ? Math.round(Math.max(0, Math.min(1, hp)) * 100) + '%' : '—';
  return `<section class="air-condition" aria-label="${title}" aria-description="${wingNote[lang]}" title="${wingNote[lang]}"><svg aria-hidden="true" viewBox="0 0 62 70">
    <path class="${W}" d="M26 23 3 43 3 52 26 46ZM36 23 59 43 59 52 36 46Z"/>${marks}
    <path class="${C}" d="m26 47-12 12v5l14-3h6l14 3v-5L36 47Z"/>
    <path class="body" d="M31 3Q36 11 36 24v27H26V24Q26 11 31 3Z"/>
    <rect class="${E}" x="27" y="38" width="8" height="15" rx="2"/>
  </svg><ul>${row(wings,W)}${row(ctr,C)}${row(engine,E)}<li class="overall"><span>${integrity}</span><b>${pct}</b></li></ul></section>`;
}
