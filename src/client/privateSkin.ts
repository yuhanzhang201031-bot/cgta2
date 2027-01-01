// Redeem codes for private skins. A private skin is a separate, encrypted file (a "bundle") that is not part of the
// game: the game only knows how to open one. Opening needs the redeem code; the key is derived from the code
// (PBKDF2-SHA256, many iterations) and the bundle is decrypted with AES-GCM, so the picture cannot be read from the
// file without the code. Neither codes nor pictures are in the game's source or build.
//
// A private skin is shown only on this device and only on the player's own aircraft: the paint sent to the server,
// and so seen by every other player, stays the ordinary skin chosen in the hangar.
//
// Where a bundle can come from: one carried inside a private build's page, a file the player imports on this device (kept in this browser's storage), or
// `skins/private-skin.bin` next to the game, if whoever built it put one there.
import { addLiveryArt } from './render/liveryArt';
import type { Scheme } from '../shared/liveries';

const BUNDLE_KEY = 'sh-private-bundle', CODE_KEY = 'sh-private-code', ON_KEY = 'sh-private-on';
interface Bundle { v: 1; kdf: 'PBKDF2-SHA256'; iter: number; salt: string; iv: string; data: string }
interface Payload { v: 1; scheme: Scheme; portrait: string; badge: string }

let ready: { scheme: Scheme } | null = null;
const listeners = new Set<() => void>();
export const onPrivateChange = (f: () => void) => { listeners.add(f); return () => listeners.delete(f); };

const b64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** Codes are typed loosely: case, spaces and dashes do not matter, O reads as 0 and I or L as 1. */
export const normaliseCode = (c: string) => c.toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');

async function decrypt(b: Bundle, code: string): Promise<Payload | null> {
  try {
    const subtle = globalThis.crypto?.subtle; if (!subtle) return null;
    const base = await subtle.importKey('raw', new TextEncoder().encode(normaliseCode(code)), 'PBKDF2', false, ['deriveKey']);
    const key = await subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(b.salt), iterations: b.iter }, base, { name: 'AES-GCM', length: 256 }, false, ['decrypt']);
    const plain = await subtle.decrypt({ name: 'AES-GCM', iv: b64(b.iv) }, key, b64(b.data));
    const p = JSON.parse(new TextDecoder().decode(plain)) as Payload;
    return p && p.v === 1 && p.scheme && p.portrait ? p : null;
  } catch { return null; } // wrong code (authentication fails) or a damaged file
}

async function bundles(): Promise<Bundle[]> {
  const out: Bundle[] = [];
  // a private build may carry its bundle inside the page (the single-file offline edition opens from disk, where
  // fetch cannot read files next to it); it is still encrypted and opens only with the code
  const inPage = (globalThis as { __SH_PRIVATE_BUNDLE__?: Bundle }).__SH_PRIVATE_BUNDLE__; if (inPage) out.push(inPage);
  try { const s = localStorage.getItem(BUNDLE_KEY); if (s) out.push(JSON.parse(s)); } catch { /* storage off */ }
  try { const r = await fetch('skins/private-skin.bin', { cache: 'no-store' }); if (r.ok) out.push(await r.json()); } catch { /* none next to the game */ }
  return out.filter((b) => b && b.kdf === 'PBKDF2-SHA256' && b.iv && b.salt && b.data);
}

const loadImage = (src: string) => new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
async function unlock(p: Payload) {
  const [portrait, badge] = await Promise.all([loadImage(p.portrait), loadImage(p.badge ?? p.portrait)]);
  const fit = (img: HTMLImageElement, g: CanvasRenderingContext2D, W: number, H: number, circle: boolean) => {
    const k = Math.min(W / img.width, H / img.height), w = img.width * k, h = img.height * k;
    if (circle) {
      const R = Math.min(W, H) * 0.47;
      g.fillStyle = '#ffffff'; g.beginPath(); g.arc(W / 2, H / 2, R, 0, Math.PI * 2); g.fill();
      g.save(); g.beginPath(); g.arc(W / 2, H / 2, R * 0.93, 0, Math.PI * 2); g.clip();
      g.fillStyle = '#9fd3f2'; g.fillRect(0, 0, W, H);
      g.drawImage(img, (W - w) / 2, (H - h) / 2, w, h); g.restore();
    } else g.drawImage(img, (W - w) / 2, H - h, w, h);
  };
  addLiveryArt('private-wing', (g, W, H) => fit(portrait, g, W, H, false));
  addLiveryArt('private-fin', (g, W, H) => fit(badge, g, W, H, true));
  ready = { scheme: p.scheme };
  listeners.forEach((f) => f());
}

/** Try a code against every bundle on this device. Returns true when it opened one (the code is then remembered here). */
export async function redeem(code: string): Promise<boolean> {
  if (normaliseCode(code).length < 16) return false;
  for (const b of await bundles()) {
    const p = await decrypt(b, code);
    if (p) { try { localStorage.setItem(CODE_KEY, normaliseCode(code)); } catch { /* not kept */ } await unlock(p); return true; }
  }
  return false;
}
/** Keep an imported bundle file in this browser (it stays encrypted until a code opens it). */
export async function importBundle(file: File): Promise<boolean> {
  try { const b = JSON.parse(await file.text()) as Bundle; if (b.kdf !== 'PBKDF2-SHA256' || !b.data) return false; localStorage.setItem(BUNDLE_KEY, JSON.stringify(b)); return true; } catch { return false; }
}
/** Re-open a skin unlocked earlier on this device (at start-up). */
export async function restorePrivate() { try { const c = localStorage.getItem(CODE_KEY); if (c) await redeem(c); } catch { /* nothing */ } }
/** Forget the private skin on this device: the code, the imported file and the choice. */
export function forgetPrivate() { for (const k of [BUNDLE_KEY, CODE_KEY, ON_KEY]) try { localStorage.removeItem(k); } catch { /* */ } ready = null; listeners.forEach((f) => f()); }

export const privateReady = () => !!ready;
export const privateScheme = () => ready?.scheme ?? null;
const onSet = (): Record<string, boolean> => { try { return JSON.parse(localStorage.getItem(ON_KEY) ?? '{}'); } catch { return {}; } };
/** Whether the player wears the private skin on this aircraft (only after a code has opened it). */
export const privateOn = (vid: string) => !!ready && !!onSet()[vid];
export function setPrivateOn(vid: string, on: boolean) { const s = onSet(); if (on) s[vid] = true; else delete s[vid]; try { localStorage.setItem(ON_KEY, JSON.stringify(s)); } catch { /* */ } }
/** The skin id to build the player's own model with: 'private' when chosen and unlocked, else the hangar skin. */
export const ownSkin = (vid: string, skin: string | undefined) => (privateOn(vid) ? 'private' : skin);
