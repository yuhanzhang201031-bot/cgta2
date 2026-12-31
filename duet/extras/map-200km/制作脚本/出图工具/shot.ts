import { open } from './scene';
const S: Record<string, [number, number, number, number, number, number?]> = {
  front: [-43500, 520, 47200, 1.95, -0.2], town: [-37000, 90, 45200, -2.4, -0.18], sounds: [-20000, 1500, 30000, -2.6, -0.25], high: [-20000, 5800, 40000, -2.2, -0.24], base: [-45900, 160, 45500, 2.05, -0.17], ground: [-37790, 6, 44900, 0.75, 0.02],
  capital: [35200, 900, 24500, -2.75, -0.32], city: [30600, 260, 21900, 2.4, -0.26], runway: [33950, 60, 26150, -3.05, -0.12], alps: [-60000, 2600, 78000, -0.7, -0.14], beach: [-31800, 60, 39200, 2.9, -0.1], coast: [48000, 1100, -18000, 2.5, -0.2], all: [0, 6000, 60000, -3.1, -0.3], forest: [-52000, 260, 30000, 2.2, -0.2],
};
const names = process.argv.slice(2), s = await open();
for (const n of names) { s.look(...S[n]); if (S[n][1] < 60) s.cam.position.y += Math.max(0, s.w.heightAt(S[n][0], S[n][2])); console.log(n, 'settle', await s.settle()); await s.draw(`/root/w/shots/f-${n}.jpg`); }
process.exit(0);
