import * as THREE from 'three';
import type { Building } from '../../shared/world';
import { SHOP_IDS as SHOPS, SHOP_LOTS, lotSeed, shopLots, shopRow } from '../../shared/metroShops';
import table from './metroModels/models.json';
import bakeryBin from './metroModels/bakery.bin?url'; import arcadeBin from './metroModels/arcade.bin?url'; import brickBin from './metroModels/brick.bin?url';
import bakery from './metroModels/bakery.webp'; import arcade from './metroModels/arcade.webp'; import brick from './metroModels/brick.webp';
import bakeryGlow from './metroModels/bakery-glow.webp'; import arcadeGlow from './metroModels/arcade-glow.webp'; import brickGlow from './metroModels/brick-glow.webp';
import sableBin from './metroModels/sable.bin?url'; import meridianBin from './metroModels/meridian.bin?url'; import libraryBin from './metroModels/library.bin?url';
import asterBin from './metroModels/aster.bin?url'; import harborBin from './metroModels/harbor.bin?url'; import loomBin from './metroModels/loom.bin?url'; import rillBin from './metroModels/rill.bin?url';
import sable from './metroModels/sable.webp'; import meridian from './metroModels/meridian.webp'; import library from './metroModels/library.webp';
import aster from './metroModels/aster.webp'; import harbor from './metroModels/harbor.webp'; import loom from './metroModels/loom.webp'; import rill from './metroModels/rill.webp';
import sableGlow from './metroModels/sable-glow.webp'; import meridianGlow from './metroModels/meridian-glow.webp'; import libraryGlow from './metroModels/library-glow.webp';
import asterGlow from './metroModels/aster-glow.webp'; import harborGlow from './metroModels/harbor-glow.webp'; import loomGlow from './metroModels/loom-glow.webp'; import rillGlow from './metroModels/rill-glow.webp';

/**
 * Modelled mid-rise blocks and shops of the city map (GPT models in gpt/ready, prepared by scripts/metro-bake: the full
 * model with its colours in the vertices for close views, and a stepped massing with a picture of the model for the
 * rest). Drawn as instances. A lot's box in the shared world (damage, online collisions) is not touched. Where the shops
 * stand comes from shared/metroShops.ts, which offline aircraft collisions use too.
 */
type Id = 'sable' | 'meridian' | 'library' | 'aster' | 'harbor' | 'loom' | 'rill' | 'bakery' | 'arcade' | 'brick';
/** Old-town streets: the three Bistro buildings at their real size. ?civicBistro=0 leaves them out. */
const OLD_TOWN = typeof location === 'undefined' || new URLSearchParams(location.search).get('civicBistro') !== '0';
interface Head { scale: number; size: number[]; meshes: { k: string; n: number; i: number; w: number; p: number; q: number; c: number; x: number }[] }
const T = table as unknown as Record<Id, { head: Head; far: { p: number[]; u: number[]; n: number[]; i: number[] } }>;
const FILES: Record<Id, [string, string, string]> = {
  sable: [sableBin, sable, sableGlow], meridian: [meridianBin, meridian, meridianGlow], library: [libraryBin, library, libraryGlow],
  aster: [asterBin, aster, asterGlow], harbor: [harborBin, harbor, harborGlow], loom: [loomBin, loom, loomGlow], rill: [rillBin, rill, rillGlow],
  bakery: [bakeryBin, bakery, bakeryGlow], arcade: [arcadeBin, arcade, arcadeGlow], brick: [brickBin, brick, brickGlow],
};
const NEAR: Record<Id, number> = { sable: 130, meridian: 170, library: 170, aster: 70, harbor: 70, loom: 70, rill: 70, bakery: 90, arcade: 90, brick: 80 };
/** Close models drawn at once, per design: the detailed ones have up to 44,000 triangles. */
const MOST: Record<Id, number> = { sable: 2, meridian: 4, library: 4, aster: 6, harbor: 6, loom: 6, rill: 6, bakery: 3, arcade: 3, brick: 4 };
const STEP = 8, M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);

interface Lot { b: Building; keep: number }
interface Item { lot: Lot; x: number; z: number; y: number; turn: number; sx: number; sy: number; sz: number; near: boolean; d: number }
interface Sheet { far?: THREE.InstancedMesh; near: THREE.InstancedMesh[]; list: Item[]; asked: boolean }

export class MetroBlocks {
  readonly group = new THREE.Group();
  readonly stats = { lots: 0, houses: 0 };
  private sheets = Object.fromEntries(Object.keys(FILES).map((k) => [k, { near: [], list: [], asked: false }])) as unknown as Record<Id, Sheet>;
  private lots = new Map<Building, Lot>(); private shops: Set<Building>;
  private at = new THREE.Vector3(1e9, 0, 0); private dirty = true; private gone = false;
  private textures: THREE.Texture[] = []; private mats: THREE.Material[] = []; private kinds?: Record<string, THREE.Material>;

  constructor(all: readonly Building[], private night: boolean, private close: boolean, private shadows: boolean, private few: boolean) {
    this.group.name = 'metro-blocks';
    // the houses nearest to the centre become shopping streets
    this.shops = new Set(shopLots(all, few ? 40 : SHOP_LOTS));
  }

  /** Take over a lot. False: the caller draws the building as before. */
  claim(b: Building) {
    const seed = lotSeed(b);
    if (b.type === 'apartment' && Math.min(b.w, b.d) >= 22) {
      const id: Id = b.h < 21 ? (seed % 5 < 3 ? 'library' : 'meridian') : b.h > 30 && seed % 5 < 3 ? 'sable' : 'meridian';
      // half of the low and middle blocks are old-town streets, by height: 14 m terrace, 19 m hotel, 24 m flats
      if (OLD_TOWN && b.h < 31 && (seed >> 3) % 2 === 0) this.ring(b, b.h < 17.5 ? 'brick' : b.h < 22 ? 'arcade' : 'bakery');
      else this.rows(b, id, seed);
    } else if (this.shops.has(b)) for (const p of shopRow(b)) this.put(p.id, b, p.x, p.z, p.turn, p.sx, p.sy, p.sz);
    else return false;
    return true;
  }
  private lot(b: Building) { let l = this.lots.get(b); if (!l) { l = { b, keep: 1 }; this.lots.set(b, l); this.stats.lots++; } return l; }
  private put(id: Id, b: Building, x: number, z: number, turn: number, sx: number, sy: number, sz: number) {
    const c = Math.cos(b.rot), s = Math.sin(b.rot);
    this.sheets[id].list.push({ lot: this.lot(b), x: b.x + x * c + z * s, z: b.z - x * s + z * c, y: b.y, turn: b.rot + turn, sx, sy, sz, near: false, d: 0 }); this.stats.houses++;
  }
  /** A block of equal houses; the outer rows face the streets. */
  private rows(b: Building, id: Id, seed: number) {
    const [w, h, d] = T[id].head.size, along = b.w >= b.d, L = along ? b.w : b.d, K = along ? b.d : b.w;
    const a = Math.max(1, Math.round(L / (w * 1.12))), c = id === 'sable' ? (K > d * 1.9 ? 2 : 1) : Math.max(1, Math.round(K / (d * 1.15)));
    const cw = L / a, cd = K / c, sx = Math.min(cw / w, 1.35), sz = id === 'sable' ? Math.min(1.25, cd / d) : Math.min(cd / d, 1.35);
    for (let i = 0; i < a; i++) for (let k = 0; k < c; k++) {
      const u = (i + .5) * cw - L / 2, back = k < c / 2 && c > 1;
      // tall slabs stand at the edges of the lot with a court between them
      const v = id === 'sable' && c === 2 ? (back ? -1 : 1) * (K / 2 - d * sz / 2) : (k + .5) * cd - K / 2;
      const sy = b.h / h * (1 - ((seed >> (i + k * 2)) % 3) * .05), turn = (back ? Math.PI : 0) + (along ? 0 : Math.PI / 2);
      if (along) this.put(id, b, u, v, turn, sx, sy, sz); else this.put(id, b, v, -u, turn, sx, sy, sz);
    }
  }

  /** A closed block: houses along all four sides, fronts to the street, a yard inside. */
  private ring(b: Building, id: Id) {
    const [w, h, d] = T[id].head.size, sy = b.h / h;
    const side = (len: number, off: number, turn: number, lengthwise: boolean) => {
      const n = Math.max(1, Math.round(len / w)), cw = len / n;
      for (let i = 0; i < n; i++) { const u = (i + .5) * cw - len / 2; this.put(id, b, lengthwise ? u : off, lengthwise ? off : u, turn, cw / w, sy, 1); }
    };
    side(b.w, b.d / 2 - d / 2, 0, true); side(b.w, d / 2 - b.d / 2, Math.PI, true);
    const gap = b.d - d * 2;
    if (gap > w * .6) { side(gap, b.w / 2 - d / 2, Math.PI / 2, false); side(gap, d / 2 - b.w / 2, -Math.PI / 2, false); }
  }

  /** The distant models, ready at once; the full ones are fetched when the camera first comes near. Call after the last claim. */
  build() {
    const tl = new THREE.TextureLoader();
    for (const id of Object.keys(FILES) as Id[]) {
      const s = this.sheets[id], f = T[id].far; if (!s.list.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(f.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(f.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(f.u, 2)); g.setIndex(f.i);
      const pic = (url: string) => { const t = tl.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; this.textures.push(t); return t; };
      const m = new THREE.MeshStandardMaterial({ name: 'metro/' + id, map: pic(FILES[id][1]), roughness: .78, ...(this.night ? { emissive: 0xffffff, emissiveMap: pic(FILES[id][2]), emissiveIntensity: 1.25 } : {}) });
      this.mats.push(m); s.far = this.instanced(g, m, s.list.length, id + '-far'); if ((SHOPS as Id[]).includes(id)) s.far.castShadow = false;
    }
  }
  private instanced(g: THREE.BufferGeometry, m: THREE.Material, n: number, name: string) {
    const o = new THREE.InstancedMesh(g, m, n); o.name = 'metro-' + name; o.count = 0; o.visible = false; o.frustumCulled = false; o.castShadow = this.shadows; o.receiveShadow = true;
    o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.group.add(o); return o;
  }
  private async fetchNear(id: Id) {
    const s = this.sheets[id]; s.asked = true;
    // By day the old-town buildings use their textured models close up; the baked ones serve at night and if these fail.
    if (!this.night && (id === 'bakery' || id === 'arcade' || id === 'brick')) {
      try {
        const { loadCivicSkin } = await import('./civicBistro/skins');
        if (this.gone) return;
        const skin = await loadCivicSkin(id, T[id].head.size, () => this.gone,
          (g, m, name) => this.instanced(g, m, MOST[id], name));
        if (skin) {
          s.near = skin;
          this.dirty = true;
          return;
        }
      } catch (error) {
        console.warn('Textured street building unavailable, using the baked one:', id, error);
      }
      if (this.gone) return;
    }
    try {
      const r = await fetch(FILES[id][0]); if (!r.ok) return; const buf = await r.arrayBuffer(); if (this.gone) return;
      this.kinds ??= {
        plain: new THREE.MeshStandardMaterial({ name: 'metro/plain', vertexColors: true, roughness: .82 }),
        glass: new THREE.MeshStandardMaterial({ name: 'metro/glass', vertexColors: true, roughness: .16, metalness: .45 }),
        lit: new THREE.MeshStandardMaterial({ name: 'metro/lit', vertexColors: true, roughness: .5, emissive: 0xffc27a, emissiveIntensity: this.night ? .9 : .06 }),
      };
      const { head } = T[id], k = head.scale;
      for (const m of head.meshes) {
        const g = new THREE.BufferGeometry(), p = new Int16Array(buf, m.p, m.n * 4), pos = new Float32Array(m.n * 3);
        for (let i = 0; i < m.n; i++) { pos[i * 3] = p[i * 4] * k; pos[i * 3 + 1] = p[i * 4 + 1] * k; pos[i * 3 + 2] = p[i * 4 + 2] * k; }
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        g.setAttribute('normal', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(buf, m.q, m.n * 4), 4), 3, 0, true));
        g.setAttribute('color', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint8Array(buf, m.c, m.n * 4), 4), 3, 0, true));
        g.setIndex(new THREE.BufferAttribute(m.w === 4 ? new Uint32Array(buf, m.x, m.i) : new Uint16Array(buf, m.x, m.i), 1));
        s.near.push(this.instanced(g, this.kinds[m.k]!, MOST[id], `${id}-near-${m.k}`));
      }
      this.dirty = true;
    } catch (e) { console.warn('city model did not load:', id, e); }
  }

  stand(b: Building, part: number) { const l = this.lots.get(b); if (l && l.keep !== part) { l.keep = part; this.dirty = true; } }

  update(cam: THREE.Vector3, range: number) {
    if (!this.dirty && this.at.distanceToSquared(cam) < STEP * STEP) return;
    this.dirty = false; this.at.copy(cam);
    for (const id of Object.keys(FILES) as Id[]) {
      const s = this.sheets[id]; if (!s.far) continue;
      const reach = NEAR[id], cands: Item[] = [];
      for (const t of s.list) { t.d = Math.hypot(cam.x - t.x, cam.z - t.z, Math.max(0, cam.y - t.y - t.lot.b.h)); if (this.close && t.lot.keep > 0 && t.d < reach * (t.near ? 1.2 : 1)) cands.push(t); t.near = false; }
      if (cands.length && !s.asked) void this.fetchNear(id);
      if (s.near.length) { cands.sort((a, b) => a.d - b.d); for (const t of cands.slice(0, MOST[id])) t.near = true; }
      const last = (SHOPS as Id[]).includes(id) ? Math.min(range, this.few ? 1500 : 4500) : this.few ? Math.min(range, 3600) : range; let near = 0, far = 0;
      for (const t of s.list) {
        if (t.lot.keep <= 0 || t.d > last + 60) continue;
        M.compose(P.set(t.x, t.y, t.z), Q.setFromAxisAngle(UP, t.turn), S.set(t.sx, t.sy * t.lot.keep, t.sz));
        if (t.near) { for (const m of s.near) m.setMatrixAt(near, M); near++; } else s.far.setMatrixAt(far++, M);
      }
      for (const m of s.near) { m.count = near; m.visible = near > 0; m.instanceMatrix.needsUpdate = true; }
      s.far.count = far; s.far.visible = far > 0; s.far.instanceMatrix.needsUpdate = true;
    }
  }

  dispose() {
    this.gone = true;
    for (const s of Object.values(this.sheets)) for (const m of [...s.near, ...(s.far ? [s.far] : [])]) { m.geometry.dispose(); m.dispose(); }
    for (const x of [...this.textures, ...this.mats, ...Object.values(this.kinds ?? {})]) x.dispose();
    this.group.clear();
  }
}
