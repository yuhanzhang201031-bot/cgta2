// "Open source & credits": the list behind the main-menu corner button. Loaded on demand (only the button lives in
// the main bundle). Models come from licenses/OPEN-SOURCE-MODELS.json, the one machine-readable list that the
// instruments task keeps (also published as instruments-v2/开源模型清单.json); an empty list is fine. Licence texts
// are the files in licenses/.
import {getLang} from '../i18n';
import {gameName} from '../brand';
import {PHOTOS, RIGHTS} from '../render/photos';
import modelList from '../../../licenses/OPEN-SOURCE-MODELS.json';
import mitThree from '../../../licenses/three.txt?raw';
import mitWs from '../../../licenses/ws.txt?raw';
import ccBy4 from '../../../licenses/CC-BY-4.0.txt?raw';
import odbl from '../../../licenses/ODbL-1.0.txt?raw';
import ccBySa3De from '../../../licenses/CC-BY-SA-3.0-DE.txt?raw';
import oglUk1 from '../../../licenses/OGL-UK-1.0.txt?raw';
import gpl2 from '../../../licenses/GPL-2.0.txt?raw';
import mitMuster from '../../../licenses/Muster-MIT.txt?raw';
import mitAether from '../../../licenses/Aether-MIT.txt?raw';
import mitXb70 from '../../../licenses/XB70-MIT.txt?raw';
import cc0 from '../../../licenses/CC0-1.0.txt?raw';
import ccBySa4 from '../../../licenses/CC-BY-SA-4.0.txt?raw';
import oflBarlow from '../../../licenses/Barlow-OFL.txt?raw';
import oflSmiley from '../../../licenses/Smiley-OFL.txt?raw';
import gpl3 from '../../../licenses/GPL-3.0.txt?raw';

/** Public address of the game's complete source. Empty until one exists: the link is then not shown. */
export const SOURCE_URL = 'https://github.com/yuhanzhang201031-bot/cgta2/tree/claude/v181';

const L = (zh: string, en: string, ja: string) => getLang() === 'zh-CN' ? zh : getLang() === 'ja' ? ja : en;
const esc = (s: string) => String(s).replace(/[&<>"']/g, (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]!));

const TEXTS: Record<string, { name: string; text: string }> = {
  'MIT-three': { name: 'MIT License (three.js)', text: mitThree },
  'MIT-ws': { name: 'MIT License (ws)', text: mitWs },
  'MIT-Muster': { name: 'MIT License (Muster)', text: mitMuster }, 'MIT-Aether': { name: 'MIT License (Aether AX-1)', text: mitAether }, 'MIT-XB70': { name: 'MIT License (XB-70)', text: mitXb70 },
  'CC0-1.0': { name: 'CC0 1.0 Universal', text: cc0 }, 'CC-BY-SA-4.0': { name: 'Creative Commons BY-SA 4.0 International', text: ccBySa4 },
  'OFL-Barlow': { name: 'SIL Open Font License 1.1 (Barlow)', text: oflBarlow }, 'OFL-Smiley': { name: 'SIL Open Font License 1.1 (Smiley Sans)', text: oflSmiley },
  'CC-BY-4.0': { name: 'Creative Commons Attribution 4.0 International', text: ccBy4 },
  'ODbL-1.0': { name: 'Open Data Commons Open Database License 1.0', text: odbl },
  'CC-BY-SA-3.0-DE': { name: 'Creative Commons BY-SA 3.0 Deutschland', text: ccBySa3De },
  'OGL-UK-1.0': { name: 'Open Government Licence v1.0', text: oglUk1 },
  'GPL-2.0-only': { name: 'GNU General Public License v2.0', text: gpl2 }, 'GPL-2.0-or-later': { name: 'GNU General Public License v2.0 or later', text: gpl2 },
  'GPL-3.0': { name: 'GNU General Public License v3.0', text: gpl3 }, 'GPL-3.0-only': { name: 'GNU General Public License v3.0', text: gpl3 }, 'GPL-3.0-or-later': { name: 'GNU General Public License v3.0 or later', text: gpl3 },
  'GPL-2.0': { name: 'GNU General Public License v2.0', text: gpl2 },
};

export interface Credit { name: string; use: string; author: string; source?: string; license: string; licenseId?: string; note?: string }
interface Section { title: string; rows: Credit[]; empty?: string }

const PHOTO_LICENSE: Record<string, string | undefined> = { by: 'CC-BY-4.0', sa: 'CC-BY-SA-3.0-DE', ogl: 'OGL-UK-1.0' };

/** One entry of licenses/OPEN-SOURCE-MODELS.json (format 1), as the instruments task writes it. */
interface ModelItem { name: string; usedFor?: string[]; part?: string; authors?: string[]; group?: string; repo?: string; commit?: string; version?: string; license: string; modified?: boolean; changes?: string[] }
export function modelCredits(items: readonly ModelItem[] = (modelList as { items?: ModelItem[] }).items ?? []): Credit[] {
  return items.filter((m) => m && m.name).map((m) => ({
    name: m.name,
    use: [m.usedFor?.join(', '), m.part].filter(Boolean).join(' · '),
    author: [m.authors?.join(', '), m.group].filter(Boolean).join(' · '),
    source: m.repo, license: m.license, licenseId: m.license,
    note: [m.version ? 'v' + m.version : '', m.commit ? L('提交 ', 'commit ', 'コミット ') + m.commit.slice(0, 10) : '',
      m.modified ? L('已修改：', 'Modified: ', '改変あり：') + (m.changes ?? []).join('; ') : ''].filter(Boolean).join(' · '),
  }));
}

export function creditSections(): Section[] {
  const models = modelCredits();
  return [
    { title: L('开源模型', 'Open-source models', 'オープンソースのモデル'), rows: models,
      empty: L('目前游戏里还没有用到外部开源模型。', 'No outside open-source models are used in the game yet.', '現在、外部のオープンソースモデルは使っていません。') },
    { title: L('200 公里地图数据', '200 km map data', '200 km マップのデータ'), rows: [
      { name: L('地形高度、树林和房屋高度、航拍与卫星图', 'Terrain, canopy and building heights; aerial and satellite imagery', '地形・樹林・建物の高さ、航空写真と衛星画像'),
        use: L('海峡 200 公里地图', 'Strait 200 km map', '海峡 200 km マップ'), author: 'Toitū Te Whenua Land Information New Zealand (LINZ)',
        source: 'https://github.com/linz/elevation', license: 'CC BY 4.0', licenseId: 'CC-BY-4.0',
        note: 'Terrain and aerial imagery: Licensed by Toitū Te Whenua Land Information New Zealand for re-use under CC BY 4.0, adapted. Imagery: https://github.com/linz/imagery' },
      { name: L('房屋轮廓、道路、桥、水域、土地用途', 'Buildings, roads, bridges, water, land use', '建物・道路・橋・水域・土地利用'),
        use: L('海峡 200 公里地图', 'Strait 200 km map', '海峡 200 km マップ'), author: '© OpenStreetMap contributors, via Overture Maps Foundation',
        source: 'https://docs.overturemaps.org/attribution/', license: 'ODbL 1.0', licenseId: 'ODbL-1.0',
        note: L('地图里由 OpenStreetMap 改出的房屋和道路数据按 ODbL 1.0 提供。', 'The building and road data adapted from OpenStreetMap is available under ODbL 1.0.', 'OpenStreetMap から作った建物と道路のデータは ODbL 1.0 で提供されます。') },
      { name: L('部分房屋轮廓', 'Some building footprints', '一部の建物の形'), use: L('海峡 200 公里地图', 'Strait 200 km map', '海峡 200 km マップ'),
        author: 'Esri Community Maps contributors, via Overture Maps Foundation', source: 'https://docs.overturemaps.org/attribution/', license: 'CC BY 4.0', licenseId: 'CC-BY-4.0' },
      { name: L('离岸海底', 'Offshore sea floor', '沖合の海底'), use: L('海峡 200 公里地图', 'Strait 200 km map', '海峡 200 km マップ'),
        author: 'ETOPO1, U.S. National Oceanic and Atmospheric Administration (NOAA)', source: 'https://github.com/tilezen/joerd/blob/master/docs/attribution.md',
        license: L('公有领域（要求注明来源）', 'Public domain (credit requested)', 'パブリックドメイン（出典表示の依頼あり）') },
    ] },
    { title: L('程序库', 'Software libraries', 'ライブラリ'), rows: [
      { name: 'three.js', use: L('3D 画面', '3D rendering', '3D 描画'), author: 'three.js authors', source: 'https://github.com/mrdoob/three.js', license: 'MIT', licenseId: 'MIT-three' },
      { name: 'ws', use: L('联机服务器', 'Online game server', 'オンラインサーバー'), author: 'Einar Otto Stangvik and contributors', source: 'https://github.com/websockets/ws', license: 'MIT', licenseId: 'MIT-ws' },
    ] },
    { title: L('参考照片（舰船图鉴）', 'Reference photos (ship gallery)', '参考写真（艦船図鑑）'), rows: Object.values(PHOTOS).map((p) => ({
      name: p.title, use: L('舰船图鉴', 'Ship gallery', '艦船図鑑'), author: p.author, source: p.source,
      license: RIGHTS[p.license].label, licenseId: PHOTO_LICENSE[p.license] })) },
  ];
}

function licenceView(host: HTMLElement, id: string, back: () => void) {
  const t = TEXTS[id];
  host.innerHTML = `<div class="cr-head"><button class="cr-back">← ${esc(L('返回名单', 'Back to the list', '一覧に戻る'))}</button><b>${esc(t.name)}</b></div><pre class="cr-licence"></pre>`;
  host.querySelector('pre')!.textContent = t.text;
  host.querySelector<HTMLButtonElement>('.cr-back')!.onclick = back;
  host.scrollTop = 0;
}

function listView(host: HTMLElement, close: () => void) {
  const link = (url: string, label: string) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a>`;
  const row = (c: Credit) => `<li><b>${esc(c.name)}</b><span>${esc(c.use)} · ${esc(c.author)}</span>
    <span>${c.source ? link(c.source, L('出处', 'Source', '出典')) + ' · ' : ''}${c.licenseId && TEXTS[c.licenseId] ? `<button class="cr-lic" data-lic="${esc(c.licenseId)}">${esc(c.license)} · ${esc(L('许可证全文', 'full licence', '全文'))}</button>` : esc(c.license)}</span>
    ${c.note ? `<small>${esc(c.note)}</small>` : ''}</li>`;
  host.innerHTML = `<div class="cr-head"><b>${esc(L('开源与署名', 'Open source & credits', 'オープンソースとクレジット'))} · ${esc(gameName())}</b><button class="cr-close" aria-label="${esc(L('关闭', 'Close', '閉じる'))}">✕</button></div>
    ${SOURCE_URL ? `<p class="cr-source">${link(SOURCE_URL, L('游戏完整源码', 'Complete game source', 'ゲームの全ソース'))}</p>` : ''}
    <p class="cr-disclaimer">${esc(L('列出的机构和作者没有认可或赞助本游戏。', 'The listed organisations and authors do not endorse or sponsor the game.', '掲載した団体・作者は本ゲームを推奨・後援していません。'))}</p>
    ${creditSections().map((s) => `<section><h3>${esc(s.title)}</h3>${s.rows.length ? `<ul>${s.rows.map(row).join('')}</ul>` : `<p class="cr-empty">${esc(s.empty ?? '')}</p>`}</section>`).join('')}`;
  host.querySelector<HTMLButtonElement>('.cr-close')!.onclick = close;
  for (const b of host.querySelectorAll<HTMLButtonElement>('.cr-lic')) b.onclick = () => licenceView(host, b.dataset.lic!, () => listView(host, close));
}

/** Open the list over the current screen. Escape or ✕ closes it. */
export function openCredits(parent: HTMLElement = document.body) {
  document.querySelector('.cr-overlay')?.remove();
  const overlay = document.createElement('div'); overlay.className = 'cr-overlay'; overlay.setAttribute('role', 'dialog'); overlay.setAttribute('aria-modal', 'true');
  const panel = document.createElement('div'); panel.className = 'cr-panel'; overlay.appendChild(panel);
  const close = () => { overlay.remove(); document.removeEventListener('keydown', key); };
  const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', key);
  overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
  listView(panel, close);
  parent.appendChild(overlay);
  panel.querySelector<HTMLButtonElement>('.cr-close')?.focus();
  return close;
}
