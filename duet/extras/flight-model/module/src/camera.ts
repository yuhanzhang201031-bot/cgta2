// Chase-camera hint for post-stall flight: when the nose is far from the flight path the camera should follow the
// path (not the nose, whose heading flips when it points straight up), pull back and rise, so the player can see
// the nose standing up over the trajectory. Pure numbers: the host blends them into its own camera.

import { clamp, smoothstep, DEG, type Q4, type V3, rotate, len } from './vec.ts';

export interface CameraHint {
  /** heading (rad, game yaw convention: atan2(x, z)) the chase camera should sit behind */
  heading: number;
  /** distance multiplier (1 = normal) */
  dist: number;
  /** extra height as a share of the distance */
  lift: number;
  /** 0..1 how much of the hint applies (0 = ordinary flight) */
  weight: number;
}

/**
 * @param q attitude, @param vel world velocity, @param alpha AoA (rad), @param prevHeading last heading (kept when
 * both nose and path point almost vertically so the camera does not spin).
 */
export function cameraHint(q: Q4, vel: V3, alpha: number, prevHeading: number, out: CameraHint = { heading: 0, dist: 1, lift: 0, weight: 0 }): CameraHint {
  const f = rotate(q, { x: 0, y: 0, z: 1 });
  const V = len(vel);
  const w = smoothstep(18 * DEG, 45 * DEG, Math.abs(alpha)) * smoothstep(8, 25, V);
  // blend nose and path directions in the horizontal plane
  const vx = V > 1 ? vel.x / V : 0, vz = V > 1 ? vel.z / V : 0;
  const hx = f.x * (1 - w) + vx * w, hz = f.z * (1 - w) + vz * w;
  const hl = Math.hypot(hx, hz);
  out.heading = hl > 0.15 ? Math.atan2(hx, hz) : prevHeading;
  const pst = smoothstep(25 * DEG, 75 * DEG, Math.abs(alpha));
  out.dist = 1 + 0.55 * pst;
  out.lift = 0.22 * pst;
  out.weight = clamp(w, 0, 1);
  return out;
}
