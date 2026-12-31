// 没有显卡也能看模型：把 three.js 场景用纯 CPU 画成 PNG（平行投影、深度缓冲、简单光照、没有贴图）。只给检查脚本用。
import { deflateSync } from 'node:zlib';
import * as THREE from 'three';
export class Canvas {
  px: Uint8Array; z: Float32Array;
  constructor(public w: number, public h: number, bg = [196, 210, 224]) { this.px = new Uint8Array(w * h * 3); for (let i = 0; i < w * h; i++) this.px.set(bg, i * 3); this.z = new Float32Array(w * h).fill(-1e9); }
  png(): Buffer {
    const raw = Buffer.alloc((this.w * 3 + 1) * this.h);
    for (let y = 0; y < this.h; y++) Buffer.from(this.px.buffer, y * this.w * 3, this.w * 3).copy(raw, y * (this.w * 3 + 1) + 1);
    const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = (b: Buffer) => { let c = 0xffffffff; for (const v of b) c = T[(c ^ v) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
    const chunk = (t: string, d: Buffer) => { const b = Buffer.concat([Buffer.from(t), d]), o = Buffer.alloc(8 + b.length); o.writeUInt32BE(d.length); b.copy(o, 4); o.writeUInt32BE(crc(b), 4 + b.length); return o; };
    const ih = Buffer.alloc(13); ih.writeUInt32BE(this.w); ih.writeUInt32BE(this.h, 4); ih[8] = 8; ih[9] = 2;
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
  }
}
/** view: 从哪个方向看（指向镜头）；scale: 每米几个像素；画在 (cx, cy) 为中心、裁在格子里 */
export function draw(cv: Canvas, root: THREE.Object3D, view: THREE.Vector3, scale: number, cx: number, cy: number, clip: [number, number, number, number], look = new THREE.Vector3(), tint?: THREE.Color) {
  root.updateMatrixWorld(true);
  const F = view.clone().normalize(), R = new THREE.Vector3(0, 1, 0).cross(F).normalize(), U = F.clone().cross(R), sun = new THREE.Vector3(.4, 1, .35).normalize();
  const p = new THREE.Vector3(), nm = new THREE.Matrix3(), n = new THREE.Vector3(), col = new THREE.Color();
  root.traverseVisible((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || (m as any).isInstancedMesh) return;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material) as any;
    if (mat.userData?.haze || mat.userData?.flame || mat.isShaderMaterial || (mat.transparent && mat.opacity < .3)) return;
    const g = m.geometry, P = g.attributes.position, C = mat.vertexColors ? g.attributes.color : null, I = g.index, N = I ? I.count : P.count;
    col.copy(mat.color ?? new THREE.Color(.6, .6, .6)); if (tint) col.lerp(tint, .5);
    const X = new Float32Array(P.count), Y = new Float32Array(P.count), Z = new Float32Array(P.count), wx = new Float32Array(P.count * 3); nm.getNormalMatrix(m.matrixWorld);
    for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P as any, i).applyMatrix4(m.matrixWorld); wx.set([p.x, p.y, p.z], i * 3); p.sub(look); X[i] = cx + p.dot(R) * scale; Y[i] = cy - p.dot(U) * scale; Z[i] = p.dot(F); }
    for (let i = 0; i < N; i += 3) {
      const a = I ? I.getX(i) : i, b = I ? I.getX(i + 1) : i + 1, c = I ? I.getX(i + 2) : i + 2;
      const A = (X[b] - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (Y[b] - Y[a]); if (Math.abs(A) < 1e-6) continue;
      n.set(wx[b * 3] - wx[a * 3], wx[b * 3 + 1] - wx[a * 3 + 1], wx[b * 3 + 2] - wx[a * 3 + 2]).cross(p.set(wx[c * 3] - wx[a * 3], wx[c * 3 + 1] - wx[a * 3 + 1], wx[c * 3 + 2] - wx[a * 3 + 2])).normalize(); if (n.dot(F) < 0) n.negate();
      const l = .42 + .62 * Math.max(0, n.dot(sun)) + .15 * Math.max(0, n.dot(F));
      let r = col.r, gg = col.g, bb = col.b; if (C) { r *= (C.getX(a) + C.getX(b) + C.getX(c)) / 3; gg *= (C.getY(a) + C.getY(b) + C.getY(c)) / 3; bb *= (C.getZ(a) + C.getZ(b) + C.getZ(c)) / 3; }
      const enc = (v: number) => Math.min(255, Math.max(0, 255 * Math.pow(Math.min(1, v * l * .62), 1 / 2.2)));
      const rr = enc(r), rg = enc(gg), rb = enc(bb);
      const x0 = Math.max(clip[0], Math.floor(Math.min(X[a], X[b], X[c]))), x1 = Math.min(clip[2] - 1, Math.ceil(Math.max(X[a], X[b], X[c]))), y0 = Math.max(clip[1], Math.floor(Math.min(Y[a], Y[b], Y[c]))), y1 = Math.min(clip[3] - 1, Math.ceil(Math.max(Y[a], Y[b], Y[c])));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const w1 = ((x + .5 - X[a]) * (Y[c] - Y[a]) - (X[c] - X[a]) * (y + .5 - Y[a])) / A, w2 = ((X[b] - X[a]) * (y + .5 - Y[a]) - (x + .5 - X[a]) * (Y[b] - Y[a])) / A; if (w1 < 0 || w2 < 0 || w1 + w2 > 1) continue;
        const z = Z[a] + w1 * (Z[b] - Z[a]) + w2 * (Z[c] - Z[a]), k = y * cv.w + x; if (z <= cv.z[k]) continue; cv.z[k] = z; cv.px[k * 3] = rr; cv.px[k * 3 + 1] = rg; cv.px[k * 3 + 2] = rb;
      }
    }
  });
}
