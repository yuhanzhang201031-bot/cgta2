// B3 • static dressing for the fictional desert. All positions are sampled
// from the existing client. Nothing is registered as a road, lot or obstacle.
import * as T from 'three';
import { Surf, type World } from '../../shared/world';
import type { Reserve } from '../street/grid';

type Point = { x: number; y: number; z: number };
type Site = Point & { angle: number };
const clay = [0xcca67c, 0xe4ceb0, 0xb87d54, 0xdabc95, 0xd4a179];
const paint = [0x315954, 0x8c3b27, 0x416682, 0xa67836, 0x36565c];
const wood = 0x634736, shadow = 0x392f2a, chalk = 0xf1deb4;

// Append transformed primitives directly to one indexed mesh per visible
// district. Retain the separate normals on the six faces of each box.
const cube = new T.BoxGeometry();
const post = new T.CylinderGeometry(.38, .5, 1, 7);
const up = new T.Vector3(0,1,0);
class Batch {
  positions: number[] = [];
  colors: number[] = [];
  indices: number[] = [];
  private point = new T.Vector3();
  private ink = new T.Color();

  solid(source: T.BufferGeometry, pose: T.Matrix4, tint: number) {
    const start = this.positions.length / 3;
    const vertices = source.getAttribute('position');
    const color = this.ink.setHex(tint);
    for (let i=0; i<vertices.count; i++) {
      const v = this.point.fromBufferAttribute(vertices,i).applyMatrix4(pose);
      this.positions.push(v.x, v.y, v.z);
      this.colors.push(color.r, color.g, color.b);
    }
    for (const i of source.index!.array) this.indices.push(start+i);
  }

  at({x,y,z,angle}: Site) {
    const frame = new T.Matrix4().makeRotationY(angle).setPosition(x,y,z);
    const pose = new T.Matrix4();
    return (u:number, h:number, v:number, w:number, height:number, d:number,
            color:number, shape:T.BufferGeometry=cube) => {
      pose.makeScale(w,height,d).setPosition(u,h,v).premultiply(frame);
      this.solid(shape,pose,color);
    };
  }

  cable(a:T.Vector3, b:T.Vector3, steps:number) {
    const pose = new T.Matrix4(), rotate = new T.Quaternion();
    const last = a.clone(), next = a.clone(), span = new T.Vector3();
    for (let i=1; i<=steps; i++) {
      const t = i/steps;
      next.lerpVectors(a,b,t);
      next.y -= 3.4*t*(1-t);
      span.subVectors(next,last);
      const length = span.length();
      rotate.setFromUnitVectors(up,span.normalize());
      pose.compose(last.lerp(next,.5),rotate,span.set(.038,length+.006,.038));
      this.solid(cube,pose,0x352f2c);
      last.copy(next);
    }
  }

  mesh(material:T.MeshStandardMaterial) {
    const g = new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.positions,3));
    g.setAttribute('color',new T.Float32BufferAttribute(this.colors,3));
    g.setIndex(this.indices);
    g.computeVertexNormals();
    g.computeBoundingSphere();
    const mesh = new T.Mesh(g,material);
    mesh.name = 'B3 · desert village and roadside';
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    mesh.matrixAutoUpdate = false;
    return mesh;
  }
}

function cottage(batch:Batch, plot:Site, variant:number, low:boolean) {
  const box = batch.at(plot);
  const wall = clay[variant%clay.length], trim = paint[variant%paint.length];
  const h = 3.9 + (variant%4)*.43, w = 8.4 + variant%3;
  const e = w/2, front = 3.6;
  // Plinth, inset roof deck, coping and a raised rear room or timber pergola.
  box(0,(h-1)*.5,0,w,h+1,7.2,wall);
  box(0,-.16,0,w+.12,1.02,7.32,0x977354);
  box(0,h+.03,0,w-.22,.09,6.98,0xb59069);
  for (const s of [-1,1]) {
    box(0,h+.28,s*3.46,w,.56,.28,wall);
    box(s*(e-.14),h+.28,0,.28,.56,6.66,wall);
    box(0,h+.57,s*3.46,w+.08,.085,.36,chalk);
    box(s*e,.5*h,0,.1,.32,7.22,0xb79370);
    for (const v of [-1.65,1.65]) {
      box(s*(e+.04),2.17,v,.13,1.26,1.02,shadow);
      box(s*(e+.1),2.8,v,.24,.16,1.39,wood);
      if (!low) box(s*(e+.14),2.17,v+.32,.14,1.19,.39,trim);
    }
  }
  const roof = variant%4;
  if (roof === 1 || roof === 2) {
    box(1.37,h+1.26,-1.29,4.18,2.52,3.44,wall);
    box(1.37,h+2.56,-1.29,4.45,.22,3.69,chalk);
    for (const u of [.36,1.37,2.38]) box(u,h+1.6,.46,.56,.75,.08,shadow);
  } else if (roof===0) {
    for (const x of [-2,2]) for (const z of [-2.4,.6])
      box(x,h+1.05,z,.15,2.12,.15,wood);
    for (let i=-3;i<=3;i++) box(i*.69,h+2.12,-.88,.48,.11,3.56,wood);
  } else {
    // Slatted upper vents on the shaded side of a narrow wind tower.
    box(2.36,h+1.8,-1.57,2.14,3.6,2.27,wall);
    box(2.36,h+3.73,-1.57,2.51,.26,2.6,chalk);
    for (const s of [-1,1]) {
      box(2.36,h+2.74,-1.57+s*1.14,1.58,1.13,.08,shadow);
      box(2.36+s*1.07,h+2.74,-1.57,.08,1.13,1.71,shadow);
      if (!low) for (const u of [-.35,.35]) {
        box(2.36+u,h+2.74,-1.57+s*1.2,.11,1.2,.19,wall);
        box(2.36+s*1.12,h+2.74,-1.57+u,.19,1.2,.11,wall);
      }
    }
  }
  box(-1.36,1.31,front+.04,1.82,2.62,.12,shadow);
  box(-1.36,1.19,front+.12,1.46,2.38,.1,trim);
  box(-1.36,2.68,front+.1,2.2,.19,.38,wood);
  for (const x of [1.06,2.66]) {
    box(x,1.91,front+.04,.96,1.31,.1,shadow);
    box(x,1.23,front+.14,1.25,.16,.37,chalk);
    if (!low) box(x-.56,1.89,front+.13,.32,1.36,.13,trim);
  }
  if (variant%3 === 0) {
    // Small recessed porch framed by two plaster piers.
    for (const x of [-2.89,.12]) box(x,1.15,4.75,.36,3.74,.43,wall);
    box(-1.38,3.01,4.23,3.86,.29,1.76,chalk);
    box(-1.38,2.8,4.96,3.45,.18,.23,trim);
  } else {
    for (const x of [-3.29,3.24]) box(x,1.22,5.38,.13,3.67,.13,wood);
    box(0,3.03,5.38,6.94,.15,.19,wood);
    if (variant%3===1) {
      for (let i=-4;i<=4;i++) {
        const shade = i%2 ? trim : chalk;
        box(i*.79,3.13,4.6,.79,.085,2.08,shade);
        if (!low) box(i*.79,3.01,5.61,.79,.24,.09,shade);
      }
    } else {
      box(0,3.14,4.61,7.24,.14,2.19,0xb4814d);
      if (!low) for (let i=-6;i<=6;i++) box(i*.56,3.18,4.7,.12,.17,2.45,wood);
    }
  }
  if (variant%2) {
    box(-e-.95,.25,-1.66,2.24,2.01,.33,wall);
    box(-e-2,.25,.22,.36,2.01,4.1,wall);
    box(-e-2,1.3,.22,.43,.14,4.28,chalk);
  } else if (!low) {
    for (const x of [2.25,3.12]) {
      box(x,.11,4.29,.71,1.08,.71,0x985639,post);
      box(x,.69,4.29,.57,.23,.57,0xcc8c61,post);
    }
  }
  if (!low) {
    for (let i=-3;i<=3;i++) box(i*1.14,h-.27,3.69,.19,.19,.42,wood);
    box(-2.13,h+.6,1.74,1.43,1.14,1.43,0x9a7152,post);
    box(-2.13,h+1.22,1.74,1.22,.14,1.22,0x715242,post);
  }
}

function roadside(batch:Batch, site:Site, low:boolean) {
  const box = batch.at(site);
  box(0,3.68,0,.3,8.82,.3,wood,post);
  box(0,.35,0,.36,1.5,.36,0x494139,post);
  box(0,7.57,0,2.7,.19,.17,0x554439);
  for (const x of [-1.08,1.08]) {
    box(x,7.8,0,.17,.35,.17,0x87a6a1,post);
    if (!low) box(x,7.88,0,.23,.068,.23,0xc0c9bb);
  }
  // Pale edge marker with a dark cap and a burnt-orange reflector.
  box(2.58,.38,0,.18,1.39,.22,0xefe1c6);
  box(2.58,.89,0,.19,.27,.23,0x433c34);
  box(2.58,.89,0,.13,.092,.24,0xd58439);
}

function wirePoint(p:Site, sign:number) {
  return new T.Vector3(p.x + Math.cos(p.angle)*sign*1.08, p.y+7.98,
                       p.z - Math.sin(p.angle)*sign*1.08);
}

export function desertWaysides(w:World, reserve:Pick<Reserve,'paved'|'obstacle'>, low:boolean) {
  const batches = new Map<string,Batch>();
  const plots: Point[] = [], poles: Site[] = [], villages: Point[] = [];
  const occupied = (points:Point[], x:number, z:number, gap:number) =>
    points.some(p => (p.x-x)**2 + (p.z-z)**2 < gap*gap);
  function district(p:Point) {
    const key = Math.floor(p.x/640) + ',' + Math.floor(p.z/640);
    let b = batches.get(key);
    if (!b) batches.set(key, b=new Batch());
    return b;
  }
  function clear(x:number,z:number,r:number) {
    if (Math.max(Math.abs(x),Math.abs(z)) > w.half-r-4) return false;
    const surface = w.surfAt(x,z);
    return (surface===Surf.Sand || surface===Surf.Dirt || surface===Surf.Grass)
      && w.heightAt(x,z)>3 && !reserve.paved(x,z,r) && !reserve.obstacle(x,z,r)
      && !w.pierAt(x,z,r) && !occupied(plots,x,z,r+8);
  }
  function village(origin:Site, fx:number, fz:number, serial:number) {
    if (villages.length>=7 || occupied(villages,origin.x,origin.z,780)) return;
    const sites:Site[] = [];
    for (const [u,v] of [[-25,26],[-5,29],[17,24],[36,28],[-16,50],[8,48],[29,53]]) {
      const x=origin.x+fx*u-fz*v, z=origin.z+fz*u+fx*v;
      if (!clear(x,z,8) || occupied(poles,x,z,10)) continue;
      const samples=[w.heightAt(x,z)];
      for (const dx of [-5,5]) for (const dz of [-5,5]) samples.push(w.heightAt(x+dx,z+dz));
      if (Math.max(...samples)-Math.min(...samples)>.72) continue;
      const turn = v>40 && (serial+u)%2===0 ? Math.PI*.5 : 0;
      const angle=origin.angle+Math.PI/2+Math.sin(serial+u)*.27+turn;
      sites.push({x,y:samples[0],z,angle});
    }
    if (sites.length<3) return;
    villages.push(origin);
    for (const site of sites) {
      plots.push(site);
      cottage(district(site),site,plots.length+serial,low);
    }
  }

  for (const road of w.roads) {
    if (road.deck || (road.kind!=='highway' && road.kind!=='road')) continue;
    let next=23, previous:Site|undefined;
    for (let i=1; i<road.pts.length; i++) {
      const [ax,az]=road.pts[i-1], [bx,bz]=road.pts[i];
      const length=Math.hypot(bx-ax,bz-az);
      if (length<.01) continue;
      const fx=(bx-ax)/length, fz=(bz-az)/length;
      const offset=road.width*.5+5.4;
      for (; next<length; next+=43) {
        const x=ax+fx*next-fz*offset, z=az+fz*next+fx*offset;
        if (!clear(x,z,3.3) || occupied(poles,x,z,15) || w.normalAt(x,z)[1]<.94
            || Math.abs(w.heightAt(x+fz*2.58,z-fx*2.58)-w.heightAt(x,z))>.54) {
          previous=undefined;
          continue;
        }
        const p={x,y:w.heightAt(x,z),z,angle:Math.atan2(fx,fz)};
        const batch=district(p);
        roadside(batch,p,low);
        if (previous && Math.cos(previous.angle-p.angle)>.9 && Math.abs(previous.y-p.y)<8) {
          const a=previous;
          const open=[.25,.5,.75].every(t=>{
            const u=a.x+(x-a.x)*t, v=a.z+(z-a.z)*t;
            return clear(u,v,1.8) && w.heightAt(u,v)<a.y+(p.y-a.y)*t+5;
          });
          if (open) for (const side of [-1,1])
            batch.cable(wirePoint(a,side),wirePoint(p,side),low?3:6);
        }
        poles.push(p);
        previous=p;
        if (poles.length%4===1) village(p,fx,fz,poles.length);
      }
      next-=length;
    }
  }
  if (!batches.size) return [];
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.9});
  return Array.from(batches.values(), batch=>batch.mesh(material));
}
