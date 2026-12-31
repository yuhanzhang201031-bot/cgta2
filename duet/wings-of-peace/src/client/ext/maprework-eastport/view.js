const views=[
 ['沿街','晴浦商街','人眼视高 1.65 m',[10.92,H(10.92)+1.8,24.5],[14.39,8.8,-1],66],
 ['十层','商住交界','约十层楼高',[1,37.18,59],[21,12,-68],66],
 ['鸟瞰','南汀湾全景','内城至岸线',[-510,975,1285],[18,0,83],53],
 ['住区','青岚台地','坡地住宅',[-339,H(-339)+1.65,147],[-373,19,57],68],
 ['仓廊','汐浦仓街','雨棚与月台',[465,5.83,29],[444,9.73,8],72],
 ['港湾','湾东码头','厂房与海岸',[865,173,269],[465,23,38],55],
 ['高架','东埠大道','高架与地面街口',[223.32,8.2,51.8],[232.74,10.13,-29],65]
];
let invalidate=true,tier='rich',index=0,renderer,camera,sun,az=0,alt=0,lens=1,frame=0,sky;
function illuminate(){
 scene.background=new T.Color(0xbdd5e6)
 scene.fog=new T.FogExp2(0xc5d2d4,.00113)
 const skyGeo=new T.SphereGeometry(4300,40,24)
 sky=new T.Mesh(skyGeo,new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
 vertexShader:'varying vec3 N;void main(){N=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying vec3 N;
 float hash(vec2 p){return fract(sin(dot(p,vec2(27.9,61.5)))*136.131);}
 float n(vec2 p){vec2 t=floor(p),x=fract(p);x=x*x*(3.-2.*x);return mix(mix(hash(t),hash(t+vec2(1.,0.)),x.x),mix(hash(t+vec2(0.,1.)),hash(t+1.),x.x),x.y);}
 void main(){vec3 v=normalize(N);float h=clamp(v.y,0.,1.);
 vec3 c=mix(vec3(.75,.815,.82),vec3(.08,.32,.57),smoothstep(-.15,.83,pow(h,.65)));
 vec2 u=v.xz/(.16+h)*vec2(2.95,3.33);
 float cl=n(u)*.54+.24*n(u*2.)+.12*n(4.*u)+.06*n(8.*u)+.03*n(16.*u);
 c=mix(c,vec3(.935,.903,.853),.8*smoothstep(.51,.693,cl)*smoothstep(0.,.27,h));c+=vec3(.59,.427,.257)*pow(max(0.,dot(v,normalize(vec3(-.61,.68,.63)))),6.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
 }`}))
 sky.renderOrder=-2;scene.add(sky)
 scene.add(new T.HemisphereLight(0xe0eeff,0xc5c7c3,1.63));
 sun=new T.DirectionalLight(0xffedcf,2.98);
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.bias=-.000043;sun.shadow.normalBias=.041
 scene.add(sun,sun.target)
}
function draw(){
 const a=views[index],eye=V(...a[3]),p=V(...a[4]),dir=p.clone().sub(eye).normalize()
 camera.position.copy(eye);camera.rotation.order='YXZ';camera.lookAt(p);
 camera.rotation.y+=az;camera.rotation.x=clamp(camera.rotation.x+alt,-1.54,1.51)
 camera.near=index===2||index===5?16:.31;camera.aspect=innerWidth/innerHeight;camera.fov=Math.min(105,a[5]*(camera.aspect<.84?1.37:1)/lens);camera.updateProjectionMatrix()
 sky.position.copy(eye)
 const wide=index===2||index===5
 scene.fog.density=index===2?.000306:index===5?.000815:.00158
 const radius=[175,297,1100,215,191,550,275][index],pos=wide?p:eye.clone().add(dir.multiplyScalar(radius*.4))
 sun.position.copy(pos).add(V(-.76,.97,.316).multiplyScalar(radius*2))
 sun.target.position.copy(pos)
 Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:1,far:radius*5})
 sun.shadow.camera.updateProjectionMatrix();if(invalidate){renderer.shadowMap.needsUpdate=true;invalidate=false}
 for(const k of scene.children){
  const l=k.userData.tag;if(!l)continue
  k.visible=l==='all'||(tier==='base'?l==='base':l==='city'||(l==='detail'&&tier==='rich'))
 }
 renderer.render(scene,camera)
 document.body.dataset.frame=++frame
}
function set(n=index,mode=tier,clear=true){
 if(clear){az=alt=0;lens=1}if(index!==n||tier!==mode)invalidate=true;tier=mode;index=n
 document.querySelectorAll('#shots button').forEach((el,j)=>el.setAttribute('aria-pressed',n===j))
 for(let k of ['rich','economy','base'])$('#'+k).setAttribute('aria-pressed',k===tier)
 $('#caption').innerHTML=views[n][1]+'<span>'+views[n][2]+'</span>';draw()
}
function init(){
 renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,logarithmicDepthBuffer:false})
 renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 camera=new T.PerspectiveCamera(55,1,.36,7800)
 const c=renderer.domElement;$('main').append(c)
 illuminate();build()
 views.forEach(([a],j)=>{const b=document.createElement('button');b.innerHTML='<b>0'+(j+1)+'</b>'+a;b.onclick=()=>set(j);$('#shots').append(b)})
 for(let k of ['rich','economy','base'])$('#'+k).onclick=()=>set(index,k,false)
 $('#info').onclick=()=>$('dialog').showModal();$('#ok').onclick=()=>$('dialog').close()
 $('#clean').onclick=()=>document.body.classList.add('clean')
 $('#reset').onclick=()=>set()
 const zoom=s=>{lens=clamp(lens*s,.82,2.22);draw()}
 $('#plus').onclick=()=>zoom(1.2);$('#minus').onclick=()=>zoom(1/1.2)
 let down=null,wait=false
 c.onpointerdown=e=>{down=[e.clientX,e.clientY,az,alt];c.setPointerCapture(e.pointerId)}
 c.onpointermove=e=>{
  if(!down)return
  az=down[2]+(e.clientX-down[0])*.003/lens;alt=down[3]+(e.clientY-down[1])*.003/lens
  if(!wait){wait=true;requestAnimationFrame(()=>{wait=false;draw()})}
 }
 c.onpointerup=e=>{if(down&&Math.abs(e.clientX-down[0])+Math.abs(e.clientY-down[1])<5)document.body.classList.remove('clean');down=null}
 c.onpointercancel=()=>{down=null};c.onwheel=e=>zoom(e.deltaY>0?.9:1.1)
 window.onresize=()=>{renderer.setSize(innerWidth,innerHeight);draw()}
 window.onkeydown=e=>{if(e.key==='Escape')document.body.classList.remove('clean')}
 window.evidence=()=>({index,tier,frame,eye:camera.position.toArray(),projection:new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).toArray(),canvas:[c.width,c.height],faces:renderer.info.render.triangles,draws:renderer.info.render.calls,lens})
 window.survey=()=>statistics
 set(0);$('#loading').remove();document.body.dataset.ready='true'
}
initMaterials().then(init).catch(e=>{$('#loading').textContent='无法加载  ·  '+e.message;console.error(e.stack)})
