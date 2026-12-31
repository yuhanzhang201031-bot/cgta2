const R='/home/user/w/wop/src/shared/';
const { Room, sanitizeOpts } = await import(R+'room.ts'); const { airFrontIds } = await import(R+'airfront.ts');
let n=0,ok=0;
for(const front of ['britain','iwojima']) for(const side of [0,1]) for(const id of airFrontIds({front})){
 const r=new Room('LOCAL',sanitizeOpts({name:'f',map:'pacific',mode:'air',objective:'tdm',isPublic:false,maxPlayers:1,teamSize:4,bots:false,difficulty:'normal',timeLimit:900,front,frontSide:side})),m:any=r.match;m.localAirframes=true;
 for(const team of [0,1]){ if(!airFrontIds({front,frontSide:side},team).includes(id))continue;
 const p=m.addPlayer(-1-team,'a',true);p.team=team;p.respawnAt=0;m.strikeNext=[1e9,1e9];const e=m.spawnPlayer(p,id,0,'airfield');
 if(!e){console.log('no spawn',front,side,id);n++;continue;} let cause='';m.localArcadeEvent=(ev:any)=>{if(ev.k==='kill')cause=ev.c};let lift=0,t=0;const g0=e.s.onGround;
 for(;t<70&&e.alive&&!cause;t+=1/40){m.step(1/40);if(!lift&&!e.s.onGround)lift=t;}
 n++;if(!cause&&lift)ok++;else console.log(front,side,id,'team',team,cause||'never lifted','t',t.toFixed(0),'lift',lift.toFixed(0),'ground',g0,'y',e.s.y.toFixed(0),'v',e.s.speed.toFixed(0));}
}
console.log('takeoff',ok,'/',n);
