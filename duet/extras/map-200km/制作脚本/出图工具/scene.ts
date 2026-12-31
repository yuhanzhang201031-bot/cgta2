import { gl, canvas, start, save, ask, calls, net } from '/root/w/gl/shim.mjs';
import * as THREE from 'three';
import { BIG_MAPS } from '../src/shared/maps';
import { buildWorld } from '../src/shared/world';
import { envForTime } from '../src/shared/daytime';
import { weatherAt } from '../src/client/render/weather';
import { PRESETS } from '../src/client/settings';
import { prepareBigMap, bigMapBase } from '../src/client/big/load';
import { BigWorld } from '../src/shared/big/bigworld';
import { BigTerrain } from '../src/client/render/big/terrain';
import { BigScenery } from '../src/client/render/big/scenery';
import { Water } from '../src/client/render/water';
import { SkySystem } from '../src/client/render/sky';
import { Environment3D } from '../src/client/render/env';
import { GroundCover } from '../src/client/render/grass';
import { buildVehicle } from './vehicle';
export const W = Number(process.env.VW ?? 1280), H = Number(process.env.VH ?? 720);
start(W, H); canvas.width = W; canvas.height = H; (globalThis as any).innerWidth = W; (globalThis as any).innerHeight = H;
export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export async function open(preset = process.env.PRESET ?? 'high', tod = (process.env.TOD ?? 'map') as any) {
  const def = BIG_MAPS[0], gfx: any = { preset, ...(PRESETS as any)[preset] };
  if (process.env.NOPLANAR) gfx.waterReflections = 'sky';
  const t0 = performance.now(); await prepareBigMap(def.tiles!, (f) => {}); console.log('prepared', Math.round(performance.now() - t0), 'ms');
  const w = buildWorld(def, true) as BigWorld;
  const r = new THREE.WebGLRenderer({ canvas: canvas as any, context: gl as any, antialias: false });
  r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.shadowMap.enabled = gfx.shadows > 0; r.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(62, W / H, 1.5, 130000); cam.layers.enable(2);
  const sky = new SkySystem(scene, r, envForTime(def.env, tod), gfx); scene.environment = sky.envRT?.texture ?? null; r.toneMappingExposure = sky.env.exposure;
  const terrain = new BigTerrain(w, gfx, r, bigMapBase(def.tiles!)); scene.add(terrain.group);
  const water = new Water(w, sky, gfx.waterReflections === 'planar', def.env.rain, gfx.effects); scene.add(water.mesh);
  const env = new Environment3D(w, gfx, !!sky.env.night), grass = new GroundCover(w, gfx, scene, terrain.colors); scene.add(env.group);
  const scenery = new BigScenery(w, gfx, !!sky.env.night); scene.add(scenery.group);
  const fr = new THREE.Frustum(), m = new THREE.Matrix4(); let t = 0;
  const frame = async (dt = 1 / 60) => {
    t += dt; cam.updateMatrixWorld(); fr.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    scenery.update(t, cam.position, 8); w.store.focus([{ x: cam.position.x, z: cam.position.z, r: 6400 }]); terrain.update(cam.position, fr);
    const focus = cam.position.clone().add(cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(80));
    grass.update(t, cam.position); env.update(t, cam.position, 1, sky.sun.castShadow ? { focus, dir: sky.sunDir, half: sky.shadowBox } : undefined);
    const wx = weatherAt(1, t, sky.env); sky.setWeather(wx); water.setWeather(wx, sky); water.update(t, cam.position); sky.update(dt, cam, focus);
    await sleep(0);
  };
  const settle = async (max = 1500) => { let quiet = 0; for (let i = 0; i < max; i++) { await frame(); if (i % 4 === 0) await sleep(4); const s = scenery.stats, c: any = terrain.colour; const busy = terrain.stats.waiting || s.pending || c.running || (water as any).big.row >= 0; quiet = busy ? 0 : quiet + 1; if (quiet > 40) return i; } return -1; };
  const draw = async (file: string) => {
    calls.draws = calls.tris = 0; r.shadowMap.needsUpdate = true; r.render(scene, cam);
    if (gfx.waterReflections === 'planar' && cam.position.y < 4000) { water.renderMirror(r, scene, cam, (on) => terrain.mirrorPass(on)); }
    calls.draws = calls.tris = 0; const a = performance.now(); r.render(scene, cam); const c = save(file);
    console.log(file, 'draws', calls.draws, 'tris', Math.round(calls.tris), 'ms(software)', Math.round(performance.now() - a), JSON.stringify(terrain.stats), JSON.stringify(scenery.stats), 'colour', JSON.stringify(terrain.colour.stats), 'net MB', (net.bytes / 1e6).toFixed(1), net.files);
  };
  const look = (x: number, y: number, z: number, yaw: number, pitch: number, fov = 62) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.set(x, y, z); cam.lookAt(x + Math.sin(yaw) * Math.cos(pitch), y + Math.sin(pitch), z + Math.cos(yaw) * Math.cos(pitch)); };
  return { w, r, scene, cam, sky, terrain, water, env, grass, scenery, frame, settle, draw, look, gfx };
}
