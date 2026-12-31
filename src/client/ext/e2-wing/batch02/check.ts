import * as T from 'three';
import {fixture} from 'e2:fixture';
import {decorate,type Fixture} from './wing';
import {styles,type ModelId} from './paint';

function requireArt(ok:boolean,what:string){if(!ok)throw Error('E2 check: '+what);}
function count(f:Fixture){
  let n=0;
  f.root.traverseVisible(o=>{
    if(o instanceof T.Mesh)n+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
  });
  return n;
}
function layerChecks(f:Fixture){
  // Confirm that splitting the batches changes neither colour nor the neutral
  // shape. Compare every triangle as drawn, independent of bucket order.
  const factory=fixture(f.id,false);
  factory.root.updateMatrixWorld(true);f.root.updateMatrixWorld(true);
  function surface(sheet:Fixture['sheets'][number]){
    const rows:string[]=[];
    sheet.group.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const g=o.geometry, {position:p,color:c,normal:n}=g.attributes;
      const end=g.index?.count??p.count;
      for(let j=0;j<end;j+=3){
        const row:number[]=[];
        for(let k=j;k<j+3;k++){
          const i=g.index?.getX(k)??k;
          for(const a of [p,c,n])row.push(a.getX(i),a.getY(i),a.getZ(i));
        }
        rows.push(o.name+'|'+row.join(','));
      }
    });
    return rows.sort();
  }
  let compared=0;
  f.sheets.forEach((sheet,i)=>{
    const before=surface(factory.sheets[i]),after=surface(sheet);
    requireArt(before.length===after.length&&before.every((a,j)=>a===after[j]),'factory triangle mismatch '+f.id);
    compared+=before.length;
  });
  factory.root.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose();});
  const stored=new Map<T.Mesh,[T.BufferGeometry,T.Material]>();
  f.root.traverse(o=>{if(o instanceof T.Mesh)stored.set(o,[o.geometry,o.material]);});
  const art=decorate(f), added:T.Mesh[]=[];
  f.root.traverse(o=>{if(o instanceof T.Mesh&&!stored.has(o))added.push(o);});
  requireArt(added.length===2,'one relief batch per wing');
  requireArt(art.stats.parts.filter(n=>n.endsWith('/field')).length===2,'fixed surfaces');
  for(const s of f.sheets){
    s.group.traverse(o=>{
      if(o instanceof T.Mesh&&o.parent?.name==='factory'){
        requireArt(stored.get(o)?.[1]===o.material,'factory badges');
      }
    });
  }
  const [left,right]=added;
  const roles=art.stats.parts.filter(n=>n.startsWith('L/')).map(n=>n.slice(2)).sort().join(',');
  const expected=f.id==='tornado'?'field,flap':f.id==='viggen'?'elevon,elevon,field':
    f.id==='f86d'?'ail,field,flap,ink,slat':'ail,field,flap';
  requireArt(roles===expected,'original wing ownership '+f.id+' '+roles);
  requireArt(art.stats.parts.filter(n=>n.startsWith('R/')).map(n=>n.slice(2)).sort().join(',')===roles,'side roles');
  let maxMirror=0;
  const reference=new Map<T.Mesh,Float32Array>();
  let moved=0,openEdges=0;
  const baselineMatrices=f.sheets.map(s=>s.group.matrix.clone());
  function checkSolid(o:T.Mesh){
    const ix=o.geometry.index!, p=o.geometry.attributes.position;
    const edges=new Map<number,number>();
    const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
    for(let t=0;t<ix.count;t+=3){
      const k=[ix.getX(t),ix.getX(t+1),ix.getX(t+2)];
      for(let j=0;j<3;j++){
        const u=k[j],v=k[(j+1)%3];
        requireArt(u>=0&&u<p.count,'index outside mesh');
        if(t<o.userData.shellFaces*3){
          const key=Math.min(u,v)*p.count+Math.max(u,v);
          edges.set(key,(edges.get(key)??0)+1);
        }
      }
      a.fromBufferAttribute(p,k[0]);b.fromBufferAttribute(p,k[1]);c.fromBufferAttribute(p,k[2]);
      requireArt(b.sub(a).cross(c.sub(a)).lengthSq()>1e-21,'zero-area relief');
    }
    for(const n of edges.values())if(n!==2)openEdges++;
  }
  const capture=(amount:number,mode:'start'|'end'|'probe')=>{
    art.pose(amount);f.root.updateMatrixWorld(true);
    f.root.traverse(o=>{
      if(!(o instanceof T.Mesh))return;
      const arr=o.geometry.attributes.position.array;
      if(mode==='start')reference.set(o,Float32Array.from(arr));
      const baseline=reference.get(o)!;
      for(let i=0;i<arr.length;i++){
        requireArt(Number.isFinite(arr[i]),'invalid position');
        if(mode==='end')requireArt(arr[i]===baseline[i],'return to neutral');
        if(mode==='probe'&&amount===1&&arr[i]!==baseline[i])moved++;
      }
    });
    added.forEach(checkSolid);
    f.sheets.forEach(({group},i)=>{
      const expectedStatic=amount===0||f.id!=='tornado';
      requireArt(group.matrix.equals(baselineMatrices[i])===expectedStatic,'display matrix return / LOD');
    });
    const a=new T.Vector3(),b=new T.Vector3();
    for(let i=0;i<2*left.userData.samples;i++){
      a.fromBufferAttribute(left.geometry.attributes.position,i).applyMatrix4(left.matrixWorld);
      b.fromBufferAttribute(right.geometry.attributes.position,i).applyMatrix4(right.matrixWorld);b.x=-b.x;
      maxMirror=Math.max(maxMirror,a.distanceTo(b));
    }
  };
  art.detail('near');capture(0,'start');
  const near=count(f);
  for(const phase of [.125,.25,.5,.75,.875,1,.5])capture(phase,'probe');
  capture(0,'end');
  requireArt(maxMirror<.0001&&openEdges===0&&moved>0,'mirror, closed walls and motion');
  art.detail('mid');const mid=count(f);
  art.detail('far');const far=count(f);
  requireArt(near-mid===art.stats.reliefTriangles&&mid>far,'LOD triangle counts');
  art.detail('near');art.dispose();requireArt(count(f)===mid,'cleanup count');
  for(const [o,[geo,mat]] of stored){
    requireArt(o.geometry===geo&&o.material===mat,'release assets');
    geo.dispose();
  }
  return {id:f.id,compared,near,mid,far,maxMirror,openEdges,moved,...art.stats};
}
export function checkAll(){
  return (Object.keys(styles) as ModelId[]).map(id=>layerChecks(fixture(id)));
}

