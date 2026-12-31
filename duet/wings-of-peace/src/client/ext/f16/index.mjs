/** Static display art only. GPL v2. See SOURCES.md. Modified 2026-12-26. */
export const exhibits = Object.freeze([
  Object.freeze({id:'f16-nyp', name:'Ryan NYP', year:1927,
    near:new URL('./data/nyp-near.glb',import.meta.url).href,
    far:new URL('./data/nyp-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-dox', name:'Dornier Do X', year:1929,
    near:new URL('./data/dox-near.glb',import.meta.url).href,
    far:new URL('./data/dox-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-hp42', name:'Handley Page H.P.42', year:1930,
    near:new URL('./data/hp42-near.glb',import.meta.url).href,
    far:new URL('./data/hp42-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-mc72', name:'Macchi M.C.72', year:1931,
    near:new URL('./data/mc72-near.glb',import.meta.url).href,
    far:new URL('./data/mc72-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-geebee', name:'Gee Bee R-1', year:1932,
    near:new URL('./data/geebee-near.glb',import.meta.url).href,
    far:new URL('./data/geebee-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-beech17', name:'Beechcraft Model 17 Staggerwing', year:1932,
    near:new URL('./data/beech17-near.glb',import.meta.url).href,
    far:new URL('./data/beech17-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-dh88', name:'de Havilland DH.88 Comet', year:1934,
    near:new URL('./data/dh88-near.glb',import.meta.url).href,
    far:new URL('./data/dh88-far.glb',import.meta.url).href}),
  Object.freeze({id:'f16-electra', name:'Lockheed Model 10 Electra', year:1934,
    near:new URL('./data/electra-near.glb',import.meta.url).href,
    far:new URL('./data/electra-far.glb',import.meta.url).href})
]);

/** Pass Three.js and a GLTFLoader instance. The switch value is in gallery units.
 * Each call owns its two meshes. This does not register any global objects.
 */
export async function loadF16Display(THREE, loader, id, farAt=6) {
  const item=exhibits.find(e=>e.id===id);
  if(!item) throw new RangeError('Unknown F16 exhibit');
  if(!Number.isFinite(farAt)||farAt<=0) throw new RangeError('Invalid display distance');
  const root=new THREE.LOD();
  root.name=id;
  const dispose=()=>{
    const resources=new Set();
    root.traverse(o=>{
      if(!o.isMesh)return;
      resources.add(o.geometry);
      for(const m of Array.isArray(o.material)?o.material:[o.material]){
        if(m.map){if(m.map.image?.close)resources.add(m.map.image);resources.add(m.map)}
        resources.add(m);
      }
    });
    root.removeFromParent();
    resources.forEach(x=>x.dispose?x.dispose():x.close());
    root.clear();
    root.levels.length=0;
  };
  try {
    for(const [url,distance] of [[item.near,0],[item.far,farAt]]){
      const model=(await loader.loadAsync(url)).scene;
      model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
      root.addLevel(model,distance);
    }
    return {root,dispose};
  } catch(err){dispose();throw err}
}

