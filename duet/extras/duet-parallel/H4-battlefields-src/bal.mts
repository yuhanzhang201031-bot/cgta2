const R='/home/user/w/wop/src/shared/';
const { Room, sanitizeOpts } = await import(R+'room.ts'); const { airNation } = await import(R+'airfront.ts');
const [front, side, seeds, size='8'] = process.argv.slice(2);
const res:any[]=[];
for (let s=1;s<=Number(seeds);s++){ (globalThis as any).__matchSeed=s*37;
 const r=new Room('LOCAL',sanitizeOpts({name:'f',map:'pacific',mode:'air',objective:'tdm',isPublic:false,maxPlayers:1,teamSize:Number(size),bots:true,difficulty:'normal',timeLimit:900,front,frontSide:Number(side)})),m:any=r.match;m.localAirframes=true;let end:any=null;
 r.join(1,'me','local',(x:any)=>{if(x.t==='end')end=x;});
 while(!end&&m.t<960)m.step(1/40);
 const by=[0,1].map(t=>[...m.players.values()].filter((p:any)=>p.team===t).reduce((a:number,p:any)=>a+p.kills,0));
 res.push({w:end?airNation(m.opts,end.winner):'none',rc:end?.rc??'tickets',t:(m.t/60).toFixed(1),h:m.afHits.join('/'),k:by.join('/'),tk:m.tickets.map(Math.round).join('/')});}
console.log(front,'home='+(side==='0'?'uk/usa':'ger/jpn'));for(const x of res)console.log('  ',x.w,x.rc,x.t+'m','hits',x.h,'kills',x.k,'tickets',x.tk);
