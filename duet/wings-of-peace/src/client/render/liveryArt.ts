// Artwork for the V166 liveries, drawn with the 2D canvas at runtime: three original anime (二次元) pilot characters,
// plain display-team numbers, the commemorative fin art and a few small emblems. Everything here is an original
// drawing; no existing character, franchise, team emblem or logo is reproduced. The characters are drawn in a
// chibi (big head) style as friendly pilots in flight gear.
//
// Each function draws into a canvas of W x H pixels (decals.ts sizes the canvas to the decal's aspect ratio).

type G = CanvasRenderingContext2D;
/** Art supplied at run time (the private skin's picture, privateSkin.ts); never bundled with the game. */
const EXTRA = new Map<string, (g: G, W: number, H: number) => void>();
export const addLiveryArt = (id: string, draw: (g: G, W: number, H: number) => void) => { EXTRA.set(id, draw); };
const FONT = 'system-ui, -apple-system, "Segoe UI", Roboto, "Noto Sans", "Noto Sans CJK SC", "PingFang SC", "Microsoft YaHei", "WenQuanYi Zen Hei", Arial, sans-serif';

interface Pilot {
  name: string; cjk: string;
  hair: string; hairDark: string; hairLight: string;
  eye: string; eyeDark: string;
  skin: string; blush: string;
  jacket: string; jacketDark: string; scarf: string;
  accent: string; accent2: string;
  style: 'bob' | 'twin' | 'long';
}
export const PILOTS: Record<'sora' | 'sakura' | 'yoru', Pilot> = {
  // 晴空 Sora: sky-blue bob, amber eyes, aviator goggles pushed up, white jacket and a blue scarf
  sora: { name: 'SORA', cjk: '晴空', hair: '#5fb2ea', hairDark: '#2f7fc0', hairLight: '#a9dcfb', eye: '#f0a52a', eyeDark: '#9a5a10',
    skin: '#ffe6d6', blush: 'rgba(255,128,128,0.42)', jacket: '#f6f7fb', jacketDark: '#c9d3e2', scarf: '#3d8fd6', accent: '#ff9a3c', accent2: '#ffd34d', style: 'bob' },
  // 樱 Sakura: pink twin tails, green eyes, a blossom clip and a headset, pink scarf
  sakura: { name: 'SAKURA', cjk: '樱', hair: '#f39ab9', hairDark: '#d3628f', hairLight: '#ffd0e0', eye: '#3dbb86', eyeDark: '#1d6e4c',
    skin: '#ffe8dc', blush: 'rgba(255,110,140,0.45)', jacket: '#4a5468', jacketDark: '#333a4a', scarf: '#ef6f9f', accent: '#ffffff', accent2: '#ffc1d6', style: 'twin' },
  // 夜星 Yoru: long lavender-silver hair, gold eyes, a crescent-and-star hair ornament, navy jacket
  yoru: { name: 'YORU', cjk: '夜星', hair: '#c7bdf0', hairDark: '#8a7cc9', hairLight: '#eeeaff', eye: '#f2c84b', eyeDark: '#a5781a',
    skin: '#fde8df', blush: 'rgba(255,120,150,0.32)', jacket: '#262a5c', jacketDark: '#171a40', scarf: '#8d7ee0', accent: '#f2d27a', accent2: '#fff3c4', style: 'long' },
};

function star(g: G, cx: number, cy: number, r: number, points = 5, inner = 0.45, rot = -Math.PI / 2) {
  g.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = rot + (i * Math.PI) / points, rr = i % 2 ? r * inner : r;
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }
  g.closePath();
}
function sparkle(g: G, cx: number, cy: number, r: number, col: string) {
  g.fillStyle = col; g.beginPath();
  g.moveTo(cx, cy - r); g.quadraticCurveTo(cx, cy, cx + r, cy); g.quadraticCurveTo(cx, cy, cx, cy + r);
  g.quadraticCurveTo(cx, cy, cx - r, cy); g.quadraticCurveTo(cx, cy, cx, cy - r); g.fill();
}
function petal(g: G, cx: number, cy: number, r: number, rot: number, col: string) {
  g.save(); g.translate(cx, cy); g.rotate(rot); g.fillStyle = col; g.beginPath();
  g.moveTo(0, 0); g.bezierCurveTo(-r * 0.7, -r * 0.35, -r * 0.6, -r * 1.05, -r * 0.12, -r * 1.0);
  g.lineTo(0, -r * 0.86); g.lineTo(r * 0.12, -r * 1.0);
  g.bezierCurveTo(r * 0.6, -r * 1.05, r * 0.7, -r * 0.35, 0, 0); g.fill(); g.restore();
}
function blossom(g: G, cx: number, cy: number, r: number, col: string, mid: string) {
  for (let i = 0; i < 5; i++) petal(g, cx, cy, r, (i * Math.PI * 2) / 5, col);
  g.fillStyle = mid; g.beginPath(); g.arc(cx, cy, r * 0.18, 0, Math.PI * 2); g.fill();
}
function crescent(g: G, cx: number, cy: number, r: number, col: string) {
  g.fillStyle = col; g.beginPath(); g.arc(cx, cy, r, 0.35 * Math.PI, 1.65 * Math.PI, false);
  g.arc(cx + r * 0.42, cy - r * 0.08, r * 0.82, 1.62 * Math.PI, 0.38 * Math.PI, true); g.closePath(); g.fill();
}

/** One eye: white, iris with a soft gradient, pupil, two highlights and a heavy upper lash line. side -1 = left. */
function eye(g: G, x: number, y: number, s: number, p: Pilot, side: number) {
  const rx = s * 0.17, ry = s * 0.235;
  g.save();
  g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); g.clip();
  const gr = g.createLinearGradient(x, y - ry, x, y + ry);
  gr.addColorStop(0, p.eyeDark); gr.addColorStop(0.55, p.eye); gr.addColorStop(1, '#fff6d8');
  g.fillStyle = gr; g.beginPath(); g.ellipse(x + side * rx * 0.05, y + ry * 0.12, rx * 0.88, ry * 0.86, 0, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(20,10,30,0.85)'; g.beginPath(); g.ellipse(x + side * rx * 0.05, y + ry * 0.16, rx * 0.4, ry * 0.42, 0, 0, Math.PI * 2); g.fill();
  g.restore();
  g.fillStyle = '#ffffff';
  g.beginPath(); g.ellipse(x - rx * 0.32, y - ry * 0.3, rx * 0.3, ry * 0.24, -0.4, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.arc(x + rx * 0.35, y + ry * 0.38, rx * 0.13, 0, Math.PI * 2); g.fill();
  // upper lash line, thicker toward the outer corner, with a small flick
  g.strokeStyle = '#2a1a2a'; g.lineCap = 'round'; g.lineWidth = s * 0.045;
  g.beginPath(); g.ellipse(x, y + ry * 0.05, rx * 1.08, ry * 1.02, 0, Math.PI * 1.12, Math.PI * 1.88); g.stroke();
  g.beginPath(); g.moveTo(x + side * rx * 1.0, y - ry * 0.55); g.lineTo(x + side * rx * 1.35, y - ry * 0.78); g.stroke();
  // brow
  g.strokeStyle = p.hairDark; g.lineWidth = s * 0.025;
  g.beginPath(); g.moveTo(x - rx * 0.8, y - ry * 1.45 - side * s * 0.01); g.quadraticCurveTo(x, y - ry * 1.7, x + rx * 0.8, y - ry * 1.45 + side * s * 0.01); g.stroke();
}

/** Bangs: a row of pointed locks across the forehead, between x0 and x1 with the lock tips at yTip. */
function bangs(g: G, cx: number, cy: number, s: number, p: Pilot) {
  const top = cy - s * 1.02, base = cy - s * 0.2;
  const tips: [number, number][] = [[-0.98, 0.42], [-0.72, 0.05], [-0.5, 0.0], [-0.3, -0.12], [-0.05, 0.02], [0.18, -0.1], [0.42, 0.02], [0.66, -0.02], [0.92, 0.38]];
  const gr = g.createLinearGradient(cx, top, cx, base);
  gr.addColorStop(0, p.hairLight); gr.addColorStop(0.45, p.hair); gr.addColorStop(1, p.hairDark);
  g.fillStyle = gr; g.beginPath();
  g.moveTo(cx - s * 1.02, cy + s * 0.15);
  g.bezierCurveTo(cx - s * 1.12, top, cx + s * 1.12, top, cx + s * 1.02, cy + s * 0.15);
  for (let i = tips.length - 1; i >= 0; i--) {
    const [tx, ty] = tips[i], x = cx + tx * s, y = base + ty * s;
    const nx = i > 0 ? cx + (tips[i - 1][0] + tx) * 0.5 * s : cx - s * 1.02;
    g.quadraticCurveTo(x + s * 0.06, y - s * 0.18, x, y);
    g.quadraticCurveTo(x - s * 0.03, y - s * 0.22, nx, base - s * 0.3);
  }
  g.closePath(); g.fill();
  // glossy band across the crown
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = s * 0.05; g.lineCap = 'round';
  g.beginPath(); g.arc(cx, cy - s * 0.1, s * 0.78, Math.PI * 1.22, Math.PI * 1.42); g.stroke();
  g.beginPath(); g.arc(cx, cy - s * 0.1, s * 0.78, Math.PI * 1.52, Math.PI * 1.66); g.stroke();
}

/**
 * A chibi head and shoulders, centred on (cx, cy) with head radius s. `smile` 0 = gentle closed smile, 1 = open
 * cheerful smile. `bust` draws the jacket and scarf below the head.
 */
export function drawPilot(g: G, key: keyof typeof PILOTS, cx: number, cy: number, s: number, smile = 1, bust = true) {
  const p = PILOTS[key];
  g.save(); g.lineJoin = 'round';
  // back hair
  g.fillStyle = p.hairDark;
  if (p.style === 'long') {
    g.beginPath(); g.moveTo(cx - s * 1.05, cy - s * 0.3);
    g.bezierCurveTo(cx - s * 1.35, cy + s * 0.9, cx - s * 1.25, cy + s * 1.9, cx - s * 0.75, cy + s * 2.15);
    g.lineTo(cx + s * 0.75, cy + s * 2.15);
    g.bezierCurveTo(cx + s * 1.25, cy + s * 1.9, cx + s * 1.35, cy + s * 0.9, cx + s * 1.05, cy - s * 0.3); g.closePath(); g.fill();
  } else if (p.style === 'twin') {
    for (const sd of [-1, 1]) {
      g.beginPath(); g.moveTo(cx + sd * s * 0.85, cy - s * 0.65);
      g.bezierCurveTo(cx + sd * s * 1.9, cy - s * 0.4, cx + sd * s * 1.85, cy + s * 1.2, cx + sd * s * 1.45, cy + s * 1.95);
      g.bezierCurveTo(cx + sd * s * 1.35, cy + s * 1.3, cx + sd * s * 1.15, cy + s * 0.3, cx + sd * s * 0.82, cy - s * 0.15); g.closePath(); g.fill();
      g.fillStyle = p.hair; g.beginPath(); g.moveTo(cx + sd * s * 0.95, cy - s * 0.55);
      g.bezierCurveTo(cx + sd * s * 1.7, cy - s * 0.3, cx + sd * s * 1.65, cy + s * 0.9, cx + sd * s * 1.42, cy + s * 1.6);
      g.bezierCurveTo(cx + sd * s * 1.38, cy + s * 0.9, cx + sd * s * 1.2, cy + s * 0.2, cx + sd * s * 0.9, cy - s * 0.2); g.closePath(); g.fill();
      g.fillStyle = p.hairDark;
      // ribbon tie
      g.fillStyle = p.scarf; g.beginPath(); g.ellipse(cx + sd * s * 0.98, cy - s * 0.62, s * 0.16, s * 0.1, sd * 0.5, 0, Math.PI * 2); g.fill();
      g.fillStyle = p.hairDark;
    }
  }
  g.beginPath(); g.ellipse(cx, cy - s * 0.05, s * 1.06, s * 1.02, 0, Math.PI, Math.PI * 2); g.fill();
  if (p.style !== 'twin') {
    g.beginPath(); g.moveTo(cx - s * 1.06, cy - s * 0.05);
    g.bezierCurveTo(cx - s * 1.12, cy + s * 0.6, cx - s * 0.95, cy + s * 0.95, cx - s * 0.78, cy + s * 1.05);
    g.lineTo(cx + s * 0.78, cy + s * 1.05);
    g.bezierCurveTo(cx + s * 0.95, cy + s * 0.95, cx + s * 1.12, cy + s * 0.6, cx + s * 1.06, cy - s * 0.05); g.closePath(); g.fill();
  }
  if (bust) {
    // jacket, collar and scarf
    const top = cy + s * 0.95;
    g.fillStyle = p.jacket; g.beginPath(); g.moveTo(cx - s * 0.32, top);
    g.bezierCurveTo(cx - s * 1.1, top + s * 0.1, cx - s * 1.35, top + s * 0.5, cx - s * 1.4, top + s * 1.05);
    g.lineTo(cx + s * 1.4, top + s * 1.05); g.bezierCurveTo(cx + s * 1.35, top + s * 0.5, cx + s * 1.1, top + s * 0.1, cx + s * 0.32, top);
    g.closePath(); g.fill();
    g.fillStyle = p.jacketDark;
    for (const sd of [-1, 1]) { g.beginPath(); g.moveTo(cx + sd * s * 0.3, top + s * 0.02); g.lineTo(cx + sd * s * 0.75, top + s * 0.18); g.lineTo(cx + sd * s * 0.38, top + s * 0.62); g.closePath(); g.fill(); }
    g.strokeStyle = p.jacketDark; g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(cx, top + s * 0.4); g.lineTo(cx, top + s * 1.05); g.stroke();
    g.fillStyle = p.skin; g.beginPath(); g.moveTo(cx - s * 0.22, cy + s * 0.75); g.lineTo(cx - s * 0.2, top + s * 0.12); g.lineTo(cx + s * 0.2, top + s * 0.12); g.lineTo(cx + s * 0.22, cy + s * 0.75); g.fill();
    g.fillStyle = p.scarf; g.beginPath(); g.moveTo(cx - s * 0.42, top + s * 0.02);
    g.quadraticCurveTo(cx, top + s * 0.32, cx + s * 0.42, top + s * 0.02); g.lineTo(cx + s * 0.38, top + s * 0.22);
    g.quadraticCurveTo(cx, top + s * 0.5, cx - s * 0.38, top + s * 0.22); g.closePath(); g.fill();
    g.beginPath(); g.moveTo(cx + s * 0.15, top + s * 0.3); g.lineTo(cx + s * 0.38, top + s * 0.88); g.lineTo(cx + s * 0.05, top + s * 0.78); g.closePath(); g.fill();
    // shoulder patch: a small star (no insignia)
    g.fillStyle = p.accent2; star(g, cx - s * 0.95, top + s * 0.62, s * 0.13); g.fill();
  }
  // face
  g.fillStyle = p.skin; g.beginPath(); g.moveTo(cx - s * 0.86, cy - s * 0.25);
  g.bezierCurveTo(cx - s * 0.9, cy + s * 0.45, cx - s * 0.45, cy + s * 0.86, cx, cy + s * 0.9);
  g.bezierCurveTo(cx + s * 0.45, cy + s * 0.86, cx + s * 0.9, cy + s * 0.45, cx + s * 0.86, cy - s * 0.25);
  g.bezierCurveTo(cx + s * 0.8, cy - s * 0.95, cx - s * 0.8, cy - s * 0.95, cx - s * 0.86, cy - s * 0.25); g.fill();
  // cheeks, eyes, nose and mouth
  g.fillStyle = p.blush;
  for (const sd of [-1, 1]) { g.beginPath(); g.ellipse(cx + sd * s * 0.52, cy + s * 0.42, s * 0.17, s * 0.09, 0, 0, Math.PI * 2); g.fill(); }
  eye(g, cx - s * 0.38, cy + s * 0.12, s, p, -1); eye(g, cx + s * 0.38, cy + s * 0.12, s, p, 1);
  g.fillStyle = 'rgba(200,120,110,0.6)'; g.beginPath(); g.arc(cx, cy + s * 0.43, s * 0.022, 0, Math.PI * 2); g.fill();
  if (smile > 0.5) {
    g.fillStyle = '#b8344a'; g.beginPath(); g.moveTo(cx - s * 0.14, cy + s * 0.56);
    g.quadraticCurveTo(cx, cy + s * 0.78, cx + s * 0.14, cy + s * 0.56); g.closePath(); g.fill();
    g.fillStyle = '#ff8d9c'; g.beginPath(); g.ellipse(cx, cy + s * 0.66, s * 0.06, s * 0.035, 0, 0, Math.PI * 2); g.fill();
  } else {
    g.strokeStyle = '#a0404c'; g.lineWidth = s * 0.03; g.lineCap = 'round';
    g.beginPath(); g.moveTo(cx - s * 0.1, cy + s * 0.58); g.quadraticCurveTo(cx, cy + s * 0.65, cx + s * 0.1, cy + s * 0.58); g.stroke();
  }
  // side locks framing the face
  g.fillStyle = p.hair;
  for (const sd of [-1, 1]) {
    g.beginPath(); g.moveTo(cx + sd * s * 0.95, cy - s * 0.35);
    g.bezierCurveTo(cx + sd * s * 1.0, cy + s * 0.3, cx + sd * s * 0.92, cy + s * 0.75, cx + sd * s * 0.75, cy + s * (p.style === 'bob' ? 0.95 : 1.25));
    g.bezierCurveTo(cx + sd * s * 0.72, cy + s * 0.6, cx + sd * s * 0.7, cy + s * 0.1, cx + sd * s * 0.62, cy - s * 0.25); g.closePath(); g.fill();
  }
  bangs(g, cx, cy, s, p);
  // ahoge (the single upright lock), and the character's accessory
  g.fillStyle = p.hair; g.beginPath(); g.moveTo(cx - s * 0.06, cy - s * 0.84);
  g.bezierCurveTo(cx - s * 0.02, cy - s * 1.25, cx + s * 0.28, cy - s * 1.42, cx + s * 0.38, cy - s * 1.3);
  g.bezierCurveTo(cx + s * 0.2, cy - s * 1.3, cx + s * 0.08, cy - s * 1.1, cx + s * 0.1, cy - s * 0.84); g.closePath(); g.fill();
  if (key === 'sora') {
    // goggles pushed up on the forehead
    g.fillStyle = '#5a4436'; g.fillRect(cx - s * 1.02, cy - s * 0.72, s * 2.04, s * 0.12);
    for (const sd of [-1, 1]) {
      g.fillStyle = '#3e3e46'; g.beginPath(); g.ellipse(cx + sd * s * 0.36, cy - s * 0.68, s * 0.27, s * 0.2, 0, 0, Math.PI * 2); g.fill();
      const lg = g.createLinearGradient(cx, cy - s * 0.85, cx, cy - s * 0.5); lg.addColorStop(0, '#ffd6a0'); lg.addColorStop(1, p.accent);
      g.fillStyle = lg; g.beginPath(); g.ellipse(cx + sd * s * 0.36, cy - s * 0.68, s * 0.2, s * 0.14, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx + sd * s * 0.3, cy - s * 0.73, s * 0.06, s * 0.035, -0.4, 0, Math.PI * 2); g.fill();
    }
  } else if (key === 'sakura') {
    // headset with a boom microphone, blossom clip
    g.strokeStyle = '#3a3f4e'; g.lineWidth = s * 0.09; g.beginPath(); g.arc(cx, cy - s * 0.05, s * 1.0, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
    g.fillStyle = '#3a3f4e'; g.beginPath(); g.ellipse(cx - s * 0.98, cy + s * 0.05, s * 0.16, s * 0.24, 0, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#3a3f4e'; g.lineWidth = s * 0.035; g.beginPath(); g.moveTo(cx - s * 0.95, cy + s * 0.2); g.quadraticCurveTo(cx - s * 0.75, cy + s * 0.7, cx - s * 0.28, cy + s * 0.66); g.stroke();
    g.fillStyle = '#e94f86'; g.beginPath(); g.arc(cx - s * 0.26, cy + s * 0.66, s * 0.05, 0, Math.PI * 2); g.fill();
    blossom(g, cx + s * 0.62, cy - s * 0.62, s * 0.22, '#ffffff', '#f7b33b');
  } else {
    crescent(g, cx + s * 0.66, cy - s * 0.66, s * 0.2, p.accent);
    g.fillStyle = p.accent2; star(g, cx + s * 0.92, cy - s * 0.88, s * 0.1); g.fill();
  }
  g.restore();
}

/** Fin badge: the character's head in a coloured disc with a white rim. */
function finBadge(g: G, W: number, H: number, key: keyof typeof PILOTS) {
  const p = PILOTS[key], R = Math.min(W, H) * 0.46, cx = W / 2, cy = H / 2;
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  const bg = g.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R * 0.92);
  bg.addColorStop(0, '#ffffff'); bg.addColorStop(1, key === 'yoru' ? '#3b3480' : key === 'sakura' ? '#ffc3d6' : '#9bd3f7');
  g.fillStyle = bg; g.beginPath(); g.arc(cx, cy, R * 0.92, 0, Math.PI * 2); g.fill();
  g.save(); g.beginPath(); g.arc(cx, cy, R * 0.92, 0, Math.PI * 2); g.clip();
  drawPilot(g, key, cx, cy - R * 0.02, R * 0.5, key === 'yoru' ? 0 : 1, true);
  g.restore();
  g.strokeStyle = p.hairDark; g.lineWidth = R * 0.05; g.beginPath(); g.arc(cx, cy, R * 0.95, 0, Math.PI * 2); g.stroke();
}

/** Wing art: the character's portrait with stars, petals or sparkles around it, nose of the aircraft at the top. */
function wingPortrait(g: G, W: number, H: number, key: keyof typeof PILOTS) {
  const p = PILOTS[key], s = Math.min(W, H) * 0.2, cx = W * 0.5, cy = H * 0.4;
  // a soft halo
  const halo = g.createRadialGradient(cx, cy, s * 0.4, cx, cy, s * 2.3);
  halo.addColorStop(0, 'rgba(255,255,255,0.85)'); halo.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = halo; g.beginPath(); g.arc(cx, cy, s * 2.3, 0, Math.PI * 2); g.fill();
  const scatter = [[0.12, 0.15, 1], [0.86, 0.12, 0.8], [0.9, 0.62, 1.1], [0.1, 0.7, 0.9], [0.22, 0.42, 0.6], [0.8, 0.38, 0.7], [0.5, 0.05, 0.6], [0.66, 0.9, 0.8]];
  for (const [u, v, k] of scatter) {
    const x = u * W, y = v * H, r = s * 0.22 * k;
    if (key === 'sakura') petal(g, x, y, r * 1.2, u * 9, '#ffffff');
    else if (key === 'yoru') { g.fillStyle = p.accent2; star(g, x, y, r); g.fill(); }
    else sparkle(g, x, y, r * 1.3, '#ffffff');
  }
  drawPilot(g, key, cx, cy, s, key === 'yoru' ? 0 : 1, true);
  // name plate under the portrait
  const ny = H * 0.86, px = Math.round(H * 0.085);
  g.font = `italic 900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineJoin = 'round'; g.strokeStyle = p.hairDark; g.lineWidth = px * 0.22; g.strokeText(p.name, cx, ny);
  g.fillStyle = '#ffffff'; g.fillText(p.name, cx, ny);
}

/** Side lettering: name, a small star and the name in Chinese characters. */
function sideName(g: G, W: number, H: number, key: keyof typeof PILOTS) {
  const p = PILOTS[key], px = Math.round(H * 0.62);
  g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.font = `italic 900 ${px}px ${FONT}`; g.textAlign = 'left';
  const w1 = g.measureText(p.name).width;
  g.font = `800 ${Math.round(px * 0.8)}px ${FONT}`; const w2 = g.measureText(p.cjk).width;
  const total = w1 + H * 0.9 + w2, k = Math.min(1, (W * 0.94) / total), x0 = (W - total * k) / 2;
  g.save(); g.translate(x0, H / 2); g.scale(k, k);
  g.font = `italic 900 ${px}px ${FONT}`; g.strokeStyle = p.hairDark; g.lineWidth = px * 0.2; g.strokeText(p.name, 0, 0); g.fillStyle = '#ffffff'; g.fillText(p.name, 0, 0);
  g.fillStyle = p.accent2; star(g, w1 + H * 0.45, 0, H * 0.3); g.fill();
  g.font = `800 ${Math.round(px * 0.8)}px ${FONT}`; g.strokeText(p.cjk, w1 + H * 0.9, 0); g.fillStyle = '#ffffff'; g.fillText(p.cjk, w1 + H * 0.9, 0);
  g.restore();
}

/** Plain team number, as worn on the fin and the nose. */
function number(g: G, W: number, H: number, n: number, fill: string, edge: string) {
  const s = String(n), px = Math.round(Math.min(H * 0.9, W * 0.9));
  g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = edge; g.lineWidth = px * 0.12; g.strokeText(s, W / 2, H * 0.53); g.fillStyle = fill; g.fillText(s, W / 2, H * 0.53);
}
const TEAM_NUM: Record<string, [string, string]> = {
  'tm-thunder': ['#ffffff', '#c0202f'], 'tm-blue': ['#f1c22e', '#13224d'], 'tm-knights': ['#ffffff', '#1c4aa3'], 'tm-swifts': ['#ffffff', '#1e2a58'],
  'tm-bayi': ['#ffffff', '#8c1520'], 'tm-suisse': ['#ffffff', '#8f1a12'], 'tm-stars': ['#ffffff', '#8c1520'],
};
const TEAM_NOSE: Record<string, [string, string]> = {
  'tm-thunder': ['#1d2b5e', '#ffffff'], 'tm-blue': ['#f1c22e', '#13224d'], 'tm-knights': ['#d2232c', '#ffffff'], 'tm-swifts': ['#1e2a58', '#ffffff'],
  'tm-bayi': ['#c8202c', '#ffffff'], 'tm-suisse': ['#ffffff', '#8f1a12'], 'tm-stars': ['#c81e2c', '#ffffff'],
};

const NATION_ACCENT: Record<string, [string, string]> = {
  usa: ['#1f2f66', '#b3213a'], russia: ['#1c46a6', '#d2232c'], china: ['#f2c33d', '#ffffff'], france: ['#22348c', '#e2262f'],
  sweden: ['#f6c923', '#ffffff'], korea: ['#1f3e8c', '#cd2b3a'], uk: ['#1f2a5a', '#c8202f'], europe: ['#f3c632', '#ffffff'],
};
/** Commemorative fin art: a laurel ring around stylised wings and the air arm's founding year. */
function commemFin(g: G, W: number, H: number, nation: string, year: string) {
  const [a, b] = NATION_ACCENT[nation] ?? NATION_ACCENT.usa, cx = W / 2, cy = H / 2, R = Math.min(W, H) * 0.44;
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.beginPath(); g.arc(cx, cy, R, 0, Math.PI * 2); g.fill();
  g.strokeStyle = a; g.lineWidth = R * 0.07; g.beginPath(); g.arc(cx, cy, R * 0.93, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#d9ad45';
  for (const sd of [-1, 1]) for (let i = 0; i < 8; i++) {
    const ang = Math.PI / 2 + sd * (0.45 + i * 0.27), x = cx + Math.cos(ang) * R * 0.76, y = cy + Math.sin(ang) * R * 0.76;
    g.save(); g.translate(x, y); g.rotate(ang + sd * 0.9); g.beginPath(); g.ellipse(0, 0, R * 0.12, R * 0.045, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
  // stylised wings
  g.fillStyle = b === '#ffffff' ? a : b;
  for (const sd of [-1, 1]) {
    g.beginPath(); g.moveTo(cx, cy - R * 0.12);
    for (let i = 0; i < 4; i++) { const x = cx + sd * R * (0.2 + i * 0.12), y = cy - R * (0.3 - i * 0.03); g.lineTo(x, y); g.lineTo(x - sd * R * 0.04, y + R * 0.12); }
    g.lineTo(cx, cy + R * 0.05); g.closePath(); g.fill();
  }
  g.fillStyle = a; star(g, cx, cy - R * 0.06, R * 0.13); g.fill();
  if (year) {
    const px = Math.round(R * 0.3); g.font = `900 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = /f[2-6]c[0-9]/.test(a) ? '#8c1520' : a; g.fillText(year, cx, cy + R * 0.38);
  }
}
function commemSide(g: G, W: number, H: number, nation: string, year: string) {
  const [a] = NATION_ACCENT[nation] ?? NATION_ACCENT.usa, s = year ? `AIR FORCE · SINCE ${year}` : 'AIR FORCE';
  let px = Math.round(H * 0.6); g.font = `italic 800 ${px}px ${FONT}`;
  const w = g.measureText(s).width; if (w > W * 0.92) px = Math.floor((px * W * 0.92) / w);
  g.font = `italic 800 ${px}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  g.strokeStyle = a === '#f6c923' || a === '#f2c33d' || a === '#f3c632' ? '#3a2a00' : '#ffffff'; g.lineWidth = px * 0.18; g.strokeText(s, W / 2, H / 2);
  g.fillStyle = a; g.fillText(s, W / 2, H / 2);
}

/**
 * Draw one livery art piece by id. Ids: `ani-<pilot>-fin|wing|side|nose`, `num-<team>-<n>` (fin),
 * `nose-<team>-<n>`, `commem-fin-<nation>-<year>`, `commem-side-<nation>-<year>`, `cross-belly`, `stars-fin`.
 * Returns false for an unknown id.
 */
export function drawLiveryArt(id: string, g: G, W: number, H: number): boolean {
  const extra = EXTRA.get(id); if (extra) { extra(g, W, H); return true; }
  const part = id.split('-');
  if (part[0] === 'ani') {
    const key = part[1] as keyof typeof PILOTS;
    if (!PILOTS[key]) return false;
    if (part[2] === 'fin') finBadge(g, W, H, key);
    else if (part[2] === 'wing') wingPortrait(g, W, H, key);
    else if (part[2] === 'side') sideName(g, W, H, key);
    else if (part[2] === 'nose') {
      const p = PILOTS[key], R = Math.min(W, H) * 0.42;
      if (key === 'sakura') blossom(g, W / 2, H / 2, R, '#ffffff', p.scarf);
      else if (key === 'yoru') { crescent(g, W / 2 - R * 0.2, H / 2, R * 0.9, p.accent); g.fillStyle = p.accent2; star(g, W / 2 + R * 0.55, H / 2 - R * 0.4, R * 0.35); g.fill(); }
      else { g.fillStyle = p.accent2; star(g, W / 2, H / 2, R); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = R * 0.12; g.stroke(); }
    } else return false;
    return true;
  }
  if (part[0] === 'num' || part[0] === 'nose') {
    const team = part[1] + '-' + part[2], n = +part[3] || 1;
    const c = (part[0] === 'num' ? TEAM_NUM : TEAM_NOSE)[team]; if (!c) return false;
    number(g, W, H, n, c[0], c[1]); return true;
  }
  if (part[0] === 'commem') { (part[1] === 'fin' ? commemFin : commemSide)(g, W, H, part[2], part[3] ?? ''); return true; }
  if (id === 'cross-belly') {
    // a plain white cross (Swiss national colours) for the underside of the red-and-white team scheme
    const s = Math.min(W, H), cx = W / 2, cy = H / 2, a = s * 0.2, b = s * 0.48;
    g.fillStyle = '#ffffff'; g.fillRect(cx - a / 2, cy - b, a, b * 2); g.fillRect(cx - b, cy - a / 2, b * 2, a); return true;
  }
  if (id === 'stars-fin') {
    g.fillStyle = '#ffffff';
    for (const [u, v, r] of [[0.5, 0.42, 0.22], [0.22, 0.7, 0.11], [0.78, 0.7, 0.11], [0.32, 0.2, 0.08], [0.7, 0.18, 0.08]]) { star(g, u * W, v * H, r * Math.min(W, H)); g.fill(); }
    return true;
  }
  return false;
}
