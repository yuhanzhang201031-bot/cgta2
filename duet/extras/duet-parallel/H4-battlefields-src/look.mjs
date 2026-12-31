import { front } from './front.mjs';
const [, , name, army = '0'] = process.argv;
const H = await front(name, { width: 1120, height: 630, form: { '#front-army': army, '#front-team': '4' } });
console.log(H.cards.join(' | ')); console.log(H.brief); console.log(H.roster.join(' ')); console.log('errors', H.errors.slice(0, 5));
const g = H.app.game, cam = g.camera, THREE = null;
const views = { britain: [['radar', [-2560, 130, 1120], [-2230, 62, 1430]], ['cliffs', [-700, 120, -600], [-1900, 60, -500]], ['kent', [-1700, 230, -1500], [-300, 110, -2700]], ['calais', [1200, 260, 1400], [3000, 0, 2300]], ['high', [-3800, 2200, -2200], [600, 0, 400]]], iwojima: [['suribachi', [-1300, 300, 3900], [-2700, 60, 2600]], ['island', [-4300, 1500, 4600], [900, 0, -900]], ['beach', [300, 120, 2300], [-1300, 20, 1300]], ['north', [3600, 700, -1100], [900, 30, -900]]] }[name];
await H.run(1);
const R = H.app.renderer;
for (const [k, p, l] of views) {
  cam.position.set(...p); cam.lookAt(...l); cam.updateMatrixWorld(); H.draw = true;
  const keep = cam.updateMatrixWorld; const fr = g.frame.bind(g);
  // hold the camera: the game sets it each frame from camPos/camLook
  g.camPos.set(...p); g.camLook.set(...l);
  const S = cam.position.set, orig = R.render; R.render = (s, c, ...x) => { if (c === cam) { cam.position.set(...p); cam.lookAt(...l); cam.updateMatrixWorld(true); } return orig(s, c, ...x); };
  for (let i = 0; i < 3; i++) { g.camPos.set(...p); g.camLook.set(...l); cam.position.set(...p); await H.frame(); }
  H.save(H.grab(), `/home/user/gltool/shot-${name}-${k}.png`); R.render = orig; console.log(k);
}
console.log('errors', H.errors.length, H.errors.slice(0,3), 'warns', H.warns.slice(0,4)); process.exit(0);
