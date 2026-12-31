// The briefing page of a period air battle: pick the army, difficulty, team size and length. ui.ts shows it.
import { airFrontMap, type AirFront } from '../shared/airfront';
import type { Difficulty, RoomOpts } from '../shared/protocol';
import { airFrontWords } from './airfrontWords';
import { t } from './i18n';

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pick = (id: string, label: string, items: string[], name: (v: string) => string, current: string) =>
  `<label class="field"><span>${esc(label)}</span><select id="${id}">${items.map((v) => `<option value="${v}" ${v === current ? 'selected' : ''}>${esc(name(v))}</option>`).join('')}</select></label>`;

export const airFrontCard = (id: string, f: AirFront) => { const w = airFrontWords(f); return `<button id="${id}" class="card"><b>${esc(w.title)}</b><span>${esc(w.brief)}</span></button>`; };
export function airFrontPage(f: AirFront): string {
  const w = airFrontWords(f);
  return `<h2>${esc(w.title)}</h2><p class="eyebrow">${esc(w.line)}</p><p>${esc(w.hint)}</p>
    <div class="form"><div class="grid2">
     ${pick('front-army', w.army, ['0', '1'], (v) => w.armies[Number(v) as 0 | 1], '0')}
     ${pick('front-diff', t('cr.diff'), ['easy', 'normal', 'hard', 'ace'], (v) => t('diff.' + v), 'normal')}
     ${pick('front-team', t('cr.team'), ['4', '6', '8', '10', '12'], (v) => t('cr.vs', { n: Number(v) }), '8')}
     ${pick('front-time', t('cr.time'), ['10', '15', '20'], (v) => t('cr.minutes', { n: Number(v) }), '15')}
    </div></div><div class="actions"><button id="front-back">${esc(t('ui.back'))}</button><button class="primary big" id="front-go">${esc(w.deploy)}</button></div>`;
}
/** Room options from the page's fields. */
export function airFrontRoom(f: AirFront, value: (id: string) => string): RoomOpts {
  const side = value('#front-army') === '1' ? 1 : 0;
  return { name: f === 'britain' ? 'Battle of Britain' : 'Iwo Jima 1945', map: airFrontMap(f, side), mode: 'air', objective: 'tdm', isPublic: false, maxPlayers: 1,
    teamSize: Number(value('#front-team')), timeLimit: Number(value('#front-time')) * 60, difficulty: value('#front-diff') as Difficulty, bots: true, front: f, frontSide: side };
}
