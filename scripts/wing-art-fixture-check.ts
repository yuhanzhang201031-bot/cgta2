/** Unarmed original trainer art fixture. No gameplay, real-aircraft data or damage simulator. */
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { writeFileSync } from 'node:fs';
import * as T from 'three';
import { localAircraft } from '../src/client/flightRoster';
import { createModel, disposeModel } from '../src/client/render/models';
import { OrthoStudy, type Pose } from '../src/client/render/ortho';
import { showDetachedWingFixture, wingArtGroup, type DetachedWingArt } from '../src/client/render/wingArtFixture';
import { VEHICLES } from '../src/shared/vehicles';

const { createCanvas } = createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis, { document: { documentElement: { dataset: {} }, createElement: () => createCanvas(1, 1) } });

const def = localAircraft.kestrel;
assert.ok(def && def.weapons.length === 0 && def.radar === 0 && !VEHICLES.kestrel);
const craft = createModel(def.id, 'factory', false, false), clone = createModel(def.id, 'factory', false, false);
const root = craft.root;
for (const m of [craft, clone]) {
  m.gear!.visible = false;
  m.flames.forEach(f => f.visible = false);
  assert.ok(m.lod[0] && m.lodFar[0]);
}
const find = (base: T.Object3D, side: 'left' | 'right') => base.getObjectByName(wingArtGroup(side))!;
for (const side of ['left', 'right'] as const) {
  const near = find(craft.lod[0], side), far = find(craft.lodFar[0], side);
  const m = near.children.filter(n => n instanceof T.Mesh) as T.Mesh[];
  assert.ok(m.some(n => n.castShadow), 'the shadow-casting wing shell is inside the near group');
  assert.ok(m.some(n => n.material instanceof T.MeshBasicMaterial), 'a navigation bulb belongs to this side');
  assert.ok(near.children.some(n => n.children.some(o => o.userData.role?.startsWith('cs:ail:'))), 'hinged surface is owned by the wing');
  assert.ok(near.children.some(n => n.children.some(o => (o as T.Mesh<T.BufferGeometry,T.Material>).material?.transparent)), 'insignia follows wing, not body');
  assert.equal(far.children.filter(n => (n as T.Mesh).isMesh).length, 1, 'far silhouette has its own wing');
}

const W = 430, H = 402, L = Number(root.userData.air.L);
const top: Pose = { az: -Math.PI / 2, elev: Math.PI / 2, frame: [.08, .92, .5], fast: true };
const gallery: Pose = { az: -.92, elev: .55, frame: [.07, .93, .52] };
const draw = (pose: Pose) => {
  const canvas = createCanvas(W, H);
  new OrthoStudy(root, L, true).draw(canvas, pose);
  return canvas;
};
const beforeObjects: [T.Object3D, boolean][] = [];
root.traverse(o => { if (!o.name.startsWith('study-wing-art:')) beforeObjects.push([o, o.visible]); });
const onOwnSide = (ctx: CanvasRenderingContext2D, side: 'left' | 'right') => {
  const rgba = ctx.getImageData(0, 0, W, H).data;
  const edge = side === 'left' ? Math.floor(W * (.5 - .84 * 3.15 / L)) : Math.ceil(W * (.5 + .84 * 3.15 / L));
  let count = 0;
  for (let y = 0; y < H; y++) for (let x = side === 'left' ? 0 : edge; x < (side === 'left' ? edge : W); x++) {
    if (rgba[(y * W + x) * 4 + 3]) count++;
  }
  return count;
};
const expected = { none: [true, true], left: [false, true], right: [true, false], both: [false, false] };
let checks = 0;
const pixels: Record<string, number[]> = {};
for (let i = 0; i < 2; i++) {
  craft.lod[0].visible = i === 0;
  craft.lodFar[0].visible = i === 1;
  const raw = draw(top);
  const base = raw.getContext('2d');
  for (const cue of ['none', 'left', 'right', 'both', undefined, 'wing' as DetachedWingArt] as const) {
    showDetachedWingFixture(root, cue);
    const [left, right] = expected[cue ?? 'none'] ?? expected.none;
    for (const there of [craft.lod[0], craft.lodFar[0]]) {
      assert.equal(find(there, 'left').visible, left);
      assert.equal(find(there, 'right').visible, right);
    }
    assert.equal(find(clone.lod[0], 'left').visible, true, 'models do not share visibility state');
    assert.equal(find(clone.lod[0], 'right').visible, true, 'models do not share visibility state');
    for (const [obj, visible] of beforeObjects) {
      if (obj !== craft.lod[0] && obj !== craft.lodFar[0]) assert.equal(obj.visible, visible, 'only marked wing groups change');
    }
    const after = draw(top).getContext('2d');
    const leftPx = onOwnSide(after, 'left'), rightPx = onOwnSide(after, 'right');
    assert.ok(left ? leftPx > 750 : leftPx === 0, `left ${cue} ${i} ${leftPx}`);
    assert.ok(right ? rightPx > 750 : rightPx === 0, `right ${cue} ${i} ${rightPx}`);
    pixels[`${i ? 'far' : 'near'}:${cue ?? 'missing'}`] = [leftPx, rightPx];
    if (left) assert.equal(leftPx, onOwnSide(base, 'left'));
    if (right) assert.equal(rightPx, onOwnSide(base, 'right'));
    if (left && right) assert.deepEqual(after.getImageData(0, 0, W, H).data, base.getImageData(0, 0, W, H).data, 'reset restores image');
    checks++;
  }
}

if (process.argv[2]) {
  const sheet = createCanvas(1828, 995), p = sheet.getContext('2d');
  p.fillStyle = '#111d29'; p.fillRect(0, 0, sheet.width, sheet.height);
  p.fillStyle = '#a0d9cb'; p.font = 'bold 17px sans-serif'; p.fillText('STEEL HORIZON  /  ART FIXTURE', 32, 34);
  p.fillStyle = '#edf7ff'; p.font = 'bold 36px sans-serif'; p.fillText('Kestrel T-1  ·  Independent wing visibility', 32, 79);
  craft.lod[0].visible = true; craft.lodFar[0].visible = false;
  for (const [k, cue] of (['none', 'left', 'right', 'both'] as const).entries()) {
    const x = 32 + k * 450, y = 108;
    const g = p.createLinearGradient(x, y, x + W * .5, y + H + 40);
    g.addColorStop(0, '#314858'); g.addColorStop(1, '#172636');
    p.fillStyle = g; p.fillRect(x, y, W, H + 34);
    showDetachedWingFixture(root, cue);
    p.fillStyle = '#d6e6f5'; p.font = 'bold 18px sans-serif';
    p.fillText(({none:'01   INTACT',left:'02   LEFT HIDDEN',right:'03   RIGHT HIDDEN',both:'04   BOTH HIDDEN'})[cue], x + 20, y + 29);
    p.drawImage(draw(top), x, y + 28);
    p.fillStyle = '#233747'; p.fillRect(x, 556, W, H - 8);
    p.drawImage(draw(gallery), x, 548);
  }
  p.fillStyle = '#98b0c0'; p.font = '16px sans-serif';
  p.fillText('Same mesh and camera framing · Explicit art cue only · No physics or live-state integration', 32, 978);
  writeFileSync(process.argv[2], sheet.toBuffer('image/jpeg', 92));
}
disposeModel(craft); disposeModel(clone);
console.log({ checks, pixels, models: 1, oneSidedAndReset: true });
