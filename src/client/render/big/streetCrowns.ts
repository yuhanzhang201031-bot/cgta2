/**
 * Ornamental broadleaves for the large-map scenery batches only.
 * All geometry and paint are generated here. No model files or texture requests.
 * One local metre scale for both crowns, matching the existing 9.1 m reference.
 */
import * as T from 'three';

type V = T.Vector3;
type Band = 'mid' | 'close' | 'far';
type Branch = { base: V; bend: V; end: V; tufts: { tip: V; width: number; length: number }[] };
const tau = Math.PI * 2, golden = 2.39996323;
const vec = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const radial = (a: number, r: number, y = 0) => vec(r * Math.cos(a), y, r * Math.sin(a));
const up = vec(0, 1), tile = 320, margin = 12;
const span = 8.4, bottom = -.38, height = 10;
const mapleSlot = 1, willowSlot = 4, crownCentre = 6.24;

export function detailLimit(slot: number, limit: number) {
  const hanging = Math.floor(limit / 3);
  return slot === mapleSlot ? limit - hanging : slot === willowSlot ? hanging : limit;
}

// Reuse the visual rotation sample, spread over the full circle. Never advance placement RNG.
export function crownSlot(type: number, rotation: number) {
  return type === mapleSlot && Math.floor(rotation * 36) % 3 === 0 ? willowSlot : type;
}
export const isBroadleaf = (slot: number) => slot === mapleSlot || slot === willowSlot;

function noise(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function frame(willow: boolean) {
  const rand = noise(willow ? 916 : 143);
  const trunk = [vec(0, -.34), vec(.04, .49, .04), vec(-.12, 2.18, .08),
    vec(.21, 3.74, -.04), vec(.03, 5.48, -.11), vec(.28, 7.08, .12)];
  const branches: Branch[] = [];
  for (let i = 0; i < 11; i++) {
    const t = i / 10, a = i * golden + .21, radius = (willow ? 2.34 : 2.07) * Math.sqrt(1 - t);
    const base = trunk[2 + Math.floor(i / 4)];
    const end = radial(a, radius * (.85 + .19 * rand()), (willow ? 5.74 : 4.34) + (willow ? 2.3 : 3.17) * t);
    const bend = base.clone().lerp(end, .57).add(radial(a + 1.2, .31, willow ? .19 : -.18));
    const tufts = [];
    for (let j = 0; j < 5; j++) {
      const angle = a + j * golden;
      const tip = end.clone().add(radial(angle, .38 + rand() * .56, rand() * .72 - .14));
      const width = willow ? .93 + rand() * .51 : 1.43 + rand() * .6;
      const length = willow ? (1.5 + rand() * 2.83) * (1 - .48 * t) : 1.34 + rand() * .72;
      tufts.push({ tip, width, length });
    }
    branches.push({ base, bend, end, tufts });
  }
  return { trunk, branches };
}

function surface(size = tile) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  return c.getContext('2d')!;
}

/** Draw a forked shoot or a curtain of narrow leaves. The same brush paints the distant crown. */
function brush(willow: boolean, forest: number) {
  const g = surface(), rand = noise(willow ? 315 : 89);
  const hue = new T.Color(forest).lerp(new T.Color(willow ? 0x91a957 : 0x658637), .64);
  const greens = Array.from({ length: 30 }, (_, i) => hue.clone().multiplyScalar(.38 + i * .058).getStyle());
  g.scale(tile, tile);
  g.lineCap = 'round';
  for (let i = 0; i < (willow ? 14 : 17); i++) {
    const side = i % 2 ? 1 : -1, x = willow ? .12 + .76 * rand() : .5;
    const y = willow ? .06 + .23 * rand() : .88 - i * .038;
    const w = willow ? (rand() - .5) * .15 : side * (.2 + .21 * rand()) * (1 - i * .022);
    const h = willow ? .46 + rand() * .25 : -.1 - rand() * .13;
    g.strokeStyle = willow ? '#6d733d' : '#675339';
    g.lineWidth = willow ? .004 : .005;
    g.beginPath(); g.moveTo(.5, willow ? .09 : .97);
    g.quadraticCurveTo(x, willow ? .015 : y, x, y); g.lineTo(x + w, y + h); g.stroke();
    for (let j = 0; j < (willow ? 32 : 21); j++) {
      const f = rand(), u = x + w * f, v = y + h * f;
      const light = Math.floor(1 + 19 * rand() + 9 * (1 - v));
      g.fillStyle = greens[light];
      const r = .019 + rand() * .033;
      g.beginPath();
      if (willow) {
        g.ellipse(u, v, r * .27, r, (j % 2 ? 1 : -1) * (.16 + rand() * .54), 0, tau);
      } else {
        const a = rand() * tau;
        for (let k = 0; k < 10; k++) {
          const d = a + k * tau / 10, s = k % 2 ? r * .55 : r;
          g.lineTo(u + Math.cos(d) * s, v + Math.sin(d) * s);
        }
      }
      g.fill();
    }
  }
  return g.canvas;
}

function paintBark(g: CanvasRenderingContext2D) {
  const rand = noise(97);
  g.fillStyle = '#78604a'; g.fillRect(0, 0, tile, tile);
  for (let i = 0; i < 1800; i++) {
    const x = rand() * tile, y = rand() * (tile + 80) - 80;
    g.strokeStyle = i % 3 ? 'rgba(50,35,25,.28)' : 'rgba(224,201,151,.31)';
    g.lineWidth = .4 + rand() * 3.8;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + 4 * rand(), y + 14);
    g.lineTo(x - rand() * 5, y + 14 + rand() * 68); g.stroke();
  }
}

/** Side, end and plan projections, sorted once at construction. A top cutout keeps the
 * crossing planes from vanishing from above. No offscreen renderer or per-frame canvas. */
function projection(view: number, tree: ReturnType<typeof frame>, leaves: HTMLCanvasElement, willow: boolean) {
  const g = surface();
  g.scale(tile, tile);
  const point = (p: V) => [.5 + (view === 1 ? p.z : p.x) / span,
    view === 2 ? .5 + p.z / span : 1 - (p.y - bottom) / height] as const;
  const stroke = (points: V[], width: number) => {
    g.strokeStyle = '#644d39'; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = width / span;
    g.beginPath();
    for (const p of points) g.lineTo(...point(p));
    g.stroke();
  };
  if (view !== 2) {
    stroke(tree.trunk.slice(0, 3), .59);
    stroke(tree.trunk.slice(2), .34);
  }
  const groups = tree.branches.flatMap(({ base, bend, end, tufts }) => {
    stroke([base, bend, end], .145);
    for (const { tip } of tufts) stroke([end, tip], .079);
    return tufts;
  });
  const depth = (p: V) => view === 2 ? p.y : view === 1 ? -p.x : p.z;
  groups.sort((a, b) => depth(a.tip) - depth(b.tip));
  for (const { tip, width, length } of groups) {
    const [x, y] = point(tip);
    const w = width / span * (view === 2 ? .78 : 1), h = view === 2 ? w : length / height;
    g.save(); g.translate(x, y);
    if (view === 2) g.rotate(Math.atan2(tip.z, tip.x));
    const top = willow && view !== 2 ? -.13 : -.47;
    g.drawImage(leaves, -w * .51, top * h, w * 1.02, h);
    if (!willow) g.drawImage(leaves, -w * .43, (top - .05) * h, w * .94, h * 1.07);
    if (willow) {
      g.rotate(view === 2 ? 1.2 : (x - .5) * 1.9);
      g.drawImage(leaves, -w * .55, view === 2 ? -w * .52 : -w * .44, w, .87 * w);
    }
    g.restore();
  }
  // Ambient shade towards the base, with a soft highlight near the crown.
  const shade = g.createRadialGradient(.4, view === 2 ? .42 : .12, .06, .48, .31, .66);
  shade.addColorStop(0, 'rgba(250,250,202,.06)');
  shade.addColorStop(.39, 'rgba(21,39,10,.08)');
  shade.addColorStop(.78, 'rgba(21,39,10,.29)');
  shade.addColorStop(1, 'rgba(33,28,15,.12)');
  g.globalCompositeOperation = 'source-atop';
  g.fillStyle = shade;
  g.fillRect(0, 0, 1, 1);
  return g.canvas;
}

class Batch {
  private pos: number[] = [];
  private normals: number[] = [];
  private colors: number[] = [];
  private uv: number[] = [];
  private indices: number[] = [];

  private vertex(p: V, n: V, shade: number, slot: number, u: number, v: number) {
    const inset = (x: number) => (margin + (tile - 2 * margin) * x) / tile;
    this.pos.push(p.x, p.y, p.z);
    this.normals.push(n.x, n.y, n.z);
    this.colors.push(shade, shade, shade);
    this.uv.push((slot % 3 + inset(u)) / 3, 1 - (Math.floor(slot / 3) + inset(v)) / 3);
    return this.pos.length / 3 - 1;
  }

  wood(points: V[], radii: number[], sides: number) {
    let x = vec(1);
    for (let i = 0; i < points.length; i++) {
      const p = points[i], axis = points[Math.min(points.length - 1, i + 1)].clone()
        .sub(points[Math.max(0, i - 1)]).normalize();
      if (Math.abs(x.dot(axis)) > .999) x = Math.abs(axis.y) > .99 ? vec(1) : up;
      const z = x.clone().cross(axis).normalize();
      x = axis.clone().cross(z).normalize();
      for (let j = 0; j <= sides; j++) {
        const a = j * tau / sides;
        const n = x.clone().multiplyScalar(Math.cos(a)).addScaledVector(z, Math.sin(a));
        const q = p.clone().addScaledVector(n, radii[i] * (1 + .066 * Math.cos(a * 3)));
        const b = this.vertex(q, n, p.y < .1 ? .55 : 1, 8, j / sides, i % 2);
        const prev = b - sides - 1;
        if (i && j) this.indices.push(prev - 1, b - 1, b, prev - 1, b, prev);
      }
    }
  }

  card(p: V, x: V, y: V, slot: number, k: number, normal: V) {
    const start = this.pos.length / 3;
    for (const v of [0, 1]) for (const u of [0, 1]) {
      const q = p.clone().addScaledVector(x, u - .5).addScaledVector(y, .5 - v);
      const n = normal.clone().addScaledVector(x, (u - .5) * (slot < 6 ? .06 : .15)).addScaledVector(up, (1 - v) * .3).normalize();
      this.vertex(q, n, k * (slot < 6 ? (slot % 3 === 2 ? .75 : .89 - .52 * v) : 1.23 - v * .42), slot, u, v);
    }
    this.indices.push(start, start + 2, start + 1, start + 1, start + 2, start + 3);
  }

  finish(name: string) {
    const g = new T.BufferGeometry();
    g.name = name;
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normals, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.indices);
    g.computeBoundingSphere();
    return g;
  }
}

function buildTree(willow: boolean, forest: number, atlas: CanvasRenderingContext2D) {
  const tree = frame(willow), leaves = brush(willow, forest), rand = noise(523);
  const mid = new Batch(), close = new Batch(), far = new Batch();
  const tileId = willow ? 3 : 0, shoot = willow ? 7 : 6;
  const paint = (slot: number, src: HTMLCanvasElement) => atlas.drawImage(src,
    (slot % 3) * tile + margin, Math.floor(slot / 3) * tile + margin, tile - margin * 2, tile - margin * 2);
  paint(shoot, leaves);
  for (let i = 0; i < 3; i++) paint(tileId + i, projection(i, tree, leaves, willow));

  const centre = vec(0, bottom + height * .5);
  far.card(centre, vec(span), vec(0, height), tileId, 1, up);
  far.card(centre, vec(0, 0, span), vec(0, height), tileId + 1, 1, up);
  far.card(vec(0, crownCentre), vec(span), vec(0, 0, -span), tileId + 2, 1, up);

  // Close is an overlay in scenery.ts. Do not draw the trunk or the primary crown twice.
  mid.wood(tree.trunk, [.47, .35, .26, .21, .13, .047], 5);
  for (let i = 0; i < 6; i++) {
    const a = i * golden;
    close.wood([tree.trunk[1], radial(a, .45, .12), radial(a + .17, .96, -.09)], [.17, .13, .036], 4);
  }
  for (const { base, bend, end, tufts } of tree.branches) {
    if (base.y < 3) mid.wood([base, bend, end], [.14, .093, .036], 3);
    else mid.wood([base, end], [.1, .036], 3);
    for (const [i, { tip, width, length }] of tufts.entries()) {
      close.wood([end, tip], [.048, .019], 3);
      const a = Math.atan2(tip.z, tip.x);
      const k = .74 + (tip.y - 4) * .13 + rand() * .18;
      if (willow) {
        // Arch a fan over each hanging curtain, including its upper, sky-facing side.
        const crest = tip.clone().add(radial(a, -.08, -.012));
        const layer = i < 2 ? mid : close;
        layer.card(crest, radial(a + Math.PI / 2, width * 1.3), radial(a, -width * 1.12, .26), shoot, k, up);
      }
      for (let j = 0; j < 9; j++) {
        const phi = a + j * golden, detail = j >= 2;
        // Keep the complete detail overlay but budget eight middle-distance cards per branch.
        const core = j === 0 || (j === 1 && i < (willow ? 1 : 3));
        const w = width * (detail ? .54 : core ? (willow ? 1.34 : 1.1) : .87), h = length * (detail ? .73 : 1);
        const reach = detail ? width * (.18 + .21 * rand()) : .03;
        const p = tip.clone().add(radial(phi, reach, willow ? -.35 * h : (rand() - .46) * .49));
        const side = radial(phi + Math.PI / 2, w, (rand() - .5) * w * (willow ? .49 : .82));
        const axis = willow ? radial(phi, -(.06 + .16 * rand()) * h, h)
          : radial(phi, h * (.08 + rand() * .75), h * (.45 + rand() * .91)).setLength(h);
        const normal = radial(phi, .62, .84).normalize();
        (core ? mid : close).card(p, side, axis, shoot, k, normal);
      }
    }
  }
  const name = 'big/' + (willow ? 'pendulous' : 'spreading') + '/';
  return { mid: mid.finish(name + 'mid'), close: close.finish(name + 'close'), far: far.finish(name + 'far') };
}

/** Keep the large map's original 0..3 indices. Slot 4 here is exclusively a second broadleaf. */
export function streetCrowns(forest: number) {
  const atlas = surface(tile * 3), bark = surface();
  paintBark(bark);
  atlas.drawImage(bark.canvas, tile * 2, tile * 2);
  const maple = buildTree(false, forest, atlas), willow = buildTree(true, forest, atlas);
  const map = new T.CanvasTexture(atlas.canvas);
  map.name = 'big/street-crowns';
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  function bands(band: Band, original: T.BufferGeometry[]) {
    // The existing scenery batches used only the first four nursery entries.
    for (let i = 0; i < original.length; i++) {
      if (i === mapleSlot || i >= willowSlot) original[i].dispose();
    }
    return [original[0], maple[band], original[2], original[3], willow[band]];
  }
  return { map, bands };
}

/** Retain the original instance wind. Keep the plan cutout inside the crown at
 * shallow elevations and retire the upright cards when looking straight down. */
export function distantCrowns(source: T.MeshStandardMaterial) {
  const far = source.clone();
  far.customProgramCacheKey = () => 'big-street-crowns-far';
  far.onBeforeCompile = (shader, renderer) => {
    source.onBeforeCompile(shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `
      #ifdef USE_INSTANCING
        vec3 centre = vec3(0., ${crownCentre}, 0.);
        vec3 eye = cameraPosition - (modelMatrix * instanceMatrix * vec4(centre, 1.)).xyz;
        float elevation = isOrthographic ? abs(viewMatrix[1][2]) : abs(eye.y) / max(length(eye), .001);
        // Third column in each far atlas row holds the plan view.
        float size = uv.x > .66667 ? smoothstep(.24, .68, elevation)
                                  : 1. - smoothstep(.87, .995, elevation);
        transformed = mix(centre, transformed, size);
      #endif
      #include <project_vertex>`);
    // The cards use upward canopy normals on both sides, including mirrored views.
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', `
      #include <normal_fragment_begin>
      #ifdef DOUBLE_SIDED
        normal *= gl_FrontFacing ? 1. : -1.;
      #endif`);
  };
  return far;
}
