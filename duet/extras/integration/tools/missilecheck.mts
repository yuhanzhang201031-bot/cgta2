const g: any = globalThis; const noop = () => {};
class FakeCanvas { width = 1; height = 1; style: any = {}; getContext() { return new Proxy({}, { get: (_t, k) => (k === 'getImageData'||k==='createImageData') ? (_a:number,_b:number,w=1,h=1) => ({ data: new Uint8ClampedArray(Math.max(1,w*h)*4), width:w, height:h }) : k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop:noop}):k==='measureText'?()=>({width:5}):noop }); } }
g.document = { createElement: () => new FakeCanvas() }; g.localStorage = { getItem: () => null, setItem: noop }; g.matchMedia = () => ({ matches: false }); g.window = g; g.addEventListener = noop; g.innerWidth=1280; g.innerHeight=720;
const THREE = await import('three');
const { MISSILE_SPECS } = await import(process.env.SRC + '/shared/vehicles.ts').catch(() => ({} as any));
const shared = await import(process.env.SRC + '/shared/armory.ts');
const art = await import(process.env.SRC + '/client/ext/missiles/index.js');
const { missileProto } = await import(process.env.SRC + '/client/render/stores.ts');
const specs: any[] = [...(shared.STORE_BY_ID as Map<string, any>).values()];
const ids = specs.map(s => s.id);
const covered = ids.filter(id => art.MISSILES[id]), uncovered = ids.filter(id => !art.MISSILES[id]);
const scene = new THREE.Scene(), fx = new art.MissileFX(scene, { quality: 'high' }), cam = new THREE.PerspectiveCamera();
let built = 0, errs: string[] = [], tris = 0;
for (const sp of specs.filter(s => art.MISSILES[s.id] && s.guidance !== 'torp')) {
  try {
    const v = art.createMissileVisual(sp, { quality: 'high' }); scene.add(v.g);
    const rec: any = { id: built, spec: sp, pos: new THREE.Vector3(0, 500, 0), dir: new THREE.Vector3(0, 0, 1), age: 0, vis: v };
    for (let i = 0; i < 90; i++) { rec.age += 1 / 30; rec.pos.addScaledVector(rec.dir, 10); fx.updateMissile(rec, 1 / 30, cam); fx.frame(1 / 30, scene); }
    fx.removeMissile(rec); scene.remove(v.g);
    const c = missileProto(sp, true); c.traverse((o: any) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    built++;
  } catch (e: any) { errs.push(sp.id + ': ' + String(e).slice(0, 160)); }
}
console.log(JSON.stringify({ storeIds: ids.length, covered: covered.length, uncovered, built, errs, carriedTrisAllLods: Math.round(tris) }));
fx.dispose();
// every missile any vehicle can fire (same walk as game.ts builds MISSILE_SPECS)
const { VEHICLES } = await import(process.env.SRC + '/shared/vehicles.ts');
const all = new Map<string, any>();
for (const v of Object.values(VEHICLES) as any[]) for (const w of [...v.weapons, ...(v.loadouts ?? []).flatMap((l: any) => l.weapons), ...((v.adSlots ?? []) as any[]).flatMap((a: any) => a.options ?? [])]) {
  const s: any = w; if ((s.kind === 'missile' || s.kind === 'bomb') && s.missile) all.set(s.missile.id, s.missile);
}
const allIds = [...all.keys()];
console.log(JSON.stringify({ allFired: allIds.length, coveredAll: allIds.filter(i => art.MISSILES[i]).length, notCovered: allIds.filter(i => !art.MISSILES[i]), torpedoes: [...all.values()].filter(s => s.guidance === 'torp').map(s => s.id) }));
