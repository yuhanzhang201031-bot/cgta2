// usage: look seed secs out touch w h  -> plays and takes one picture the first time each state is really reached
import { duel } from './duel.mjs'; import { pilot } from './fly.mjs'; import { studio } from './shot.mjs';
const [,, look, seed, secs, out, touch='', W='1280', Hh='720', want='search,lock,jam,warn', map='']=process.argv, width=+W, height=+Hh;
const repo=process.env.REPO??'/home/user/m8';
const H=await duel({ repo, look, seed:+seed, touch:!!touch, width, height, form: map?{'#duel-map':map}:{} });
await H.run(6); H.click('#spawn'); await H.run(1);
if(touch){ H.w.document.body.classList.add('touch'); }
const S=studio(H,{repo,width,height,touch:!!touch}), P=pilot(H); let t=0; const left=new Set(want.split(',')), log=[];
const G0=P.g(), rad=G0.weapons.findIndex(x=>x.kind==='missile'&&x.missile.guidance==='radar'); if(rad>0) await P.tap('Digit'+rad);
let hold=0; const stats={};
for(let i=0;i<+secs*30&&left.size;i++){ await H.frame(); t+=1/30; const g=P.g();
  if(!g.alive){ const b=H.w.document.querySelector('#spawn'); if(b&&!b.disabled){ H.click(b);} hold=0; continue; }
  if(rad>0&&g.ws!==rad) await P.tap('Digit'+rad);
  const v=g.radar,x=g.radarExtra; if(!v) continue; const st=Math.max(0,...v.contacts.map(c=>c.state)), warn=Math.max(0,...v.warnings.map(q=>q.kind));
  const now = st>0&&st<3&&!x.jamAz.length&&warn<2&&v.lockProgress===0&&!x.lost?'search' : st===3&&g.me.lk[1]>=1&&warn<2&&!x.jamAz.length?'lock' : x?.jamAz.length&&st<3?'jam' : warn===2&&st!==3?'warn':'';
  let best=null,bd=1e9; for(const r of g.remotes.values()){ if(!r.alive||r.team===g.team||r.id===g.myEnt)continue; const d=Math.hypot(r.pos.x-g.local.x,r.pos.y-g.local.y,r.pos.z-g.local.z); if(d<bd){bd=d;best=r;} }
  if(best) P.steer(best.pos.x,Math.max(best.pos.y,700),best.pos.z);
  if((g.me?.lk?.[1]??0)>=1&&!v.missiles.length&&!left.has('lock')) P.key('Space'); else P.key('Space',false);
  if(g.me?.mws&&i%25===0){P.key('KeyF');P.key('KeyF',false);}
  hold = now ? hold+1 : 0;
  if(now&&left.has(now)&&hold>4&&t>4){ left.delete(now); await S.shot(`${out}-${now}.png`); const b=S.boxes(); log.push(`${t.toFixed(1)}s ${now} scope ${b.scope&&[b.scope.left,b.scope.top,b.scope.width,b.scope.height].map(Math.round)} contacts ${JSON.stringify(v.contacts.map(c=>[c.id,c.azDeg,c.distM,c.state]))} warn ${JSON.stringify(v.warnings.map(q=>[q.kind,q.azDeg]))} jam ${x.jamAz}`); const hits=b.scope?b.others.filter(([n,q])=>q.left<b.scope.right-.5&&q.right>b.scope.left+.5&&q.top<b.scope.bottom-.5&&q.bottom>b.scope.top+.5).map(([n])=>n):[]; log.push('  OVERLAP '+(hits.join(' ')||'none')); if(process.env.BOX) log.push('  '+b.others.map(([n,q])=>`${n}[${[q.left,q.top,q.width,q.height].map(Math.round)}]`).join(' ')); }
}
console.log(log.join('\n')); console.log('left',[...left],'t',t.toFixed(0),'ERR',H.errors.slice(0,3),'badsel',S.L.bad.size); process.exit(0);
