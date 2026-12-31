/**
 * Local artwork for the exhibition hulls. One lazy, shared, mipmapped sheet.
 * No files, network requests, fonts, external images or per-frame updates.
 */
import * as T from 'three';
import type { Brush } from '../../render/studioBrush';

export function paintSeed(s: number) {
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const size = 1024;
let stock: T.MeshStandardMaterial | undefined;
function sheet() {
  if (stock) return stock;
  if (typeof document === 'undefined') return;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d');
  if (!g) return;
  const r = paintSeed(52497);
  for (let tile = 0; tile < 8; tile++) {
    g.save();
    g.translate((tile % 2) * 512 + 8, (tile >> 1) * 256 + 8);
    g.beginPath(); g.rect(0, 0, 496, 240); g.clip();
    const pigment = (tone: string, alpha: number) => {
      g.strokeStyle = g.fillStyle = tone;
      g.globalAlpha = alpha;
    };
    const mark = (x: number, y: number, w: number, h: number, tilt: number) => {
      g.beginPath(); g.ellipse(x, y, w, h, tilt, 0, Math.PI * 2); g.fill();
    };
    if (tile < 6) {
      // An irregular tide line. Fine pale spatter sits above the darker stain.
      const bank = (x: number) => 199 - 14 * Math.sin(.021 * x + tile * 5)
        - 7 * Math.sin(.076 * x + tile) - 3 * Math.cos(.144 * x);
      const tint = tile % 3;
      const colors = ['#503e29', '#664e36', '#4a4030', '#a98b62', '#c3a674'];
      const haze = g.createLinearGradient(0, 100, 0, 240);
      haze.addColorStop(0, '#38251600');
      haze.addColorStop(.72, '#4b342457');
      haze.addColorStop(1, '#84613b9a');
      g.fillStyle = haze; g.fillRect(0, 100, 496, 140);
      for (let j = 0; j < 22; j++) {
        const x = 496 * r(), y = r() * 57, h = 25 + r() * 120;
        pigment('#30271c', .08 + .14 * r());
        mark(x, y + h * .3, 1 + 3 * r(), h, .06 * (r() - .5));
        pigment('#cfb795', .22);
        mark(x + 2, y + h * .48, .62, h * .4, 0);
      }
      for (let j = 0; j < 880; j++) {
        const x = 496 * r(), y = bank(x) + r() * 65 - 31 * r() ** 4;
        pigment(colors[(j + tint) % 5], .13 + r() * .49);
        mark(x, y, 1 + 13 * r() ** 3, 1 + r() * 5, r() * .7 - .35);
      }
      for (let j = 0; j < 1200; j++) {
        const x = 496 * r(), y = bank(x) - 134 * r() ** 3 + 47 * r();
        const d = .34 + 2.5 * r() ** 4;
        pigment(colors[(j + tint) % 5], .32 + .48 * r());
        mark(x, y, d, d * (1 + r()), .18 + .61 * r());
        if (j % 5 === 1) mark(x + 4, y - 2, d * .42, d * .6, .42);
      }
      for (let j = 0; j < 72; j++) {
        const x = 496 * r(), y = 23 + 185 * r(), dx = r() ** 3 * 68 + 4;
        const angle = (r() - .5) * .86;
        pigment('#2e2921', .46); mark(x, y, dx, .88, angle);
        pigment('#eddfbc', .37); mark(x, y + 1, dx * .92, .54, angle);
      }
    } else if (tile === 6) {
      // Two folded paper wings. Drawn here from straight strokes.
      pigment('#f3e7c6', .94);
      for (const side of [-1, 1]) {
        g.save(); g.translate(248, 120); g.scale(side, 1);
        for (const pts of [
          [6, 38, 75, -22, 217, -82, 186, -42, 54, 2],
          [16, 49, 67, 8, 175, -28, 142, 5, 60, 27],
          [18, 65, 61, 39, 124, 21, 101, 46],
        ]) {
          g.beginPath(); g.moveTo(pts[0], pts[1]);
          for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]);
          g.closePath(); g.fill();
        }
        g.restore();
      }
      pigment('#cf7d3b', .95); mark(248, 83, 24, 24, 0);
      g.globalCompositeOperation = 'destination-out';
      for (let i = 0; i < 1550; i++) {
        pigment('#000', .8 * r());
        mark(496 * r(), 240 * r(), .3 + 5 * r() ** 3, .4 + 1.3 * r(), -.36);
      }
    } else {
      // Subtle weave with intermittent chalky creases.
      for (let k = 0; k < 240; k += 3) {
        pigment('#151913', .24); g.fillRect(0, k, 496, 1);
        pigment('#f6edca', .11); g.fillRect(0, k + 1, 496, 1);
      }
      for (let k = 0; k < 496; k += 4) {
        pigment('#0e191b', .16 + .1 * r()); g.fillRect(k, 0, 1, 240);
      }
      for (let j = 0; j < 84; j++) {
        const x = 496 * r(), y = 240 * r(), a = .52 - r();
        pigment('#251d15', .24); mark(x, y, r() * 54, 1.7, a);
        pigment('#daccac', .26); mark(x, y + 2, r() * 31, .9, a);
      }
    }
    g.restore();
  }
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  stock = new T.MeshStandardMaterial({
    map, transparent: true, depthWrite: false, side: T.DoubleSide,
    roughness: .91, metalness: .018, alphaTest: .018,
  });
  stock.forceSinglePass = true;
  stock.name = 'E13 / waterline, weave and paper wings';
  return stock;
}

/** One batch under the existing close-detail node. UV gutters prevent tile bleed. */
export class Prints {
  private p: number[] = [];
  private uv: number[] = [];
  add(at: Brush, tile: number, cols = 1, rows = 1, mirror = false) {
    const corner = (i: number, j: number) => {
      const u = i / cols, v = j / rows;
      const point = at(u, v);
      this.p.push(point.x, point.y, point.z);
      this.uv.push(((tile % 2) * 512 + 8 + 496 * (mirror ? 1 - u : u)) / size,
        1 - ((tile >> 1) * 256 + 8 + 240 * (1 - v)) / size);
    };
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      corner(i, j); corner(i + 1, j); corner(i + 1, j + 1);
      corner(i + 1, j + 1); corner(i, j + 1); corner(i, j);
    }
  }
  attach(group: T.Group) {
    const mat = sheet();
    if (!mat || !this.p.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    geo.computeVertexNormals();
    geo.computeBoundingSphere();
    const mesh = new T.Mesh(geo, mat);
    mesh.name = 'E13 / surface print';
    mesh.receiveShadow = true;
    group.add(mesh);
  }
}
