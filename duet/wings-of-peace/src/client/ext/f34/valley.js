import * as T from 'three';
import { Batch, seed, tau, mix } from './mesh.js';
import { houseX, houseZ } from './hangar.js';

export const palettes = {
  day: { sky:0x238bc5, rim:0xfff5d9, mist:0xc6dee0, sun:0xffedc9,
    lamp:2.68, ambient:1.48, high:0xfff8df, low:0xb1cbde, sunV:[.49,.74,.52] },
  dusk: { sky:0x5e6da1, rim:0xffc180, mist:0xffc295, sun:0xffbc78,
    lamp:2.73, ambient:1.39, high:0xffd997, low:0xb497a9, sunV:[-.8,.41,.27] }
};

// A purely painted surface. Tracks and cut grass have no corresponding
// paths, metadata or physical representation.
export function meadow(parent) {
  const m=new T.MeshLambertMaterial({ color:0xffffff });
  const shade={value:1};
  m.onBeforeCompile=s=>{
    s.uniforms.yardShade=shade;
    s.vertexShader='varying vec2 fieldUV;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfieldUV=position.xz;');
    s.fragmentShader=`
      varying vec2 fieldUV;
      uniform float yardShade;
      float hashf(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float paint(vec2 p){
        vec2 a=floor(p), u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(hashf(a),hashf(a+vec2(1.,0.)),u.x),
          mix(hashf(a+vec2(0.,1.)),hashf(a+1.),u.x),u.y);
      }
      float rectShade(vec2 pos,vec2 halfSize,float feather) {
        return 1.-smoothstep(0.,feather,length(max(abs(pos)-halfSize,0.)));
      }
    `+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=fieldUV;
      float macro=paint(p*.099),wash=paint(p*vec2(.76,1.31)),fine=paint(p*vec2(6.,9.));
      float grain=mix(paint(p*vec2(42.,25.)),.5,smoothstep(.007,.14,length(fwidth(p))));
      float variation=.44*macro+.27*wash+.17*fine+.12*grain;
      float x=p.x-8.7;
      float edge=abs(x)+(wash-.5)*.47+(fine-.5)*.24;
      float endFade=smoothstep(-52.,-43.,p.y)*(1.-smoothstep(39.,47.,p.y));
      float turf=(1.-smoothstep(5.18,5.52,edge))*endFade;
      float stripe=smoothstep(-.56,.59,sin(p.y*1.61+.23*wash+.075*fine));
      float curve=x+.09*sin(p.y*.68)+.08*wash;
      float wear=1.-smoothstep(.04,.5+wash*.54,abs(abs(curve)-1.27));
      float pale=1.-smoothstep(0.,.39,abs(edge-4.97));
      vec3 field=mix(vec3(.063,.185,.029),vec3(.534,.61,.117),smoothstep(.19,.84,variation));
      vec3 lawn=mix(vec3(.164,.29,.061),vec3(.575,.583,.162),.34*stripe+.6*variation);
      lawn=mix(lawn,vec3(.70,.486,.224),wear*(.3+wash*.73));
      lawn+=vec3(.36,.32,.16)*pale*(.25+fine);
      vec3 soil=mix(field,lawn,turf);
      float yard=rectShade(p-vec2(-6.2,2.5),vec2(4.8,.43),2.7*variation+1.2);
      float walk=1.-smoothstep(1.,1.65+1.31*variation,abs(p.y-4.3+.85*sin(.46*p.x)));
      walk*=smoothstep(-6.,-2.,p.x)*(1.-smoothstep(.9,4.2,p.x));
      soil=mix(soil,vec3(.73,.49,.238)*(.8+.37*wash),max(yard,walk)*(.76+.24*wash));
      float ao=rectShade(p-vec2(${houseX.toFixed(1)},${houseZ.toFixed(1)}),vec2(7.14,5.59),1.16);
      soil*=1.-ao*.48*yardShade;
      float clouds=paint((p+vec2(18.,-3.))*.047);
      soil*=mix(.53,1.04,smoothstep(.2,.58,clouds));
      diffuseColor.rgb*=soil*(.76+.16*fine+.29*grain);
    `);
  };
  const g=new T.PlaneGeometry(245,245).rotateX(-Math.PI/2);
  const field=new T.Mesh(g,m);
  field.name='f34 / meadow and cut strip';
  field.receiveShadow=true;
  parent.add(field);
  return shade;
}

export function valley(parent,light) {
  const p=palettes[light], rand=seed(109);
  const dome=new T.Mesh(new T.SphereGeometry(220,48,24),new T.ShaderMaterial({
    uniforms:{
      topTint:{value:new T.Color(p.sky)},rim:{value:new T.Color(p.rim)},
      glow:{value:new T.Color(p.sun)},dusk:{value:light==='dusk'?1:0}
    },
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 v;
      void main(){ v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader:`varying vec3 v; uniform vec3 topTint,rim,glow;uniform float dusk;
      void main(){
        vec3 d=normalize(v);
        float height=max(0.,d.y);
        float mixSky=1.-exp(-height*(9.7-dusk*4.7));
        vec3 c=mix(rim,topTint,mixSky);
        c*=1.-.32*smoothstep(.27,1.,height);
        float a=max(0.,dot(d,normalize(vec3(-.83,.255,-.76))));
        c+=glow*(.12+.31*dusk)*pow(a,19.);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  }));
  dome.renderOrder=-20; dome.name='f34 / sky wash'; parent.add(dome);
  const ridges=new Batch();
  for(let k=0;k<3;k++){
    let old;
    for(let j=0;j<=150;j++){
      const t=j*tau/150, r=64+k*23+4*Math.sin(7*t);
      const h=4.8+4.2*k+Math.sin(t*5+2*k)*2+Math.sin(11*t+k)*1.9+1.1*Math.cos(t*18)+rand()*.62;
      const inner=r-(k?29:15);
      const base=[inner*Math.cos(t),-.67,inner*Math.sin(t)];
      const peak=[r*Math.cos(t),h,r*Math.sin(t)];
      const top=mix([0x447c6d,0x578295,0x809aba][k],p.mist,light==='dusk'?.43:.15);
      const bottom=mix(top,k?p.mist:0x829858,k?.4:.73);
      if(old) ridges.quad(old.base,base,peak,old.peak,bottom,bottom,top,top);
      old={base,peak};
    }
  }
  ridges.attach(parent,'f34 / folded hills',new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),false);

  // Each cloud is a cluster of curved volumes. Vertex tint is measured
  // across the cluster to avoid dark seams between its overlapping lobes.
  const clouds=new Batch();
  for(let i=0;i<19;i++){
    const az=(i+.12+rand()*.41)*tau/19, r=117+rand()*28;
    const scale=.49+rand()*.97, floor=17+rand()*18;
    const at=clouds.position.length;
    for(let j=0;j<9;j++){
      const u=(j-4)*4.1+(rand()-.5)*2;
      const l=(1-.59*Math.abs(u/17))*(.78+rand()*.5)*scale;
      const x=r*Math.sin(az)+Math.cos(az)*u*scale, z=r*Math.cos(az)-Math.sin(az)*u*scale;
      const h=(3.35+rand()*5.6)*l;
      clouds.oval(x,floor+h*.81,z,(5.75+rand()*3.4)*l,h,(5.2+rand()*5)*l,p.high,8,5);
    }
    for(let k=at;k<clouds.position.length;k+=3){
      const [x,y,z]=clouds.position.slice(k,k+3);
      const v=(y-floor)/scale+1.65*Math.sin(x*.34+z*.22)+.76*Math.cos(z*.6-y*.41);
      const a=mix(p.low,p.high,Math.min(1,Math.max(0,(v+.4)/9)));
      const c=mix(a,p.rim,.16);
      clouds.rgb[k]=c[0]; clouds.rgb[k+1]=c[1]; clouds.rgb[k+2]=c[2];
    }
  }
  clouds.attach(parent,'f34 / summer cumulus',new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),false);
  const trees=new Batch();
  for(let j=0;j<370;j++){
    const angle=j*tau/370;
    const h=1.36+rand()*2.63+.74*Math.sin(29*angle),r=51+rand()*11;
    const c=mix(mix(0x315d47,0x568553,rand()),p.mist,.26);
    const tip=[Math.cos(angle)*r,h,Math.sin(angle)*r];
    const end=(a,k)=>[Math.cos(a)*r,k,Math.sin(a)*r];
    trees.tri(end(angle-.035,-.5),tip,end(angle+.035,-.5),0x366047,c,0x486748);
  }
  trees.attach(parent,'f34 / distant tree line',new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:false}),false);
  const birds=new Batch();
  for(const [x,y,z,w] of [[-10,11,-12,.49],[-8.4,10.4,-10,.34],[-5.4,11.4,-13,.3],[4,8,-17,.33],[5.4,8.7,-17,.24]]){
    for(let s of [-1,1]){
      birds.tri([x,y,z],[x+s*w*.57,y+w*.44,z-.08],[x,y+w*.18,z-.19],0x274056);
      birds.tri([x+s*w*.57,y+w*.44,z-.08],[x+w*s,y+w*.18,z],[x,y+w*.18,z-.19],0x274056);
    }
  }
  birds.attach(parent,'f34 / swallows',new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),false);
}
