// Third LOD for distant silhouettes. This is a display-only proxy: no simulation,
// input, collision, loadout or authority data is read back from the proxy.
import * as T from 'three';
import type { VehicleDef } from '../../shared/vehicles';
import { visibleForm, fitToProfile, shellSize } from './shell';
import { hullGeometry } from './models_naval';
import { projectUV } from './kit';
import { skinMaterial } from './skins';
import { traceSuperstructure } from './horizonTrace';

export type Horizon = { detail:T.Group; proxy:T.Mesh };
const cache = new Map<string,T.BufferGeometry>();

const limits = {low:1800,medium:2900,high:4500};
export function distantShip(quality:keyof typeof limits, projectedDistance:number, own:boolean, previous:boolean) {
  // A small hysteresis band prevents flicker at the threshold.
  return !own && projectedDistance > limits[quality]*(previous ? .93 : 1.04);
}

// At the horizon the featured ships keep their characteristic stepped
// outlines. These are a few tapered graphic masses, rather than the old picket
// fence of equally wide boxes. Each is still a single draw, at every angle.
type Roof=[number,number,number,number,number,number?]; // u range, low and high, beam fraction, taper
// These two art profiles were eyeballed against the existing GAME mesh
// broadside in 64 screen columns. Vesper has its own afterdeck gallery.
function twinBridge(vesper:boolean):Roof[] {
 const d=vesper?-.007:0;
 const roofs:Roof[]=[
  [.265+d,.607+d,9.6,13.6,.755,.947],
  [.28+d,.382+d,12.6,18.4,.625,.916],
  [.308+d,.355+d,17.6,20.3,.518,.89],
  [.364+d,.452+d,12.3,22.4,.455,.727],
  [.386+d,.442+d,21.8,29.8,.326,.76],
  [.385+d,.44+d,28.4,30.2,.418,.945],
  [.391+d,.437+d,30.1,35.35,.265,.774],
  [.414+d,.433+d,35.1,41.11,.088,.513],
  [.456+d,.608+d,12.04,17.65,.673,.957],
  [.495+d,.611+d,17.21,21.42,.722,.925],
  [.519+d,.576+d,21.16,23.89,.545,.866],
  [.521+d,.57+d,23.73,29.64,.484,.785],
  [.511+d,.567+d,29.13,31.84,.471,.864],
  [.52+d,.566+d,31.46,37.23,.387,.772],
  [.507+d,.572+d,35.37,36.41,.447,.96],
  [.529+d,.556+d,36.93,41.76,.218,.584],
  [.533+d,.552+d,41.2,47.45,.197,.642],
  [.074,.122,9.77,13.48,.194,.636],
 ];
 if(vesper)roofs.push([.039,.091,9.7,18.6,.529,.83],[.044,.085,18.33,23.88,.471,.792],
  [.041,.086,23.56,24.45,.536],[.055,.076,24.16,27.63,.227,.673]);
 return roofs;
}
const silhouettes:Record<string,Roof[]>={
 kirov:twinBridge(false),sh_vesper:twinBridge(true),
 fremm:[
   [.162,.384,5.27,14.56,.843,.85],[.276,.658,6.18,14.8,.891,.902],
   [.594,.694,6.17,16.58,.862,.838],[.306,.396,14.29,20.45,.548,.933],
   [.519,.619,14.52,21.84,.635,.704],[.553,.589,21.69,25.92,.232,.536],
   [.425,.468,14.28,26.41,.253,.561],[.435,.455,26.16,32.37,.149,.862],
   [.44,.448,32.12,49.66,.052,.27],[.811,.847,7.51,10.45,.17,.62]
 ],
 type055:[
   [.129,.303,5.54,12.21,.882,.942],[.334,.617,6.48,12.7,.932,.946],
   [.551,.677,6.93,19.85,.82,.676],[.649,.703,6.84,10,.54,.83],[.398,.619,8.65,15.39,.928,.897],[.391,.606,12.17,18.05,.81,.817],
   [.508,.616,17.67,21.49,.604,.846],[.548,.603,21.24,30.71,.445,.547],
   [.571,.581,30.68,38.72,.087,.39],[.247,.302,11.33,15.49,.469,.858],
   [.271,.295,15.34,19.28,.172,.592],[.272,.279,18.92,26.85,.044],
   [.809,.85,7.51,11.73,.221,.516]
 ],
 sh_tico:[
   [.307,.692,5.44,12,.851],[.322,.429,11,17.42,.71],
   [.370,.404,17,22.2,.41],[.490,.685,11.3,15.04,.70],
   [.622,.69,14,20.66,.758],[.547,.586,14.5,22.95,.41],
   [.446,.476,11.5,37.73,.22,.13],[.471,.477,36.8,41.36,.047],
   [.590,.615,14.5,31.48,.19,.14],[.597,.605,30.7,35.62,.048],
   [.418,.480,25.12,26.41,.35],[.796,.820,6.34,10.51,.192,.51],
   [.104,.15,3.75,6.34,.64],[.414,.464,24.42,25.02,.24]
 ],
 sh_sejong:[
   [.135,.326,5.32,11.8,.846],[.310,.452,6.98,14.7,.79],
   [.344,.409,14,18.05,.578],[.456,.699,6.96,13.91,.94,.903],
   [.566,.699,13.47,19.55,.79,.876],[.584,.692,18.9,21.44,.74],
   [.582,.622,21.17,43.32,.23,.279],[.585,.590,42.6,51.72,.038],
   [.556,.619,34.51,35.41,.46],[.486,.561,13.2,22.52,.481,.737],
   [.381,.464,14,22.52,.484,.712],[.793,.824,8.26,11.98,.174,.53],
   [.226,.248,11.3,16.3,.122,.62]
 ],
 sh_sachsen:[
   [.165,.337,4.20,10.63,.826],[.38,.648,6.27,10.81,.94],
   [.561,.752,6.59,11.74,.822],[.556,.682,10.55,14.78,.79],
   [.522,.606,10.64,22.54,.612,.602],[.537,.602,21.91,29.93,.53,.615],
   [.564,.574,29.51,35.71,.061,.50],[.378,.444,10.41,17.21,.456,.911],
   [.44,.459,10.24,21.62,.141,.71],[.446,.454,20.21,29.36,.043],
   [.273,.328,10.31,18.71,.378,.74],[.283,.313,18.41,21.83,.412],
   [.795,.820,6.43,10.13,.188,.51]
 ]
};

function silhouette(def:VehicleDef, full:T.Group) {
  const hf = visibleForm(def);
  const {hull, deck, deckHeight, halfBreadth} = hullGeometry(hf,22,4);
  const pos:number[] = [], colours:number[] = [];let gShell;
  const cruiser=def.cls==='cruiser';
  // The previous Lambert proxy forced almost every skin back to light grey.
  // Keep a neutral pigment multiplier; the same real livery as the near mesh
  // supplies colour, roughness and sky attenuation at every distance.
  const piece=(g:T.BufferGeometry,f:number)=>{
    const p=g.attributes.position, idx=g.index;
    for(let k=0;k<(idx?.count??p.count);k++) {
      const i=idx ? idx.getX(k) : k;
      pos.push(p.getX(i),p.getY(i),p.getZ(i));
      const shade=g.attributes.color;
      const fade=p.getY(i)<.45?.39:1;
      if(shade&&p.getY(i)>.45)colours.push(shade.getX(i)*f,shade.getY(i)*f,shade.getZ(i)*f);
      else colours.push(f*fade,f*fade,f*fade);

    }
    g.dispose();
  };
  gShell = shellSize(hull);
  piece(hull,.965);piece(deck,.817);
  const trace=(x:number,y:number,z:number,w:number,h:number,d:number,f:number)=>{
    piece(new T.BoxGeometry(w,h,d).translate(x,y,z),f);
  };
  // Every class now traces its own close-up model (see horizonTrace.ts). The hand-drawn profiles below were
  // matched by eye to a broadside only and left the other angles and most classes blocky; they stay as a
  // fallback for a model that yields no outline.
  const traced=traceSuperstructure(full,{deckY:deckHeight,L:hf.L});
  if(traced.length){
    for(const b of traced){
      const h=b.y1-b.y0,d=b.z1-b.z0,cy=(b.y0+b.y1)*.5,cz=(b.z0+b.z1)*.5;
      if(b.x0>0){
        // a detached outboard part (crane, davit, bridge wing) as a mirrored pair
        const w=Math.max(.3,Math.max(b.hw,b.hwTop)-b.x0);
        for(const sx of [-1,1])piece(new T.BoxGeometry(w,h,d).translate(sx*(b.x0+w*.5),cy,cz),b.shade);
      }else{
        const g=new T.BoxGeometry(2*b.hw,h,d),a=g.attributes.position,k=b.hwTop/b.hw;
        for(let i=0;i<a.count;i++)if(a.getY(i)>0)a.setX(i,a.getX(i)*k);
        piece(g.translate(0,cy,cz),b.shade);
      }
    }
  }else if(silhouettes[def.id]){
    for(const [lo,hi,base,top,width,k=.96] of silhouettes[def.id]){
      const g=new T.BoxGeometry(hf.B*width,top-base,(hi-lo)*gShell.length);
      const a=g.attributes.position;
      for(let i=0;i<a.count;i++)if(a.getY(i)>0){a.setX(i,a.getX(i)*k);a.setZ(i,a.getZ(i)*k);}
      g.translate(0,(top+base)*.5,gShell.min+(lo+hi)*.5*gShell.length);
      const dz=(hi-lo)*gShell.length,cz=gShell.min+(lo+hi)*.5*gShell.length;
      const w=hf.B*width;
      piece(g,top>25?.788:1.01);
      // Wide window bands and fascia. All pieces go into the same, single
      // triangle batch; there are no per-frame lookups or secondary materials.
      if(cruiser && width>.305 && top>13 && top-base>2.19){
        const y=top-.826,sw=w*(k+(1-k)*.826/(top-base));
        trace(0,y,cz,sw+.197,.637,dz*(k+.008)+.186,.194);
        trace(0,top-.102,cz,w*k+.367,.234,dz*k+.315,1.425);
      }
      if(cruiser && top>30 && top-base>7.31){
        trace(0,top-4.71,cz,w+.86,.437,dz*.736,.577);
        trace(0,top-2.01,cz,w*1.483,.304,dz*.416,.673);
      }
    }
  }
  if(cruiser){
    const us=def.id==='sh_tico';
    // A few long rows for side contrast. Use the actual coarse waterline loft
    // instead of laying the features onto a differently curved high-detail mesh.
    for(const side of [-1,1]){
      const band=(u0:number,u1:number,v0:number,v1:number,f:number,n:number)=>{
        const vertex=(u:number,v:number)=>{
          const z=u*hf.L,y=deckHeight(z)*v;
          pos.push(side*(halfBreadth(z,y)+.124),y,z);colours.push(f,f,f);
        };
        for(let i=0;i<n;i++){
          let a=u0+(u1-u0)*i/n,b=u0+(u1-u0)*(i+1)/n;
          if(side>0)[a,b]=[b,a];
          vertex(a,v0);vertex(b,v0);vertex(a,v1);
          vertex(a,v1);vertex(b,v0);vertex(b,v1);
        }
      };
      band(-.376,.336,.885,.963,.478,16);
      const windows=us?[-.189,-.144,-.053,.08,.129]:def.id==='sh_vesper'?[-.324,-.204,-.156,.051,.105,.194]:[-.221,-.168,-.082,.056,.112,.187];
      for(const c of windows)band(c-.012,c+.012,.487,.702,.192,1);
    }
    // Preserve the broad markings and dark nonslip deck of the original game.
    for(const sign of [-1,1]){
      const dz=hf.L*(us?.146:.17), z=hf.L*(us?-.406:-.398);
      trace(sign*hf.B*.144,deckHeight(z)+.061,z,hf.B*.247,.144,dz,.593);
      trace(sign*hf.B*.217,deckHeight(z)+.146,z,hf.B*.014,.05,dz*.686,1.572);
    }
    const top=us?4.038:deckHeight(-hf.L*.404);
    trace(0,top+.153,-hf.L*.409,hf.B*.417,.076,hf.L*.002,1.386);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  g.setAttribute('aH',new T.Float32BufferAttribute(pos.filter((_,k)=>k%3===1),1));
  g.computeVertexNormals();projectUV(g,.03);g.computeBoundingSphere();g.userData.shell=gShell;return g;
}
// Three ordinarily updates hidden child transforms as well. Skip the whole
// hidden branch during its visual frame traversal. On return, force one refresh.
class FullShip extends T.Group {
  private resume=false;
  override updateMatrixWorld(force?:boolean) {
    if(!this.visible) { this.resume=true; return; }
    super.updateMatrixWorld(force||this.resume);
    this.resume=false;
  }
}
export function attachHorizon(def:VehicleDef, root:T.Group, paint=skinMaterial(def,'factory')):Horizon {
  let geo=cache.get(def.id);
  if(!geo){geo=silhouette(def,root);cache.set(def.id,geo);}
  const detail=new FullShip();
  detail.add(...root.children.slice());
  const proxy=new T.Mesh(geo,paint);
  proxy.userData.noCast=true;
  proxy.visible=false;
  fitToProfile(def,root.userData.shell,detail);
  fitToProfile(def,geo.userData.shell,proxy);
  root.add(detail,proxy);
  return {detail,proxy};
}
