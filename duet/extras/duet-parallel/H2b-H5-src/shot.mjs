import { makeLayout } from './layout.mjs';
import { join } from 'node:path';
/** one composed picture of the running match: the rendered frame, the HUD canvases, and the HUD panels at their solved places */
export function studio(H, { repo, width, height, touch }) {
  const pub = join(repo, 'public/cgta-menu'), L = makeLayout(H.w, [join(repo, 'src/client/style.css'), join(repo, 'src/client/radarScope.css'), join(repo, 'src/client/engineHud.css'), ...['menu.css', 'menu-mode.css', 'hud-layout.css', 'gear-strip.css'].map((f) => join(pub, f))], width, height, touch);
  const doc = H.w.document, stage = new Set(['view', 'overlay', 'hud', 'touch', 'ui', 'app']);
  const box = (x, y, W, Hh) => ({ x, y, left: x, top: y, width: W, height: Hh, right: x + W, bottom: y + Hh });
  const of = (el) => {
    if (stage.has(el.id) || el === doc.body) return null;
    if (el.classList?.contains('rs-panel')) { const p = el.parentElement.getBoundingClientRect(), W = parseFloat(el.style.width), Hh = parseFloat(el.style.height); return box(p.right - parseFloat(el.style.right) - W, p.bottom - parseFloat(el.style.bottom) - Hh, W, Hh); }
    if (el.parentElement?.classList.contains('rs-panel')) return of(el.parentElement);
    if (el.classList?.contains('wop-rs')) return box(8, 8, width - 16, height - 16);
    return L.boxOf(el) ?? box(0, 0, 0, 0);
  };
  H.setSolver(of);
  const scope = () => H.app.game.hud.scope;
  const relay = () => { L.reset(); scope().observe(); };
  return { L, of, relay,
    async shot(file) {
      relay(); H.draw = true; await H.frame(); await H.frame(); H.draw = false; scope().wait = 0; await H.frame(0.01);
      const c = H.napi.createCanvas(width, height), x = c.getContext('2d'); x.drawImage(H.grab(), 0, 0, width, height);
      const ov = H.cv(doc.querySelector('#overlay')); x.drawImage(ov, 0, 0, width, height);
      L.reset();
      const paint = (el) => { const b = L.boxOf(el); if (!b || !b.width) return; if (el.tagName === 'CANVAS') { x.save(); x.beginPath(); x.roundRect(b.left, b.top, b.width, b.height, 8); x.clip(); x.fillStyle = '#0b1118'; x.fill(); x.drawImage(H.cv(el), b.left, b.top, b.width, b.height); x.restore(); } else L.paint(x, b); };
      for (const el of doc.querySelectorAll('#touch > .tbtn')) if (touch) paint(el);
      for (const el of doc.querySelector('#hud').children) { if (el.classList.contains('wop-rs')) continue; if (/h-(center|board|help)/.test(el.className) && !el.textContent.trim()) continue; if (/h-(board|help|center)/.test(el.className)) continue; paint(el); }
      const p = doc.querySelector('.rs-panel'); if (p && !p.parentElement.hidden && !p.hidden) { const b = of(p); x.save(); x.beginPath(); x.roundRect(b.left, b.top, b.width, b.height, 10); x.fillStyle = '#060d14cc'; x.fill(); x.strokeStyle = p.dataset.alert ? '#ff5a48' : '#98bac466'; x.lineWidth = p.dataset.alert ? 2 : 1; x.stroke(); x.drawImage(H.cv(p.querySelector('canvas')), b.left, b.top, b.width, b.height); x.strokeStyle = '#c9dde8'; x.lineWidth = 2; x.beginPath(); x.moveTo(b.right - 17, b.top + 9); x.lineTo(b.right - 8, b.top + 9); x.stroke(); x.restore(); }
      H.save(c, file);
    },
    /** boxes for the overlap report */
    boxes() { L.reset(); const out = []; for (const el of doc.querySelectorAll('#touch > .tbtn, #hud > *')) { if (el.classList.contains('wop-rs')) continue; const b = L.boxOf(el); if (b && b.width && b.height) out.push([el.className.replace('tbtn ', ''), b]); } const p = doc.querySelector('.rs-panel'); return { scope: p && !p.hidden && !p.parentElement.hidden ? of(p) : null, others: out }; },
  };
}
