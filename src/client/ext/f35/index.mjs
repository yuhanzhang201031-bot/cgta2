import * as T from 'three';
import { Batch, finish } from './forms.mjs';
import { areas, landscape, sanded } from './coasts.mjs';
import { airside, shell, fjell, bazaar } from './terminals.mjs';
import { columns, sandstone, scatter } from './headlands.mjs';

export const islands = Object.freeze([
  {id:'f35-nacre-arc', name:'珠弧环礁', en:'Nacre Arc', detail:'潮池浅滩、贝壳拱顶与水上小屋'},
  {id:'f35-rime-organ', name:'霁柱岬', en:'Rime Organ', detail:'玄武石柱、雪脊与红杉色山墙'},
  {id:'f35-terracotta-steps', name:'赤瓷台', en:'Terracotta Steps', detail:'海蚀拱、赤岩台阶与釉蓝穹顶'}
].map(item=>Object.freeze(item)));

function glazing() {
  const material=finish(.23);
  material.customProgramCacheKey=()=> 'f35/glazing/1';
  material.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 panel;\n'+s.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\n panel=position;');
    s.fragmentShader='varying vec3 panel;\n'+s.fragmentShader
      .replace('#include <color_fragment>',`#include <color_fragment>
        float c=panel.x+.47*panel.z-.65*panel.y;
        float sliver=smoothstep(.4,.49,fract(c*.38));
        float sun=1.-smoothstep(.02,.082,abs(fract(c*.24)-.56));
        float horizon=smoothstep(-.22,.57,normalize(vViewPosition).y);
        diffuseColor.rgb*=.8+.28*horizon+.23*sliver;
        diffuseColor.rgb+=vec3(.096,.198,.27)*(.18+.37*sliver+.17*sun+.4*horizon);`);
  };
  return material;
}

/** Build an unparented, deterministic static art group. No DOM or scene mutations. */
export function createIsland(id, {lod='near',sea=true}={}) {
  const k=islands.findIndex(x=>x.id===id);
  if(k<0) throw new RangeError('Unknown F35 island: '+id);
  if(!['far','near'].includes(lod)) throw new RangeError('Expected near or far');
  const root=new T.Group(), far=lod==='far';
  root.name=id+'/'+lod;
  root.userData={id,lod};
  const ctx={root,far,k,area:areas[k],hard:new Batch(),earth:new Batch(),glass:new Batch(),lamps:new Batch()};
  landscape(ctx,sea);
  airside(ctx);
  [shell,fjell,bazaar][k](ctx);
  if(k===1) columns(ctx);
  if(k===2) sandstone(ctx);
  scatter(ctx);
  root.add(ctx.earth.mesh('Rock and pavement',sanded()));
  root.add(ctx.hard.mesh('Architecture and trees',finish()));
  root.add(ctx.glass.mesh('Glazing',glazing()));
  if(ctx.lamps.p.length) root.add(ctx.lamps.mesh('Warm trim',new T.MeshBasicMaterial({vertexColors:true})));
  return root;
}

/** Optional Three.LOD pair. Distance is expressed in the host scene's drawing units. */
export function createIslandLOD(id,{distance=245,sea=true}={}) {
  if(!Number.isFinite(distance)||distance<=0) throw new RangeError('Expected positive LOD distance');
  const group=new T.LOD();
  group.name=id;
  group.addLevel(createIsland(id,{lod:'near',sea}),0);
  group.addLevel(createIsland(id,{lod:'far',sea}),distance,.09);
  return group;
}

export function disposeIsland(root) {
  root.removeFromParent();
  root.traverse(obj=>{
    if(!obj.isMesh) return;
    obj.geometry.dispose();
    obj.material.dispose();
  });
}
