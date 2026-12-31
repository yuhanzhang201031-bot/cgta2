import { open } from './scene'; import * as THREE from 'three';
const s = await open(process.argv[2] ?? 'high'); const T: any = {}; const wrap = (o: any, k: string, n: string) => { const f = o[k].bind(o); T[n] = []; o[k] = (...a: any[]) => { const t = performance.now(), r = f(...a); T[n].push(performance.now() - t); return r; }; };
wrap(s.terrain, 'update', 'terrain'); wrap(s.scenery, 'update', 'scenery'); wrap((s.water as any).big, 'follow', 'seafloor'); wrap(s.grass, 'update', 'grass'); wrap(s.env, 'update', 'env'); wrap(s.w.store, 'focus', 'focus'); wrap(s.w.store as any, 'putLand', 'decode');
let x = -44866, z = 44861; const h = -2.6; s.look(x, 700, z, h, -.1); await s.settle(); for (const k in T) T[k].length = 0;
for (let i = 0; i < 1800; i++) { x += 340 / 60 * Math.sin(h); z += 340 / 60 * Math.cos(h); s.look(x, Math.max(700, s.w.heightAt(x, z) + 250), z, h, -.1); await s.frame(); }
for (const k in T) { const a = T[k].sort((p: number, q: number) => p - q), n = a.length; if (n) console.log(k.padEnd(9), n, 'median', a[n >> 1].toFixed(2), '95%', a[Math.floor(n * .95)].toFixed(2), '99%', a[Math.floor(n * .99)].toFixed(2), 'max', a[n - 1].toFixed(1)); } process.exit(0);
