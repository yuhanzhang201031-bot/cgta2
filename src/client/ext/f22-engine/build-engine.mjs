import {NodeIO,Document} from '@gltf-transform/core';import {ALL_EXTENSIONS} from '@gltf-transform/extensions';import draco from 'draco3dgltf';import {MeshoptSimplifier as S} from 'meshoptimizer';import {writeFileSync} from 'fs';
await S.ready;const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({'draco3d.decoder':await draco.createDecoderModule()});
const d=await io.read('/home/claude/gh/aether-2d/build/aether_web.glb');
// part, target triangles, colour (linear), group
const want={augmentor_liner:[2600,[.085,.072,.064],'Static'],flameholder_vanes:[3000,[.20,.165,.14],'Static'],ab_fuel_manifold:[0],mixer:[2600,[.15,.115,.09],'Static'],nozzle_transition:[1400,[.11,.098,.09],'Static'],tailcone:[1200,[.11,.095,.088],'Static'],vanes_mtf:[0],blades_lpt_r:[5200,[.42,.33,.27],'Turbine'],lpt_disc:[500,[.40,.38,.36],'Turbine']};
const K=.76,X0=3.10,g={Static:{p:[],n:[],c:[],u:[],i:[]},Turbine:{p:[],n:[],c:[],u:[],i:[]}};
const lerp=(a,b,t)=>a+(b-a)*Math.max(0,Math.min(1,t));
for(const node of d.getRoot().listNodes()){const w=want[node.getName()];if(!w||!w[0])continue;const M=node.getWorldMatrix();
 let P=[],I=[];for(const pr of node.getMesh().listPrimitives()){const a=pr.getAttribute('POSITION'),ix=pr.getIndices(),o=P.length/3,v=[];for(let i=0;i<a.getCount();i++){a.getElement(i,v);P.push(M[0]*v[0]+M[4]*v[1]+M[8]*v[2]+M[12],M[1]*v[0]+M[5]*v[1]+M[9]*v[2]+M[13],M[2]*v[0]+M[6]*v[1]+M[10]*v[2]+M[14])}for(let i=0;i<ix.getCount();i++)I.push(ix.getScalar(i)+o)}
 // weld by position
 const key=new Map(),W=[],R=[];for(let i=0;i<P.length;i+=3){const k=[P[i],P[i+1],P[i+2]].map(x=>Math.round(x*2e4)).join();let q=key.get(k);if(q===undefined){key.set(k,q=W.length/3);W.push(P[i],P[i+1],P[i+2])}R.push(q)}
 let J=new Uint32Array(I.map(i=>R[i]));const pos=new Float32Array(W);
 let [out,err]=S.simplify(J,pos,3,w[0]*3,.08,[]);if(out.length>w[0]*3.6)[out,err]=S.simplifySloppy(J,pos,3,null,w[0]*3,.05);
 console.log(node.getName(),I.length/3,'->',out.length/3,err.toFixed(4));
 const t=g[w[2]];
 // flat-ish normals: split by 40 degrees
 const at=i=>[W[i*3],W[i*3+1],W[i*3+2]],map=p=>{const [x,y,z]=p,u=(x-2.85)/.25;return[z*lerp(K,1.375,u)*-1,y*lerp(K,1.215,u),(x-X0)*1.0*K]};
 const F=[],vn=new Map();for(let i=0;i<out.length;i+=3){let a=map(at(out[i])),b=map(at(out[i+1])),c=map(at(out[i+2]));const e=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],f=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[e[1]*f[2]-e[2]*f[1],e[2]*f[0]-e[0]*f[2],e[0]*f[1]-e[1]*f[0]],l=Math.hypot(...n);if(l<1e-10)continue;F.push({v:[a,b,c],id:[out[i],out[i+1],out[i+2]],n:n.map(x=>x/l),l})}
 // the mapping keeps handedness (x,y,z)->(-z,y,x): determinant +1
 for(const f of F)for(const id of f.id){if(!vn.has(id))vn.set(id,[]);vn.get(id).push(f)}
 const uniq=new Map();for(const f of F)f.id.forEach((id,j)=>{let n=[0,0,0];for(const h of vn.get(id))if(h.n[0]*f.n[0]+h.n[1]*f.n[1]+h.n[2]*f.n[2]>.7)for(let k=0;k<3;k++)n[k]+=h.n[k]*h.l;const l=Math.hypot(...n);n=n.map(x=>x/l);const k=id+'|'+n.map(x=>x.toFixed(2));let q=uniq.get(k);if(q===undefined){q=t.p.length/3;uniq.set(k,q);t.p.push(...f.v[j]);t.n.push(...n);const r=Math.hypot(f.v[j][0],f.v[j][1]),s=.86+.14*Math.sin(id*12.9);t.c.push(...w[1].map(x=>x*s));const z=f.v[j][2],h={blades_lpt_r:.95,lpt_disc:.75,flameholder_vanes:.8,tailcone:lerp(.75,.45,(z+1.2)/.6),mixer:.6,augmentor_liner:lerp(.55,.2,(z+1)/.7),nozzle_transition:lerp(.18,.05,(z+.3)/.3)}[node.getName()];t.u.push(h*(.9+.1*Math.sin(id*7.3)),.5)}t.i.push(q)});
}
const o=new Document(),buf=o.createBuffer(),sc=o.createScene(),root=o.createNode('F22_Engine');sc.addChild(root);const mat=o.createMaterial('Engine').setMetallicFactor(.55).setRoughnessFactor(.55).setDoubleSided(true);
for(const [name,t] of Object.entries(g)){const pr=o.createPrimitive().setMaterial(mat).setIndices(o.createAccessor().setType('SCALAR').setArray(new Uint16Array(t.i)).setBuffer(buf));for(const [k,a] of [['POSITION',t.p],['NORMAL',t.n],['COLOR_0',t.c]])pr.setAttribute(k,o.createAccessor().setType('VEC3').setArray(new Float32Array(a)).setBuffer(buf));pr.setAttribute('TEXCOORD_0',o.createAccessor().setType('VEC2').setArray(new Float32Array(t.u)).setBuffer(buf));root.addChild(o.createNode(name==='Turbine'?'Turbine_1':name).setMesh(o.createMesh(name).addPrimitive(pr)));console.log(name,t.p.length/3,t.i.length/3,'z',Math.min(...t.p.filter((_,i)=>i%3==2)).toFixed(2),Math.max(...t.p.filter((_,i)=>i%3==2)).toFixed(2))}
writeFileSync(process.argv[2],await io.writeBinary(o));
