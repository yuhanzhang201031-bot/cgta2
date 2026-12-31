// A small layout solver and painter for the match HUD: it evaluates the project's own style sheets (cascade, media
// queries, calc/min/max/clamp, variables, scale) for the absolutely placed panels and touch buttons, so their real
// boxes can be compared, and paints them simply. It is not a browser: text metrics come from the fonts here.
import postcss from 'postcss';
import { transformSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { createCanvas } from '@napi-rs/canvas';

const mctx = createCanvas(8, 8).getContext('2d');
const FONT = 'WenQuanYi Zen Hei, DejaVu Sans, sans-serif';
export function makeLayout(w, files, width, height, touch) {
  const rules = []; let order = 0;
  const media = (q) => q.split(',').some((part) => part.split(/\band\b/).every((c) => {
    c = c.trim().replace(/^only\s+/, ''); if (!c || c === 'screen' || c === 'all') return true; if (c.startsWith('not')) return !media(c.slice(3)); if (c === 'print') return false;
    const m = /^\(\s*([\w-]+)\s*(?::\s*([^)]+))?\)$/.exec(c); if (!m) return false; const px = parseFloat(m[2]);
    switch (m[1]) { case 'max-width': return width <= px; case 'min-width': return width >= px; case 'max-height': return height <= px; case 'min-height': return height >= px; case 'orientation': return (m[2].trim() === 'landscape') === (width > height); case 'pointer': case 'any-pointer': return m[2].trim() === (touch ? 'coarse' : 'fine'); case 'hover': case 'any-hover': return m[2].trim() === (touch ? 'none' : 'hover'); case 'prefers-reduced-motion': return m[2].trim() === 'no-preference'; default: return false; }
  }));
  const splitSel = (s) => { const out = []; let d = 0, cur = ''; for (const ch of s) { if (ch === '(' || ch === '[') d++; if (ch === ')' || ch === ']') d--; if (ch === ',' && !d) { out.push(cur.trim()); cur = ''; } else cur += ch; } out.push(cur.trim()); return out; };
  const spec = (s) => { let a = 0, b = 0, c = 0; s = s.replace(/:where\([^()]*(\([^()]*\)[^()]*)*\)/g, ''); a = (s.match(/#[\w-]+/g) ?? []).length; b = (s.match(/\.[\w-]+|\[[^\]]+\]|:(?!:|is|not|has|where)[\w-]+/g) ?? []).length; c = (s.replace(/[#.:][\w-]+|\[[^\]]*\]/g, ' ').match(/(?:^|[\s>+~(])[a-z][\w-]*/gi) ?? []).length; return a * 10000 + b * 100 + c; };
  const add = (css) => { const flat = transformSync(css, { loader: 'css', target: ['safari14'], logLevel: 'silent' }).code; const walk = (n, on) => n.each((x) => { if (x.type === 'atrule') { if (x.name === 'media') walk(x, on && media(x.params)); else if (x.name === 'supports' || x.name === 'layer') walk(x, on); } else if (x.type === 'rule' && on) { const decl = []; x.walkDecls((d) => decl.push([d.prop, d.value, d.important])); for (const sel of splitSel(x.selector)) if (!/::/.test(sel)) rules.push({ sel, sp: spec(sel), o: order++, decl }); } }); walk(postcss.parse(flat), true); };
  for (const f of files) add(readFileSync(f, 'utf8'));
  let cache = new Map();
  const bad = new Set();
  const styleOf = (el) => {
    let s = cache.get(el); if (s) return s;
    const hit = []; for (const r of rules) { if (bad.has(r.sel)) continue; try { if (el.matches(r.sel)) hit.push(r); } catch { bad.add(r.sel); } }
    const got = {}, put = (p, v, imp, sp, o) => { const g = got[p], k = [imp ? 1 : 0, sp, o]; if (!g || k[0] > g.k[0] || (k[0] === g.k[0] && (k[1] > g.k[1] || (k[1] === g.k[1] && k[2] >= g.k[2])))) got[p] = { v, k }; };
    const each = (p, v, i, sp, o) => { if (p === 'inset') { const q = tok(v), t = [q[0], q[1] ?? q[0], q[2] ?? q[0], q[3] ?? q[1] ?? q[0]]; ['top', 'right', 'bottom', 'left'].forEach((n, x) => put(n, t[x], i, sp, o)); } else if (p === 'padding' || p === 'margin') { const q = tok(v), t = [q[0], q[1] ?? q[0], q[2] ?? q[0], q[3] ?? q[1] ?? q[0]]; ['top', 'right', 'bottom', 'left'].forEach((n, x) => put(p + '-' + n, t[x], i, sp, o)); } else if (p === 'padding-inline') { const q = tok(v); put('padding-left', q[0], i, sp, o); put('padding-right', q[1] ?? q[0], i, sp, o); } else if (p === 'font') { const m = /([\d.]+px|clamp\([^/]*\)|calc\([^/]*\))/.exec(v); if (m) put('font-size', m[1], i, sp, o); const wt = /\b([5-9]00|bold)\b/.exec(v); if (wt) put('font-weight', wt[1], i, sp, o); } else put(p, v, i, sp, o); };
    for (const r of hit) for (const [p, v, i] of r.decl) each(p, v, i, r.sp, r.o);
    for (const p of [...el.style ?? []]) each(p, el.style.getPropertyValue(p), false, 1e6, 1e9);
    s = {}; for (const p in got) s[p] = got[p].v; cache.set(el, s); return s;
  };
  function tok(v) { const out = []; let d = 0, cur = ''; for (const ch of v.trim()) { if (ch === '(') d++; if (ch === ')') d--; if (/\s/.test(ch) && !d) { if (cur) out.push(cur); cur = ''; } else cur += ch; } if (cur) out.push(cur); return out; }
  const variable = (el, n) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const v = styleOf(e)[n]; if (v !== undefined) return v; } };
  const subst = (el, v) => { for (let i = 0; i < 600 && /var\(/.test(v); i++) { const a = v.indexOf('var('); let d = 0, b = a + 3; for (; b < v.length; b++) { if (v[b] === '(') d++; if (v[b] === ')' && !--d) break; } const inner = v.slice(a + 4, b), c = inner.indexOf(','), n = (c < 0 ? inner : inner.slice(0, c)).trim(), r = variable(el, n) ?? (c < 0 ? '0' : inner.slice(c + 1)); v = v.slice(0, a) + '(' + r + ')' + v.slice(b + 1); } return v; };
  const len = (el, v, base) => { // px, or null for auto
    if (v === undefined || v === null) return null; v = subst(el, String(v)).trim(); if (/^\(*\s*(auto|none|max-content|fit-content|min-content|normal|initial)/.test(v)) return null;
    let js = v.replace(/env\([^)]*\)/g, (m) => { const c = m.indexOf(','); return c < 0 ? '0' : '(' + m.slice(c + 1); }).replace(/calc\(/g, '(').replace(/clamp\(/g, 'CL(').replace(/\bmin\(/g, 'Math.min(').replace(/\bmax\(/g, 'Math.max(').replace(/\bsign\(/g, 'Math.sign(')
      .replace(/([\d.]+)px/g, '($1)').replace(/([\d.]+)d?vw/g, `($1*${width / 100})`).replace(/([\d.]+)d?vh/g, `($1*${height / 100})`).replace(/([\d.]+)%/g, `($1*${base / 100})`).replace(/([\d.]+)r?em/g, '($1*14)');
    if (!/^[\d\s.()+\-*/,MathinxsgmCLe]*$/.test(js)) return null; try { const r = new Function('CL', 'return ' + js)((a, b, c) => Math.min(Math.max(a, b), c)); return Number.isFinite(r) ? r : null; } catch { return null; }
  };
  const inh = (el, p) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const v = styleOf(e)[p]; if (v !== undefined && v !== 'inherit') return v; } };
  const fs = (el) => len(el, inh(el, 'font-size') ?? '14px', 14) ?? 14;
  const hidden = (el) => { const s = styleOf(el); return el.hidden || s.display === 'none' || s.visibility === 'hidden'; };
  const text = (el, str) => { mctx.font = `${/bold|[6-9]00/.test(inh(el, 'font-weight') ?? '') ? 'bold ' : ''}${fs(el)}px ${FONT}`; return mctx.measureText(str).width; };
  // ---- in-flow layout: returns a box tree {el, x, y, w, h, kids, text}
  const flow = (el, maxW, parH = null) => {
    const s = styleOf(el), pad = (k) => len(el, s['padding-' + k], width) ?? 0, pl = pad('left'), pr = pad('right'), pt = pad('top'), pb = pad('bottom');
    let W = len(el, s.width, maxW), Hh = /%/.test(s.height ?? '') ? (parH === null ? null : len(el, s.height, parH)) : len(el, s.height, height); const minW = len(el, s['min-width'], maxW) ?? 0, mxW = len(el, s['max-width'], maxW) ?? 1e9, minH = len(el, s['min-height'], height) ?? 0;
    const inner = (W ?? Math.min(maxW, mxW)) - pl - pr; const kids = []; const gapv = len(el, s.gap, 0) ?? 0, disp = s.display ?? (/^(SPAN|B|I|KBD|A|SUMMARY)$/.test(el.tagName) ? 'inline' : 'block');
    const nodes = [...el.childNodes].filter((n) => !(el.tagName === 'DETAILS' && !el.open && n.nodeName !== 'SUMMARY')).filter((n) => (n.nodeType === 3 && n.textContent.trim()) || (n.nodeType === 1 && !hidden(n) && !/absolute|fixed/.test(styleOf(n).position ?? '')));
    const leaf = (n) => { const str = n.textContent.replace(/\s+/g, ' ').trim(); return { el, text: str, w: text(el, str), h: fs(el) * 1.3, x: 0, y: 0, kids: [] }; };
    let cw = 0, chh = 0;
    if (/flex|grid/.test(disp) && (/grid/.test(disp) || !/column/.test(s['flex-direction'] ?? ''))) {
      const cols = /grid/.test(disp) ? tok(s['grid-template-columns'] ?? '1fr') : []; let x = 0;
      nodes.forEach((n, i) => { const b = n.nodeType === 3 ? leaf(n) : flow(n, inner, Hh); const c = len(el, cols[i], inner); if (c !== null && c !== undefined && cols[i]) b.w = Math.max(b.w, c); b.x = x; x += b.w + gapv; chh = Math.max(chh, b.h); kids.push(b); }); cw = Math.max(0, x - gapv); for (const b of kids) b.y = (chh - b.h) / 2;
    } else if (/flex/.test(disp)) { let y = 0; for (const n of nodes) { const b = n.nodeType === 3 ? leaf(n) : flow(n, inner, Hh); b.y = y; y += b.h + gapv; cw = Math.max(cw, b.w); kids.push(b); } chh = Math.max(0, y - gapv); if (/end/.test(s['align-items'] ?? '')) for (const b of kids) b.x = cw - b.w; if (/center/.test(s['align-items'] ?? '')) for (const b of kids) b.x = (cw - b.w) / 2; } else {
      let x = 0, y = 0, lh = 0; for (const n of nodes) { const b = n.nodeType === 3 ? leaf(n) : flow(n, inner, Hh); const inl = n.nodeType === 3 || /inline/.test(styleOf(n).display ?? '') || (/^(SPAN|B|I|KBD|A)$/.test(n.tagName) && !/block|flex|grid/.test(styleOf(n).display ?? '')); if (!inl || x + b.w > inner + 1) { y += lh; lh = 0; x = 0; } const mb = n.nodeType === 1 ? len(n, styleOf(n)['margin-bottom'], inner) ?? 0 : 0, mt = n.nodeType === 1 ? len(n, styleOf(n)['margin-top'], inner) ?? 0 : 0; b.x = x; b.y = y + mt; cw = Math.max(cw, x + b.w); if (inl) { x += b.w + 3; lh = Math.max(lh, b.h); } else { y += b.h + mb + mt; x = 0; } kids.push(b); } chh = y + lh;
    }
    let Wd = W ?? Math.min(mxW, Math.max(minW, cw + pl + pr)); if (W === null && disp === 'block' && !/absolute/.test(s.position ?? '') && el.dataset?.fill) Wd = maxW;
    for (const b of kids) { b.x += pl; b.y += pt; }
    return { el, x: 0, y: 0, w: Wd, h: Hh ?? Math.max(minH, chh + pt + pb), kids };
  };
  const scaleOf = (el) => { const m = /scale\(([\d.]+)\)/.exec(styleOf(el).transform ?? ''); return m ? +m[1] : 1; };
  const boxes = new Map();
  /** outer box of an absolutely placed child of a full-window layer, scale included */
  const boxOf = (el) => {
    if (boxes.has(el)) return boxes.get(el); if (hidden(el)) return null; for (let e = el.parentElement; e && e !== w.document.body; e = e.parentElement) if (hidden(e)) return null;
    const s = styleOf(el), L = len(el, s.left, width), R = len(el, s.right, width), T = len(el, s.top, height), B = len(el, s.bottom, height), t = flow(el, width, height);
    if (el.tagName === 'CANVAS') { t.w = len(el, s.width, width) ?? el.width; t.h = len(el, s.height, height) ?? el.height; }
    if (L !== null && R !== null && len(el, s.width, width) === null) t.w = width - L - R;
    let x = L ?? (R !== null ? width - R - t.w : 0), y = T ?? (B !== null ? height - B - t.h : 0); const k = scaleOf(el), tr = /translate(X)?\(-50%/.test(s.transform ?? ''), o = s['transform-origin'] ?? (tr ? '50% 50%' : '50% 50%');
    if (tr) x -= t.w / 2; if (/translate\(-50%,\s*-50%/.test(s.transform ?? '')) y -= t.h / 2;
    const ox = /left/.test(o) ? 0 : /right/.test(o) ? t.w : t.w / 2, oy = /top/.test(o) ? 0 : /bottom/.test(o) ? t.h : t.h / 2;
    const b = { left: x + ox - ox * k, top: y + oy - oy * k, width: t.w * k, height: t.h * k, k, tree: t }; b.right = b.left + b.width; b.bottom = b.top + b.height; b.x = b.left; b.y = b.top; boxes.set(el, b); return b;
  };
  const color = (el, p) => { let v = styleOf(el)[p]; if (v === undefined) return null; v = subst(el, v).replace(/^\(|\)$/g, (m) => m); const m = /#[0-9a-f]{3,8}\b|rgba?\([^)]*\)/i.exec(v); return m ? m[0] : null; };
  const paint = (c, b, k0 = 1) => { const go = (t, x, y, k) => { x += t.x * k; y += t.y * k; const W = t.w * k, H = t.h * k; if (t.text !== undefined) { c.font = `${/bold|[6-9]00/.test(inh(t.el, 'font-weight') ?? '') ? 'bold ' : ''}${fs(t.el) * k}px ${FONT}`; c.fillStyle = color(t.el, 'color') ?? (() => { for (let e = t.el; e?.nodeType === 1; e = e.parentElement) { const q = color(e, 'color'); if (q) return q; } return '#fff'; })(); c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(t.text, x, y + H / 2); return; } const bg = color(t.el, 'background') ?? color(t.el, 'background-color'), bd = color(t.el, 'border') ?? color(t.el, 'border-color'), r = Math.min(W / 2, H / 2, (/%/.test(styleOf(t.el)['border-radius'] ?? '') ? 1e3 : len(t.el, styleOf(t.el)['border-radius'], W) ?? 0) * k); c.beginPath(); c.roundRect(x, y, W, H, r); if (bg) { c.fillStyle = bg; c.fill(); } if (bd && !/none/.test(styleOf(t.el).border ?? '')) { c.strokeStyle = bd; c.lineWidth = 1.5; c.stroke(); } for (const q of t.kids) { if (t.el.classList.contains('tbtn')) { go({ ...q, x: (t.w - q.w) / 2, y: (t.h - q.h) / 2 }, x, y, k); } else go(q, x, y, k); } }; go({ ...b.tree, x: 0, y: 0 }, b.left, b.top, b.k * k0); };
  return { boxOf, paint, styleOf, len, reset() { cache = new Map(); boxes.clear(); }, bad };
}
