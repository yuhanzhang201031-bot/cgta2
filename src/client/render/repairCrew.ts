import * as THREE from 'three';
import type { RepairGrade } from '../../shared/landRepair';

/**
 * Ground crew that runs in and works around a jet during a landing repair (钢铁前线 · 降落维修人员).
 *
 * The whole crowd of every aircraft is drawn with a fixed set of InstancedMeshes (torso, head, helmet,
 * thigh, shin, arm, tool, clipboard, cart, ladder): about ten draw calls in total no matter how many crews
 * are working, so it stays cheap on phones. Figures are low-poly, vertex-painted and texture-free, in the
 * palette of the training crew in groundCrew.ts (teal twill, saffron and orange vests).
 *
 * Use: call track() every frame for each aircraft (grade from the snapshot flags, visible when the aircraft
 * is on the ground and not rolling), then update() once. Purely visual: the timing lives in landRepair.ts.
 */

export type CrewQuality = 'low' | 'medium' | 'high';
export interface CrewPlane { len: number; span: number; height?: number }

/** Per quality: crews drawn at once, people per grade, and the distance beyond which a crew is not drawn. */
export const CREW_CAPS: Record<CrewQuality, { teams: number; people: Record<Exclude<RepairGrade, 'none'>, number>; view: number; shadows: boolean }> = {
  low: { teams: 1, people: { minor: 2, medium: 3, major: 5 }, view: 220, shadows: false },
  medium: { teams: 2, people: { minor: 3, medium: 5, major: 8 }, view: 320, shadows: false },
  high: { teams: 4, people: { minor: 4, medium: 7, major: 11 }, view: 450, shadows: true },
};

type Pose = 'kneel' | 'reach' | 'inspect' | 'toolbox' | 'clipboard' | 'ladder' | 'walkaround';
interface Role { id: string; pose: Pose; spot: (L: number, b: number) => [number, number]; face: number; tool?: boolean }

// Plane frame: metres, nose toward +Z, +X is the aircraft's left side, origin at mid-length.
const ROLES: Record<string, Role> = {
  noseGear: { id: 'noseGear', pose: 'kneel', spot: (L) => [0.95, 0.3 * L], face: -Math.PI / 2, tool: true },
  mainGearL: { id: 'mainGearL', pose: 'kneel', spot: (L, b) => [0.16 * b + 0.7, -0.05 * L], face: -Math.PI / 2, tool: true },
  mainGearR: { id: 'mainGearR', pose: 'kneel', spot: (L, b) => [-(0.16 * b + 0.7), -0.05 * L], face: Math.PI / 2, tool: true },
  wingL: { id: 'wingL', pose: 'reach', spot: (L, b) => [0.36 * b, 0.02 * L], face: Math.PI, tool: true },
  wingR: { id: 'wingR', pose: 'reach', spot: (L, b) => [-0.36 * b, 0.02 * L], face: Math.PI, tool: true },
  engine: { id: 'engine', pose: 'reach', spot: (L) => [0.75, -0.53 * L], face: 0, tool: true },
  engine2: { id: 'engine2', pose: 'reach', spot: (L) => [-0.75, -0.53 * L], face: 0, tool: true },
  tail: { id: 'tail', pose: 'inspect', spot: (L) => [-1.9, -0.36 * L], face: Math.PI / 2 },
  cockpit: { id: 'cockpit', pose: 'ladder', spot: (L) => [1.9, 0.2 * L], face: -Math.PI / 2, tool: true },
  cart: { id: 'cart', pose: 'toolbox', spot: (L, b) => [-(0.5 * b + 1.6), 0.12 * L], face: -Math.PI / 2 },
  chief: { id: 'chief', pose: 'clipboard', spot: (L, b) => [0.5 * b + 1.2, 0.44 * L], face: -2.4 },
  walkA: { id: 'walkA', pose: 'walkaround', spot: (L, b) => [0.5 * b + 1, 0.3 * L], face: 0 },
  walkB: { id: 'walkB', pose: 'walkaround', spot: (L, b) => [-(0.5 * b + 1), -0.3 * L], face: 0 },
};
/** Who comes first when the quality setting caps the head count. */
export const CREW_ORDER: Record<Exclude<RepairGrade, 'none'>, string[]> = {
  minor: ['walkA', 'noseGear', 'walkB', 'chief'],
  medium: ['engine', 'wingL', 'wingR', 'mainGearL', 'cart', 'noseGear', 'mainGearR'],
  major: ['engine', 'wingL', 'wingR', 'mainGearL', 'mainGearR', 'cart', 'cockpit', 'noseGear', 'engine2', 'tail', 'chief'],
};

const VEST = [0xffae23, 0xf56b1c, 0xffae23, 0x207776, 0xf56b1c];
const CHIEF = 0xe2ebe7, TWILL = 0x315164, BOOT = 0x19222a, SKIN = 0xb77252, GLOVE = 0x192532;
const RUN = 6.5, LEAVE = 5, START = 12, POP = 0.25;

const GRADE_N: Record<RepairGrade, number> = { none: 0, minor: 1, medium: 2, major: 3 };

interface Member {
  role: Role; color: number;
  x: number; z: number; yaw: number;   // plane frame
  sx: number; sz: number; tx: number; tz: number; ex: number; ez: number;
  phase: 'wait' | 'in' | 'work' | 'out' | 'gone';
  delay: number; t: number; step: number; scale: number; seed: number;
}
interface Team {
  id: number; grade: RepairGrade; members: Member[];
  pos: THREE.Vector3; yaw: number; ground: number; plane: CrewPlane;
  leaving: boolean; seen: number; dist: number; drawn: boolean; ladder: number;
}

// ----------------------------------------------------------------------------- geometry
function box(w: number, h: number, d: number, x: number, y: number, z: number, col: number, out: THREE.BufferGeometry[]) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed();
  g.translate(x, y, z);
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  out.push(g);
}
function cyl(r: number, h: number, x: number, y: number, z: number, col: number, out: THREE.BufferGeometry[], axis: 'x' | 'y' = 'y', seg = 8) {
  const g = new THREE.CylinderGeometry(r, r, h, seg).toNonIndexed();
  if (axis === 'x') g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  const c = new THREE.Color(col), n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.deleteAttribute('uv');
  out.push(g);
}
function merge(parts: THREE.BufferGeometry[]) {
  let n = 0; for (const p of parts) n += p.attributes.position.count;
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3);
  let o = 0;
  for (const p of parts) {
    pos.set(p.attributes.position.array as Float32Array, o * 3);
    nor.set(p.attributes.normal.array as Float32Array, o * 3);
    col.set(p.attributes.color.array as Float32Array, o * 3);
    o += p.attributes.position.count; p.dispose();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}
/** Exported so tools can count triangles. Pivots: torso at the hips, limbs at their top joint, cart and ladder on the ground. */
export function crewGeometries() {
  const W = 0xffffff, G = 0xcfcfcf;
  const torso: THREE.BufferGeometry[] = [];
  box(0.4, 0.2, 0.24, 0, 0.0, 0, 0x9aa3a8, torso);           // hips / belt (tinted darker by the vest colour)
  box(0.44, 0.44, 0.26, 0, 0.32, 0, G, torso);               // vest
  box(0.45, 0.05, 0.27, 0, 0.2, 0, W, torso);                // reflective bands
  box(0.45, 0.05, 0.27, 0, 0.38, 0, W, torso);
  box(0.3, 0.07, 0.2, 0, 0.57, 0, G, torso);                 // collar
  const head: THREE.BufferGeometry[] = [];
  box(0.1, 0.08, 0.1, 0, 0.04, 0, SKIN, head);               // neck
  box(0.19, 0.22, 0.21, 0, 0.18, 0.01, SKIN, head);
  const helmet: THREE.BufferGeometry[] = [];
  box(0.22, 0.09, 0.24, 0, 0.3, 0, W, helmet);               // cranial
  box(0.05, 0.1, 0.09, 0.12, 0.2, 0, 0x2a2f33, helmet);      // ear defenders
  box(0.05, 0.1, 0.09, -0.12, 0.2, 0, 0x2a2f33, helmet);
  box(0.2, 0.04, 0.03, 0, 0.25, 0.125, 0x1a1d20, helmet);    // goggles
  const thigh: THREE.BufferGeometry[] = [];
  box(0.16, 0.46, 0.18, 0, -0.23, 0, TWILL, thigh);
  const shin: THREE.BufferGeometry[] = [];
  box(0.14, 0.4, 0.16, 0, -0.2, 0, TWILL, shin);
  box(0.15, 0.1, 0.27, 0, -0.43, 0.05, BOOT, shin);
  const arm: THREE.BufferGeometry[] = [];
  box(0.11, 0.56, 0.12, 0, -0.28, 0, G, arm);
  box(0.1, 0.1, 0.11, 0, -0.6, 0, 0x404040, arm);            // glove (dark tint of the sleeve)
  const tool: THREE.BufferGeometry[] = [];
  box(0.035, 0.03, 0.26, 0, 0, 0.1, 0xb8c2c6, tool);         // wrench, held at the hand, pointing forward
  box(0.08, 0.03, 0.05, 0, 0, 0.24, 0xb8c2c6, tool);
  const board: THREE.BufferGeometry[] = [];
  box(0.24, 0.32, 0.02, 0, 0, 0.0, 0x7b5a37, board);
  box(0.2, 0.26, 0.022, 0, -0.01, 0.002, 0xf2f2ea, board);
  const cart: THREE.BufferGeometry[] = [];
  box(0.62, 0.62, 1.1, 0, 0.55, 0, 0xc0392b, cart);          // tool chest
  for (const y of [0.36, 0.5, 0.64]) box(0.63, 0.012, 1.0, 0, y, 0, 0x6e1f17, cart); // drawer seams
  box(0.64, 0.04, 1.12, 0, 0.87, 0, 0x2b2b2b, cart);         // top mat
  box(0.04, 0.04, 0.5, 0.26, 1.0, -0.62, 0x9aa0a4, cart);    // handle
  box(0.04, 0.04, 0.5, -0.26, 1.0, -0.62, 0x9aa0a4, cart);
  box(0.56, 0.04, 0.04, 0, 1.0, -0.86, 0x9aa0a4, cart);
  for (const [x, z] of [[0.28, 0.42], [-0.28, 0.42], [0.28, -0.42], [-0.28, -0.42]]) cyl(0.11, 0.06, x, 0.11, z, 0x111111, cart, 'x');
  box(0.3, 0.18, 0.2, 0.05, 0.98, 0.25, 0xd9a521, cart);     // parts bin on top
  const ladder: THREE.BufferGeometry[] = [];
  const lean = 0.35, H = 2.3;
  for (const s of [-0.24, 0.24]) {
    const g: THREE.BufferGeometry[] = []; box(0.05, H, 0.07, s, H / 2, 0, 0xe0b521, g);
    const m = merge(g); m.rotateZ(0); m.rotateX(-lean); ladder.push(m);
  }
  for (let i = 1; i <= 6; i++) {
    const y = (i / 7) * H, g: THREE.BufferGeometry[] = []; box(0.5, 0.035, 0.06, 0, y, 0, 0xb8bcc0, g);
    const m = merge(g); m.rotateX(-lean); ladder.push(m);
  }
  return { torso: merge(torso), head: merge(head), helmet: merge(helmet), thigh: merge(thigh), shin: merge(shin), arm: merge(arm), tool: merge(tool), board: merge(board), cart: merge(cart), ladder: merge(ladder) };
}

// ----------------------------------------------------------------------------- the crowd
const _m = new THREE.Matrix4(), _b = new THREE.Matrix4(), _p = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();

export class RepairCrews {
  readonly group = new THREE.Group();
  private teams = new Map<number, Team>();
  private meshes: Record<string, THREE.InstancedMesh> = {};
  private idx: Record<string, number> = {};
  private mat: THREE.MeshLambertMaterial;
  private clock = 0;
  private q: CrewQuality;

  constructor(quality: CrewQuality = 'high') {
    this.q = quality;
    this.group.name = 'repair-crews';
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const geo = crewGeometries();
    const cap = CREW_CAPS.high.teams * 12;
    const caps: Record<string, number> = { torso: cap, head: cap, helmet: cap, thigh: cap * 2, shin: cap * 2, arm: cap * 2, tool: cap, board: CREW_CAPS.high.teams * 2, cart: CREW_CAPS.high.teams, ladder: CREW_CAPS.high.teams };
    for (const k of Object.keys(caps)) {
      const m = new THREE.InstancedMesh((geo as any)[k], this.mat, caps[k]);
      m.name = 'repair-crew-' + k;
      m.frustumCulled = false;
      m.count = 0; m.visible = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes[k] = m; this.group.add(m);
    }
    this.setQuality(quality);
  }

  setQuality(q: CrewQuality) {
    this.q = q;
    for (const m of Object.values(this.meshes)) { m.castShadow = CREW_CAPS[q].shadows; m.receiveShadow = false; }
  }

  /** People currently drawn (for frame-budget readouts and tests). */
  get drawnPeople() { return this.meshes.torso.count; }
  get activeTeams() { return this.teams.size; }

  /**
   * Tell the crowd about one aircraft this frame.
   * @param grade  crewGradeFromFlags(flags): 'none' sends a working crew away
   * @param visible  aircraft alive, on the ground and not rolling (speed under about 3 m/s)
   * @param ground  terrain height under the aircraft
   */
  track(id: number, grade: RepairGrade, visible: boolean, pos: THREE.Vector3, yaw: number, ground: number, plane: CrewPlane) {
    let t = this.teams.get(id);
    const want = visible && grade !== 'none';
    if (t) {
      t.seen = this.clock; t.pos.copy(pos); t.yaw = yaw; t.ground = ground;
      if (!want) { if (!t.leaving) this.leave(t); return; }
      if (t.leaving) { this.teams.delete(id); t = undefined; }
      else { if (GRADE_N[grade] > GRADE_N[t.grade]) this.grow(t, grade); return; }
    }
    if (!want) return;
    t = { id, grade, members: [], pos: pos.clone(), yaw, ground, plane, leaving: false, seen: this.clock, dist: 0, drawn: false, ladder: 0 };
    this.grow(t, grade);
    this.teams.set(id, t);
  }

  private grow(t: Team, grade: Exclude<RepairGrade, 'none'> | RepairGrade) {
    if (grade === 'none') return;
    t.grade = grade;
    const n = CREW_CAPS[this.q].people[grade];
    const have = new Set(t.members.map((m) => m.role.id));
    const L = t.plane.len, b = t.plane.span;
    let k = t.members.length;
    for (const rid of CREW_ORDER[grade].slice(0, n)) {
      if (have.has(rid)) continue;
      const role = ROLES[rid];
      const [tx, tz] = role.spot(L, b);
      const d = Math.hypot(tx, tz) || 1, ox = tx / d, oz = tz / d;
      const color = rid === 'chief' ? CHIEF : VEST[k % VEST.length];
      t.members.push({ role, color, x: tx + ox * START, z: tz + oz * START, yaw: Math.atan2(-ox, -oz), sx: tx + ox * START, sz: tz + oz * START, tx, tz, ex: 0, ez: 0,
        phase: 'wait', delay: (k % 4) * 0.12 + (k > 3 ? 0.15 : 0), t: 0, step: Math.random() * 6, scale: 0, seed: k * 1.7 });
      k++;
    }
  }

  private leave(t: Team) {
    t.leaving = true;
    for (const m of t.members) {
      if (m.phase === 'gone') continue;
      const d = Math.hypot(m.x, m.z) || 1;
      m.ex = m.x + (m.x / d) * START; m.ez = m.z + (m.z / d) * START;
      m.phase = 'out'; m.t = 0;
    }
  }

  update(dt: number, camera: THREE.Vector3) {
    const now = this.clock;
    this.clock += dt;
    const cap = CREW_CAPS[this.q];
    for (const [id, t] of this.teams) {
      if (t.seen < now) { this.teams.delete(id); continue; } // aircraft not tracked this frame: gone
      for (const m of t.members) this.step(t, m, dt);
      if (t.leaving && t.members.every((m) => m.phase === 'gone')) this.teams.delete(id);
      t.dist = camera.distanceTo(t.pos);
    }
    // nearest crews first, capped by quality and distance
    const list = [...this.teams.values()].filter((t) => t.dist < cap.view).sort((a, b) => a.dist - b.dist).slice(0, cap.teams);
    for (const k in this.idx) this.idx[k] = 0;
    for (const k in this.meshes) this.idx[k] = 0;
    for (const t of list) this.draw(t);
    for (const k in this.meshes) {
      const m = this.meshes[k];
      m.count = this.idx[k]; m.visible = m.count > 0;
      if (m.count) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    }
  }

  private step(t: Team, m: Member, dt: number) {
    m.t += dt;
    if (m.phase === 'wait') { if (m.t >= m.delay) { m.phase = 'in'; m.t = 0; } return; }
    if (m.phase === 'in') {
      m.scale = Math.min(1, m.scale + dt / POP);
      const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), s = RUN * dt;
      if (d <= s) { m.x = m.tx; m.z = m.tz; m.phase = 'work'; m.t = 0; if (m.role.pose === 'ladder') t.ladder = 1; }
      else { m.x += (dx / d) * s; m.z += (dz / d) * s; m.yaw = Math.atan2(dx, dz); m.step += s * 2.1; }
      return;
    }
    if (m.phase === 'work') {
      m.yaw = turn(m.yaw, m.role.face, dt * 8);
      if (m.role.pose === 'walkaround') {
        // slow walk around the aircraft on an ellipse just outside the wing tips
        const ax = t.plane.span * 0.5 + 1.2, az = t.plane.len * 0.5 + 1.5;
        const a0 = Math.atan2(m.tx / ax, m.tz / az), a = a0 + m.t * 1.3 / Math.max(ax, az);
        const nx = Math.sin(a) * ax, nz = Math.cos(a) * az;
        m.yaw = Math.atan2(nx - m.x, nz - m.z); m.step += Math.hypot(nx - m.x, nz - m.z) * 2.1;
        m.x = nx; m.z = nz;
      }
      return;
    }
    if (m.phase === 'out') {
      const dx = m.ex - m.x, dz = m.ez - m.z, d = Math.hypot(dx, dz), s = LEAVE * dt;
      if (m.role.pose === 'ladder') t.ladder = 0;
      if (d <= s + 0.01 || m.t > 3.5) { m.scale = Math.max(0, m.scale - dt / POP); if (m.scale <= 0) m.phase = 'gone'; }
      else { m.x += (dx / d) * s; m.z += (dz / d) * s; m.yaw = Math.atan2(dx, dz); m.step += s * 2.1; }
    }
  }

  private put(kind: string, mat: THREE.Matrix4, color?: number) {
    const mesh = this.meshes[kind], i = this.idx[kind];
    if (i >= mesh.instanceMatrix.count) return;
    mesh.setMatrixAt(i, mat);
    if (color !== undefined) mesh.setColorAt(i, _c.setHex(color));
    this.idx[kind] = i + 1;
  }

  private draw(t: Team) {
    // plane frame -> world
    const base = new THREE.Matrix4().makeRotationY(t.yaw).setPosition(t.pos.x, t.ground, t.pos.z);
    const near = t.dist < 160;
    if (t.ladder) {
      const [lx, lz] = ROLES.cockpit.spot(t.plane.len, t.plane.span);
      // leaning in against the fuselage side: the foot stands out at spot + 0.2 m, the top rests near the cockpit sill
      _p.makeRotationY(Math.PI / 2).setPosition(lx + 0.2, 0, lz);
      this.put('ladder', _m.multiplyMatrices(base, _p));
    }
    for (const m of t.members) {
      if (m.phase === 'gone' || m.phase === 'wait' || m.scale <= 0) continue;
      const moving = m.phase === 'in' || m.phase === 'out' || (m.phase === 'work' && m.role.pose === 'walkaround');
      const speed = m.phase === 'in' ? RUN : m.phase === 'out' ? LEAVE : 1.3;
      const pose = moving ? (m.role.id === 'cart' ? 'push' : speed > 3 ? 'run' : 'walk') : m.role.pose;
      const tt = this.clock + m.seed;
      const J = joints(pose, m.step, tt);
      const lift = pose === 'ladder' ? 1.05 : 0;
      // member root: on the ground in the plane frame, facing m.yaw
      _q.setFromAxisAngle(_v.set(0, 1, 0), m.yaw);
      _s.set(m.scale, m.scale, m.scale);
      _p.compose(_v.set(m.x, lift, m.z), _q, _s);
      const root = new THREE.Matrix4().multiplyMatrices(base, _p);
      // hips
      const hips = new THREE.Matrix4().multiplyMatrices(root, _b.makeTranslation(0, J.hipY, 0));
      const torso = new THREE.Matrix4().multiplyMatrices(hips, rot(J.torso, 0, J.twist));
      this.put('torso', torso, m.color);
      const neck = new THREE.Matrix4().multiplyMatrices(torso, _b.makeTranslation(0, 0.6, 0)).multiply(rot(J.head, J.headYaw, 0));
      this.put('head', neck);
      this.put('helmet', neck, m.color === CHIEF ? 0xf4f4f0 : m.color);
      // legs
      for (const side of [1, -1]) {
        const L = side > 0 ? J.legL : J.legR;
        const hip = new THREE.Matrix4().multiplyMatrices(hips, _b.makeTranslation(0.1 * side, -0.02, 0)).multiply(rot(L[0], 0, 0));
        this.put('thigh', hip);
        const knee = new THREE.Matrix4().multiplyMatrices(hip, _b.makeTranslation(0, -0.46, 0)).multiply(rot(L[1], 0, 0));
        this.put('shin', knee);
      }
      // arms
      for (const side of [1, -1]) {
        const A = side > 0 ? J.armL : J.armR;
        const sh = new THREE.Matrix4().multiplyMatrices(torso, _b.makeTranslation(0.28 * side, 0.52, 0)).multiply(rot(A[0], 0, A[1] * side));
        this.put('arm', sh, m.color === CHIEF ? 0xd8dcd8 : TWILL_SLEEVE);
        if (side < 0 && m.role.tool && near && !moving) {
          const hand = new THREE.Matrix4().multiplyMatrices(sh, _b.makeTranslation(0, -0.6, 0.02)).multiply(rot(Math.PI / 2 + J.toolSpin, 0, 0));
          this.put('tool', hand);
        }
        if (side > 0 && pose === 'clipboard' && near) {
          const hand = new THREE.Matrix4().multiplyMatrices(sh, _b.makeTranslation(0, -0.58, 0.08)).multiply(rot(Math.PI / 2 - 0.5, 0, 0));
          this.put('board', hand);
        }
      }
      // tool chest: pushed in front of the cart crewman, parked beside him while he works
      if (m.role.id === 'cart') {
        const ahead = moving ? 1.05 : 0.95;
        const cx = m.x + Math.sin(m.yaw) * ahead, cz = m.z + Math.cos(m.yaw) * ahead;
        _q.setFromAxisAngle(_v.set(0, 1, 0), moving ? m.yaw : m.role.face);
        _p.compose(_v.set(cx, 0, cz), _q, _s.set(1, 1, 1));
        this.put('cart', _m.multiplyMatrices(base, _p));
      }
    }
  }

  dispose() {
    for (const m of Object.values(this.meshes)) { m.geometry.dispose(); m.dispose(); }
    this.mat.dispose();
    this.group.clear();
    this.teams.clear();
  }
}

const TWILL_SLEEVE = 0x3b6276;

function rot(x: number, y: number, z: number) {
  return _b.makeRotationFromEuler(_e.set(x, y, z, 'YXZ')).clone();
}
function turn(a: number, b: number, k: number) {
  let d = ((b - a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
  return a + d * Math.min(1, k);
}

interface Joints { hipY: number; torso: number; twist: number; head: number; headYaw: number; legL: [number, number]; legR: [number, number]; armL: [number, number]; armR: [number, number]; toolSpin: number }
/** Joint angles in radians. Limb pitch: negative swings the limb forward (+Z), positive backward. */
export function joints(pose: string, step: number, t: number): Joints {
  const s = Math.sin(step), c = Math.cos(step);
  switch (pose) {
    case 'run': return { hipY: 0.92 + Math.abs(c) * 0.06, torso: 0.22, twist: s * 0.12, head: -0.15, headYaw: 0, legL: [-0.75 * s, 0.9 * Math.max(0, s) + 0.25], legR: [0.75 * s, 0.9 * Math.max(0, -s) + 0.25], armL: [0.9 * s, 0.12], armR: [-0.9 * s, 0.12], toolSpin: 0 };
    case 'walk': return { hipY: 0.92 + Math.abs(c) * 0.02, torso: 0.05, twist: s * 0.05, head: 0.05, headYaw: 0.5, legL: [-0.38 * s, 0.35 * Math.max(0, s) + 0.05], legR: [0.38 * s, 0.35 * Math.max(0, -s) + 0.05], armL: [0.35 * s, 0.08], armR: [-0.35 * s, 0.08], toolSpin: 0 };
    case 'push': return { hipY: 0.9, torso: 0.35, twist: 0, head: -0.3, headYaw: 0, legL: [-0.6 * s, 0.7 * Math.max(0, s) + 0.2], legR: [0.6 * s, 0.7 * Math.max(0, -s) + 0.2], armL: [-1.15, 0.05], armR: [-1.15, 0.05], toolSpin: 0 };
    case 'kneel': return { hipY: 0.52, torso: 0.38, twist: -0.15, head: 0.25, headYaw: 0, legL: [-1.35, 1.35], legR: [0.15, 1.45], armL: [-0.7, 0.1], armR: [-1.25 + 0.3 * Math.sin(t * 9), 0.1], toolSpin: 0.4 * Math.sin(t * 9) };
    case 'reach': return { hipY: 0.94, torso: -0.12, twist: 0.06 * Math.sin(t * 1.3), head: -0.5, headYaw: 0, legL: [-0.08, 0.05], legR: [0.12, 0.05], armL: [-2.55 + 0.1 * Math.sin(t * 2.2), 0.15], armR: [-2.75 + 0.15 * Math.sin(t * 7), -0.05], toolSpin: 0.6 * Math.sin(t * 7) };
    case 'ladder': return { hipY: 0.94, torso: 0.1, twist: 0, head: -0.25, headYaw: 0, legL: [-0.3, 0.45], legR: [0.05, 0.1], armL: [-1.9, 0.1], armR: [-1.7 + 0.25 * Math.sin(t * 6), 0], toolSpin: 0.5 * Math.sin(t * 6) };
    case 'inspect': return { hipY: 0.94, torso: -0.05, twist: 0, head: -0.45 + 0.1 * Math.sin(t * 0.7), headYaw: 0.4 * Math.sin(t * 0.5), legL: [-0.05, 0.04], legR: [0.05, 0.04], armL: [-1.9, 0.2], armR: [0.05, 0.12], toolSpin: 0 };
    case 'toolbox': return { hipY: 0.9, torso: 0.62, twist: 0.1 * Math.sin(t * 1.7), head: 0.1, headYaw: 0, legL: [-0.3, 0.3], legR: [0.25, 0.25], armL: [-0.75 + 0.2 * Math.sin(t * 3), 0.1], armR: [-0.95 + 0.25 * Math.sin(t * 3 + 1.4), 0.1], toolSpin: 0 };
    case 'clipboard': return { hipY: 0.94, torso: 0.04, twist: 0, head: 0.25 + 0.15 * Math.sin(t * 0.6), headYaw: 0.35 * Math.sin(t * 0.4), legL: [-0.04, 0.03], legR: [0.06, 0.03], armL: [-1.05, 0.25], armR: [-0.95 + 0.06 * Math.sin(t * 8), -0.2], toolSpin: 0 };
    default: return { hipY: 0.94, torso: 0, twist: 0, head: 0, headYaw: 0, legL: [0, 0], legR: [0, 0], armL: [0, 0.1], armR: [0, 0.1], toolSpin: 0 };
  }
}
