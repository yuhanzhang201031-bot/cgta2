// Two headless clients in an air room: A flies the F/A-18E in the Blue Angels-style livery, B the J-10C in the
// anime Sora livery; each must see the other's livery index, and an unknown id must fall back to factory.
import WebSocket from '/home/user/r2/base/Steel-Horizon-V165-full/node_modules/ws/wrapper.mjs';
import { skinsFor } from '/home/user/r2/base/Steel-Horizon-V165-full/src/shared/skins';
import { VEHICLES } from '/home/user/r2/base/Steel-Horizon-V165-full/src/shared/vehicles';
const URL = 'ws://127.0.0.1:8080/ws', V = 3;
function client(name: string) {
  const ws = new WebSocket(URL); const c: any = { ws, name, me: -1, code: '' };
  ws.on('message', (d: any) => { const m = JSON.parse(d.toString()); if (m.t === 'welcome') c.token = m.token; if (m.t === 'joined') c.code = m.code; if (m.t === 'snap') c.lastSnap = m; if (m.t === 'spawned') c.me = m.e; });
  c.open = new Promise((r) => ws.on('open', () => { ws.send(JSON.stringify({ t: 'hello', v: V, name })); r(0); }));
  c.send = (m: any) => ws.send(JSON.stringify(m)); return c;
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const until = async (f: () => any, ms = 8000) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('timeout'); await wait(50); } };
const ok = (c: boolean, m: string) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1; };
const A = client('A'); await A.open; await until(() => A.token);
A.send({ t: 'create', opts: { name: 'Livery test', map: 'desert', mode: 'air', objective: 'capture', isPublic: false, maxPlayers: 4, teamSize: 4, bots: false, difficulty: 'normal', tod: 'day' } });
await until(() => A.code);
const B = client('B'); await B.open; await until(() => B.token); B.send({ t: 'join', code: A.code }); await until(() => B.code);
A.send({ t: 'spawn', vid: 'fa18e', loadout: 0, at: 'air', skin: 'tm-blue' }); B.send({ t: 'spawn', vid: 'j10c', loadout: 0, at: 'air', skin: 'ani-sora' });
await until(() => A.me > 0 && B.me > 0); await wait(700);
const skA = B.lastSnap.e.find((e: any) => e[0] === A.me)?.[26], skB = A.lastSnap.e.find((e: any) => e[0] === B.me)?.[26];
ok(skA === skinsFor(VEHICLES.fa18e).indexOf('tm-blue'), `B sees A's F/A-18E in livery #${skA} = ${skinsFor(VEHICLES.fa18e)[skA]}`);
ok(skB === skinsFor(VEHICLES.j10c).indexOf('ani-sora'), `A sees B's J-10C in livery #${skB} = ${skinsFor(VEHICLES.j10c)[skB]}`);
// a team livery on the wrong aircraft is not accepted
const C = client('C'); await C.open; await until(() => C.token); C.send({ t: 'join', code: A.code }); await until(() => C.code);
C.send({ t: 'spawn', vid: 'su57', loadout: 0, at: 'air', skin: 'tm-thunder' }); await until(() => C.me > 0); await wait(700);
const skC = A.lastSnap.e.find((e: any) => e[0] === C.me)?.[26];
ok(skC === 0, `Su-57 asking for the Thunderbirds-style livery gets #${skC} (factory)`);
// round 2: the client-only private skin never reaches the server; a tank's new camo index goes through
const D = client('D'); await D.open; await until(() => D.token); D.send({ t: 'join', code: A.code }); await until(() => D.code);
D.send({ t: 'spawn', vid: 'f16c', loadout: 0, at: 'air', skin: 'private' }); await until(() => D.me > 0); await wait(700);
const skD = A.lastSnap.e.find((e: any) => e[0] === D.me)?.[26];
ok(skD === 0, `F-16C asking for 'private' gets #${skD} (factory) on the wire`);
const G = client('G'); await G.open; await until(() => G.token);
G.send({ t: 'create', opts: { name: 'Camo test', map: 'desert', mode: 'combined', objective: 'capture', isPublic: false, maxPlayers: 4, teamSize: 4, bots: false, difficulty: 'normal', tod: 'day' } });
await until(() => G.code);
const H = client('H'); await H.open; await until(() => H.token); H.send({ t: 'join', code: G.code }); await until(() => H.code);
G.send({ t: 'spawn', vid: 'm1a2', loadout: 0, skin: 'dig-desert' }); await until(() => G.me > 0); await wait(900);
const skG = H.lastSnap?.e.find((e: any) => e[0] === G.me)?.[26];
ok(skG === skinsFor(VEHICLES.m1a2).indexOf('dig-desert') && skG > 0, `H sees G's M1A2 in skin #${skG} = ${skinsFor(VEHICLES.m1a2)[skG]}`);
for (const c of [D, G, H]) c.ws.close();
for (const c of [A, B, C]) c.ws.close();
process.exit();
