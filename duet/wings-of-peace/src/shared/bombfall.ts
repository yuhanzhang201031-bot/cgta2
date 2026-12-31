// Shared by the server (airfield hits), AI bombers and the player's drop box, so all three agree.
import type { Airfield } from './world';

/** Inside an airfield's target box: the runway plus the apron and hangars on its right (across -80..300 m). */
export function onAirfieldBox(af: Airfield, x: number, z: number, pad = 0) {
  const dx = x - af.x, dz = z - af.z, ux = Math.sin(af.heading), uz = Math.cos(af.heading);
  const along = dx * ux + dz * uz, across = dx * uz - dz * ux;
  return Math.abs(along) < af.length / 2 + 60 + pad && across > -80 - pad && across < 300 + pad;
}
/** Middle of an airfield's target box (on the apron side of the runway). */
export function airfieldAim(af: Airfield): [number, number] {
  return [af.x + Math.cos(af.heading) * 110, af.z - Math.sin(af.heading) * 110];
}

export interface Fall { x: number; y: number; z: number; t: number; hit: boolean }
/**
 * Free fall of a bomb released at (x, y - 1.4, z) with the aircraft's velocity: the same steps as the server's bomb
 * (gravity bending the path, drag). burstH > 0 stops that high above the ground (nuclear air burst). onPoint, when
 * given, receives every fifth point for drawing.
 */
export function predictFall(heightAt: (x: number, z: number) => number, x: number, y: number, z: number, vx: number, vy: number, vz: number,
  burstH = 0, onPoint?: (x: number, y: number, z: number) => void): Fall {
  let speed = Math.max(1, Math.hypot(vx, vy, vz)), dx = vx / speed, dy = vy / speed, dz = vz / speed, t = 0;
  y -= 1.4;
  const dt = 0.1;
  for (let i = 0; i < 1200; i++) {
    speed = Math.max(60, speed + (-dy * 9.81 - speed * speed * 0.00002) * dt);
    dy -= (9.81 * dt) / Math.max(60, speed);
    const l = Math.hypot(dx, dy, dz); dx /= l; dy /= l; dz /= l;
    x += dx * speed * dt; y += dy * speed * dt; z += dz * speed * dt; t += dt;
    if (onPoint && i % 5 === 0) onPoint(x, y, z);
    const gy = Math.max(0, heightAt(x, z));
    if (y <= gy + burstH && (t > 2 || !burstH)) return { x, y, z, t, hit: true };
  }
  return { x, y, z, t, hit: false };
}
