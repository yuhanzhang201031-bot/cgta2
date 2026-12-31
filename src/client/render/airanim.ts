// Per-frame animation of an aircraft model: control surfaces from the pilot's inputs, landing gear and door
// sequencing, the canopy when parked, compressor faces and nozzles with the throttle, swing wings with speed,
// afterburner plumes and turbine glow.
import * as THREE from 'three';
import { VModel } from './models';
import { advancePlumeFlow } from './plume';
import { animateRig } from './rigJets';
import {turnPaint} from './rotorPaint';

export interface AirAnimIn {
  cp: number; cr: number; cy: number; thr: number; ab: boolean; gear: boolean; ground: boolean; speed: number; stall: number; t: number;
  /** Flight scenes explicitly distinguish live idle from an unpowered display model. */
  engineOn?: boolean;
  /** Optional, local artwork only. Other actors retain their legacy parked pose. */
  canopyOpen?: boolean;
  showBay?:boolean;
  /** air brake out */
  brk?: boolean;
  /** draw the exhaust heat shimmer (High effects, aircraft close to the camera) */
  haze?: boolean;
  /** real thrust-vectoring nozzle angles from the post-stall flight model (rad; + nose up, + nose right). When given,
   * the nozzles show them; without them they follow the stick as before. */
  vecP?: number; vecY?: number;
}

// Visibility cutoffs in the eased display pose, measured in upper-surface previews.
const tuckedAt: Readonly<Partial<Record<string, number>>> = {
  b2: .19, b21: .1, h6k: .32, h6n: .32, tu22m: .2, su34: .19,
  f18: .2, ternjet: .2, j10c: .18, gripen: .09, mig31: .04,
  f86f30: .45, f86f40: .45, rf86f40: .45, f86d: .45, f5e: .24,
  mig15bis: .18, mig15uti: .18, mig17f: .18, su15tm: .09, yak23: .09,
  yak15: .09, su9fishpot: .09, f84f: .2, jaguargr1: .27, yf23: .18,
  gnatt1: .16, f20: .19, f84g: .08, f117: .16, a32a: .16, md450: .08,
  su7b: .08, f100: .08, f3d2: .08, superetendard: .14, mig9: .08, tu128: .26,
};
const Q = new THREE.Quaternion();
const axis = new THREE.Vector3(), anchor = new THREE.Vector3();
// The extension meshes store points in their parent's coordinates. Keep the
// hinge fixed there, including when that parent is a moving outer wing.
// Native panels already have a local pivot and only need rotation.x.
function poseSurface(o: THREE.Object3D, angle: number, kind: string) {
  const {hinge, pivot} = o.userData;
  if (!hinge && !pivot) { o.rotation.x = angle; return; }
  anchor.fromArray(hinge ? hinge[0] : pivot);
  if (hinge) {
    axis.fromArray(hinge[1]).sub(anchor).normalize();
    // Mirror the points, but use the same positive direction on both wings.
    if (kind !== 'fin' && kind !== 'rud' && axis.x < 0) axis.negate();
  } else axis.set(1, 0, 0);
  o.quaternion.setFromAxisAngle(axis, angle);
  o.position.copy(anchor).applyQuaternion(o.quaternion).negate().add(anchor);
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
const toward = (v: number, target: number, rate: number) => (v < target ? Math.min(target, v + rate) : Math.max(target, v - rate));

export function animateAir(m: VModel, s: AirAnimIn, dt: number, gearElapsed=dt) {
  const a = m.anim;
  const stopped = s.ground && s.speed < 1;
  // gear takes about four seconds to cycle: doors open, legs swing, doors close again behind them
  a.gearT = toward(a.gearT, s.gear ? 1 : 0, gearElapsed / 4);
  // Brakes hold the airframe, not the engine. A powered jet keeps a warm idle at zero ground speed.
  const running=s.engineOn ?? s.thr>0;
  const power=running ? clamp(s.thr,.12,1) : 0;
  const profile = m.flameMats[0]?.userData.exhaust;
  const lit = running && !!profile?.boost && s.ab && s.thr > 0;
  const fxDt = Math.min(dt, 0.10);
  a.abT = toward(a.abT, lit ? 1 : 0, fxDt * (lit ? 1/profile.ignition : 2.5));
  a.thrT = toward(a.thrT, power, fxDt * (running ? 1.5 : 2.5));
  // flaps down for take-off and landing (gear down or slow)
  a.flapT = toward(a.flapT, s.gear || s.speed < s.stall * 1.35 ? 1 : 0, dt / 2.5);
  a.canT = !s.ground?0:toward(a.canT, stopped && s.canopyOpen ? 1 : 0, stopped ? dt/1.75 : dt*2.5);
  const smooth=(t:number)=>t*t*(3-2*t);
  if(m.bayDoors?.length||m.parts){
    m.bayHold=Math.max(0,(m.bayHold??0)-dt);
    const opening=s.showBay||m.bayHold>0;
    m.bayT=toward(m.bayT??0,opening?1:0,dt/(opening?.24:.57));
    for(const o of m.bayDoors??[]){
      o.rotation.z=o.userData.side*1.68*smooth(m.bayT);
      const frame=o.getObjectByName('inner-frame');if(frame)frame.visible=m.bayT>.22;
    }
    const contents=m.stores?.getObjectByName('bay-rounds');
    if(contents)contents.visible=m.bayT>.04;
  }
  // air brake: the surfaces split over about a second. Twin rudders (or all-moving fins) toe out against each other,
  // ailerons both rise as spoilers and elevons rise a little: what jets without a separate brake panel do.
  a.brkT = toward(a.brkT, s.brk ? 1 : 0, dt * 1.2);
  // jets with speed-brake panels (the panel's side value is its opening angle) use those instead
  let fins = 0, panels = false;
  for (const c of m.cs) { if (c.kind === 'rud' || c.kind === 'fin') fins++; if (c.kind === 'brake') panels = true; }
  const split = fins >= 2 && !panels ? a.brkT : 0, spoil = panels ? 0 : a.brkT;

  for (const c of m.cs) {
    let d = 0; // trailing edge down, radians
    switch (c.kind) {
      case 'ail': d = -c.side * s.cr * 0.35 - spoil * 0.4; break;
      case 'elevon': d = -c.side * s.cr * 0.28 - s.cp * 0.28 - spoil * 0.15; break;
      case 'brake': d = -a.brkT * c.side; break;
      case 'stab': d = -s.cp * 0.3 - c.side * s.cr * 0.12; break;
      case 'canard': d = s.cp * 0.32 + a.flapT * 0.1; break;
      case 'levcon': d = s.cp * 0.25; break;
      case 'rud': case 'fin': d = clamp(s.cy + s.cr * 0.15, -1, 1) * (c.kind === 'fin' ? 0.3 : 0.4) + c.side * split * (c.kind === 'fin' ? 0.35 : 0.5); break;
      case 'flap': d = a.flapT * 0.55; break;
      case 'spoiler': d = -Math.max(0,-c.side*s.cr)*.49 - spoil*.12; break;
    }
    poseSurface(c.o, -d, c.kind);
  }

  // gear: doors open over the first 35% of the cycle, legs travel over the rest
  const td = smooth(clamp(a.gearT / .30,0,1)), tl=smooth(clamp((a.gearT-.30)/.70,0,1));
  if(m.parts)animateRig(m.parts,s,{down:tl,doors:td,bay:smooth(m.bayT??0),flap:a.flapT,brake:a.brkT,canopy:smooth(a.canT)});
  for(const o of m.wellCovers??[]){
    if(o.userData.role==='wellLeaf'){
      o.rotation.z=o.userData.side*1.64*td;
      const frame=o.getObjectByName('inner-frame');if(frame)frame.visible=td>.18;continue;
    }
    o.visible=td<.999;
    o.rotation.z=o.userData.side*1.52*td;
    o.scale.x=1-.995*td;
  }
  for (const g of m.gearParts) {
    const f = g.door ? 1 - td : 1 - tl;
    g.o.quaternion.copy(g.q0).multiply(Q.setFromAxisAngle(g.ax, g.ang * f));
    if (g.door) { if (g.o.userData.flush) g.o.visible = td > .01; }
    else {
      // Internal bays are not modelled through the wing. Cull only the
      // obscured end of the painted leg's travel at both detail levels.
      const art = m.root.userData.air?.appearance;
      const limit = g.o.position.x ? tuckedAt[art] : (art === 'f117' || art === 'superetendard') ? .16 : undefined;
      g.o.visible = tl > (limit ?? .02);
    }
  }
  if (m.gear) m.gear.visible = true;

  if(m.canopyHinge){
    const h=m.canopyHinge,t=smooth(a.canT),b=h.userData.slide;
    if(b)h.position.set(b[0],b[1]+.105*smooth(Math.min(1,a.canT*4)),b[2]-b[3]*t);
    else h.rotation.x=(h.userData.forwardOpen?.78:-.85)*t;
    if (m.f4eFront) m.f4eFront.rotation.x = h.rotation.x;
  }

  // Keep fan motion tied to engine power even with the brakes held.
  turnPaint(m.fans,power,fxDt);

  // nozzles: close up as dry thrust rises, open wide in afterburner; vectoring follows pitch and yaw
  // Only the painted tips flare. The collar and the plume axis stay seated.
  const open = 0.14 * (1 - a.thrT) * (1 - a.abT) + a.abT;
  // 2D nozzles (F-22): each flap turns on its own hinge. Exit area: open at idle, closing with dry thrust, opening wide in
  // afterburner; pitch vectoring deflects both flaps together by up to 20 degrees, and the plume turns with them.
  const flap = -0.03 - 0.1 * a.thrT + 0.29 * a.abT;
  const ease = 1 - Math.exp(-dt * 8);
  // A fixed tail keeps a zero pose even at full stick. Only the models
  // explicitly painted with a moving anchor opt in to a visual tilt.
  const moving = !!m.flames[0]?.userData.paintAnchor && !stopped;
  const real = s.vecP !== undefined && isFinite(s.vecP);
  // a nose-up nozzle angle tips the exit up, as a full pull did (-0.35 rad); the flight model already rate-limits it
  a.vec2d = moving ? (real ? a.vec2d + (clamp(-s.vecP!, -0.6, 0.6) - a.vec2d) * (1 - Math.exp(-dt * 20)) : a.vec2d + (clamp(-s.cp, -1, 1) * 0.35 - a.vec2d) * ease) : 0;
  // All effects follow the same painted tail pose, including the transparent
  // distortion pass. Neither angle is fed back to the flight controller.
  const pitch = real ? a.vec2d : a.vec2d * .93;
  const yaw = moving ? (real ? clamp(s.vecY ?? 0, -0.6, 0.6) : clamp(s.cy, -1, 1) * .194) : 0;
  for (const n of m.noz) {
    if (n.kind === 'cd' || n.kind === 'tvc') {
      for (const child of n.o.children) {
        const mesh = child as THREE.Mesh;
        if (mesh.morphTargetDictionary?.petalOpen === 0) mesh.morphTargetInfluences![0] = open;
      }
    }
    if (n.kind === 'tvc') {
      n.o.rotation.x = pitch;
      n.o.rotation.y = stopped ? 0 : n.o.rotation.y + (yaw - n.o.rotation.y) * ease;
    }
    if (n.kind === 'flapU') n.o.rotation.x = flap + a.vec2d;
    if (n.kind === 'flapL') n.o.rotation.x = -flap + a.vec2d;
  }
  for (let i = 0; i < m.flames.length; i++) {
    const f = m.flames[i], anchor = f.userData.paintAnchor;
    if (!anchor) continue;
    const flat = f.userData.vec2d;
    f.rotation.x = flat ? a.vec2d : pitch;
    f.rotation.y = stopped || flat ? 0 : f.rotation.y + (yaw - f.rotation.y) * ease;
    f.position.set(0,0,-anchor.inset).applyQuaternion(f.quaternion);
    f.position.x += anchor.x; f.position.y += anchor.y; f.position.z += anchor.z;
    // Opposing flap opening offsets cancel; a.vec2d already is their
    // exact mean. No per-frame array allocation or second axis rotation.
    const h = m.hazes[i];
    if (h) {h.position.copy(f.position); h.quaternion.copy(f.quaternion);}
  }

  // swing wings sweep back as speed builds
  for (const w of m.swing) {
    const sweep = w.min + (w.max - w.min) * clamp((s.speed - 140) / 140, 0, 1);
    w.o.rotation.y = w.side * (sweep - w.min);
  }
  for (const r of m.ramps) r.rotation.x = -0.22 * clamp((s.speed - 200) / 150, 0, 1);

  // Dry power has a short incandescent plume. Only reheat gets the shock-cell sequence.
  for (const fm of m.flameMats) {
    const u = fm.uniforms;
    u.uFast.value = THREE.MathUtils.smoothstep(s.speed/u.uTopSpeed.value,.38,1);
    u.uFlash.value = lit ? Math.sin(Math.PI*a.abT)**2 : 0;
    u.uTime.value = s.t; u.uAB.value = a.abT; u.uThr.value = a.thrT;
    u.uPlumeFlow.value = advancePlumeFlow(u.uPlumeFlow.value, a.thrT, a.abT, fxDt);
    u.uRingFront.value = toward(u.uRingFront.value, lit ? 1 : 0, fxDt * (lit ? 1 : 2.5));
  }
  const run = a.thrT > 0.04 || a.abT > 0.02;
  const fast=m.flameMats[0]?.uniforms.uFast.value??0;
  const stretch=(profile?.reach??1)*(.42+.26*a.thrT+(.36+.18*fast)*THREE.MathUtils.smoothstep(a.abT,0,1));
  const heatOnly = m.hazes.length && ['a10','f117'].includes(m.root.userData.air?.appearance);
  for (const f of m.flames) { f.visible = run && !heatOnly; f.scale.set(1, 1, stretch); }
  // liner glow: bright enough to read as hot metal in afterburner without washing out the nozzle structure
  const light = Math.max(a.thrT, a.abT);
  const warm=THREE.MathUtils.smoothstep(light,0,.12);
  for (const g of m.glowMats) {
    g.emissive.setRGB(.92,.026+.096*a.thrT+.25*a.abT,.006+.025*a.thrT+.105*a.abT);
    g.emissiveIntensity=(profile?.boost?1:.48)*(.82*warm+.94*a.thrT+1.76*a.abT);
  }
  // heat shimmer: present from high dry power, longer in afterburner; the ripples stream aft with the exhaust
  // Avoid the framebuffer copy once the distortion has faded to zero.
  const hot = s.haze && light > 0.5;
  // the ripple phase is integrated from the stream rate, so lighting or cancelling the afterburner changes how fast
  // the ripples flow without jumping them to a new position
  a.hazePh = (a.hazePh + dt * (1.6 + a.abT * 1.4)) % 64;
  for (const h of m.hazes) {
    h.visible = !!hot;
    if (!hot) continue;
    h.scale.set(1, 1, 0.5 + 0.5 * a.thrT + 0.7 * a.abT);
    const u = ((h.children[0] as THREE.Mesh).material as THREE.ShaderMaterial).uniforms;
    u.uRipple.value.z = (s.t * 0.13) % 64; u.uRipple.value.w = -a.hazePh;
    // the hotter afterburner exhaust bends the view further
    u.uStrength.value = (0.25 + 0.15 * a.abT) * THREE.MathUtils.smoothstep(light, 0.5, 0.75);
  }
}
