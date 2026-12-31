import * as T from 'three';

/** Original, non-functional survey harbor used only behind the main menu. */
export class HarborTitle {
  readonly scene=new T.Scene();
  readonly camera=new T.PerspectiveCamera(34,1,.1,130);
  private readonly vessel=new T.Group();
  private readonly motion=matchMedia('(prefers-reduced-motion: reduce)');
  private readonly sea=new T.ShaderMaterial({
    uniforms:{uTime:{value:0}},
    vertexShader:`varying vec3 world; void main(){world=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader:`uniform float uTime; varying vec3 world;
      void main(){
        vec2 q=world.xz;
        float waves=.45*sin(q.y*3.4+sin(q.x*.7)*1.6-uTime*.8)+.34*sin(q.y*8.1+q.x*.6+uTime*.9)+.21*sin(q.y*1.8-q.x*.23-uTime*.4);
        float shine=exp(-abs(q.x-11.+waves*2.)*.21)*(.05+.24*pow(max(0.,waves),1.4));
        vec3 c=mix(vec3(.032,.073,.103),vec3(.097,.145,.17),smoothstep(-28.,12.,-q.y));
        c+=waves*.018+shine*vec3(.72,.34,.12);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  });
  private time=0;
  constructor(){
    const scene=this.scene;
    scene.background=new T.Color(0x273744);
    scene.fog=new T.FogExp2(0x384753,.019);
    scene.add(new T.HemisphereLight(0xbce6ff,0x3b2922,2.1));
    const sun=new T.DirectionalLight(0xffb375,3.4);sun.position.set(18,10,-16);scene.add(sun);
    const rim=new T.DirectionalLight(0x86bfe4,1.6);rim.position.set(-7,7,12);scene.add(rim);
    const sea=new T.Mesh(new T.PlaneGeometry(210,155),this.sea);sea.rotation.x=-Math.PI/2;scene.add(sea);
    const hull=new T.MeshStandardMaterial({color:0x385664,roughness:.67,metalness:.33});
    const paint=new T.MeshStandardMaterial({color:0xc8d1cb,roughness:.61,metalness:.14});
    const dark=new T.MeshStandardMaterial({color:0x263943,roughness:.77});
    const glass=new T.MeshStandardMaterial({color:0x122932,roughness:.26,metalness:.35});
    const copper=new T.MeshStandardMaterial({color:0xc67344,roughness:.68,metalness:.14});
    const rubber=new T.MeshStandardMaterial({color:0x26303b,roughness:.96});
    const concrete=new T.MeshStandardMaterial({color:0x4a5355,roughness:.94});
    const lamp=new T.MeshBasicMaterial({color:0xffd391});
    const geom=new T.BoxGeometry(1,1,1);
    // The harbor has two moving frames: the vessel and the fixed wharf. Batch
    // small opaque fittings by frame/material, preserving the boat's bob.
    type Frame=T.Group|T.Scene;
    const batches=new Map<Frame,Map<T.Material,T.Matrix4[]>>();
    const pose=new T.Object3D();
    const box=(frame:Frame,material:T.Material,x:number,y:number,z:number,a:number,b:number,c:number,roll=0)=>{
      let materials=batches.get(frame);
      if(!materials)batches.set(frame,materials=new Map());
      let matrices=materials.get(material);
      if(!matrices)materials.set(material,matrices=[]);
      pose.position.set(x,y,z);pose.scale.set(a,b,c);pose.rotation.z=roll;
      pose.updateMatrix();matrices.push(pose.matrix.clone());
    };
    const deck=new T.Shape();
    deck.moveTo(-7,-1.5);deck.lineTo(-7,1.5);deck.lineTo(3.65,1.65);deck.lineTo(6.35,.91);deck.lineTo(7.95,0);
    deck.lineTo(6.35,-.91);deck.lineTo(3.65,-1.65);deck.closePath();
    const body=new T.Mesh(new T.ExtrudeGeometry(deck,{depth:1.12,bevelEnabled:true,bevelThickness:.17,bevelSize:.17,bevelSegments:1,steps:1}),hull);
    body.rotation.x=-Math.PI/2;body.position.y=-.67;this.vessel.add(body);
    const top=new T.Mesh(new T.ShapeGeometry(deck),dark);top.rotation.x=-Math.PI/2;top.position.y=.628;this.vessel.add(top);
    const house=this.vessel;
    box(house,paint,-1.65,1.25,0,5.25,1.37,2.55);
    box(house,paint,.33,2.25,0,3.1,1.07,2.36);
    box(house,paint,.32,2.86,0,3.33,.16,2.53);
    box(house,dark,-2.74,2.44,0,1.21,1.06,1.2);
    box(house,copper,-2.74,2.97,0,1.23,.2,1.22);
    box(house,copper,.56,1.53,1.285,3.62,.12,.027);
    box(house,paint,5.58,.78,0,1.4,.13,1.02);
    box(house,dark,-5.8,.78,0,1.55,.24,1.34);
    for(const side of [-1,1]){
      for(let i=0;i<5;i++){
        box(house,glass,-.72+i*.46,2.39,side*1.187,.335,.29,.035);
        box(house,glass,-3.6+i*.55,1.37,side*1.282,.32,.23,.035);
      }
      box(house,copper,-2.4,.28,side*1.68,6.2,.09,.028);
      for(let i=0;i<7;i++)box(house,paint,-6.4+i*.56,.81,side*1.47,.035,.39,.035);
      box(house,paint,-4.75,1.005,side*1.47,3.66,.025,.025);
    }
    // Windscreen faces forward, not port/starboard: make each pane just once.
    for(let i=0;i<4;i++)box(house,glass,1.895,2.37,-.83+i*.55,.035,.36,.41);
    box(house,paint,-.06,3.38,0,.12,1,.12);
    box(house,paint,-.06,3.67,0,.07,.075,1.39);
    box(house,lamp,-.06,3.88,0,.12,.1,.12);
    scene.add(house);house.position.set(1.9,0,-3.5);house.rotation.y=-.15;
    box(scene,concrete,0,.12,-8.6,41,.78,4.25);
    box(scene,rubber,0,.22,-6.45,41,.22,.11);
    for(let i=0;i<8;i++){box(scene,dark,-15+i*4.2,.73,-6.51,.25,.48,.31);box(scene,lamp,-15+i*4.2,.91,-6.36,.13,.08,.04);}
    for(const [x,z] of [[-9,-11.2],[4,-14],[12.6,-12.2]]){
      box(scene,concrete,x,.9,z,2.45,.58,1.42);
      box(scene,copper,x,3.4,z,.27,5.5,.28);
      box(scene,copper,x+1.27,6.05,z,3.65,.26,.29);
      box(scene,dark,x+2.85,4.93,z,.028,2.14,.028);
      box(scene,lamp,x+2.85,3.86,z,.13,.085,.18);
      box(scene,dark,x+.77,5.15,z,2.32,.14,.15,.78);
    }
    for(let i=0;i<11;i++){
      const x=-27+i*5.15;
      box(scene,i%3===0?concrete:dark,x,1.55,-18.5-(i%2)*2,4.75,2.5+(i%4)*.45,3.4);
      if(i%2===0)box(scene,lamp,x,.92,-16.64,2.6,.09,.05);
    }
    for(const [frame,materials] of batches)for(const [material,matrices] of materials){
      const instances=new T.InstancedMesh(geom,material,matrices.length);
      matrices.forEach((matrix,i)=>instances.setMatrixAt(i,matrix));
      instances.computeBoundingSphere();frame.add(instances);
    }
    const sunDisc=new T.Mesh(new T.SphereGeometry(4,16,8),new T.MeshBasicMaterial({color:0xf1ae7e,fog:false}));sunDisc.position.set(26,7,-64);scene.add(sunDisc);
  }
  render(renderer:T.WebGLRenderer,dt:number,w:number,h:number){
    if(!w||!h)return;
    if(!this.motion.matches&&!document.hidden)this.time+=dt;
    this.sea.uniforms.uTime.value=this.time;
    this.vessel.position.y=Math.sin(this.time*.61)*.052;
    this.vessel.rotation.x=Math.sin(this.time*.55)*.009;
    this.vessel.rotation.z=Math.sin(this.time*.47)*.007;
    const wide=w/h>1.15;
    this.camera.aspect=w/h;
    // One unhurried tracking shot from just above the quay to the original
    // composed menu view. It never gates controls and doesn't loop on entry.
    const phase=Math.min(1,this.time/4.8);
    const entry=this.motion.matches?0:1-phase*phase*(3-2*phase);
    this.camera.position.set(15+Math.sin(this.time*.16)*1.25+entry*(wide?4:2.2),
      (wide?7.6:8.6)-entry*(wide?2.5:1.3),(wide?17.5:29.5)+entry*(wide?1.8:2.8));
    this.camera.lookAt(wide?-3.6:1.7,wide?1.6:-3.8,-3.8);
    this.camera.updateProjectionMatrix();
    renderer.setViewport(0,0,w,h);
    renderer.render(this.scene,this.camera);
  }
}
