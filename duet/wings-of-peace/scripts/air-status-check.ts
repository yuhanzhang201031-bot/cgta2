// CPU-only display contract. No live match, weapon interactions, or physics.
import assert from 'node:assert/strict';
import { Hud } from '../src/client/hud';
import { setLang } from '../src/client/i18n';
import { Ent } from '../src/shared/entity';
import { AIRCRAFT } from '../src/shared/vehicles';

Object.assign(globalThis, { document: { documentElement: { dataset: {} } } });
const names = { en: ['Wing pair', 'Damaged', 'Offline', 'Unknown'], 'zh-CN': ['机翼整体', '受损', '失效', '未知'], ja: ['主翼全体', '損傷', '停止', '不明'] } as const;
let frames = 0;
for (const def of AIRCRAFT) {
  // Read the initial module shape from the real jet record without creating
  // any game entities; no side or detached state is available in V44.
  const stub = { def, mods: {} as Record<string, number> };
  Ent.prototype.resetModules.call(stub as Ent);
  const good = Object.freeze(stub.mods);
  assert.deepEqual(good, { wing: 1, control: 1, engine: 1 }, def.id);
  const game = { me: {}, myDef: def, alive: true, kindKey: 'air', remotes: new Map() };
  const hud = Object.assign(Object.create(Hud.prototype), { game, status: { innerHTML: '' }, flight: { innerHTML: '' } });
  const draw = (mods: Readonly<Record<string, number>> | undefined, hp = 78): string => {
    game.me = Object.freeze({ ent: 1, mods: Object.freeze(mods), hp, mh: 100 });
    hud.updateStatus(); // the in-game HUD code, including its change cache
    frames++;
    return hud.status.innerHTML;
  };
  for (const lang of ['en', 'zh-CN', 'ja'] as const) {
    setLang(lang, false);
    const [wings, hurt, offline, unknown] = names[lang];
    const base = draw(good);
    assert.match(base, /aria-description="[^"]+"/);
    const mark = (html: string) => html.match(/<path fill="none"[^>]*d="([^"]+)"/)?.[1] ?? '';
    assert.ok(base.includes('<span>'+wings+'</span><b class="ok">'));
    assert.equal(mark(base), '');
    const damaged = draw({ ...good, wing: .5 });
    assert.ok(damaged.includes('<span>'+wings+'</span><b class="hurt">'+hurt+'</b>'));
    assert.equal(mark(damaged), 'M14 44.5L21 37.5M48 44.5L41 37.5');
    const out = draw({ ...good, wing: 0 });
    assert.ok(out.includes('<span>'+wings+'</span><b class="off">'+offline+'</b>'));
    assert.equal(mark(out), mark(damaged)+'M14 37.5L21 44.5M48 37.5L41 44.5');
    // An unrecognised one-sided hint must not invent a detached wing.
    assert.equal(draw({ ...good, wing: 0, leftWing: 0 }), out);
    assert.equal(draw({ ...good, wing: 0, rightWing: 0 }), out);
    const sparse = draw({ engine: 1, control: 1 });
    assert.ok(sparse.includes('<span>'+wings+'</span><b class="unknown">'+unknown+'</b>'));
    assert.equal(mark(sparse), '');
    assert.equal(draw({ engine: 1, control: 1, wing: NaN }), sparse);
    assert.equal(draw({ engine: 1, control: 1, leftWing: 0 }), sparse);
    assert.equal(draw({ engine: 1, control: 1, rightWing: 0 }), sparse);
    assert.equal((draw(undefined).match(/<b class="unknown">/g) ?? []).length, 3);
    assert.equal(mark(draw({ ...good, engine: 0, control: 0 }, 1)), '');
    assert.equal(draw(good), base); // reset and no stale cue
    game.alive = false;
    assert.equal(draw(good), '');
    game.alive = true;
    assert.equal(draw(good), base);
  }
}
console.log({ jets: AIRCRAFT.length, languages: 3, hudFrames: frames, sideInferred: false });
