// Node smoke test: build every aircraft model with a fake 2D canvas (no WebGL), check the new pieces are wired.
const noop = () => {};
const ctxProxy: any = new Proxy({}, { get: (t: any, k) => {
  if (k in t) return t[k];
  if (k === 'getImageData' || k === 'createImageData') return (_a: number, _b: number, w = 1, h = 1) => ({ data: new Uint8ClampedArray(Math.max(1, (w | 0) * (h | 0)) * 4), width: w, height: h });
  if (k === 'measureText') return () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 });
  if (k === 'createLinearGradient' || k === 'createRadialGradient' || k === 'createPattern' || k === 'createConicGradient') return () => ({ addColorStop: noop });
  if (k === 'canvas') return undefined;
  return noop; }, set: (t: any, k, v) => { t[k] = v; return true; } });
class FakeCanvas { width = 1; height = 1; style: any = {}; getContext() { return ctxProxy; } toDataURL() { return 'data:,'; } addEventListener = noop; }
const g: any = globalThis;
g.document = { createElement: (n: string) => n === 'canvas' ? new FakeCanvas() : { style: {}, appendChild: noop, setAttribute: noop, addEventListener: noop, classList: { add: noop, toggle: noop } }, createElementNS: () => new FakeCanvas(), body: { appendChild: noop }, documentElement: { lang: 'zh-CN' }, addEventListener: noop };
g.window = g; g.addEventListener = noop; g.innerWidth = 1280; g.innerHeight = 720; g.devicePixelRatio = 1;
g.matchMedia = () => ({ matches: false, addEventListener: noop });
try { Object.defineProperty(g, 'navigator', { value: { maxTouchPoints: 0, language: 'zh-CN', userAgent: 'node' }, configurable: true }); } catch {}
const store: Record<string, string> = {}; g.localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } };
g.OffscreenCanvas = FakeCanvas; g.Image = class { onload: any; set src(_v: string) {} };
g.ImageData = class { constructor(public data: any, public width: number, public height: number) {} };
g.requestAnimationFrame = noop; g.HTMLCanvasElement = FakeCanvas;

const preset = process.argv[2] ?? 'high';
store['steelhorizon.settings.v1'] = JSON.stringify({ gfx: { preset, effects: preset === 'low' ? 'low' : preset === 'medium' ? 'medium' : 'high' } });
const fs = await import('node:fs');
const THREE = await import('three');
const { settings } = await import(process.env.SRC + '/client/settings.ts');
settings.gfx.effects = preset as any;
const { createModel, disposeModel } = await import(process.env.SRC + '/client/render/models.ts');
const { animateAir } = await import(process.env.SRC + '/client/render/airanim.ts');
const { PANEL_ID } = await import(process.env.SRC + '/client/render/flightPanel.ts');
const { galleryCabin } = await import(process.env.SRC + '/client/render/galleryCabin.ts');
const read = (p: string) => fs.readFileSync(p, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((l: string) => l.split(',')[2]);
const ids = [...read(process.env.SH + '/cockpit-panels/roster.csv'), ...read(process.env.SH + '/new-jets/roster-new.csv')];
const rows: any[] = []; const problems: string[] = [];
for (const id of ids) {
  const r: any = { id };
  try {
    const t0 = performance.now();
    const m = createModel(id, undefined, false, false);
    r.ms = +(performance.now() - t0).toFixed(1);
    let tris = 0, trisNear = 0, meshes = 0, skinned = 0, detailMats = new Set<string>(); const near = m.root.children.find((c: any) => c.userData.role === 'lod');
    m.root.traverse((o: any) => { if (!o.isMesh) return; meshes++; const n = (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; tris += n;
      if (o.geometry.attributes.aSkin) skinned++; if (o.material?.userData?.airframeDetail) detailMats.add(o.material.name); });
    near?.traverse((o: any) => { if (o.isMesh) trisNear += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    Object.assign(r, { tris: Math.round(tris), trisNear: Math.round(trisNear), meshes, skinned, detail: detailMats.size, cockpit: !!m.cockpit, hinge: !!m.canopyHinge,
      panel: !!m.root.getObjectByName(PANEL_ID), flames: m.flames.length, exhaust: m.eng?.items.length ?? 0, ab: !!m.eng });
    // run the animation with throttle up, afterburner on, 2 s
    for (let i = 0; i < (+(process.env.FRAMES ?? 60)); i++) animateAir(m, { cp: 0, cr: 0, cy: 0, thr: 1, ab: true, gear: false, ground: false, speed: 250, stall: 50, t: i / 30 }, 1 / 30);
    r.flameOn = m.eng ? m.eng.items.some((it: any) => it.mesh.visible) : null;
    r.spool = m.eng ? +m.eng.spool.toFixed(2) : null; r.diamonds = m.eng ? +(m.eng.items[0].mesh.material as any).uniforms.uDS.value.toFixed(2) : null; r.dcount = m.eng ? (m.eng.items[0].mesh.material as any).uniforms.uDC.value : null; r.abT = m.eng ? +m.eng.ab.toFixed(2) : null;
    if (m.cockpit) {
      const live = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(new FakeCanvas() as any) });
      const cab = galleryCabin({ id, seat: m.cockpit, hinge: m.canopyHinge }, live);
      if (cab) { cab.draw(ctxProxy, { speed: 160, y: 2400, pitch: .1, roll: .3, yaw: 1, thr: .7, gear: false, hook: false, laser: true }); cab.dispose(); r.cabin = true; } else r.cabin = false;
    }
    disposeModel(m);
    if (!r.cockpit || !r.panel || (!r.hinge && id !== "t4")) problems.push(id + ': cockpit/panel/hinge missing');
    if (!r.cabin) problems.push(id + ': no gallery cabin');
    if (preset !== 'low' && !r.skinned) problems.push(id + ': no airframe detail');
  } catch (e: any) { r.error = String(e?.stack ?? e).split('\n').slice(0, 4).join(' | '); problems.push(id + ': ' + r.error); }
  rows.push(r);
}
fs.writeFileSync(process.argv[3], JSON.stringify({ preset, rows, problems }, null, 1));
console.table(rows.map(r => ({ id: r.id, ms: r.ms, tris: r.tris, near: r.trisNear, skin: r.skinned, det: r.detail, ck: r.cockpit && r.panel && r.hinge, cab: r.cabin, fl: r.flames, ex: r.exhaust, on: r.flameOn, sp: r.spool, ab: r.abT, ds: r.diamonds, dc: r.dcount, err: r.error ? 'ERR' : '' })));
console.log('problems', problems.length, problems.slice(0, 30));
