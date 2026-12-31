import * as T from 'three';
import { rememberMid } from '../../render/marinePack';
import { dockTrimMetal } from '../../render/boatyard';

// The host supplies a painted surface, not a simulation object. +Z is the bow.
// Keep the duck type small so the art can also be mounted on an inert test form.
interface Bucket { add(m: T.Material, g: T.BufferGeometry): unknown }
export interface Surface {
  def: { id: string };
  p: Bucket;
  dp: Bucket;
  camo: T.Material;
  L: number;
  B: number;
  dy(z: number): number;
  hb(z: number, y: number): number;
}

interface Style {
  edge: number;
  pane: number;
  frost: number;
  cuts: number;
  sweep: number;
  bevel: number;
}

// Art direction only. Accent lengths are fractions of the existing paintwork.
export const finishes = {
  burke:      { edge: 0xc97b4d, pane: 0x264554, frost: 0x92b9c5, cuts: 3, sweep: .17, bevel: .12 },
  type055:    { edge: 0x8ebac1, pane: 0x21445a, frost: 0xa8cedc, cuts: 2, sweep: .25, bevel: .08 },
  type45:     { edge: 0xdc9957, pane: 0x244256, frost: 0x9ebad9, cuts: 4, sweep: .11, bevel: .18 },
  atago:      { edge: 0x85b2ad, pane: 0x1d3f49, frost: 0x9ac3bc, cuts: 2, sweep: .16, bevel: .16 },
  kirov:      { edge: 0xc56d50, pane: 0x314659, frost: 0xb4c3ce, cuts: 4, sweep: .24, bevel: .09 },
  fremm:      { edge: 0x72adae, pane: 0x1d404a, frost: 0x9ed4d6, cuts: 3, sweep: .13, bevel: .17 },
  sh_tico:    { edge: 0xc68a58, pane: 0x294054, frost: 0x9bafbf, cuts: 4, sweep: .16, bevel: .11 },
  sh_sejong:  { edge: 0x8db2ca, pane: 0x203c51, frost: 0x9ec8da, cuts: 3, sweep: .22, bevel: .10 },
  sh_sachsen: { edge: 0xda874d, pane: 0x183644, frost: 0x92b7c0, cuts: 2, sweep: .12, bevel: .15 },
} satisfies Record<string, Style>;

export function styleFor(id: string): Style | undefined {
  if (Object.prototype.hasOwnProperty.call(finishes, id)) return finishes[id as keyof typeof finishes];
}

export type Point = [number, number, number];
const rgb = new Map<number, T.Color>();

/** Four independent corners per quad keep the light break at every painted fold.
 * Indexed inside a face. No textures, lights, scene listeners or per-frame work. */
export class Paint {
  private pos: number[] = [];
  private tint: number[] = [];
  private ix: number[] = [];

  private put(pt: Point, hex: number) {
    let color = rgb.get(hex);
    if (!color) {
      color = new T.Color(hex);
      rgb.set(hex, color);
    }
    this.pos.push(...pt);
    this.tint.push(color.r, color.g, color.b);
  }

  quad(a: Point, b: Point, c: Point, d: Point, low: number, high = low) {
    const k = this.pos.length / 3;
    this.put(a, low); this.put(b, low);
    this.put(c, high); this.put(d, high);
    this.ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }

  private geometry(): T.BufferGeometry {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.tint, 3));
    g.setIndex(this.ix);
    g.computeVertexNormals();
    return g;
  }

  add(to: Bucket, material = dockTrimMetal, mid?: Paint) {
    if (!this.ix.length) return;
    const g = this.geometry();
    if (mid) rememberMid(g, mid.ix.length ? mid.geometry() : null);
    to.add(material, g);
  }
}
