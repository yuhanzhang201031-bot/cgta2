/**
 * A thin rigid-body layer so the collapse code does not depend on one engine.
 *
 * Two back ends with the same interface, each loaded with a dynamic import on the first building hit:
 *  - cannon-es (plain JavaScript, 125 KB / 36 KB gzipped in the Vite build). Default: with the body budgets in
 *    collapse.ts its frame cost stays small, and it adds nothing noticeable to the download or the offline HTML.
 *  - Rapier (`@dimforge/rapier3d-compat`, WebAssembly, 4.3 MB / 1.6 MB gzipped). 2.7x (250 bodies) to 4x (500 bodies)
 *    faster per step than cannon-es on the same debris load in our bench; worth it if budgets are raised.
 * Bodies are boxes (single or compound). Static boxes stand for the intact structure; dynamic compounds are falling
 * islands; single dynamic boxes are loose debris.
 */
export interface BoxDef { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; hx: number; hy: number; hz: number }
export interface BodyState { x: number; y: number; z: number; qx: number; qy: number; qz: number; qw: number; vx: number; vy: number; vz: number; wx: number; wy: number; wz: number; sleeping: boolean }
export type Handle = number;
export interface Physics {
  readonly name: string;
  addStatic(b: BoxDef): Handle;
  /** a rigid body made of one or more boxes (box positions relative to the body origin); mass in kg */
  addDynamic(origin: { x: number; y: number; z: number }, boxes: BoxDef[], mass: number, v: [number, number, number], w: [number, number, number]): Handle;
  remove(h: Handle): void;
  read(h: Handle, out: BodyState): BodyState;
  step(dt: number): void;
  bodies(): number;
  dispose(): void;
}

const GRAV = -9.81;

/** Whether the Rapier back end is built into the game at all. Off: the default (cannon-es) is the only engine the game
 * uses (district.ts COLLAPSE_ENGINE), and leaving Rapier out keeps its 4.3 MB WebAssembly file out of the web build
 * and out of the offline single-file page. To try Rapier, set this to true and COLLAPSE_ENGINE to 'rapier'. */
const RAPIER_BUILT_IN = false;

export async function createPhysics(kind: 'rapier' | 'cannon' = 'cannon'): Promise<Physics> {
  if (kind === 'rapier' && !RAPIER_BUILT_IN) console.warn('collapse: Rapier is not built in (RAPIER_BUILT_IN), using cannon-es');
  if (kind === 'rapier' && RAPIER_BUILT_IN) {
    try { return await rapier(); } catch (e) { console.warn('collapse: Rapier unavailable, using cannon-es', e); }
  }
  return cannon();
}

async function rapier(): Promise<Physics> {
  const R = (await import('@dimforge/rapier3d-compat')).default;
  await R.init();
  const world = new R.World({ x: 0, y: GRAV, z: 0 });
  // fewer solver iterations than the default: debris needs to look right, not to stack precisely
  world.integrationParameters.numSolverIterations = 3;
  const map = new Map<Handle, { body?: InstanceType<typeof R.RigidBody>; col?: InstanceType<typeof R.Collider> }>();
  let next = 1, dyn = 0;
  return {
    name: 'rapier',
    addStatic(b) {
      const c = world.createCollider(R.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation({ x: b.qx, y: b.qy, z: b.qz, w: b.qw }).setFriction(.8));
      const h = next++; map.set(h, { col: c }); return h;
    },
    addDynamic(o, boxes, mass, v, w) {
      const body = world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(o.x, o.y, o.z).setLinvel(v[0], v[1], v[2]).setAngvel({ x: w[0], y: w[1], z: w[2] }).setLinearDamping(.05).setAngularDamping(.25).setCanSleep(true));
      let vol = 0; for (const b of boxes) vol += b.hx * b.hy * b.hz * 8;
      const rho = mass / Math.max(1e-6, vol);
      for (const b of boxes) world.createCollider(R.ColliderDesc.cuboid(b.hx, b.hy, b.hz).setTranslation(b.x, b.y, b.z).setRotation({ x: b.qx, y: b.qy, z: b.qz, w: b.qw }).setDensity(rho).setFriction(.85).setRestitution(.05), body);
      const h = next++; map.set(h, { body }); dyn++; return h;
    },
    remove(h) {
      const e = map.get(h); if (!e) return;
      if (e.body) { world.removeRigidBody(e.body); dyn--; } else if (e.col) world.removeCollider(e.col, false);
      map.delete(h);
    },
    read(h, out) {
      const b = map.get(h)?.body; if (!b) return out;
      const t = b.translation(), q = b.rotation(), v = b.linvel(), w = b.angvel();
      out.x = t.x; out.y = t.y; out.z = t.z; out.qx = q.x; out.qy = q.y; out.qz = q.z; out.qw = q.w;
      out.vx = v.x; out.vy = v.y; out.vz = v.z; out.wx = w.x; out.wy = w.y; out.wz = w.z; out.sleeping = b.isSleeping();
      return out;
    },
    step(dt) { world.timestep = dt; world.step(); },
    bodies: () => dyn,
    dispose() { world.free(); map.clear(); },
  };
}

async function cannon(): Promise<Physics> {
  const C = await import('cannon-es');
  const world = new C.World({ gravity: new C.Vec3(0, GRAV, 0) });
  world.broadphase = new C.SAPBroadphase(world);
  world.allowSleep = true;
  (world.solver as unknown as { iterations: number }).iterations = 5;
  world.defaultContactMaterial.friction = .6;
  world.defaultContactMaterial.restitution = .05;
  const map = new Map<Handle, InstanceType<typeof C.Body>>();
  let next = 1, dyn = 0;
  const shape = (b: BoxDef) => new C.Box(new C.Vec3(b.hx, b.hy, b.hz));
  return {
    name: 'cannon-es',
    addStatic(b) {
      const body = new C.Body({ mass: 0, shape: shape(b), position: new C.Vec3(b.x, b.y, b.z), quaternion: new C.Quaternion(b.qx, b.qy, b.qz, b.qw) });
      world.addBody(body); const h = next++; map.set(h, body); return h;
    },
    addDynamic(o, boxes, mass, v, w) {
      const body = new C.Body({ mass, position: new C.Vec3(o.x, o.y, o.z), linearDamping: .05, angularDamping: .25 });
      for (const b of boxes) body.addShape(shape(b), new C.Vec3(b.x, b.y, b.z), new C.Quaternion(b.qx, b.qy, b.qz, b.qw));
      body.velocity.set(v[0], v[1], v[2]); body.angularVelocity.set(w[0], w[1], w[2]);
      body.sleepSpeedLimit = .3; body.sleepTimeLimit = .5;
      world.addBody(body); const h = next++; map.set(h, body); dyn++; return h;
    },
    remove(h) { const b = map.get(h); if (!b) return; if (b.mass > 0) dyn--; world.removeBody(b); map.delete(h); },
    read(h, out) {
      const b = map.get(h); if (!b) return out;
      out.x = b.position.x; out.y = b.position.y; out.z = b.position.z;
      out.qx = b.quaternion.x; out.qy = b.quaternion.y; out.qz = b.quaternion.z; out.qw = b.quaternion.w;
      out.vx = b.velocity.x; out.vy = b.velocity.y; out.vz = b.velocity.z;
      out.wx = b.angularVelocity.x; out.wy = b.angularVelocity.y; out.wz = b.angularVelocity.z; out.sleeping = b.sleepState === C.Body.SLEEPING;
      return out;
    },
    step(dt) { world.step(dt); },
    bodies: () => dyn,
    dispose() { for (const b of [...world.bodies]) world.removeBody(b); map.clear(); },
  };
}
