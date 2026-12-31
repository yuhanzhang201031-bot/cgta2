import * as T from 'three';

// A structural view of the render context keeps the extension independent of game data.
interface Bucket { add(material: T.Material, geometry: T.BufferGeometry): unknown }
export interface Exterior {
  def: { id: string; cls: string };
  L: number;
  dy(z: number): number;
  hb(z: number, y: number): number;
  camo: T.Material;
  p: Bucket;
  dp: Bucket;
}
export type Point = [number, number, number];
export type Surface = (u: number, v: number, relief: number) => Point;
export type Finish = {
  teak: number; frame: number; rim: number; glass: number;
  pitch: number; brow: number; banks: number[]; rivets: number;
};

// Hand-selected palettes and group centres in the *existing* art's local space.
// The two concept ships are deliberately distinct from the eight period skins.
const finishes = new Map<string, Finish>([
  ['iowa',      { teak: 0xe4edf4, frame: 0x919d9e, rim: 0xc4aa73, glass: 0x6098a5, pitch: 1.13, brow: .38, banks: [-.368, .292, .348], rivets: 21 }],
  ['yamato',    { teak: 0xe0cbb8, frame: 0x797f86, rim: 0xb58652, glass: 0x729994, pitch: 1.04, brow: .55, banks: [-.352, .272, .331], rivets: 18 }],
  ['bismarck',  { teak: 0xe6e7df, frame: 0xadb4b6, rim: 0xb1b9b9, glass: 0x638b9a, pitch: 1.21, brow: .48, banks: [-.329, .312, .368], rivets: 24 }],
  ['richelieu', { teak: 0xfbe4c8, frame: 0x899aa1, rim: 0xc5a06e, glass: 0x608d9e, pitch: 1.12, brow: .44, banks: [-.37, .27, .35], rivets: 20 }],
  ['kgv',       { teak: 0xe0dbc9, frame: 0x939f9d, rim: 0xa39673, glass: 0x648d94, pitch: 1.06, brow: .42, banks: [-.34, .285, .354], rivets: 18 }],
  ['sodak',     { teak: 0xd1d8db, frame: 0x808f99, rim: 0xb59467, glass: 0x628caa, pitch: 1.18, brow: .4, banks: [-.36, .289, .342], rivets: 18 }],
  ['vanguard',  { teak: 0xf5e6d5, frame: 0xa1aeaf, rim: 0xd8bd88, glass: 0x699da8, pitch: 1.14, brow: .51, banks: [-.356, .284, .347], rivets: 22 }],
  ['littorio',  { teak: 0xffe5c8, frame: 0xacb6b3, rim: 0xc59060, glass: 0x6ea4ac, pitch: 1.08, brow: .37, banks: [-.36, .26, .344], rivets: 20 }],
  ['montana',   { teak: 0xe1e3e6, frame: 0x8ca0ac, rim: 0xcca46f, glass: 0x528197, pitch: 1.28, brow: .57, banks: [-.33, .28, .342], rivets: 25 }],
  ['h39',       { teak: 0xcfd4d3, frame: 0x727f87, rim: 0xa2a8aa, glass: 0x688698, pitch: 1.19, brow: .47, banks: [-.39, .28, .33], rivets: 26 }]
]);

export const palette = (c: Exterior) => c.def.cls === 'battleship' ? finishes.get(c.def.id) : undefined;

// Face-local vertices keep the hard edge between sill and glass. Part.build then
// batches by existing material, so the number of portholes never drives draw calls.
export class Relief {
  private xyz: number[] = [];
  private rgb: number[] = [];
  private indices: number[] = [];
  private ink = new T.Color();

  private vertex(p: Point, color: number) {
    this.xyz.push(...p);
    const { r, g, b } = this.ink.setHex(color);
    this.rgb.push(r, g, b);
  }
  triangle(a: Point, b: Point, c: Point, color: number, highlight = color) {
    const k = this.xyz.length / 3;
    this.vertex(a, color); this.vertex(b, color); this.vertex(c, highlight);
    this.indices.push(k, k + 1, k + 2);
  }
  quad(a: Point, b: Point, c: Point, d: Point, color: number, upper = color) {
    const k = this.xyz.length / 3;
    this.vertex(a, color); this.vertex(b, color); this.vertex(c, upper); this.vertex(d, upper);
    this.indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  patch(at: Surface, l: number, b: number, r: number, t: number, relief: number, color: number, upper = color) {
    this.quad(at(l,b,relief), at(r,b,relief), at(r,t,relief), at(l,t,relief), color, upper);
  }
  ledge(at: Surface, l: number, r: number, y: number, inner: number, outer: number, color: number) {
    this.quad(at(l,y,outer), at(r,y,outer), at(r,y,inner), at(l,y,inner), color);
  }
  // Closed upstand against a surface. Back is embedded and deliberately open.
  slab(at: Surface, l: number, b: number, r: number, t: number, inner: number, outer: number,
       face: number, cap: number, edge: number) {
    this.patch(at, l,b,r,t, outer,face);
    this.ledge(at, l,r,t, inner,outer,cap);
    this.ledge(at, r,l,b, inner,outer,edge);
    this.quad(at(l,b,inner),at(l,b,outer),at(l,t,outer),at(l,t,inner),edge);
    this.quad(at(r,b,outer),at(r,b,inner),at(r,t,inner),at(r,t,outer),edge);
  }
  flush(part: Bucket, material: T.Material) {
    if (!this.indices.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(this.rgb, 3));
    geo.setIndex(this.indices);
    geo.computeVertexNormals();
    part.add(material, geo);
  }
}
