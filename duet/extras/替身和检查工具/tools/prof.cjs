const fs=require('fs'); const f=process.argv[2]; const p=JSON.parse(fs.readFileSync(f)); const self=new Map(); const dt=p.timeDeltas; const cnt=new Map();
p.samples.forEach((id,i)=>cnt.set(id,(cnt.get(id)||0)+(dt[i]||0)));
const byId=new Map(p.nodes.map(n=>[n.id,n])); const tot=new Map();
for(const [id,t] of cnt){const n=byId.get(id); const k=n.callFrame.functionName+' '+n.callFrame.url.split('/').slice(-2).join('/')+':'+n.callFrame.lineNumber; tot.set(k,(tot.get(k)||0)+t);}
[...tot].sort((a,b)=>b[1]-a[1]).slice(0,25).forEach(([k,t])=>console.log((t/1000).toFixed(0).padStart(7),'ms',k));
