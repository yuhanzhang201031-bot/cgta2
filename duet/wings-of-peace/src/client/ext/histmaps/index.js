import * as T from 'three';
import { build } from './terrain.js';
import { makeMaterials } from './materials.js';

export const chapters = {
  ash: {
    title:'烬沙湾', subtitle:'硫磺岛风格 · 火山黑沙海岸',
    sky:new URL('./ash-sky.webp',import.meta.url).href,
    views:[[0,45,0,0,-3.5,49],[-1,8,-46,4,1.5,43],[-112,402,-154,23,-35,52]]
  },
  steppe: {
    title:'麦浪原', subtitle:'库尔斯克风格 · 草原与田地',
    sky:new URL('./steppe-sky.webp',import.meta.url).href,
    views:[[0,48,1,0,-9,46],[2,10,4,0,-3,43],[-65,174,24,10,-23,44]]
  },
  chalk: {
    title:'云白岬', subtitle:'不列颠海峡风格 · 白崖海波',
    sky:new URL('./chalk-sky.webp',import.meta.url).href,
    views:[[0,77,0,0,-11,46],[21,10,-25,1,2,46],[178,207,35,-16,-22,46]]
  }
};
const grainURL=new URL('./grains.png',import.meta.url).href;

export async function createHistMap(id,{quality='high'}={}) {
  if(!Object.hasOwn(chapters,id))throw new RangeError('Unknown landscape');
  if(!['high','low'].includes(quality))throw new RangeError('Unknown quality');
  const chapter=chapters[id], scene=new T.Scene();
  scene.name='histmaps/'+id;
  const loader=new T.TextureLoader();
  const textures=await Promise.allSettled([loader.loadAsync(chapter.sky),loader.loadAsync(grainURL)]);
  const failed=textures.find(t=>t.status==='rejected');
  if (failed) {
    for (const t of textures) if(t.status==='fulfilled')t.value.dispose();
    throw new Error('本地材质加载失败，请检查目录是否完整。',{cause:failed.reason});
  }
  const [dome,grain]=textures.map(t=>t.value);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.anisotropy=quality==='high'?4:1;
  const {make,uniforms}=makeMaterials(id,dome,grain);
  const sky=new T.Mesh(new T.SphereGeometry(1,32,16),make('sky'));
  sky.name='Sky';
  sky.frustumCulled=false;
  sky.renderOrder=-10;
  scene.add(sky);
  let disposed=false;
  function dispose(){
    if(disposed)return;
    disposed=true;
    const shaders=new Set();
    for(const o of scene.children){
      o.geometry.dispose();
      if(o.isInstancedMesh)o.dispose();
      shaders.add(o.material);
    }
    shaders.forEach(m=>m.dispose());
    scene.clear();
    dome.dispose();
    grain.dispose();
    uniforms.contact.value?.dispose();
  }
  try { build(scene,id,quality,make,uniforms); }
  catch(error){dispose(); throw error;}
  return {
    scene,
    applyView(camera,view=0,yawOffset=0,pitchOffset=0,zoom=1) {
      if(!Number.isInteger(view)||view<0||view>2)throw new RangeError('Unknown view');
      const [x,y,z,yaw,pitch,fov]=chapter.views[view];
      const rad=T.MathUtils.degToRad;
      const clamp=T.MathUtils.clamp;
      camera.position.set(x,y,z);
      camera.rotation.set(rad(pitch+clamp(pitchOffset,-9,9)),-rad(yaw+clamp(yawOffset,-16,16)),0,'YXZ');
      camera.fov=fov/clamp(zoom,1,2.4);
      camera.near=.32;
      camera.far=4900;
      camera.updateProjectionMatrix();
    },
    setTime(seconds) { uniforms.seconds.value=seconds; },
    dispose
  };
}
