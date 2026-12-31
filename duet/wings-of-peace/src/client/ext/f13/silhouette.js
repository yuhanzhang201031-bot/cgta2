// Independent offscreen render. Run by audit.py on the isolated preview origin.
async () => {
  const T=await import('/node_modules/three/build/three.module.js');
  const { createF13Model,disposeF13Model,f13Catalog }=await import('./exterior.js');
  const assert=(ok,why)=>{if(!ok) throw Error(why)};
  const scene=new T.Scene();
  const size=640;
  const camera=new T.OrthographicCamera(-7,7,7,-7,.1,100);
  const renderer=new T.WebGLRenderer({antialias:false});
  const rt=new T.WebGLRenderTarget(size,size);
  renderer.setRenderTarget(rt);
  scene.overrideMaterial=new T.MeshBasicMaterial({color:0xffffff});
  async function mask(model,eye,up){
    camera.position.set(...eye);
    camera.up.set(...up);
    camera.lookAt(0,0,0);
    model.visible=true;
    scene.add(model);
    renderer.render(scene,camera);
    const rgba=new Uint8Array(size*size*4);
    await renderer.readRenderTargetPixelsAsync(rt,0,0,size,size,rgba);
    const pixels=new Uint8Array(size*size);
    let count=0;
    for(let i=0;i<pixels.length;i++){
      pixels[i]=rgba[4*i]>127?1:0;
      count+=pixels[i];
    }
    assert(count>8000,'Silhouette unexpectedly small');
    scene.remove(model);
    return pixels;
  }
  function iou(a,b){
    let union=0,intersection=0;
    for(let i=0;i<a.length;i++){
      union+=a[i]|b[i];
      intersection+=a[i]&b[i];
    }
    return Number((intersection/union).toFixed(5));
  }
  function inspect(model){
    let tris=0, bad=0, degenerate=0, vertices=0;
    const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3();
    for(const obj of model.children) {
      const {attributes:{position:p,color,normal},index}=obj.geometry;
      for(const data of [p,normal,color]){
        assert(data.count===p.count,'Attribute lengths');
        assert(data.array.every(Number.isFinite),'Non-finite component');
      }
      assert(index.array.every(i=>i>=0&&i<p.count),'Index range');
      for(let i=0;i<p.count;i++) {
        if(a.fromBufferAttribute(normal,i).lengthSq()<.98)bad++;
      }
      for(let k=0;k<index.count;k+=3){
        a.fromBufferAttribute(p,index.getX(k));
        b.fromBufferAttribute(p,index.getX(k+1));
        c.fromBufferAttribute(p,index.getX(k+2));
        if(b.sub(a).cross(c.sub(a)).lengthSq()<1e-20)degenerate++;
      }
      vertices+=p.count;
      tris+=index.count/3;
    }
    assert(!bad&&!degenerate,'Bad normals = '+bad+', zero area = '+degenerate);
    return {tris, vertices,meshes:model.children.length,bad,degenerate};
  }
  const log={revision:T.REVISION};
  const masks={};
  for(const {id} of f13Catalog) {
    const root=createF13Model(id);
    const [near,far]=root.levels.map(l=>l.object);
    const record={near:inspect(near),far:inspect(far),silhouette:{}};
    assert(record.far.tris*8<record.near.tris,'LOD reduction');
    scene.add(root);
    for(const z of [20,48,35,24]){
      camera.position.set(0,0,z);
      camera.lookAt(0,0,0);
      renderer.render(scene,camera);
      assert(near.visible===(z<30)&&far.visible===(z>=30),'LOD hysteresis');
      assert(renderer.info.render.calls===(z<30?3:1),'Draw calls');
    }
    scene.remove(root);
    let released=0;
    const track=()=>released++;
    root.traverse(o=>{if(o.isMesh)for(const a of [o.geometry,o.material])a.addEventListener('dispose',track)});
    for(const [view,eye,up] of [
      ['top',[0,21,0],[0,0,-1]],['side',[21,0,0],[0,1,0]],
      ['front',[0,0,21],[0,1,0]],['threeQuarter',[14,8,13],[0,1,0]]]) {
      const a=await mask(near,eye,up),b=await mask(far,eye,up);
      const score=iou(a,b);
      record.silhouette[view]=score;
      assert(score>.9,'Mismatch '+id+' '+view+' '+score);
      if(!masks[view])masks[view]=a;
      else log['between_'+view]=iou(a,masks[view]);
    }
    // Restore parentage after rendering each group independently.
    root.add(near,far);
    disposeF13Model(root);
    assert(released===8,'Resource lifetime');
    record.disposeEvents=released;
    log[id]=record;
  }
  assert(log.between_top<.8&&log.between_side<.8,'Silhouettes too similar');
  let caught=0;
  for(const args of [['e3'],['a50','invalid']]) {
    try { createF13Model(...args) } catch (err) { if(err instanceof RangeError)caught++; }
  }
  assert(caught===2,'Invalid selectors');
  scene.overrideMaterial.dispose(); rt.dispose(); renderer.dispose();
  return log;
}
