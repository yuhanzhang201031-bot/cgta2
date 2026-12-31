// 飞机部位脱落的画面：把机体模型按部位切开，掉下来的那块变成单独的残骸往下掉，断口补一层烧黑的面。
// 80 架飞机的外形写法各不相同，所以不靠“这块零件叫什么”，而是按 airpartsData 里的机翼、尾翼、发动机位置切三角形；
// 能动的零件（副翼、襟翼、平尾、喷口、可变翼）整个拿走。结果按几何体缓存，同一型号第二次切不花时间。
import * as THREE from 'three';
import { PART_GEO, type PartGeo } from '../../shared/airpartsData';
import { PARTS, PI, bit, type PartName } from '../../shared/airparts';
import type { VModel } from './models';

/** 一个凸体：每个面 [nx,ny,nz,d]，n·p+d≥0 的一侧在里面 */
type Vol = number[][];
const mir = (v: Vol): Vol => v.map(([x, y, z, d]) => [-x, y, z, d]);
interface Shape { bottom: number; top: number; /** 翼身交界处离中线多远 */ body: number }

/** 某个部位占的空间（机体坐标，米） */
export function volumesOf(g: PartGeo, part: PartName, sh: Shape): Vol[] {
  const w = g.w, side = /R$/.test(part) ? -1 : 1, wide = !(g.b & 1) && !(g.b & 8); // 飞翼：没有尾翼
  const xr = Math.max(sh.body, w[0] + .12, .95, wide ? w[1] * .3 : 0), span = w[1] - w[0], put = (v: Vol) => [side > 0 ? v : mir(v)];
  const line = (z0: number, z1: number) => { const s = (z1 - z0) / span; return [s, z0 - s * w[0]]; }; // z = s·x + b
  const ahead = (l: number[], m: number) => [-l[0], 0, 1, -l[1] + m], behind = (l: number[], m: number) => [l[0], 0, -1, l[1] + m];
  const le = line(w[2], w[3]), te = line(w[2] - w[4], w[3] - w[5]);
  const yLo = Math.min(w[6], w[7]) - .45, yHi = Math.max(w[6], w[7]) + .45, bw = Math.max(Math.min(1.7, Math.max(.95, w[0])), g.n > 1 && g.nz < -g.L * .36 ? g.nx + .85 : 0);
  switch (part) {
    case 'wingL': case 'wingR': return put([[1, 0, 0, -xr], ahead(te, .3), behind(le, g.b & 2 ? .35 : g.L > 26 ? 4.5 : 1.6)]);
    case 'ailL': case 'ailR': case 'flapL': case 'flapR': {
      const a = part[0] === 'a' ? g.a : g.f;
      if (!a) return [];
      const x0 = Math.max(w[0] + span * a[0], xr), x1 = w[0] + span * a[1], h = line(w[2] - w[4] * a[2], w[3] - w[5] * a[2]);
      return put([[1, 0, 0, -x0], [-1, 0, 0, x1], behind(h, 0), ahead(te, .25), [0, 1, 0, -yLo], [0, -1, 0, yHi]]);
    }
    case 'tail': {
      if (wide) return [];
      const cut = [0, 0, -1, g.t], s: Vol = [[1, 0, 0, -bw - .05], cut, behind(te, -.3)];
      return [s, mir(s), [[0, 1, 0, -sh.top], cut]];
    }
    case 'nose': return [[[0, 0, 1, -g.c[0] - .35]]];
    case 'engL': case 'engR': case 'tvc': {
      const z = part === 'tvc' ? g.nz + .5 : g.nz + Math.max(1.1, g.L * .075), mid = g.nz > -g.L * .36, hi = mid ? .15 : Math.min(sh.top, 1.1); // mid：喷口在机身中部，后面还有尾梁，尾梁要留下
      const v: Vol = [[0, 0, -1, z], [0, -1, 0, hi], [0, 1, 0, 2.2], [-1, 0, 0, g.nx + 1]];
      if (mid) v.push([0, 0, 1, 1.4 - g.nz]);
      if (part === 'tvc' || g.n < 2) return [[...v, [1, 0, 0, g.nx + 1]]];
      return put([...v, [1, 0, 0, 0]]);
    }
    case 'bay': { const zf = Math.min(g.c[1] + .3, g.L * .2), zr = Math.max(g.t, zf - g.L * .28); return [[[0, -1, 0, sh.bottom + .3], [0, 0, -1, zf], [0, 0, 1, -zr], [1, 0, 0, .8], [-1, 0, 0, .8]]]; }
    default: return [];
  }
}

const local = (v: Vol, m: THREE.Matrix4): Vol => { const e = m.elements; return v.map(([x, y, z, d]) => [x * e[0] + y * e[1] + z * e[2], x * e[4] + y * e[5] + z * e[6], x * e[8] + y * e[9] + z * e[10], x * e[12] + y * e[13] + z * e[14] + d]); };

interface Cut { keep: THREE.BufferGeometry | null; piece: THREE.BufferGeometry | null; edges: number[]; same: boolean }
const EPS = 1e-4;
/** 把几何体切成留下的和切掉的。edges 是断口的线段（根坐标），给断面封口用。 */
export function cutGeometry(src: THREE.BufferGeometry, vols: Vol[], toRoot: THREE.Matrix4, wantPiece: boolean): Cut {
  const names = Object.keys(src.attributes), pos = src.attributes.position, nV = pos.count;
  const idx = src.index, nI = idx ? idx.count : nV, at = (i: number) => (idx ? idx.getX(i) : i);
  // 每个顶点到每个面的距离
  const L = vols.map((v) => local(v, toRoot)), D = L.map((v) => v.map((p) => { const o = new Float32Array(nV); for (let i = 0; i < nV; i++) o[i] = p[0] * pos.getX(i) + p[1] * pos.getY(i) + p[2] * pos.getZ(i) + p[3]; return o; }));
  const extra: number[][] = []; // 新顶点：[a, b, t, …]，按三角形三个顶点的重心坐标存
  // 绝大多数三角形原样留下：先写进定长数组，切出来的零头另放
  const kept = new Uint32Array(nI); let nk = 0;
  const keepI: number[] = [], pieceI: number[] = [], edges: number[] = [];
  const _v = new THREE.Vector3();
  const add = (tri: number[], b: number[]) => { for (let k = 0; k < 3; k++) if (b[k] > 1 - 1e-7) return tri[k]; extra.push([tri[0], tri[1], tri[2], b[0], b[1], b[2]]); return nV + extra.length - 1; };
  const root = (tri: number[], b: number[]) => { _v.set(0, 0, 0); let x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { x += b[k] * pos.getX(tri[k]); y += b[k] * pos.getY(tri[k]); z += b[k] * pos.getZ(tri[k]); } _v.set(x, y, z).applyMatrix4(toRoot); return [_v.x, _v.y, _v.z]; };
  const fan = (out: number[], tri: number[], poly: number[][]) => { const id = poly.map((b) => add(tri, b)); for (let k = 1; k + 1 < id.length; k++) if (id[0] !== id[k] && id[k] !== id[k + 1] && id[0] !== id[k + 1]) out.push(id[0], id[k], id[k + 1]); };
  let same = true;
  for (let i = 0; i < nI; i += 3) {
    const t0 = at(i), t1 = at(i + 1), t2 = at(i + 2);
    let clear = true;
    for (let v = 0; v < D.length && clear; v++) { let miss = false; for (const d of D[v]) if (d[t0] < -EPS && d[t1] < -EPS && d[t2] < -EPS) { miss = true; break; } if (!miss) clear = false; }
    if (clear) { kept[nk++] = t0; kept[nk++] = t1; kept[nk++] = t2; continue; }
    const tri = [t0, t1, t2];
    let polys: number[][][] | null = null, gone = false;
    for (let v = 0; v < L.length; v++) {
      const dv = D[v]; let miss = false, all = true;
      for (const d of dv) { const a = d[tri[0]] >= -EPS, b = d[tri[1]] >= -EPS, c = d[tri[2]] >= -EPS; if (!a && !b && !c) { miss = true; break; } if (!(a && b && c)) all = false; }
      if (miss) continue;
      if (all) { gone = true; if (!polys) { if (wantPiece) pieceI.push(...tri); } else if (wantPiece) for (const p of polys) fan(pieceI, tri, p); polys = []; break; }
      const next: number[][][] = [];
      for (let poly of polys ?? [[[1, 0, 0], [0, 1, 0], [0, 0, 1]]]) {
        const start = poly, outs: number[][][] = [];
        for (const d of dv) {
          const f = (b: number[]) => b[0] * d[tri[0]] + b[1] * d[tri[1]] + b[2] * d[tri[2]], fs = poly.map(f), inn: number[][] = [], out: number[][] = [];
          for (let k = 0; k < poly.length; k++) {
            const q = (k + 1) % poly.length, A = fs[k], B = fs[q];
            (A >= -EPS ? inn : out).push(poly[k]); if (Math.abs(A) <= EPS) (A >= -EPS ? out : inn).push(poly[k]);
            if ((A > EPS && B < -EPS) || (A < -EPS && B > EPS)) { const t = A / (A - B), m = poly[k].map((x, j) => x + (poly[q][j] - x) * t); inn.push(m); out.push(m); }
          }
          if (out.length >= 3 && fs.some((x) => x < -EPS)) outs.push(out);
          poly = inn; if (poly.length < 3) break;
        }
        if (poly.length < 3) { next.push(start); continue; }
        next.push(...outs); gone = true;
        if (wantPiece) fan(pieceI, tri, poly);
        for (const d of dv) { const f = poly.map((b) => Math.abs(b[0] * d[tri[0]] + b[1] * d[tri[1]] + b[2] * d[tri[2]]) < 2 * EPS); for (let k = 0; k < poly.length; k++) { const q = (k + 1) % poly.length; if (f[k] && f[q] && !f.every(Boolean)) edges.push(...root(tri, poly[k]), ...root(tri, poly[q])); } }
      }
      polys = next;
    }
    if (!gone && !polys) keepI.push(...tri);
    else if (!gone) keepI.push(...tri);
    else { same = false; if (polys) for (const p of polys) fan(keepI, tri, p); }
  }
  if (same) return { keep: src, piece: null, edges, same };
  const nE = extra.length;
  const lerp = (a: THREE.BufferAttribute, o: Float32Array, k: number, e: number[], n: number) => { for (let c = 0; c < n; c++) o[k * n + c] = e[3] * a.getComponent(e[0], c) + e[4] * a.getComponent(e[1], c) + e[5] * a.getComponent(e[2], c); };
  let keep: THREE.BufferGeometry | null = null, piece: THREE.BufferGeometry | null = null;
  if (nk + keepI.length) {
    keep = new THREE.BufferGeometry();
    for (const n of names) {
      const a = src.attributes[n] as THREE.BufferAttribute, s = a.itemSize;
      if (!nE) { keep.setAttribute(n, a); continue; } // 没有新顶点就和原来共用，不占内存
      const o = new Float32Array((nV + nE) * s);
      if (a.array instanceof Float32Array && !(a as any).isInterleavedBufferAttribute) o.set(a.array.subarray(0, nV * s)); else for (let i = 0; i < nV; i++) for (let c = 0; c < s; c++) o[i * s + c] = a.getComponent(i, c);
      for (let k = 0; k < nE; k++) lerp(a, o, nV + k, extra[k], s);
      keep.setAttribute(n, new THREE.BufferAttribute(o, s));
    }
    const I = new Uint32Array(nk + keepI.length); I.set(kept.subarray(0, nk)); I.set(keepI, nk);
    keep.setIndex(new THREE.BufferAttribute(I, 1));
    if (!src.boundingSphere) src.computeBoundingSphere();
    keep.boundingSphere = src.boundingSphere!.clone();
  }
  if (wantPiece && pieceI.length) {
    piece = new THREE.BufferGeometry();
    const re = new Map<number, number>(), map: number[] = [], I = pieceI.map((v) => { let n = re.get(v); if (n === undefined) { n = map.length; re.set(v, n); map.push(v); } return n; });
    for (const n of names) {
      const a = src.attributes[n] as THREE.BufferAttribute, s = a.itemSize, o = new Float32Array(map.length * s);
      map.forEach((v, k) => { if (v < nV) for (let c = 0; c < s; c++) o[k * s + c] = a.getComponent(v, c); else lerp(a, o, k, extra[v - nV], s); });
      piece.setAttribute(n, new THREE.BufferAttribute(o, s));
    }
    piece.setIndex(I); piece.computeBoundingSphere();
  }
  return { keep, piece, edges, same };
}

// ------------------------------------------------------------------------------------------------ 断口
let capMat: THREE.MeshStandardMaterial | null = null;
const burnt = () => (capMat ??= Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, metalness: .15, side: THREE.DoubleSide, emissive: 0x2a0d02, emissiveIntensity: .5 }), { name: 'air:torn' }));
/** 断口的线段连成圈，每圈从中心铺成一个面 */
function capGeometry(edges: number[]): THREE.BufferGeometry | null {
  const n = edges.length / 6; if (!n) return null;
  const up: number[] = [], key = new Map<string, number>(), find = (a: number): number => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  const node = (o: number) => { const k = `${Math.round(edges[o] * 60)},${Math.round(edges[o + 1] * 60)},${Math.round(edges[o + 2] * 60)}`; let i = key.get(k); if (i === undefined) { i = up.length; up.push(i); key.set(k, i); } return i; };
  const E: number[] = []; for (let i = 0; i < n; i++) { const a = node(i * 6), b = node(i * 6 + 3); up[find(a)] = find(b); E.push(a); }
  const sum = new Map<number, number[]>();
  E.forEach((a, i) => { const r = find(a), s = sum.get(r) ?? [0, 0, 0, 0]; for (let c = 0; c < 3; c++) s[c] += (edges[i * 6 + c] + edges[i * 6 + 3 + c]) / 2; s[3]++; sum.set(r, s); });
  const P: number[] = [], C: number[] = [], N: number[] = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  E.forEach((r0, i) => {
    const s = sum.get(find(r0))!; if (s[3] < 3) return;
    a.set(s[0] / s[3], s[1] / s[3], s[2] / s[3]); b.fromArray(edges, i * 6); c.fromArray(edges, i * 6 + 3);
    P.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    const j = .5 + .5 * Math.abs(Math.sin(i * 12.9)); C.push(.012, .01, .01, .16 * j, .13 * j, .11 * j, .16 * j, .13 * j, .11 * j);
    const nn = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); if (nn.x + nn.y * .5 - nn.z < 0) nn.negate(); for (let k = 0; k < 3; k++) N.push(nn.x, nn.y, nn.z);
  });
  if (!P.length) return null;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
  return g;
}

// ------------------------------------------------------------------------------------------------ 模型
interface Item { mesh: THREE.Mesh; geo: THREE.BufferGeometry; toRoot: THREE.Matrix4; near: boolean; /** 整块拿走：属于哪些部位（位），0 表示按位置切 */ own: number; skip: boolean }
interface State { items: Item[]; g: PartGeo; sh: Shape; id: string; mask: number; nearMask: number; caps: THREE.Mesh[]; hid: Set<THREE.Mesh>; stores: THREE.Object3D | undefined }
const states = new WeakMap<VModel, State>();
const W = { L: bit('wingL'), R: bit('wingR') }, sideBit = (l: PartName, r: PartName, s: number) => bit(s > 0 ? l : r);

function csOwner(kind: string, side: number, g: PartGeo): number {
  const wing = side > 0 ? W.L : W.R;
  switch (kind) {
    case 'ail': return sideBit('ailL', 'ailR', side) | wing;
    case 'elevon': return sideBit('ailL', 'ailR', side) | wing;
    case 'flap': return (g.f ? sideBit('flapL', 'flapR', side) : sideBit('ailL', 'ailR', side)) | wing;
    case 'spoiler': return wing;
    case 'stab': case 'rud': case 'fin': return bit('tail');
    default: return 0;
  }
}
/** 看一遍模型：每个网格在根坐标里的位置、属于哪个部位 */
function scan(m: VModel, id: string): State | null {
  const g = PART_GEO[id]; if (!g) return null;
  const root = m.root; root.updateMatrixWorld(true);
  const inv = root.matrixWorld.clone().invert(), items: Item[] = [], box = new THREE.Box3(), c = new THREE.Vector3();
  const low = new Float32Array(10).fill(9), deck: number[] = [], zf = Math.min(g.c[1] + .3, g.L * .2), zr = Math.max(g.t, zf - g.L * .28); const hi = new Float32Array(60).fill(-9), lo = new Float32Array(60).fill(9), zq = g.w[2] - g.w[4] * .55; const v = new THREE.Vector3(), n = new THREE.Vector3();
  const walk = (o: THREE.Object3D, near: boolean, own: number, skip: boolean, whole: boolean) => {
    const role = (o.userData.role as string | undefined) ?? '', [k, a, b] = role.split(':');
    if (k === 'lodfar') near = false;
    if (k === 'stores' || o === m.stores) return; // 挂弹由服务器按剩余件数显示，这里不切
    if (k === 'flame' || k === 'haze') skip = true;
    if (k === 'canopy' || k === 'canopyHinge' || k === 'fixedCanopy' || k === 'cockpit' || k === 'pilotHead') { own = bit('cockpit'); whole = true; }
    if (k === 'cs') { own = csOwner(a, +b, g); whole = true; }
    if (k === 'swing') { own = +a > 0 ? W.L : W.R; whole = true; }
    if (k === 'gleg' || k === 'gdoor' || k === 'noz' || k === 'fan' || k === 'ramp') whole = true;
    const mesh = o as THREE.Mesh;
    if (mesh.isMesh && !skip) {
      const toRoot = new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld), geo = mesh.geometry;
      if (!geo.boundingBox) geo.computeBoundingBox();
      box.copy(geo.boundingBox!).applyMatrix4(toRoot); box.getCenter(c);
      let mine = own;
      if (own && elevon(o) && g.f && g.a && (Math.abs(c.x) - g.w[0]) / (g.w[1] - g.w[0]) < (g.f[1] + g.a[0]) / 2) mine = sideBit('flapL', 'flapR', c.x) | (c.x > 0 ? W.L : W.R); // 三角翼：里面那段升降副翼当襟翼算
      if (whole && !mine) {
        if (k === 'noz' || role === '' && isNoz(o)) { const s = c.x; mine = (g.n > 1 ? sideBit('engL', 'engR', s) : bit('engL')) | bit('tvc'); }
        else mine = k === 'fan' ? -2 : -1; // 按中心点落在哪个部位里决定；螺旋桨和风扇在机翼前面，机翼断了要跟着走
      } else if (!whole && (mesh as any).isInstancedMesh || Array.isArray(mesh.material)) mine = -1;
      items.push({ mesh, geo, toRoot, near, own: mine, skip: false });
      if (near && !whole && geo.attributes.position) {
        const p = geo.attributes.position, nn = geo.attributes.normal, rot = new THREE.Matrix3().getNormalMatrix(toRoot);
        for (let i = 0; i < p.count; i += 2) {
          v.fromBufferAttribute(p, i).applyMatrix4(toRoot);
          // 机腹：弹舱那一段每一小截的最低点，取中间值，免得被天线、尾钩带偏
          if (Math.abs(v.x) < .5 && v.z < zf && v.z > zr) { const b = Math.min(9, Math.floor(((v.z - zr) / (zf - zr)) * 10)); low[b] = Math.min(low[b], v.y); }
          // 机尾上甲板：只看朝上的面，垂尾的面是朝侧面的
          if (nn && v.z < g.t + 1 && Math.abs(v.x) < Math.max(1, g.w[0]) + .3 && n.fromBufferAttribute(nn, i).applyMatrix3(rot).normalize().y > .75) deck.push(v.y);
          const q = Math.floor(Math.abs(v.x) * 5); if (q < 60 && Math.abs(v.z - zq) < Math.max(1.2, g.w[4] * .3)) { hi[q] = Math.max(hi[q], v.y); lo[q] = Math.min(lo[q], v.y); }
        }
      }
    }
    for (const ch of o.children) walk(ch, near, own, skip, whole);
  };
  walk(root, true, 0, false, false);
  deck.sort((a, b) => a - b); const top = deck.length ? deck[Math.floor(deck.length * .97)] : .8;
  // 从中线往外找：机体厚度降到只剩机翼那么薄的地方，就是切口
  const thick = Math.max(.42, Math.min(.8, (Math.max(hi[0], hi[1]) - Math.min(lo[0], lo[1])) * .32)), x0 = Math.floor((g.w[0] + .12) * 5), x9 = (g.w[0] + (g.w[1] - g.w[0]) * .3) * 5;
  let bq = x0; while (bq < x9 && bq < 58 && (hi[bq] < -8 || hi[bq] - lo[bq] > thick)) bq++;
  return { items, g, sh: { body: Math.min(bq, x9) / 5, bottom: [...low].filter((x) => x < 9).sort((a, b) => a - b)[Math.floor(low.filter((x) => x < 9).length / 2)] ?? -.8, top: Math.min(Math.max(1.8, g.L * .09), Math.max(.3, top + .05)) }, id, mask: 0, nearMask: 0, caps: [], hid: new Set(), stores: m.stores };
}
const elevon = (o: THREE.Object3D | null): boolean => !!o && (((o.userData.role as string | undefined) ?? '').startsWith('cs:elevon') || elevon(o.parent));
const isNoz = (o: THREE.Object3D | null): boolean => !!o && (((o.userData.role as string | undefined) ?? '').startsWith('noz') || isNoz(o.parent));
const stateOf = (m: VModel, id: string) => { let s = states.get(m); if (!s) { const n = scan(m, id); if (!n) return null; states.set(m, (s = n)); } return s; };

const cache = new Map<string, Cut>(), CACHE_MAX = 260;
function cached(it: Item, id: string, key: string, vols: Vol[], piece: boolean): Cut {
  const k = `${it.geo.uuid}|${id}|${key}|${piece ? 1 : 0}|${it.toRoot.elements[12].toFixed(2)},${it.toRoot.elements[13].toFixed(2)},${it.toRoot.elements[14].toFixed(2)}`;
  let c = cache.get(k);
  if (c) { cache.delete(k); cache.set(k, c); return c; }
  c = cutGeometry(it.geo, vols, it.toRoot, piece);
  cache.set(k, c);
  if (cache.size > CACHE_MAX) { const [ok, oc] = cache.entries().next().value!; cache.delete(ok); if (oc.keep && !oc.same) oc.keep.dispose(); oc.piece?.dispose(); }
  return c;
}
/** 包围盒碰不到就不用切 */
function touches(it: Item, vols: Vol[]): boolean {
  const b = new THREE.Box3().copy(it.geo.boundingBox!).applyMatrix4(it.toRoot);
  return vols.some((v) => v.every(([x, y, z, d]) => x * (x > 0 ? b.max.x : b.min.x) + y * (y > 0 ? b.max.y : b.min.y) + z * (z > 0 ? b.max.z : b.min.z) + d >= 0));
}
const inside = (it: Item, vols: Vol[]) => {
  if (it.own === -2) vols = vols.map((v) => v.filter((_, i) => !(v.length === 3 && i === 2)));
   const c = new THREE.Box3().copy(it.geo.boundingBox!).applyMatrix4(it.toRoot).getCenter(new THREE.Vector3()); return vols.some((v) => v.every(([x, y, z, d]) => x * c.x + y * c.y + z * c.z + d >= 0)); };
const volsFor = (s: State, mask: number) => PARTS.flatMap((p, i) => (mask & (1 << i) ? volumesOf(s.g, p, s.sh) : []));

function restore(s: State, near: boolean) {
  for (const it of s.items) if (it.near === near) { it.mesh.geometry = it.geo; if (s.hid.has(it.mesh)) { it.mesh.visible = true; s.hid.delete(it.mesh); } }
  s.caps = s.caps.filter((c) => { if (c.userData.near !== near) return true; c.removeFromParent(); c.geometry.dispose(); return false; });
}
function apply(m: VModel, s: State, mask: number, near: boolean) {
  restore(s, near);
  if (!mask) return;
  const vols = volsFor(s, mask), edges: number[] = []; let host: THREE.Object3D = m.root;
  for (const it of s.items) {
    if (it.near !== near) continue;
    let gone = it.own > 0 && !!(it.own & mask);
    if (it.own < 0) gone = inside(it, vols);
    if (!gone && it.own === 0 && touches(it, vols)) {
      const c = cached(it, s.id, String(mask), vols, false);
      edges.push(...c.edges);
      if (c.keep) it.mesh.geometry = c.keep; else gone = true;
    }
    if (gone && it.mesh.visible) { it.mesh.visible = false; s.hid.add(it.mesh); }
    let p: THREE.Object3D | null = it.mesh; while (p && p.userData.role !== (near ? 'lod' : 'lodfar')) p = p.parent; if (p) host = p;
  }
  const cg = capGeometry(edges);
  if (cg) { const cap = new THREE.Mesh(cg, burnt()); cap.userData.near = near; cap.name = 'torn'; host.add(cap); s.caps.push(cap); }
}
/** 每帧调用：掉了哪些部位有变化才动手。近景远景分开切，看不见的那套先不切。id 是外形的编号。 */
export function syncBreak(m: VModel, id: string, mask: number) {
  if (!mask && !states.has(m)) return;
  const s = stateOf(m, id); if (!s) return;
  if (!mask && s.mask) m.stores?.children.forEach((c) => (c.visible = true));
  if (mask !== s.mask) { apply(m, s, mask, false); s.mask = mask; }
  if (mask !== s.nearMask && (!m.lod.length || m.lod[0].visible)) { apply(m, s, mask, true); s.nearMask = mask; }
  if (mask & (W.L | W.R)) moveStores(m, mask);
  // 停了的发动机没有火焰（动画每帧会把它点亮，所以每帧都要关）
  if (mask & (bit('engL') | bit('engR'))) m.flames.forEach((f, i) => { const x = f.position.x, off = s.g.n < 2 ? mask & bit('engL') : mask & (x > 0 ? bit('engL') : bit('engR')); if (off) { f.visible = false; const e = m.eng?.items[i]; if (e) e.mesh.visible = false; if (m.hazes[i]) m.hazes[i].visible = false; } });
}

/** 机翼断了，那一侧的挂弹也没了；剩下的几枚都画在还在的那一侧和机身下面 */
function moveStores(m: VModel, mask: number) {
  const lists = m.stores?.userData.lists as THREE.Object3D[][] | undefined; if (!lists) return;
  for (const l of lists) {
    let n = l.filter((o) => o.visible).length;
    for (const o of l) { const x = o.parent?.position.x ?? 0, off = Math.abs(x) > .9 && !!(mask & (x > 0 ? W.L : W.R)); o.visible = !off && n-- > 0; }
  }
  for (const st of m.stores!.children) { const x = st.position.x, off = Math.abs(x) > .9 && !!(mask & (x > 0 ? W.L : W.R)); st.visible = !off; }
}
/** 掉下来的那一块，自带断口。had 是之前已经掉了的部位。near 用精细模型还是远景模型。原点移到这块的中心，返回它在机体里的位置。 */
export function pieceOf(m: VModel, id: string, part: PartName | 'body', had: number, near: boolean): { o: THREE.Group; at: THREE.Vector3; size: number } | null {
  const s = stateOf(m, id); if (!s) return null;
  if (near && !s.items.some((i) => i.near)) near = false; if (!near && !s.items.some((i) => !i.near)) near = true;
  const o = new THREE.Group(), edges: number[] = [], body = part === 'body', mask = body ? had : bit(part);
  const vols = volsFor(s, mask), before = body ? [] : volsFor(s, had & ~mask);
  const put = (geo: THREE.BufferGeometry, it: Item) => { const q = new THREE.Mesh(geo, it.mesh.material); q.matrixAutoUpdate = false; q.matrix.copy(it.toRoot); o.add(q); };
  for (const it of s.items) {
    if (it.near !== near) continue;
    if (it.own > 0) { const lostNow = !!(it.own & mask), lostBefore = !body && !!(it.own & had & ~mask); if (body ? !lostNow : lostNow && !lostBefore) put(it.geo, it); continue; }
    if (it.own < 0) { if (body ? !inside(it, vols) : inside(it, vols) && !inside(it, before)) put(it.geo, it); continue; }
    if (!touches(it, vols)) { if (body) put(it.geo, it); continue; }
    const c = cached(it, s.id, String(mask), vols, !body);
    edges.push(...c.edges);
    let g = body ? c.keep : c.piece; if (!g) continue;
    if (before.length) { const r = cutGeometry(g, before, it.toRoot, false); g = r.keep; if (!g) continue; }
    put(g, it);
  }
  if (!o.children.length) return null;
  const cg = capGeometry(edges); if (cg) { const cap = new THREE.Mesh(cg, burnt()); cap.userData.own = true; o.add(cap); }
  const box = new THREE.Box3(), t = new THREE.Box3();
  for (const c of o.children as THREE.Mesh[]) { if (!c.geometry.boundingBox) c.geometry.computeBoundingBox(); box.union(t.copy(c.geometry.boundingBox!).applyMatrix4(c.matrix)); }
  const at = box.getCenter(new THREE.Vector3()), mv = new THREE.Matrix4().makeTranslation(-at.x, -at.y, -at.z);
  for (const c of o.children) { c.matrixAutoUpdate = false; c.matrix.premultiply(mv); }
  return { o, at, size: box.getSize(t.min).length() };
}
/** 新掉的部位里，哪些要各自变成一块残骸：机翼带着它的副翼襟翼，不再单独掉 */
export function piecesFor(gone: number): PartName[] {
  let k = gone;
  if (k & W.L) k &= ~(bit('ailL') | bit('flapL')); if (k & W.R) k &= ~(bit('ailR') | bit('flapR'));
  if (k & (bit('engL') | bit('engR'))) k &= ~bit('tvc');
  return PARTS.filter((p, i) => k & (1 << i) && p !== 'cockpit' && p !== 'mid');
}

// ------------------------------------------------------------------------------------------------ 残骸往下掉
interface Bit { o: THREE.Group; v: THREE.Vector3; ax: THREE.Vector3; w: number; t: number; puff: number; size: number; vt: number; down: boolean; burn: boolean }
export interface DebrisFx { smokePuff(x: number, y: number, z: number, size: number, dark: number, life?: number, vy?: number): void; fire(x: number, y: number, z: number, size: number): void }
export class AirDebris {
  private bits: Bit[] = [];
  constructor(private scene: THREE.Object3D, private groundAt: (x: number, z: number) => number, private fx: DebrisFx, private max = 36) {}
  get count() { return this.bits.length; }
  /** 从模型上掉一块下来 */
  shed(m: VModel, id: string, part: PartName | 'body', had: number, near: boolean, vel: THREE.Vector3, burn = false): boolean {
    const p = pieceOf(m, id, part, had, near) ?? pieceOf(m, id, part, had, true); if (!p) return false;
    const r = m.root; r.updateMatrixWorld(true);
    p.o.quaternion.copy(r.quaternion); p.o.scale.copy(r.scale); p.o.position.copy(p.at).applyMatrix4(r.matrixWorld);
    p.o.traverse((q) => { q.castShadow = false; });
    this.scene.add(p.o);
    const out = p.at.clone().setY(p.at.y * .5 + .6).normalize().applyQuaternion(r.quaternion), k = Math.random;
    const vt = part === 'body' ? 95 : part === 'nose' || part[0] === 'e' ? 80 : 38; // 收尾的下落速度：机翼飘，发动机和机身沉
    this.bits.push({ o: p.o, v: vel.clone().multiplyScalar(part === 'body' ? .96 : .86).addScaledVector(out, 6 + k() * 8), ax: new THREE.Vector3(k() - .5, (k() - .5) * .6, k() - .5).normalize(), w: (part === 'body' ? .7 : 2.5) + k() * (part === 'body' ? 1 : 4), t: 0, puff: 0, size: Math.min(8, p.size), vt, down: false, burn });
    while (this.bits.length > this.max) this.drop(this.bits.shift()!);
    return true;
  }
  update(dt: number) {
    dt = Math.min(dt, .1);
    this.bits = this.bits.filter((b) => {
      b.t += dt;
      const p = b.o.position;
      if (b.down) { if (b.t < 9) return true; this.drop(b); return false; }
      const sp = b.v.length(), drag = 9.81 * sp / (b.vt * b.vt);
      b.v.multiplyScalar(Math.max(0, 1 - Math.min(.9, drag * dt))); b.v.y -= 9.81 * dt;
      p.addScaledVector(b.v, dt); b.o.rotateOnWorldAxis(b.ax, b.w * dt);
      b.puff -= dt;
      if (b.puff <= 0 && b.t < (b.burn ? 9 : 2.5)) { b.puff = b.burn ? .07 : .12; this.fx.smokePuff(p.x, p.y, p.z, b.burn ? 2.4 : 1.1, b.burn ? .12 : .4, b.burn ? 4 : 1.6, .5); if (b.burn && b.t < 6) this.fx.fire(p.x, p.y, p.z, 1.6); }
      const gh = this.groundAt(p.x, p.z);
      if (p.y < Math.max(gh, 0) + .4) {
        if (gh <= 0) { this.drop(b); return false; }
        p.y = gh + .3; b.down = true; b.t = 0; this.fx.smokePuff(p.x, p.y + 1, p.z, 3, .5, 3, 2);
      }
      if (b.t > 40) { this.drop(b); return false; }
      return true;
    });
  }
  private drop(b: Bit) { this.scene.remove(b.o); b.o.children.forEach((c) => { if (c.userData.own) (c as THREE.Mesh).geometry.dispose(); }); }
  clear() { this.bits.forEach((b) => this.drop(b)); this.bits = []; }
  /** 空中被打爆：不再凭空消失，断成机头、机翼、机尾和机身几块 */
  wreck(m: VModel, id: string, lost: number, near: boolean, vel: THREE.Vector3) {
    let had = lost, n = 0;
    for (const p of ['nose', 'wingL', 'wingR', 'tail'] as PartName[]) if (!(lost & bit(p)) && this.shed(m, id, p, had, near, vel, p !== 'tail' && Math.random() < .4)) { had |= bit(p); n++; if (p === 'wingL') had |= bit('ailL') | bit('flapL'); if (p === 'wingR') had |= bit('ailR') | bit('flapR'); }
    if (this.shed(m, id, 'body', had, near, vel, true)) n++;
    return n;
  }
}
export const PART_INDEX = PI;
