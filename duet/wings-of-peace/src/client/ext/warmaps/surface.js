import * as T from 'three';

// Re-use the shoreline vertices so the breakers follow the same triangles as the land.
export function buildSurface(root, info, texture, heights, step, grain){
  const land=new T.MeshLambertMaterial({map:texture});
  land.onBeforeCompile=shader=>{
    shader.uniforms.a7Detail={value:grain};
    shader.fragmentShader='uniform sampler2D a7Detail;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
      #include <map_fragment>
      float grit=texture2D(a7Detail,vMapUv*33.0).r*.62+texture2D(a7Detail,vMapUv*131.0).r*.38;
      diffuseColor.rgb*=.688+.54*grit;
    `);
  };
  if(step===1) {
    const shadows=new T.Mesh(new T.PlaneGeometry(200,200),
      new T.ShadowMaterial({color:0x072331,opacity:.44,depthWrite:false,transparent:true}));
    shadows.rotation.x=-Math.PI/2;
    shadows.position.y=.001;shadows.receiveShadow=true;
    shadows.name='sea-shadows';shadows.raycast=()=>{};root.add(shadows);
  }
  const time={value:0};
  const sea=new T.ShaderMaterial({
    fog:true, uniforms:{...T.UniformsUtils.clone(T.UniformsLib.fog),time,
      deep:{value:new T.Color(info.sea[0])}, shelf:{value:new T.Color(info.sea[1])}, shore:{value:new T.Color(info.sea[2])}},
    vertexShader:`
      #include <fog_pars_vertex>
      varying vec3 pos;
      void main(){
        pos=position;
        vec4 mvPosition=modelViewMatrix*vec4(position.x,0.,position.z,1.);
        gl_Position=projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader:`
      #include <fog_pars_fragment>
      varying vec3 pos;
      uniform vec3 deep,shelf,shore;
      uniform float time;
      float hash(vec2 p){
        vec3 a=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
        a+=dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      float noise(vec2 p){
        vec2 i=floor(p),u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
      }
      void main(){
        vec2 p=pos.xz;
        float t=time*.46;
        float dist=length(cameraPosition-vec3(p.x,0.,p.y));
        float near=1.-smoothstep(12.,88.,dist);
        float cloud=noise(p*.22);
        float rip=noise(p*vec2(6.,27.)+vec2(t,2.*t)+vec2(0.,cloud*9.));
        float roll=noise(p*vec2(2.,8.)+vec2(-.6*t,t)+rip*.63);
        float a=(roll-.5)+.43*(rip-.5);
        float d=max(0.,-pos.y+.08*(cloud-.5)+.045*a);
        vec3 c=mix(shore,shelf,smoothstep(.02,.385,d));
        c=mix(c,deep,smoothstep(.42,1.29,d+.18*(cloud-.5)));
        c*=.90+.15*cloud+.08*noise(p*1.4)+.14*a*near;
        vec3 v=normalize(cameraPosition-vec3(p.x,0.,p.y));
        float fresnel=pow(1.-max(0.,v.y),3.);
        c=mix(c,vec3(.55,.76,.85),fresnel*.65);
        float spark=smoothstep(.45,.66,a+.08*noise(p*35.))*near;
        c+=vec3(.9,.98,1.)*spark*(.11+.63*fresnel);
        float n=.6+.4*roll;
        float edge=1.-smoothstep(.0,.049,d);
        float wave=1.-smoothstep(.003,.014,abs(d-.065-.012*sin(t*2.1+p.x*.85+2.*cloud)));
        c=mix(c,vec3(.86,.98,1.),(edge*.84+wave*.34)*n);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`
  });
  for(let j=0;j<512;j+=128) for(let i=0;i<512;i+=128) {
    const size=128/step+1, pos=[], uv=[], tris=[], water=[];
    for(let y=0;y<size;y++) for(let x=0;x<size;x++){
      const u=i+x*step, v=j+y*step;
      pos.push((u/512-.5)*200,heights[v*513+u]/4096,(v/512-.5)*200);
      uv.push(u/512,v/512);
    }
    for(let y=0;y<size-1;y++) for(let x=0;x<size-1;x++){
      const a=y*size+x,b=a+1,c=a+size,d=c+1;
      tris.push(a,c,b,b,c,d);
      if(Math.min(pos[a*3+1],pos[b*3+1],pos[c*3+1],pos[d*3+1])<=0) water.push(a,c,b,b,c,d);
    }
    const g=new T.BufferGeometry(), vertices=new T.Float32BufferAttribute(pos,3);
    g.setAttribute('position',vertices);
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(tris);
    g.computeVertexNormals();
    const terrain=new T.Mesh(g,land);
    terrain.name='terrain';terrain.receiveShadow=true;root.add(terrain);
    if(water.length){
      const h=new T.BufferGeometry();
      h.setAttribute('position',vertices);h.setIndex(water);
      const ocean=new T.Mesh(h,sea);
      ocean.name='sea';ocean.raycast=()=>{};root.add(ocean);
    }
  }
  return time;
}
