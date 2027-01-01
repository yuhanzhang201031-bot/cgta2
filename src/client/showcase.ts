// Model room: carriers, ship helicopters, pioneer aircraft and the three campaign maps, to look at from every side.
// Loaded on demand from the offline missions page. Credits: ext/carriers/SOURCES.md, ext/f15/SOURCES.md, ext/warmaps/SOURCES.md.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { assets, loadAsset } from './ext/carriers/index.js';
import { catalogue, createF15, disposeF15 } from './ext/f15/index.mjs';
import { loadWarMap, maps } from './ext/warmaps/index.js';
import { getLang } from './i18n';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { makers, rows } from './showcaseModels.js';
import { showcaseWords } from './showcaseWords';

const mapFiles: Record<string, string> = import.meta.glob(['./ext/warmaps/assets/*'], { query: '?url', import: 'default', eager: true });
const GROUPS = ['jets', 'sea', 'land', 'early', 'dream', 'place', 'maps'] as const;
type Group = typeof GROUPS[number];
interface Item { id: string; group: Group; mod?: string; name: string; note: string }
interface Shown { root: THREE.Object3D; free(): void; tick?(dt: number, t: number, cam: THREE.Camera): void; from: THREE.Vector3; at: THREE.Vector3; far: number; near: number; sky?: number; fixed?: boolean; box?: THREE.Box3 }

function items(): Item[] {
  const lang = getLang(), zh = lang === 'zh-CN', w = showcaseWords();
  const en: Record<string, string> = { fujian: 'Fujian', shandong: 'Shandong', ford: 'USS Gerald R. Ford', z20: 'Z-20', mh60r: 'MH-60R', ka27: 'Ka-27', nibuchu: 'Nibuchu', biancheng: 'Biancheng', weimingwan: 'Weimingwan' };
  return [
    ...Object.entries(assets).map(([id, a]) => ({ id, group: 'sea' as const, name: zh ? a.name : en[id]!, note: a.length ? w.metres.replace('{n}', String(a.length)) : w.heli })),
    ...catalogue.map(e => ({ id: e.id, group: 'early' as const, name: zh ? e.zh : e.name, note: String(e.year) })),
    ...rows.map(([group, mod, id, cn, name, note]) => ({ id: mod + '/' + id, group: group as Group, mod, name: zh ? cn : name, note })),
    ...Object.entries(maps).map(([id, m]) => ({ id, group: 'maps' as const, name: zh ? m.name : en[id]!, note: w.map })),
  ];
}
/** these sets have the nose the other way round */
const TURNED = new Set(['f1', 'f5', 'f8']);
function framed(root: THREE.Object3D, k = 1.25, turned = false): Pick<Shown, 'from' | 'at' | 'far' | 'near' | 'box'> {
  const box = new THREE.Box3().setFromObject(root), at = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  const side = turned ? -1 : 1;
  return { box: k > .5 ? box : undefined, at, from: at.clone().add(new THREE.Vector3(side, .55, 1.05 * side).normalize().multiplyScalar(r * 2.1 * k)), far: r * 40, near: r / 200 };
}
async function load(it: Item, signal: AbortSignal): Promise<Shown> {
  if (it.mod) {
    const m = await makers[it.mod]!(THREE, it.id.slice(it.mod.length + 1), new GLTFLoader());
    if (m.root instanceof THREE.LOD) m.root.autoUpdate = false;
    return { ...m, ...framed(m.root, it.mod === 'f34' ? .16 : it.group === 'place' ? .85 : 1.05, TURNED.has(it.mod)) };
  }
  if (it.group === 'early') {
    const root = createF15(THREE, it.id as Parameters<typeof createF15>[1], 'near');
    return { root, free: () => disposeF15(root), ...framed(root) };
  }
  if (it.group === 'sea') {
    const a = await loadAsset(it.id);
    const free = () => a.root.traverse((o: THREE.Object3D) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.geometry.dispose(); for (const v of Object.values(m.material)) if (v instanceof THREE.Texture) v.dispose(); (m.material as THREE.Material).dispose(); });
    return { root: a.root, free, tick: dt => a.update(dt, .12), ...framed(a.root, a.info.kind === 'carrier' ? 1.12 : 1.15) };
  }
  const id = it.id as keyof typeof maps, info = maps[id];
  const m = await loadWarMap(id, { signal, quality: matchMedia('(pointer:coarse)').matches ? 'low' : 'high', readAsset: async (f: string) => {
    const r = await fetch(mapFiles['./ext/warmaps/assets/' + f]!, { signal }); if (!r.ok) throw new Error(f); return r;
  } });
  const [at, from] = info.views.region as [number[], number[]];
  return { root: m.root, free: () => m.dispose(), tick: (_dt, t, cam) => m.update(t, cam), at: new THREE.Vector3(...at), from: new THREE.Vector3(...from), far: 420, near: .03, sky: info.sky, fixed: true };
}

export function openShowcase(close?: () => void) {
  const w = showcaseWords(), list = items();
  const page = document.createElement('section');
  page.id = 'showcase'; page.setAttribute('role', 'dialog'); page.setAttribute('aria-modal', 'true'); page.setAttribute('aria-label', w.title);
  page.innerHTML = `<style>
    #showcase{position:fixed;inset:0;z-index:120;background:#0b1118;color:#dfe8f0;font:15px/1.45 system-ui,sans-serif;display:grid;grid-template-columns:minmax(150px,230px) 1fr}
    #showcase nav{overflow:auto;padding:14px 10px calc(14px + env(safe-area-inset-bottom)) max(10px,env(safe-area-inset-left));background:#101923;border-right:1px solid #ffffff18}
    #showcase h2{font-size:19px;margin:0 4px 6px}#showcase h3{font-size:12px;margin:14px 4px 5px;color:#ffb25f;font-weight:600}
    #showcase nav button{display:flex;justify-content:space-between;gap:8px;width:100%;min-height:42px;margin:3px 0;padding:6px 10px;border:1px solid #ffffff1c;border-radius:6px;background:#16212d;color:inherit;font:inherit;text-align:left;align-items:center}
    #showcase nav button small{color:#93a5b6;white-space:nowrap}#showcase nav button[aria-pressed=true]{border-color:#ffb25f;background:#2a2a20}
    #showcase .stage{position:relative;min-width:0;min-height:0}#showcase canvas{display:block;width:100%;height:100%;touch-action:none}
    #showcase .bar{position:absolute;left:14px;right:14px;top:max(12px,env(safe-area-inset-top));display:flex;justify-content:space-between;align-items:flex-start;pointer-events:none;gap:10px}
    #showcase .bar p{margin:0;padding:6px 10px;border-radius:6px;background:#0b1118b0}#showcase .bar button{pointer-events:auto;min-width:44px;min-height:44px;padding:0 14px;border-radius:6px;border:1px solid #ffffff30;background:#16212d;color:inherit;font:inherit}
    #showcase .hint{position:absolute;left:14px;bottom:max(12px,env(safe-area-inset-bottom));margin:0;padding:5px 10px;border-radius:6px;background:#0b1118b0;font-size:13px}
    @media(max-width:560px){#showcase{grid-template-columns:1fr;grid-template-rows:1fr 38vh}#showcase nav{order:2;border:0;border-top:1px solid #ffffff18}}
  </style><nav></nav><div class="stage"><canvas></canvas><div class="bar"><p role="status"></p><button type="button">${w.back}</button></div><p class="hint">${w.hint}</p></div>`;
  const nav = page.querySelector('nav')!, canvas = page.querySelector('canvas')!, status = page.querySelector('[role=status]')!, stage = page.querySelector<HTMLElement>('.stage')!;
  const title = document.createElement('h2'); title.textContent = w.title; nav.append(title);
  const buttons = new Map<string, HTMLButtonElement>();
  for (const g of GROUPS) {
    const h = document.createElement('h3'); h.textContent = w.groups[g]; nav.append(h);
    for (const it of list.filter(x => x.group === g)) {
      const b = document.createElement('button'), s = document.createElement('small'); b.type = 'button'; b.textContent = it.name; s.textContent = it.note; b.append(s);
      b.onclick = () => void show(it); buttons.set(it.id, b); nav.append(b);
    }
  }
  document.body.append(page);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.debug.checkShaderErrors = location.search.includes("shaderlog");
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(38, 1, .1, 1000), orbit = new OrbitControls(camera, canvas);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromScene(new RoomEnvironment(), .04).texture; pm.dispose(); scene.environment = env; scene.environmentIntensity = .55;
  const sun = new THREE.DirectionalLight(0xfff0dc, 2.6), fill = new THREE.HemisphereLight(0xcfe4f5, 0x4a4438, .9); sun.position.set(4, 7, 5); scene.add(sun, fill);
  orbit.enableDamping = true; orbit.autoRotateSpeed = .7; orbit.addEventListener('start', () => { orbit.autoRotate = false; });
  let shown: Shown | null = null, job: AbortController | null = null, frame = 0, last = performance.now(), time = 0, gone = false;
  /** Step back (or in) until the whole piece, seen from any side as it turns, sits inside the picture. */
  function fit(s: Shown, previousAspect?: number) {
    if (!s.box) return;
    const offset = camera.position.clone().sub(orbit.target), dir = offset.clone().normalize();
    const h = s.box.getSize(new THREE.Vector3()), flat = Math.hypot(h.x, h.z) / 2, up = Math.hypot(dir.x, dir.z);
    const tv = Math.tan(camera.fov * Math.PI / 360) * .88, vertical = (h.y / 2 * up + flat * Math.abs(dir.y)) / tv;
    const distance = (aspect: number) => (Math.max(flat * .93 / (tv * aspect), vertical) + flat * up * .45) * 1.08;
    // Keep the user's pan and relative zoom when the stage changes shape.
    const zoom = previousAspect ? offset.length() / distance(previousAspect) : 1;
    const fitDistance = distance(camera.aspect);
    orbit.maxDistance = Math.max(s.far / 6, fitDistance);
    camera.position.copy(orbit.target).addScaledVector(dir, fitDistance * zoom);
    if (!previousAspect) orbit.update();
  }
  async function show(it: Item) {
    job?.abort(); const mine = job = new AbortController();
    for (const [id, b] of buttons) b.setAttribute('aria-pressed', String(id === it.id));
    status.textContent = w.loading;
    try {
      const next = await load(it, mine.signal);
      if (mine.signal.aborted || gone) { next.free(); return; }
      if (shown) { scene.remove(shown.root); shown.free(); }
      shown = next; scene.add(next.root); scene.background = new THREE.Color(next.sky ?? 0x7d95a8);
      camera.near = next.near; camera.far = next.far; camera.position.copy(next.from); camera.updateProjectionMatrix();
      orbit.target.copy(next.at); orbit.maxPolarAngle = next.fixed ? 1.45 : 1.75; orbit.minDistance = next.fixed ? 3 : next.near * 60; orbit.maxDistance = next.fixed ? 190 : next.far / 6;
      orbit.autoRotate = !next.fixed && !matchMedia('(prefers-reduced-motion: reduce)').matches; orbit.update(); fit(next);
      status.textContent = [it.name, it.note].filter(Boolean).join(' · ');
    } catch (e) { if (!mine.signal.aborted) { console.warn('model room', e); status.textContent = w.failed; } }
  }
  function draw(now: number) {
    frame = requestAnimationFrame(draw);
    const dt = Math.min(.1, (now - last) / 1000); last = now; time += dt;
    const W = stage.clientWidth, H = stage.clientHeight, s = renderer.getSize(new THREE.Vector2());
    if (!W || !H) return;
    if (s.x !== W || s.y !== H || camera.aspect !== W / H) {
      const previousAspect = camera.aspect;
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
      if (shown && previousAspect !== camera.aspect) fit(shown, previousAspect);
    }
    orbit.update(); shown?.tick?.(dt, time, camera); renderer.render(scene, camera);
  }
  function leave() {
    if (gone) return; gone = true; job?.abort(); cancelAnimationFrame(frame); removeEventListener('keydown', key, true);
    orbit.dispose(); if (shown) { scene.remove(shown.root); shown.free(); } env.dispose(); renderer.dispose(); renderer.forceContextLoss(); page.remove(); close?.();
  }
  function key(e: KeyboardEvent) { if (e.key === 'Escape') { e.preventDefault(); leave(); } e.stopPropagation(); }
  addEventListener('keydown', key, true);
  page.querySelector<HTMLButtonElement>('.bar button')!.onclick = leave;
  frame = requestAnimationFrame(draw); void show(list[0]!);
  return leave;
}
