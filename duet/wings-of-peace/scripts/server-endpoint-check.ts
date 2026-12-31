import {strict as A} from 'node:assert';
import {resolveServerUrl,endpointTokenKey,WsTransport} from '../src/client/net';
const origin={protocol:'https:',host:'local.invalid'};
A.equal(resolveServerUrl('','',origin),'wss://local.invalid/ws');
A.equal(resolveServerUrl('','',{protocol:'http:',host:'localhost:8080'}),'ws://localhost:8080/ws');
A.equal(resolveServerUrl('','wss://separate.invalid',origin),'wss://separate.invalid/ws');
A.equal(resolveServerUrl('manual.invalid','wss://separate.invalid',origin),'wss://manual.invalid/ws');
A.equal(resolveServerUrl(' ','wss://separate.invalid/relay/',origin),'wss://separate.invalid/relay/ws');
A.equal(resolveServerUrl('','wss://separate.invalid/relay/ws',origin),'wss://separate.invalid/relay/ws');
for(const bad of ['http://separate.invalid','ws://separate.invalid','?','wss://login:secret@separate.invalid','wss://separate.invalid/#frag','wss://separate.invalid/?auth=foo']){
 A.equal(resolveServerUrl('',bad,origin),'wss://local.invalid/ws');
}
const staticSite={protocol:'https:',host:'steel-horizon.cgtag.chatgpt.site'};
A.equal(resolveServerUrl('','',staticSite),null);
A.equal(resolveServerUrl('','ws://nope.invalid/ws',staticSite),null);
A.equal(resolveServerUrl('','wss://separate.invalid/ws',staticSite),'wss://separate.invalid/ws');
A.equal(resolveServerUrl('manual.invalid','wss://separate.invalid/ws',staticSite),'wss://manual.invalid/ws');
const legacy='steelhorizon.token';
const store=new Map([[legacy,'legacy-token']]);
class WS {
  onopen=()=>{};
  onmessage=(e:{data:string})=>void e;
  sent:any[]=[];
  constructor(readonly url:string){}
  send(j:string){this.sent.push(JSON.parse(j));}
  close(){}
}
Object.assign(globalThis,{sessionStorage:{getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>store.set(k,v)},window:{setInterval},WebSocket:WS});
function connect(address:string){
  const c=new WsTransport(address,'Pilot');
  const ws=c.ws as unknown as WS;
  ws.onopen();
  A.equal(ws.sent[0].t,'hello');
  c.close();
  return ws;
}
const a='wss://a.invalid/ws',b='wss://b.invalid/ws';
for(const newAddress of [a,b])A.equal(connect(newAddress).sent[0].token,null);
const first=connect(a);
first.onmessage({data:JSON.stringify({t:'welcome',token:'a-only',pid:1})});
A.equal(store.get(endpointTokenKey(a)!),'a-only');
A.equal(connect(a).sent[0].token,'a-only');
A.equal(connect(b).sent[0].token,null);
A.equal(store.get(legacy),'legacy-token');
console.log('same-origin, configured endpoint, manual override and endpoint-scoped resume token passed without network');
