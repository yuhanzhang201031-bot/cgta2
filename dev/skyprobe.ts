// Bakes each map's sky into a small cube map and integrates the light a level, upward-facing surface receives from it.
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { MAP_BY_ID } from '../src/shared/maps';
import { envForTime } from '../src/shared/daytime';
import { LIGHT } from '../src/client/render/sky';
const r = new THREE.WebGLRenderer(); r.setSize(64, 64); document.body.appendChild(r.domElement);
const N = 32;
const rt = new THREE.WebGLCubeRenderTarget(N, { type: THREE.FloatType });
const cam = new THREE.CubeCamera(1, 10000, rt);
(window as any).measure = (map: string, tod: string) => {
  const env = envForTime(MAP_BY_ID[map].env, tod as any);
  const sc = new THREE.Scene(), sky = new Sky(); sky.scale.setScalar(1000); sc.add(sky);
  const u = sky.material.uniforms;
  u.turbidity.value = env.turbidity; u.rayleigh.value = env.rayleigh; u.mieCoefficient.value = 0.005; u.mieDirectionalG.value = 0.8;
  const dir = new THREE.Vector3().setFromSpherical(new THREE.Spherical(1, THREE.MathUtils.degToRad(90 - env.sunElevation), THREE.MathUtils.degToRad(env.sunAzimuth)));
  u.sunPosition.value.copy(dir); if (u.showSunDisc) u.showSunDisc.value = 0;
  cam.update(r, sc);
  // integrate L * max(0, n.y) dω over the cube, n = up
  const buf = new Float32Array(N * N * 4); let E = 0, Ehor = 0, avg = [0, 0, 0], w = 0;
  const v = new THREE.Vector3();
  for (let f = 0; f < 6; f++) {
    r.readRenderTargetPixels(rt, 0, 0, N, N, buf, f);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const a = (2 * (i + 0.5)) / N - 1, bb = (2 * (j + 0.5)) / N - 1;
      // cube face directions (three.js / GL convention); only the y component and the solid angle matter here
      const dirs = [[1, -bb, -a], [-1, -bb, a], [a, 1, bb], [a, -1, -bb], [a, -bb, 1], [-a, -bb, -1]][f];
      v.set(dirs[0], dirs[1], dirs[2]); const l2 = v.lengthSq(); v.normalize();
      const dw = (4 / (N * N)) / Math.pow(l2, 1.5);
      const k = (j * N + i) * 4, L = 0.2126 * buf[k] + 0.7152 * buf[k + 1] + 0.0722 * buf[k + 2];
      if (v.y > 0) { E += L * v.y * dw; avg[0] += buf[k] * dw; avg[1] += buf[k + 1] * dw; avg[2] += buf[k + 2] * dw; w += dw; }
      if (Math.abs(v.y) < 0.15) Ehor += L * dw;
    }
  }
  sky.geometry.dispose(); sky.material.dispose();
  const e = env.sunElevation, sunI = 2.2 + Math.min(1.4, e / 30), Esun = sunI * Math.sin(THREE.MathUtils.degToRad(e));
  // before: sky light at 0.85 and full colour; now: LIGHT.envK, LIGHT.envSat, sun x LIGHT.sunK
  const rgb = avg.map((c) => c / w), Y = 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2], rgbNow = rgb.map((c) => Y + (c - Y) * LIGHT.envSat);
  return {
    E: +E.toFixed(3), Esun: +Esun.toFixed(3),
    skyShareBefore: +((E * 0.85) / (E * 0.85 + Esun)).toFixed(3), skyShareNow: +((E * LIGHT.envK) / (E * LIGHT.envK + Esun * LIGHT.sunK)).toFixed(3),
    blueRedBefore: +(rgb[2] / rgb[0]).toFixed(2), blueRedNow: +(rgbNow[2] / rgbNow[0]).toFixed(2),
  };
};
