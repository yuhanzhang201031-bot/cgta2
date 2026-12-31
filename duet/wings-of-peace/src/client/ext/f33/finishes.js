import * as T from 'three';
import { random } from './mesh.js';

function texture(width,height,data,repeat=true){
  const map=new T.DataTexture(data,width,height,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;
  if(repeat) map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  return map;
}

function facade(){
  const width=768,height=768;
  const day=new Uint8Array(width*height*4),night=new Uint8Array(day.length);
  const rand=random(3301);
  // A bay is 2 by 3.65 scene units. Each tile holds 24 bays and 12 storeys.
  for(let j=0;j<12;j++){
    const occupied=rand()>.2, floor=.87+rand()*.13;
    let warm=0,light=false;
    for(let i=0;i<24;i++){
      if(i===0||rand()<.59){ light=rand()<(occupied?.44:.04); warm=rand(); }
      const blind=rand()<.48?Math.round(rand()*30)+3:0;
      const glass=floor*(.72+rand()*.3), take=rand()*.56+.37;
      for(let y=0;y<64;y++) for(let x=0;x<32;x++){
        const idx=((j*64+y)*width+i*32+x)*4;
        const frame=x<1||y<2||y===55, spandrel=y<10||y>55;
        const slats=y>55-blind;
        const value=frame?.42:spandrel?.55:slats?.69+.09*(y%3===0):glass*(1-.13*Math.pow((y-10)/45,4));
        const on=light&&!frame&&!spandrel?take*(slats?.3:1)*(.86+.14*y/55):0;
        day.set([209*value,236*value,244*value,255],idx);
        night.set([255*on,(177+warm*65)*on,(102+warm*142)*on,255],idx);
      }
    }
  }
  return [texture(width,height,day),texture(width,height,night)];
}

function paving(){
  const n=256,data=new Uint8Array(n*n*4),rand=random(45);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const shade=221+rand()*33;
    data.set([shade,shade,shade,255],(y*n+x)*4);
  }
  return texture(n,n,data);
}

export function finishes(){
  const [panes,rooms]=facade(), grit=paving();
  const mat=(roughness,metalness,extra={})=>new T.MeshStandardMaterial({
    vertexColors:true,roughness,metalness,...extra
  });
  const materials={
    stone:mat(.81,.02), alloy:mat(.36,.49), foliage:mat(.96,0),
    glass:mat(.26,.28,{map:panes,emissive:0xffffff,emissiveMap:rooms,envMapIntensity:1.18}),
    shop:mat(.23,.24,{map:panes,emissive:0xffdba9,emissiveMap:rooms}),
    paint:mat(.87,.04,{map:grit}),
    light:mat(.36,.15,{emissive:0xffb975})
  };
  function setNight(n){
    materials.glass.emissiveIntensity=n?1.16:.045;
    materials.shop.emissiveIntensity=n?1.64:.22;
    materials.light.emissiveIntensity=n?2.6:.2;
  }
  setNight(false);
  return {materials,setNight,dispose(){
    for(const m of Object.values(materials))m.dispose();
    for(const map of [panes,rooms,grit])map.dispose();
  }};
}

