// Production material, site and culling checks for a cosmetic warehouse facade.
import {strict as A} from 'node:assert';
import {createRequire} from 'node:module';
import * as T from 'three';
import {MAPS} from '../src/shared/maps';
import {World, buildWorld, Surf} from '../src/shared/world';
import {Environment3D} from '../src/client/render/env';
import {pacificFreightSites} from '../src/client/render/pacificFreight';
import {PRESETS, type Preset} from '../src/client/settings';

const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{window:globalThis,document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const prep=(w:World,mode:Preset)=>Object.assign(Object.create(Environment3D.prototype),{
  w,entrances:new Map(),gfx:{preset:mode,...PRESETS[mode]},group:new T.Group(),tiles:[],materials:[],
  district:{dispose:()=>{}},treeClose:[],treeMats:[],time:{value:0},treeSort:{x:NaN},sortTrees:()=>{},
});
for (const def of MAPS){
  for(const local of [false,true]){
    const w=buildWorld(def,local), expected=def.id==='pacific'?4:0;
    const sites=pacificFreightSites(w);
    A.equal(sites.length,expected);
    const before=JSON.stringify([w.buildings,w.roads,w.piers,w.bridges,w.airfields,w.captures]);
    const terrain=w.heights.slice(),surfaces=w.surf.slice();
    for(const mode of ['low','medium','high','ultra'] as const){
      const env=prep(w,mode);
      const wanted=mode==='low'?0:expected;
      // Call via the real building-render entry for the commercial port.
      if(expected&&mode!=='low')env.buildBuildings();
      else env.buildFreightFronts();
      const added=env.group.children.filter((o:T.Object3D)=>o.name==='Pacific · freight shutters') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[];
      A.equal(added.length,wanted);
      if(wanted){
        const samples:number[]=[];
        for(const [i,m] of added.entries()){
          const b=sites[i];
          A.equal(m.material.map,null);
          A.equal(m.material.transparent,false);
          A(!m.visible&&!m.castShadow&&m.receiveShadow&&m.geometry.boundingSphere);
          A(m.geometry.index);
          const {position:p,normal:n,color:color}=m.geometry.attributes;
          // The first vertices are the original loading docks, followed by upper construction.
          const dockVertices=[2036,2056,2000,1988][i];
          const indices=m.geometry.index.array;
          A.equal(indices.findIndex(j=>j>=dockVertices),dockVertices/2*3);
          A.equal(indices.length/3-dockVertices/2,1460);
          let front=0, numbers=0, channels=0;
          for(let j=0;j<p.count;j++){
            const x=p.getX(j), y=p.getY(j), z=p.getZ(j), localY=y-w.groundAt(x,z), recess=b.z-b.d/2-z;
            const normal=Math.hypot(n.getX(j),n.getY(j),n.getZ(j));
            A(normal>.99&&normal<1.01);
            if(j>=dockVertices){
              A(Math.abs(x-b.x)<=b.w/2+.41 && recess>=-b.d-.52 && recess<1.9);
              A(y-b.y>5.2 && y-b.y<=b.h+4.92,'unsafe upper structure');
              continue;
            }
            A(Math.abs(x-b.x)<=b.w/2-.1 && recess>=-.012 && recess<1.9);
            A(localY>.16 && localY<6.9,'unsafe apron fit');
            A([Surf.Urban,Surf.Road].includes(w.surfAt(x,z)),'not on original apron');
            if (recess>.45) A(localY>5.2,'ground-level projection into apron');
            A(!w.pierAt(x,z));
            if(n.getZ(j)<-.99)front++;
            if(color.getX(j)>.75&&color.getY(j)>.70&&localY>4.9&&localY<6.5)numbers++;
            if(localY<4.8&&localY>.60&&recess>.115&&recess<.126)channels++;
          }
          A(front>220&&numbers>=104&&channels>=350,'missing shutters or digits');
          samples.push(m.geometry.index.count/3);
        }
        A(added.every(m=>m.material===added[0].material),'must share the one vertex-color material');
        env.update(0,new T.Vector3(sites[0].x,920,sites[0].z));
        A(added.every(o=>!o.visible));
        env.update(0,new T.Vector3(sites[0].x,4,sites[0].z-38));
        A(added[0].visible&&added.some(o=>!o.visible));
        env.update(0,new T.Vector3(0,4,sites[0].z-38));
        A(added.every(o=>o.visible));
        A(samples.reduce((v,n)=>v+n-1460,0)<4200 && added.length===4);
        A(samples.reduce((v,n)=>v+n,0)<=9900);
        console.log({mode,layout:local?'decor':'lean',fronts:wanted,maximumBatches:added.length,triangles:samples.reduce((v,n)=>v+n,0)});
        let dropped=0;
        added[0].material.addEventListener('dispose',()=>dropped++);
        env.dispose();A.equal(dropped,1);
      }else env.dispose();
      A.equal(JSON.stringify([w.buildings,w.roads,w.piers,w.bridges,w.airfields,w.captures]),before,'world layout modified');
      A.deepEqual(w.heights,terrain);A.deepEqual(w.surf,surfaces);
    }
  }
}
