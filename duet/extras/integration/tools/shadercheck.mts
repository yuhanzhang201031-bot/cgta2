const g: any = globalThis; const noop = () => {};
class FakeCanvas { width = 1; height = 1; style: any = {}; getContext() { return new Proxy({}, { get: (_t, k) => (k === 'getImageData'||k==='createImageData') ? (_a:number,_b:number,w=1,h=1) => ({ data: new Uint8ClampedArray(Math.max(1,w*h)*4), width:w, height:h }) : k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop:noop}):noop }); } }
g.document = { createElement: () => new FakeCanvas() }; g.localStorage = { getItem: () => null, setItem: noop }; g.matchMedia = () => ({ matches: false }); g.window = g; g.addEventListener = noop;
const THREE = await import('three');
const { airPaint } = await import(process.env.SRC + '/client/render/skins.ts');
const { AIRCRAFT } = await import(process.env.SRC + '/shared/vehicles.ts');
const { detailPaint } = await import(process.env.SRC + '/client/render/airframeSkin.ts');
const { detailParams } = await import(process.env.SRC + '/client/ext/airframe/airframeDetail.js');
const { airSpec } = await import(process.env.SRC + '/client/render/models_air.ts');
const base = airPaint(AIRCRAFT[0], 'factory');
const resolve = (s: string): string => s.replace(/#include <(\w+)>/g, (_m, n) => resolve((THREE.ShaderChunk as any)[n] ?? `/*missing ${n}*/`));
for (const [label, mat] of [['air paint + detail', detailPaint(base, detailParams(airSpec('f16')))], ['new-jet paint + detail', detailPaint(new THREE.MeshStandardMaterial({ name: 'jet:paint', vertexColors: true }), detailParams(airSpec('mig29')))]] as const) {
  const sh: any = { vertexShader: THREE.ShaderLib.standard.vertexShader, fragmentShader: THREE.ShaderLib.standard.fragmentShader, uniforms: THREE.UniformsUtils.clone(THREE.ShaderLib.standard.uniforms) };
  mat.onBeforeCompile(sh, null as any);
  const fs = resolve(sh.fragmentShader), vs = resolve(sh.vertexShader);
  const checks = { detailInFrag: fs.includes('adBody('), varyingVS: vs.includes('vAdSkin = aSkin'), gamePaintKept: fs.includes('uGrunge'), uLineOff: sh.uniforms.uLine?.value, uAD0: !!sh.uniforms.uAD0, missing: (fs + vs).match(/missing \w+/g) ?? [], key: mat.customProgramCacheKey() };
  // duplicate top-level declarations of uniforms / varyings
  const decl = [...fs.matchAll(/^\s*(uniform|varying)\s+\w+\s+(\w+)/gm)].map(m => m[2]); const dup = decl.filter((x, i) => decl.indexOf(x) !== i);
  console.log(label, JSON.stringify({ ...checks, duplicateDecls: [...new Set(dup)] }));
}
