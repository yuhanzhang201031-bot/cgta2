import { front } from './front.mjs';
const [, , name, army = '0'] = process.argv;
const H = await front(name, { width: 1120, height: 630, form: { '#front-army': army, '#front-team': '4' } });
console.log(H.cards.join(' | ')); console.log(H.brief); console.log(H.roster.join(' ')); console.log('errors', H.errors.slice(0, 5));
const g = H.app.game, cam = g.camera, THREE = null;
const w=g.world??g.match?.world??g.w; const L=w.landmarks.find(l=>l.name==='Radar Station'); console.log(L, w.heightAt(L.x,L.z)); const views=[['radar',[L.x+330,w.heightAt(L.x,L.z)+70,L.z+330],[L.x,w.heightAt(L.x,L.z)+45,L.z]],['mast',[L.x+130,w.heightAt(L.x,L.z)+30,L.z+60],[L.x+30,w.heightAt(L.x,L.z)+48,L.z-30]]];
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
