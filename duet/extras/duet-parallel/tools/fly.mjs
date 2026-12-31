// A player made of real inputs: mouse movement (or a finger drag) to steer, the keyboard for weapons.
export function pilot(H) {
  const { w } = H, g = () => H.app.game, key = (code, down = true) => w.dispatchEvent(new w.KeyboardEvent(down ? 'keydown' : 'keyup', { code, key: code, bubbles: true }));
  const tap = async (code) => { key(code); await H.frame(); key(code, false); await H.frame(); };
  const steer = (tx, ty, tz) => { const G = g(), s = G.local; if (!s) return; const dx = tx - s.x, dy = ty - s.y, dz = tz - s.z, yaw = Math.atan2(dx, dz), pit = Math.atan2(dy, Math.hypot(dx, dz)); const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)); const k = 0.0022 * (H.app.settings.sensitivity || 1); G.input.c.lookDX -= Math.max(-90, Math.min(90, wrap(yaw - G.camYaw) / k)); G.input.c.lookDY -= Math.max(-90, Math.min(90, (pit - G.camPitch) / k)); };
  return { g, key, tap, steer };
}
