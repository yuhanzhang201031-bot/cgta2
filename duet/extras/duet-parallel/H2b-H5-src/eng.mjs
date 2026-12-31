// REPO=.. node eng.mjs look seed secs outPrefix mode(fight|surge) touch('' or 1) w h map ; plays with keyboard and mouse input
import { duel } from './duel.mjs'; import { pilot } from './fly.mjs'; import { studio } from './shot.mjs';
const [,, look, seed, secs, out, mode='fight', touch='', W='1280', Hh='720', map='', diff='']=process.argv, width=+W, height=+Hh, repo=process.env.REPO;
const form={}; if(map)form['#duel-map']=map; if(diff)form['#duel-difficulty']=diff;
const H=await duel({repo,look,seed:+seed,touch:!!touch,width,height,form});
await H.run(6); H.click('#spawn'); await H.run(1); if(touch)H.w.document.body.classList.add('touch');
const S=studio(H,{repo,width,height,touch:!!touch}),P=pilot(H),G=P.g(); let t=0; const log=[],shots=new Set(); const say=(...a)=>log.push(t.toFixed(1)+' '+a.join(' '));
const ev0=G.onEvent.bind(G); let last={}; G.onEvent=(e)=>{ if(e.k==='eng'&&e.e===G.myEnt){last=e;say('eng',e.a,e.why??'',e.left??'','spd',Math.round((G.local?.speed??0)*3.6),'alt',Math.round(G.local?.y??0));} if(e.k==='lrep'&&e.e===G.myEnt)say('lrep',e.a); if(e.k==='kill'&&e.vp===G.pid)say('killed',e.c,e.kn); if(e.k==='kill'&&e.kp===G.pid)say('KILL',e.vn); ev0(e); };
const shot=async(n)=>{ if(shots.has(n))return; shots.add(n); await S.shot(`${out}-${n}.png`); const b=S.boxes(),hit=(q,o)=>o.left<q.right-.5&&o.right>q.left+.5&&o.top<q.bottom-.5&&o.bottom>q.top+.5; const E=b.others.find(([c])=>/h-engine/.test(c)); say('SHOT',n,E?'panel '+[E[1].left,E[1].top,E[1].width,E[1].height].map(Math.round)+' over: '+(b.others.filter(([c,q])=>!/h-engine/.test(c)&&hit(E[1],q)).map(([c])=>c).join(' ')||'none')+(b.scope&&hit(E[1],b.scope)?' SCOPE':''):'no panel'); };
const press=async(k)=>{ if(touch&&k==='KeyX'){ const go=H.w.document.querySelector('.eg-go'); if(go){ go.dispatchEvent(new H.w.Event('pointerdown',{bubbles:true,cancelable:true})); await H.frame(); say('tapped',go.textContent); return; } } await P.tap(k); };
const mis=()=>G.weapons.findIndex(x=>x.kind==='missile'&&x.missile.targets==='air'); let kf,phase='',cool=0,pull=0,stage=0,done=false,runs=0;
await P.tap('Digit'+Math.max(1,mis()));
for(let i=0;i<+secs*30&&!done;i++){ await H.frame(); t+=1/30; const s=G.local; cool-=1/30;
  if(!G.alive||!s){ P.key('Space',false);P.key('KeyZ',false); phase='';stage=0;kf=undefined; const b=H.w.document.querySelector('#spawn'); if(b&&!b.disabled)H.click(b); continue; }
  const e=G.engines,v=Math.hypot(s.vx,s.vz)||1,hx=s.vx/v,hz=s.vz/v,agl=s.y-Math.max(0,G.world.heightAt(s.x,s.z)); const go=(dx,dy,dz)=>P.steer(s.x+dx*3000,s.y+dy*3000,s.z+dz*3000);
  const stopped=e?e.n-e.running-e.dead:0;
  if(e&&e.running<e.n&&e.running>0){ await shot('partial'); if(stopped&&e.why==='ok'&&cool<0){cool=1;await press('KeyX');} }
  if(e&&e.running===0){ P.key('Space',false); P.key('ArrowUp',false); if(G.pf?.pst)await P.tap('KeyP');
    if(stopped>0){ phase='restart'; if(e.start>0){ go(hx,-.45,hz); if(e.start>.35)await shot('starting'); } else { if(e.why==='slow')await shot('stopped'); go(hx,agl>350?-.8:-.1,hz); if(e.why==='ok'&&cool<0){cool=1; await shot('ready'); await press('KeyX');} } continue; }
    // destroyed: glide home and land
    if(phase!=='home'){phase='home';stage=0;kf=undefined;say('gliding home from',Math.round(s.y),'m');} await shot(agl>150?'dead':'deadlow');
    const af=G.world.airfields.find(a=>a.team===G.team),ux=Math.sin(af.heading),uz=Math.cos(af.heading),L=af.length;
    const al=(s.x-af.x)*ux+(s.z-af.z)*uz,k=(kf??=al<0?-1:1),ex=af.x+ux*k*L*.46,ez=af.z+uz*k*L*.46,d=Math.hypot(ex-s.x,ez-s.z);
    if(s.onGround){ if(G.throttle>0)P.key('KeyS'); P.key('KeyZ'); go(hx,.0,hz); if(s.speed<1&&!shots.has('repair')&&G.me.lr){ await H.run(3); await shot('repair'); } continue; }
    // fly to a point on the runway line, circle there while too high, then down it; air brake when still too high
    const lat=(s.x-af.x)*uz-(s.z-af.z)*ux, out=al*k-L*.46, h=s.y-af.y, hd=(x,z)=>{const n=Math.hypot(x,z)||1;return [x/n,z/n];}, hot=e.glide*1.05; let tx,tz,py,brk=false; const sl0=(h-5)/Math.max(200,out+150); const prop=e.glide<90;
    if(mode==='final')stage=1;
    if(!stage){ const lead=Math.min(1900,Math.max(700,h*1.7)),qx=af.x+ux*k*(L*.46+lead)-s.x,qz=af.z+uz*k*(L*.46+lead)-s.z; [tx,tz]=hd(qx,qz);
      py=Math.max(-.6,Math.min(.05,(s.speed-hot)*.012-.16)); if(Math.hypot(qx,qz)<420&&h<(out+200)*(prop?.62:.36))stage=1; else if(Math.hypot(qx,qz)<420){ [tx,tz]=hd(hx+hz*.5,hz-hx*.5); brk=h>1200; } if(h<330||(!prop&&out>0&&Math.abs(lat)<200&&h>(out+100)*.27&&h<(out+200)*.36))stage=1; }
    else { const c=Math.max(-.4,Math.min(.4,lat/600)); [tx,tz]=hd(-ux*k-uz*c,-uz*k+ux*c); const sl=(h-5)/Math.max(70,out+220); py=-Math.min(.62,sl); if(s.speed<e.glide*(prop?.72:.92))py=Math.min(py,prop?-.2:-.36); brk=prop?sl>.3||s.speed>e.glide*1.35:s.speed>e.glide*1.15;
      if(h<(prop?230:260)){ const vyt=-(1.6+h*(prop?.17:.2)); py=Math.max(py,vyt/Math.max(40,s.speed)+Math.min(.12,Math.max(0,vyt-s.vy)*.02)); } }
    if(!prop){ // a jet bleeds its speed off in a turn: bend the path gently, the more so when slow
      const mx=Math.max(.12,Math.min(.55,(s.speed/e.glide-.75)*1.1)), cr=hx*tz-hz*tx, dt=hx*tx+hz*tz, off=Math.atan2(cr,dt), q=Math.max(-mx,Math.min(mx,off)); [tx,tz]=[hx*Math.cos(q)-hz*Math.sin(q),hx*Math.sin(q)+hz*Math.cos(q)];
      if(h>230)py=Math.max(-.62,Math.min(-.2,-sl0-(1-s.speed/(e.glide*1.05))*.9)); }
    if(h<160)brk=s.speed>e.glide*1.1; if(!prop&&h<16)py=Math.max(py,Math.sin(s.pitch)-.012); P.key('KeyZ',brk); if(agl<240&&!s.gear)await P.tap('KeyG'); if((i%60===0||h<5)&&process.env.V)say('  h',Math.round(h),'v',Math.round(s.speed*3.6),'vy',s.vy.toFixed(1),'out',Math.round(out),'lat',Math.round(lat),'st',stage,'pitch',s.pitch.toFixed(2),'roll',s.roll.toFixed(2),'gear',s.gear,'py',py.toFixed(2)); go(tx,py,tz); continue; }
  if(phase==='home'&&e&&e.running===e.n){ say('repaired, engines',e.running); await shot('repaired'); done=true; break; }
  if(phase==='restart'&&e&&e.running>0){ say('running again, speed',Math.round(s.speed*3.6)); await shot('running'); phase=''; runs++; if(mode==='surge')done=true; }
  P.key('KeyZ',false);
  if(mode==='arrange'&&t>10&&!pull){ pull=1; const me=G.transport.room.match.players.get(G.pid).ent; me.engineHits+=2*me.eng.n*4; say('ARRANGED: engines destroyed'); }
  if(mode==='final'&&!pull){ // set up a long final to the own runway, then lose every engine there
    const af=G.world.airfields.find(q=>q.team===G.team),ux=Math.sin(af.heading),uz=Math.cos(af.heading),k=(-af.x*ux-af.z*uz)<0?-1:1,L=af.length*.46,fx=af.x+ux*k*(L+4600),fz=af.z+uz*k*(L+4600),d=Math.hypot(fx-s.x,fz-s.z),al=((s.x-af.x)*ux+(s.z-af.z)*uz)*k-L,alt=af.y+(+process.env.ALT||1500);
    if(!stage){ if(d<700)stage=1; P.steer(fx,alt,fz); } else { P.steer(af.x+ux*k*(L+Math.max(0,al-900)),alt,af.z+uz*k*(L+Math.max(0,al-900))); if(-(hx*ux+hz*uz)*k>.985&&al<4100){ pull=1; const me=G.transport.room.match.players.get(G.pid).ent; me.engineHits+=8*me.eng.n; say('ARRANGED: engines destroyed',Math.round(al),'m out'); } } continue; }
  if(mode==='surge'&&t>5){ // haul the nose round with the limiter off and the throttle wide open
    if(!pull){ if(s.speed>165){P.key('KeyS');go(hx,s.y<2200?.25:.02,hz);continue;} P.key('KeyS',false); P.key('KeyW'); if(G.throttle<.98){go(hx,.05,hz);continue;} P.key('KeyW',false); await P.tap('KeyP'); pull=1; say('post-stall on, speed',Math.round(s.speed*3.6)); }
    P.key('ArrowUp'); if(e.surge>.55)await shot('surge'); continue; }
  let best=null,bd=1e9; for(const r of G.remotes.values()){ if(!r.alive||r.team===G.team||r.id===G.myEnt)continue; const d=Math.hypot(r.pos.x-s.x,r.pos.y-s.y,r.pos.z-s.z); if(d<bd){bd=d;best=r;} }
  if(best)P.steer(best.pos.x,Math.max(best.pos.y,agl<500?s.y+400:700),best.pos.z); else go(-s.x/5000,.02,-s.z/5000);
  if(mode==='evade')0; else if((G.me?.lk?.[1]??0)>=1&&i%45<3)P.key('Space');else P.key('Space',false);
  if(best&&bd<900)G.input.mouseL=true;else G.input.mouseL=false;
}
console.log(`== ${look} seed ${seed} ${mode} ${map}\n`+log.join('\n')); console.log('shots',[...shots].join(),'t',t.toFixed(0),'runs',runs,'kills',G.players.find(p=>p.id===G.pid)?.kills,'ERR',H.errors.slice(0,3)); process.exit(0);
