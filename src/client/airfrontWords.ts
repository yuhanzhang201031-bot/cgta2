import { getLang, type Lang } from './i18n';
import { airArmy, FRONT_AIRFIELD_HITS, type AirFront } from '../shared/airfront';
import type { FrontOpts } from '../shared/kursk';

interface Words { title: string; brief: string; line: string; hint: string; armies: [string, string] }
const fronts: Record<Lang, Record<AirFront, Words>> = {
  'zh-CN': {
    britain: { title: '不列颠空战 · 1940', brief: '英德两军在海峡上空对打，八种当时的飞机任选。不用联网。', line: '本地对局 · 空战',
      hint: '德军轰炸机多，要护送它们过海，把英军机场炸掉。英军以战斗机为主，要拦住轰炸机、守住机场。击落敌机也会扣对方的胜利点，扣光就赢。', armies: ['英军', '德军'] },
    iwojima: { title: '硫磺岛空战 · 1945', brief: '美日两军争夺火山岛上空，八种当时的飞机任选。不用联网。', line: '本地对局 · 空战',
      hint: '两军在岛上各有一座机场，也各有轰炸机。炸掉对方机场，或者靠击落把对方的胜利点扣光，都能赢。', armies: ['美军', '日军'] },
  },
  en: {
    britain: { title: 'Battle of Britain · 1940', brief: 'Britain against Germany over the Channel, with eight aircraft of the time. No connection needed.', line: 'Local match · Air battle',
      hint: 'Germany has most of the bombers: escort them across and knock the British airfield out. Britain flies mostly fighters: stop the bombers and keep the airfield in action. Shooting aircraft down also drains the other side\'s victory points.', armies: ['Britain', 'Germany'] },
    iwojima: { title: 'Iwo Jima · 1945', brief: 'The United States against Japan over a volcanic island, with eight aircraft of the time. No connection needed.', line: 'Local match · Air battle',
      hint: 'Each side holds an airstrip on the island and flies its own bombers. Win by knocking out the other airfield, or by shooting down enough aircraft to drain their victory points.', armies: ['United States', 'Japan'] },
  },
  ja: {
    britain: { title: 'バトル・オブ・ブリテン・1940', brief: '海峡上空でイギリス軍とドイツ軍が対戦。当時の8機種から選べます。通信不要。', line: 'ローカル対戦・空戦',
      hint: 'ドイツ軍は爆撃機が多く、護衛して海峡を渡り飛行場を破壊します。イギリス軍は戦闘機が中心で、爆撃機を止めて飛行場を守ります。撃墜でも相手の勝利ポイントが減ります。', armies: ['イギリス軍', 'ドイツ軍'] },
    iwojima: { title: '硫黄島航空戦・1945', brief: '火山島の上空でアメリカ軍と日本軍が対戦。当時の8機種から選べます。通信不要。', line: 'ローカル対戦・空戦',
      hint: '両軍とも島に飛行場と爆撃機があります。敵飛行場を破壊するか、撃墜で相手の勝利ポイントをなくせば勝ちです。', armies: ['アメリカ軍', '日本軍'] },
  },
};
const common: Record<Lang, { army: string; deploy: string; raid: string; hold: string }> = {
  'zh-CN': { army: '军队', deploy: '下一步：选飞机', raid: '任务：轰炸敌方机场 {e}/{n}', hold: '我方机场被炸 {o}/{n}' },
  en: { army: 'Side', deploy: 'Next: choose an aircraft', raid: 'Mission: bomb the enemy airfield {e}/{n}', hold: 'our airfield hit {o}/{n}' },
  ja: { army: '軍', deploy: '次へ：機体を選ぶ', raid: '任務：敵飛行場を爆撃 {e}/{n}', hold: '味方飛行場の被弾 {o}/{n}' },
};
const guard: Record<Lang, string> = { 'zh-CN': '任务：拦截轰炸机，守住机场', en: 'Mission: stop the bombers and hold the airfield', ja: '任務：爆撃機を迎撃し飛行場を守る' };
export const airFrontWords = (f: AirFront) => ({ ...fronts[getLang()][f], ...common[getLang()] });

/** The mission line of the battle: which airfield counts for this team, and how often it has been hit. */
export function airFrontGoal(o: FrontOpts, team: number, hits: readonly number[]): string {
  const w = common[getLang()], fill = (s: string) => s.replace('{e}', String(hits[1 - team] ?? 0)).replace('{o}', String(hits[team] ?? 0)).replaceAll('{n}', String(FRONT_AIRFIELD_HITS));
  // over the Channel Britain is the side that holds on
  if (o.front === 'britain' && airArmy(o, team) === 0) return fill(guard[getLang()] + ' · ' + w.hold);
  return fill(w.raid + ' · ' + w.hold);
}
