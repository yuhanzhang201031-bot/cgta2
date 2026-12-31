import { app, tick, S, w, g } from './play.mjs';
const mode = process.argv[2], secs = Number(process.argv[3] ?? 12), D = w.document;
const btn = D.querySelector('#deploy,#spawn,#go,.deploy') ?? [...D.querySelectorAll('#ui button')].find((b) => /出击|部署|出战/.test(b.textContent)); console.log('deploy button', btn?.id, btn?.textContent.trim());
btn?.click(); const t0 = performance.now(); let shots = 0, frames = 0, last = t0;
while (performance.now() - t0 < secs * 1000) { await tick(1, 5); frames++; }
const l = g.local; console.log('alive', g.alive, 'vehicle', g.myVid, 'at', l && [l.x, l.y, l.z].map((v) => Math.round(v)).join(), 'ground', l && g.world.heightAt(l.x, l.z).toFixed(1), 'frames', frames, 'others', g.remotes.size, 'store', JSON.stringify(g.world.store.stats), 'terrain', JSON.stringify(g.terrain.stats));
S.save(`/root/w/shots/app-${mode}.jpg`); console.log('gl draws in last frames', S.calls.draws); 
const { writeFileSync } = await import('node:fs'); const put = (n) => writeFileSync('/root/w/shots/' + n + '.png', (g.hud.mini.__c).toBuffer('image/png'));
put('mini-' + mode); g.hud.bigMap = true; for (let i = 0; i < 6; i++) { g.hud.drawMini(); await tick(1, 60); } put('minibig-' + mode); console.log('mini', g.hud.mini.width);
app.leaveBattle?.(); await tick(3, 20); console.log('left, game', !!app.game, 'screen', app.ui.screen); process.exit(0);
