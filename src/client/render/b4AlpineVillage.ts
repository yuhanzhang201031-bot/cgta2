// Local, non-interactive art for Alpine Coast. The hillside, village lots,
// streets and all world queries belong to the existing map.
import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RNG } from '../../shared/noise';
import { alpineGravel } from './alpineGround';
import type { World, Building } from '../../shared/world';

type AddPart = (b: Building, material: string, part: T.BufferGeometry, color: number, jitter?: number) => void;

// Add to each existing house's own batch so its trim follows its visibility.
export function decoratePassChalet(b: Building, add: AddPart, low: boolean, stain: number, paint: number) {
  if (Math.hypot(b.x+350,b.z-1250) > 200 || b.w < b.d) return;
  const {w,d,h} = b;
  const gable = d*.55, half = d*.5+1.4;
  const angle = Math.atan2(gable, half);
  function board(x:number, y:number, z:number, width:number, height:number, depth:number, ink:number, tilt=0) {
    add(b,'plain',new T.BoxGeometry(width,height,depth).rotateX(tilt).translate(x,y,z),ink,0);
  }
  board(0,h+gable+.02,0,w+3,.23,.31,0x413834);
  for (const side of [-1,1]) {
    const end = side*(w*.5+1.42);
    board(end,h+.08,0,.18,.36,d+2.8,stain);
    board(end,h+gable*.49,0,.16,gable,.26,stain);
    for (const s of [-1,1]) {
      board(end,h+gable*.5,s*half*.5,.24,.32,Math.hypot(gable,half),0xc1a482,s*angle);
      board(end,h+gable*.26,s*half*.44,.15,gable*.5,.21,stain);
      const z = s*2.16;
      board(end,h+2.48,z,.18,2.57,1.83,0xb19670);
      board(end+side*.1,h+2.48,z,.09,2.24,1.53,0x253436);
      board(end+side*.16,h+2.48,z,.07,.12,1.55,0xe4d0ab);
      board(end+side*.16,h+2.48,z,.07,2.24,.1,0xe4d0ab);
      if (!low) {
        for (let j=1; j<6; j++) {
          const course = h+j*1.36;
          board(end-side*.034,course,0,.106,.092,2*half*(1-(course-h)/gable),0x926849);
        }
      }
    }
    const face = side*(w*.5+.06);
    board(face,1.62,0,.25,.2,d+.24,0x9f907b);
    board(face,h-.2,0,.26,.24,d+.22,stain);
    // Existing house atlas repeats every 6 metres, with two windows per repeat.
    for (let j=0; j<Math.floor(d/3); j++) {
      const z = side*(d*.5-1.5-3*j);
      for (let y=3.1; y<h-.84; y+=3) {
        board(face,y-.88,z,.36,.14,1.98,0xcdb99a);
        for (const s of [-1,1]) board(face,y,z+s*1.11,.17,1.87,.47,paint);
        if (!low && j%2 && y>4) {
          board(face+side*.19,y-.68,z,.4,.29,1.77,0x815235);
          board(face+side*.19,y-.48,z,.36,.18,1.69,0x385832);
          for (const a of [-.61,-.22,.23,.59])
            board(face+side*.29,y-.39,z+a,.25,.15,.25,0xb03d36);
        }
      }
    }
  }
}

type Point = [number,number,number];
const timber=0x64402c, dark=0x302d2a, steel=0x4a5557, glass=0x203946;
const ivory=0xeddab2, red=0xab3223, copper=0x496256;

// Freeze each local group into a single coloured mesh. The existing Alpine
// overlook path owns its draw distance, material and geometry lifetimes.
class ArtBatch {
  private parts: T.BufferGeometry[] = [];
  add(part:T.BufferGeometry, ink:number) {
    const geometry = part.index ? part.toNonIndexed() : part;
    if (geometry !== part) part.dispose();
    geometry.deleteAttribute('uv');
    const colors = new Float32Array(geometry.attributes.position.count*3);
    const color = new T.Color(ink);
    for (let i=0; i<colors.length; i+=3) color.toArray(colors,i);
    geometry.setAttribute('color',new T.BufferAttribute(colors,3));
    this.parts.push(geometry);
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,ink:number,tilt=0) {
    this.add(new T.BoxGeometry(w,h,d).rotateX(tilt).translate(x,y,z),ink);
  }
  beam(a:Point,b:Point,size:number,ink:number) {
    const start=new T.Vector3(...a), end=new T.Vector3(...b);
    const dir=end.clone().sub(start);
    const piece=new T.BoxGeometry(size,dir.length()+.015,size);
    piece.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    this.add(piece.translate(...start.lerp(end,.5).toArray()),ink);
  }
  finish(name:string,low:boolean) {
    const geo=mergeGeometries(this.parts);
    for (const part of this.parts) part.dispose();
    const mesh=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.83}));
    if (!low) {
      // Re-use the pass's already resident aggregate. Wrap around sloped
      // surfaces in object space so a vertical board has grain as well.
      mesh.material.customProgramCacheKey=()=> 'b4-weathering';
      mesh.material.onBeforeCompile = shader => {
        const link = 'varying vec3 vB4Stone;\n';
        shader.uniforms.b4Grain={value:alpineGravel()};
        shader.vertexShader=link+shader.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\nvB4Stone=position;');
        shader.fragmentShader=link+'uniform sampler2D b4Grain;\n'+shader.fragmentShader
          .replace('#include <color_fragment>',`
            #include <color_fragment>
            vec2 grainUV = vB4Stone.xz + vec2(.41,.83)*vB4Stone.y;
            float speck = texture2D(b4Grain,grainUV/2.7).r-.52;
            float mark = texture2D(b4Grain,grainUV/12.4).r-.52;
            diffuseColor.rgb *= clamp(.96+.67*speck+.37*mark,.61,1.30);
          `);
      };
    }
    mesh.name='B4 · '+name;
    mesh.userData.alpineOverlook=true;
    mesh.castShadow=!low;
    mesh.receiveShadow=true;
    mesh.matrixAutoUpdate=false;
    return mesh;
  }
}

function scree(w:World,low:boolean) {
  const bank=new ArtBatch();
  const rng=new RNG(49209);
  // Isolated deposits. The fine chips sink into the original triangles.
  const colors=[0x787062,0x67635e,0x867e70,0x56544e,0x746f65,0x928e80];
  const sites:Point[]=[];
  for(let i=0;i<42;i++){
    const x=rng.range(-2963,-2832);
    const rise=i%3===0 ? rng.range(5.1,25) : rng.range(1.06,1.74);
    let z=784;
    while (z<891 && w.heightAt(x,z)<72+rise) z+=.5;
    if(z<891) sites.push([x,z,rng.range(.39,1.01)]);
  }
  for(const [cx,cz,size] of sites) {
    for(let i=0;i<13;i++){
      const x=cx+rng.range(-4.7,4.7), z=cz+rng.range(-2.2,2.2);
      const scale=size*rng.range(.13,1.12)*(i<3?1:.57);
      const angle=rng.range(0,Math.PI), ink=rng.pick(colors);
      const y=w.heightAt(x,z);
      if((low && i>2) || y<72.93 || (y>73.9 && y<76.92)) continue;
      const chip=new T.IcosahedronGeometry(1,0);
      chip.scale(scale,scale*.47,scale*.68).rotateY(angle).rotateX(.21);
      chip.translate(x,y-.09*scale,z);
      bank.add(chip,ink);
    }
  }
  return bank.finish('scree',low);
}

// A short heritage railway exhibit on the flat meadow between village lanes.
function railway(a:ArtBatch,w:World,low:boolean) {
  const x=-396, z=1387.6, y=w.heightAt(x,z);
  a.box(x,y-.07,z,28,.38,2.95,0x655f55);
  if (!low) {
    const rng=new RNG(4011);
    for(let i=0;i<240;i++) {
      const px=x+rng.range(-13.9,13.9), pz=z-rng.range(1.11,1.76);
      const size=rng.range(.057,.17);
      const piece=new T.IcosahedronGeometry(size,0).scale(1,.62,.77).rotateY(i);
      a.add(piece.translate(px,y+.045,pz),i%2?0x625952:0x877561);
    }
  }
  for(let i=-19;i<=19;i++)
    a.box(x+i*.7,y+.16,z,.23,.13,2.18,i%3?0x544334:0x655445);
  for(const sign of [-1,1]) {
    a.box(x,y+.29,z+sign*.63,27.6,.17,.108,steel);
    if(!low) a.box(x,y+.389,z+sign*.63,27.6,.034,.11,0xb9b4a8);
    a.box(x+sign*13.15,y+.85,z,.35,1.17,1.72,dark);
    a.box(x+sign*13.34,y+1.13,z,.1,.26,1.71,red);
  }
  const car=x-2;
  a.box(car,y+1.01,z,11.35,.47,2.31,dark);
  a.box(car,y+1.62,z,10.9,1.02,2.53,red);
  a.box(car,y+2.74,z,10.78,1.27,2.46,glass);
  a.box(car,y+3.42,z,10.97,.18,2.57,ivory);
  a.box(car,y+3.58,z,11.26,.25,2.76,steel);
  a.box(car,y+3.76,z,11.08,.18,2.18,copper);
  for(const side of [-1,1]) {
    const face=z+side*1.26;
    for(const offset of [-4,-2.9,2.9,4]) {
      const wheel=new T.CylinderGeometry(.39,.39,.22,low?8:14).rotateX(Math.PI/2);
      a.add(wheel.translate(car+offset,y+.78,z+side*.67),dark);
      a.box(car+offset,y+.81,z+side*.92,.47,.31,.21,steel);
    }
    a.box(car,y+2.1,face,10.97,.14,.085,ivory);
    if (!low) {
      a.box(car,y+1.29,face,10.87,.047,.104,0xe1ac67);
      a.box(car,y+3.07,face,10.72,.048,.087,0xb3b9b3);
      for (const axle of [-3.45,3.45]) a.box(car+axle,y+.89,face,2.1,.2,.16,dark);
      for (const vent of [-2.75,0,2.75]) {
        a.box(car+vent,y+3.91,z+.49*side,.61,.17,.43,0x465452);
        a.box(car+vent,y+4.03,z+.49*side,.72,.09,.54,0x2f3838);
      }
    }
    for(let j=-4;j<=4;j++)a.box(car+1.32*j,y+2.74,face,.126,1.31,.1,ivory);
    for(const s of [-1,1]) {
      const end=car+s*5.405;
      a.box(end,y+2.7,z,.15,1.31,.12,ivory);
      a.box(end,y+1.64,z+side*.85,.22,.22,.29,0xffdda1);
      a.box(car+s*4.62,y+1.65,face,.93,1,.11,0x81291f);
      a.box(car+s*4.62,y+1,face,1.16,.12,.36,steel);
      if(!low) a.box(car+s*4.62,y+1.9,face+side*.073,.27,.05,.07,ivory);
    }
    if (!low) {
      a.box(car,y+1.74,face+side*.038,1.19,.26,.05,0xd3ab64);
      for (const s of [-1,1]) {
        a.box(car+s*.5,y+1.74,face+side*.076,.049,.05,.023,dark);
        a.box(car+s*4.12,y+1.95,face+side*.138,.054,1.37,.051,steel);
      }
    }
  }
  // Weathered boarding edge and a bench.
  a.box(x,y+.06,z+2.96,22,.62,3.1,0x867765);
  a.box(x,y+.39,z+1.55,22,.08,.19,0xd7c5a3);
  for (const s of [-1,1]) a.box(x-5+s*1.2,y+.63,z+3.9,.14,.58,.55,dark);
  a.box(x-5,y+.95,z+3.9,3.4,.12,.61,timber);
  a.box(x-5,y+1.28,z+4.17,3.4,.52,.1,timber);
}

function passEdge(w:World,low:boolean) {
  const art=new ArtBatch(), rng=new RNG(49231);
  for (let j=0;j<56;j++) {
    const s=j%2===0?1:-1;
    const along=rng.range(-156,156);
    const centre=rng.range(7.18,10.89);
    for(let k=0;k<9;k++){
      const t=along+rng.range(-4.4,4.4);
      const offset=s*Math.max(6.75,centre+rng.range(-1.13,1.13));
      const x=350+.992278*t-.124035*offset;
      const z=975+.124035*t+.992278*offset;
      const size=rng.range(.057,.36), turn=rng.range(0,Math.PI);
      const y=w.heightAt(x,z);
      if (low && k>=3) continue;
      if (k%3===1 && Math.abs(offset)>8.5) {
        for (const lean of [-.52,.08,.49]) {
          const leaves=new T.ConeGeometry(.059,.27+size*.4,3).rotateZ(lean).rotateY(turn);
          art.add(leaves.translate(x-.06*lean,y+.09,z),k%2?0x566637:0x464d28);
        }
      } else {
        const piece=new T.IcosahedronGeometry(size,0).scale(1,.32,.68)
          .rotateX(.2*Math.sin(turn*3)).rotateZ(.17*Math.cos(turn*4)).rotateY(turn);
        art.add(piece.translate(x,y-.026,z),k%2?0x625f56:0x726959);
      }
    }
  }
  return art.finish('meadow roadside',low);
}

function ropeway(a:ArtBatch,w:World,low:boolean) {
  const x=-390;
  const line:Point[]=[[x,w.heightAt(x,1399)+10,1399],[x,w.heightAt(x,1450)+21,1450],
                     [x,w.heightAt(x,1520)+16,1520],[x,w.heightAt(x,1550)+9,1550]];
  for (const [i,[,top,z]] of line.entries()) {
    const base=w.heightAt(x,z);
    if(i===0||i===line.length-1) {
      a.box(x,base+.16,z,11,4.2,7.7,0x817461);
      a.box(x,base+3.65,z,10.38,3.24,7.08,0xd8bf91);
      for(const s of [-1,1]) {
        a.box(x,base+4,z+s*3.55,9.52,1.62,.09,glass);
        for(let j=-4;j<=4;j++) a.box(x+j*1.09,base+4,z+s*3.65,.13,1.86,.13,timber);
        a.box(x,base+6.23,z+s*2.17,12.3,.26,5.12,copper,.44*s);
        a.box(x+5.23*s,base+3.85,z,.1,1.75,5.87,timber);
        for(let j=-2;j<=2;j++)a.box(x+5.32*s,base+3.85,z+j*1.15,.1,1.34,.84,glass);
      }
      a.box(x,base+2.32,z-3.91,2.49,4.02,.2,timber);
      a.box(x,base+2.48,z-4.03,1.87,1.41,.08,glass);
      a.box(x,base+2.21,z-4.1,.11,3.97,.07,ivory);
      a.box(x,base+.32,z-4.03,3.26,.42,1.48,0x8d806a);
      a.box(x,base+.06,z-4.87,3.67,.37,.58,0x807665);
      for(const s of [-1,1]) {
        for(const t of [1.69,4.58])
          a.box(x+s*t,base+2.32,z-3.91,.25,4.37,.18,timber);
        a.box(x+s*3.22,base+2.69,z-3.91,2.41,.19,.18,ivory);
        if(!low) {
          a.box(x+s*3.22,base+1.34,z-3.91,1.81,1.56,.23,timber);
          a.box(x+s*3.22,base+1.34,z-4.06,1.53,1.37,.12,glass);
          a.box(x+s*3.22,base+.56,z-4.09,2.14,.19,.51,ivory);
          for(let k=-4;k<=4;k++)
            a.box(x+k*1.27,base+6.32,z+s*2.17,.06,.094,5.1,0x314746,.44*s);
        }
      }
      a.box(x,base+4.5,z-4.48,3.6,.19,1.73,copper,-.17);
      a.box(x,base+7.42,z,12.44,.22,.28,dark);
    }
    for(const s of [-1,1]) {
      a.beam([x+s*2.35,base-2.4,z],[x+s*1.32,top,z],.39,steel);
      a.beam([x+s*1.52,top-3.77,z],[x+s*3.35,top-.21,z],.22,steel);
      a.box(x+s*2.73,top-.12,z,1.08,.35,1.3,0x303d40);
    }
    a.box(x,top-.35,z,7.1,.45,.57,steel);
  }
  for (const s of [-1,1]) for(let i=1;i<line.length;i++) {
    const [,y0,z0]=line[i-1], [,y1,z1]=line[i];
    const cable=(t:number):Point=>[x+s*2.73,y0+(y1-y0)*t-5.6*t*(1-t),z0+(z1-z0)*t];
    for(let n=0;n<8;n++) a.beam(cable(n/8),cable((n+1)/8),.077,dark);
    if(i===3) continue;
    const [cx,cy,cz]=cable(s<0?.25:.75);
    a.box(cx,cy-1.14,cz,.21,2.31,.22,steel);
    a.box(cx,cy-.09,cz,.36,.27,1.19,dark);
    for(const j of [-1,1]) {
      a.beam([cx,cy-.8,cz],[cx+1.19*j,cy-2.13,cz],.105,steel);
      a.box(cx,cy-4.12,cz+j*1.81,2.93,.132,.1,ivory);
      a.box(cx,cy-3.27,cz+j*1.81,.105,1.66,.103,steel);
    }
    a.box(cx,cy-2.26,cz,3.06,.31,3.84,ivory);
    a.box(cx,cy-3.33,cz,2.86,1.92,3.59,glass);
    if(!low){
      for(const side of [-1,1]) {
        a.box(cx+side*1.448,cy-2.91,cz,.071,.054,3.59,0x94aaa8);
        a.box(cx+side*1.448,cy-4.71,cz,.066,.68,.074,dark);
      }
    }
    a.box(cx,cy-4.65,cz,2.93,.95,3.71,s<0?red:0xd6922b);
    a.box(cx,cy-5.22,cz,2.53,.24,3.25,dark);
    for(const side of [-1,1]) {
      a.box(cx+side*1.46,cy-4.12,cz,.12,.12,3.73,ivory);
      a.box(cx+side*1.46,cy-4.71,cz,.14,.14,1.19,ivory);
      for(const j of [-1,0,1]) {
        if(low && !j)continue;
        a.box(cx+side*1.41,cy-3.32,cz+1.77*j,.094,1.96,.106,steel);
      }
    }
  }
}

export function alpineDressing(w:World,low:boolean) {
  const village=new ArtBatch();
  railway(village,w,low);
  ropeway(village,w,low);
  return [village.finish('heritage siding and gondolas',low),scree(w,low),passEdge(w,low)];
}
