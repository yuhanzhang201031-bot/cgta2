/* F20 standalone visual data. No renderer imports or automatic scene registration. */
globalThis.F20Art = (() => {
 const entries = [
 [
  "c152",
  "Cessna 152",
  "塞斯纳 152",
  "高翼基础教练机",
  "斜撑高翼 · 三轮整流罩 · 朱红尾带",
  "GPL-2.0"
 ],
 [
  "da20",
  "Diamond DA20",
  "钻石 DA20",
  "低翼基础教练机",
  "透明感座舱罩 · 上翘翼尖 · T 形尾",
  "F20 原创"
 ],
 [
  "p2006t",
  "Tecnam P2006T",
  "泰克南 P2006T",
  "双发教练机",
  "双短舱 · 上翘翼梢 · 松石色腰线",
  "GPL-2.0"
 ],
 [
  "ask21",
  "Schleicher ASK 21",
  "施莱歇尔 ASK 21",
  "双座滑翔教练机",
  "串列座舱 · 细长主翼 · 橙色翼端",
  "GPL-2.0"
 ],
 [
  "phantom4",
  "DJI Phantom 4",
  "大疆精灵 4",
  "民用航拍无人机",
  "瓷白曲面 · 四臂 · 拱形脚架",
  "F20 原创"
 ],
 [
  "mm670",
  "Meteodrone MM-670",
  "气象观测机 MM-670",
  "气象无人机",
  "圆顶短舱 · 六臂 · 琥珀环饰",
  "F20 原创"
 ],
 [
  "ingenuity",
  "Ingenuity",
  "机智号",
  "火星科研无人直升机",
  "双层旋翼 · 金箔方舱 · 四根细腿",
  "NASA 素材改绘"
 ],
 [
  "helios",
  "Helios Prototype",
  "太阳神原型机",
  "太阳能科研无人机",
  "弧形长翼 · 深蓝拼格 · 橙边吊舱",
  "F20 原创"
 ]
].map(([id,en,zh,kind,detail,credit])=>Object.freeze({id:'f20-'+id,en,zh,kind,detail,credit}));
 const raw = (s,T)=>new T(Uint8Array.from(atob(s), c=>c.charCodeAt(0)).buffer);
 function read(id,level='near'){
   if(!entries.some(e=>e.id===id)||!['near','far'].includes(level))throw new RangeError('F20 ID or level');
   const file=globalThis.F20Meshes?.[id+'-'+level];
   if(!file)throw Error('Load mesh/'+id.slice(4)+'-'+level+'.js first');
   return file.map(([kind,p,n,c,i])=>({kind,
     positions: Float32Array.from(raw(p,Int16Array),v=>v/26000),
     normals: Float32Array.from(raw(n,Int8Array),v=>v/127),
     colors:raw(c,Uint8Array), indices:raw(i,Uint16Array)
   }));
 }
 function make(T,id,level='near'){
   const group=new T.Group();
   group.name=id+'-'+level;
   for(const {kind,positions,normals,colors,indices} of read(id,level)){
     const geometry=new T.BufferGeometry();
     const linear=Float32Array.from(colors,v=>(v<11?v/3294.6:((v/255+.055)/1.055)**2.4));
     geometry.setAttribute('position',new T.BufferAttribute(positions,3));
     geometry.setAttribute('normal',new T.BufferAttribute(normals,3));
     geometry.setAttribute('color',new T.BufferAttribute(linear,3));
     geometry.setIndex(new T.BufferAttribute(indices,1));
     geometry.computeBoundingSphere();
     const mat=new T.MeshStandardMaterial({vertexColors:true,roughness:[.48,.22,.34,.68,.29][kind],metalness:[.06,.19,.42,.03,.16][kind],side:T.DoubleSide});
     const mesh=new T.Mesh(geometry,mat);
     mesh.name=['paint','glaze','metal','carbon','solar'][kind];
     group.add(mesh);
   }
   return group;
 }
 function dispose(root){root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
 return Object.freeze({entries:Object.freeze(entries),read,make,dispose});
})();
