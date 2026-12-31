import * as T from 'three';
import type { Building } from '../../shared/world';
import type { Reserve } from '../street/grid';
import { metroBuilding, metroStyle } from '../street/metroArt';
import { cityTextures } from './cityTextures';

type Emit = Parameters<typeof metroBuilding>[1];
type Finish = keyof typeof cityTextures;
type Tile = {obj:T.Mesh; cx:number; cy:number; cz:number; closeRadius:number; maxDistance:number};

/** The regional styles already have matching colour and night masks. Fit their
 * existing box UVs to complete windows, leaving the cap and the roof alone. */
export function fitTownWindows(b:Building, key:string, g:T.BufferGeometry) {
  const mud = key==='mud' && b.type==='mudhouse';
  const flats = key==='apartment' && b.type==='apartment';
  const chalet = b.type==='chalet';
  if (!mud && !flats && !(key==='house' && (chalet || b.type==='house'))) return;
  if (!(g instanceof T.BoxGeometry)) return;
  const {uv, color} = g.attributes;
  const floors = Math.max(1, Math.round(g.parameters.height/(chalet ? 3 : 3.2)));
  for (const face of [0,1,4,5]) {
    const j = face*4, u = uv.getX(j), v = uv.getY(j+2);
    const bays = Math.max(1, Math.round((face<2 ? b.d : b.w)/(mud || flats ? 3.5 : 3)));
    for (let i=0;i<4;i++) {
      const k=j+i;
      uv.setXY(k, u+(i%2)*bays/(mud || flats ? 4 : 2), v+(i<2 ? floors/(flats ? 4 : 2) : 0));
      // Soften the overbright foot of a ground-floor wall.
      if (i>=2) color.setXYZ(k,color.getX(k)*.79,color.getY(k)*.77,color.getZ(k)*.75);
    }
  }
}

// Number of bays and floors per tile, then the width and pitch in scene units.
const repeats = {
  Facade006: [14,8,1.95,3.6],
  Facade019A: [6,6,3.65,3.95],
  Facade021A: [17,12,1.75,3.35],
} as const;
type Wall = keyof typeof repeats;

/** metroArt emits eight chamfered sides in six-vertex strips. Use each
 * elevation's first span as its reference, even on a twisting tower. */
function glaze(g:T.BufferGeometry, wall:Wall, phase:number) {
  const {uv,position:p} = g.attributes;
  const [cols,rows,bay,pitch] = repeats[wall];
  const sideCount = uv.count-18; // last six triangles are the horizontal lid
  const y0=p.getY(0), height=p.getY(sideCount-2)-y0;
  const floors=Math.max(1,Math.round(height/pitch));
  const count:number[]=[];
  for(let j=0;j<sideCount;j+=6) {
    const side=(j/6)%8, length=(uv.getX(j+2)-uv.getX(j))*24;
    count[side] ??= Math.max(1,Math.round(length/bay));
    const span=count[side]/cols;
    for(let i=0;i<6;i++){
      const k=j+i;
      uv.setXY(k,phase/cols+([1,2,5].includes(i)?span:0), (p.getY(k)-y0)/height*floors/rows);
    }
  }
}

/** Decoration is submitted through the normal building emitter. No child
 * floats outside the owning tile, and none consumes the world's random stream. */
export class CityArt {
  private textures:T.Texture[]=[];
  private walks:T.BufferGeometry[]=[];
  private trees:T.Matrix4[]=[];
  readonly stats={towers:0, sidewalks:0, candidates:0, trees:0, resolution:0};
  constructor(private low:boolean,private night:boolean,grid:Reserve) {
    this.stats.resolution=low?512:1024;
    this.streets(grid);
  }

  materials():Record<string,T.Material> {
    const result:Record<string,T.Material>={};
    const loader=new T.TextureLoader();
    for(const key of Object.keys(cityTextures) as Finish[]){
      const stone=key==='brushed_concrete';
      if (this.night && !stone) continue; // original matched emissive windows
      const tex=loader.load(cityTextures[key][this.low?0:1]);
      tex.name='D10/'+key;tex.colorSpace=T.SRGBColorSpace;
      tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=this.low?1:4;
      this.textures.push(tex);
      result[key]=new T.MeshStandardMaterial({
        name:'D10/'+key, map:tex, vertexColors:true,
        color:new T.Color().setScalar(stone?2.35:key==='Facade006'?1.16:1.75),
        roughness:stone?.88:key==='Facade006'?.28:.46, metalness:stone?0:.13,
      });
    }
    return result;
  }

  building(b:Building,add:Emit) {
    const {w,d,h}=b, style=metroStyle(b);
    const seed=Math.abs(Math.floor(b.x*13+b.z*7+h*43));
    const base=h*(h<60?.22:.1);
    const room=Math.min(h*.056,1.8+(seed%3)*.25,Math.min(w,d)*.1);
    const floor=h-room;
    const finish:Wall=style==='pavilion'?'Facade021A':style==='frame'?'Facade019A':
      style==='terrace' && seed%2?'Facade021A':'Facade006';
    this.stats.towers++;
    metroBuilding(b,(owner,key,g,col,jitter)=>{
      // The podium and authored shopfronts stay put. Reserve a narrow band
      // above the main volume for the roof plant. Its highest cap is still h.
      const p=g.attributes.position;
      const podium=key==='office' && p.getY(0)===0;
      if(key==='office'||key==='apartment'){
        if(!this.night){
          const wall:Wall=podium?(seed%3===1?'Facade006':'Facade019A'):finish;
          glaze(g,wall,seed%5);
          key=wall;
          col=podium?[0xd7d2c8,0xa1b4b7,0xc5d3df][seed%3]:new T.Color(col).lerp(new T.Color(0xfffaf0),.56).getHex();
        }
      }
      for(let i=0;i<p.count;i++){
        const y=p.getY(i);
        if(y>base+.45)p.setY(i,y-room*(y-base-.45)/(h-base-.45));
      }
      // Split the existing flat lid from the reflective wall. Preserve its
      // actual chamfer and yaw, including asymmetric and twisted crowns.
      if(!g.index && p.count>=66 && Math.abs(p.getY(p.count-1)-floor)<.005){
        const cap=new T.BufferGeometry(),coords:number[]=[],uvs:number[]=[];
        const end=p.count-18;
        for(let i=end;i<p.count;i++){
          coords.push(p.getX(i),floor,p.getZ(i));
          uvs.push(p.getX(i)/11,p.getZ(i)/11);
        }
        cap.setAttribute('position',new T.Float32BufferAttribute(coords,3));
        cap.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
        cap.computeVertexNormals();
        add(owner,'brushed_concrete',cap,[0xb3bbb8,0xbdbdb3,0xb0b6be][seed%3],0);
        for(const attr of ['position','normal','uv']){
          const a=g.attributes[attr];
          g.setAttribute(attr,new T.Float32BufferAttribute(a.array.slice(0,end*a.itemSize),a.itemSize));
        }
      } else if(style==='frame' && key==='plain' && p.getY(0)>h*.9){
        key='brushed_concrete';col=0xb4b9b8;
      }
      if(!g.index)g.computeVertexNormals();
      add(owner,key,g,col,jitter);
    });
    const place=(key:string,geo:T.BufferGeometry,color:number)=>add(b,key,geo,color,0);
    // A continuous shadow reveal, light cornice and brass edge around the
    // existing podium. Each band stays within the original w by d slab.
    const band=(y:number,thick:number,color:number)=>{
      place('metal',new T.BoxGeometry(w,thick,d).translate(0,y,0),color);
    };
    band(base-.54,.34,0x35454b);
    if(!this.low)band(base+.415,.11,[0xb49365,0x779393,0xb1b3a8][seed%3]);
    const yaw=style==='twist'?.22:style==='blade'?.12:0;
    const shift=w*(style==='twist'?.06:style==='blade'?.09:0);
    const sx=Math.min(w*(.32+.022*(seed%3)),31),sz=Math.min(d*.32,23),flip=seed%2?-1:1;
    const zFlip=(seed&4)?1:-1;
    const roof=(geo:T.BufferGeometry,x:number,y:number,z:number,col:number,key='metal')=>{
      geo.translate(x*flip,y,z*zFlip).rotateY(yaw).translate(shift,floor,0);
      place(key,geo,col);
    };
    const panel=(x:number,y:number,z:number,a:number,t:number,c:number,col:number,key='metal')=>{
      roof(new T.BoxGeometry(a*sx,t*room,c*sz),x*sx,y*room,z*sz,col,key);
    };
    panel(0,.025,0,1,.06,1,0xc8c6bb,'brushed_concrete');
    panel(-.22,.50,-.135,.38,.90,.50,0x909a9c);
    panel(-.22,.975,-.135,.41,.05,.53,0xe0dfd4);
    panel(.17,.19,.20,.52,.27,.105,0x939c9e);
    const units=this.low?1:2+(seed%2);
    const radius=Math.min(sx*.18/units,sz*.116);
    for(let i=0;i<units;i++){
      const x=.25+(i-(units-1)*.5)*.41/units;
      panel(x,.325,-.12,.39/units,.54,.36,0xb2b6ae);
      roof(new T.CylinderGeometry(radius,radius,room*.08,12),x*sx,room*.63,-sz*.12,0x37474b);
      if(!this.low){
        roof(new T.CylinderGeometry(radius*.34,radius*.34,room*.06,8),x*sx,room*.69,-sz*.12,0x959e9f);
        for(const k of [0,1,2])roof(new T.BoxGeometry(radius*1.84,room*.022,radius*.105).rotateY(k*Math.PI/3),x*sx,room*.68,-sz*.12,0x959e9f);
      }
    }
    if(!this.low){
      for(const z of [-.48,.48])panel(0,.107,z,.99,.115,.028,0xe1dfd5);
      for(const y of [.32,.48,.64,.8])panel(-.22,y,.117,.30,.055,.014,0x354048);
      panel(-.2,.115,.33,.43,.12,.095,0xa2aaaa);
      if(seed%3!==1){
        for(let i=0;i<3;i++){
          panel(.18,.14,.31+.06*i,.34,.13,.05,0x3d5967);
          panel(.18,.216,.31+.06*i,.34,.024,.008,0xa1b1b0);
        }
      }else{
        panel(-.19,.21,.23,.09,.29,.24,0xc0c6c2);
      }
    }
  }

  lampTrim(tint:(g:T.BufferGeometry,hex:number)=>T.BufferGeometry) {
    // The light source, hood, pole and placement matrices are still Env's.
    return this.low?[]:[
      tint(new T.CylinderGeometry(.16,.235,.92,8).translate(0,.57,0),0x344448),
      tint(new T.CylinderGeometry(.182,.182,.09,8).translate(0,1,0),0xbf995d),
      tint(new T.BoxGeometry(.44,.11,.69).translate(0,7.01,1.38),0x44565d),
    ];
  }

  addTrees(per:Map<string,T.Matrix4[]>,tileOf:(x:number,z:number)=>number) {
    for(const m of this.trees){
      const key=tileOf(m.elements[12],m.elements[14])+'|1';
      const batch=per.get(key);
      if(batch)batch.push(m);else per.set(key,[m]);
    }
    this.trees.length=0;
  }

  mount(group:T.Group,material:T.Material,register:(tile:Tile)=>void) {
    for(const geo of this.walks){
      const obj=new T.Mesh(geo,material);
      obj.name='D10/footway';obj.receiveShadow=true;
      const {center:c,radius}=obj.geometry.boundingSphere!;
      register({obj,cx:c.x,cy:c.y,cz:c.z,closeRadius:radius,maxDistance:235});
      group.add(obj);
    }
  }
  dispose(){
    for(const texture of this.textures)texture.dispose();
    this.textures.length=this.walks.length=this.trees.length=0;
  }

  /** Downtown only. Each straight span is tested against the other roads.
   * Keep the existing tactile strip at +3.15 and the pedestrian line at +1.55
   * clear. Never reserve positions in the simulation or edit the map arrays. */
  private streets(grid:Reserve) {
    const {w}=grid;
    const chunks=new Map<string,{pos:number[];uv:number[];rgb:number[]}>();
    for(const road of w.roads){
      if(road.kind!=='street'||road.width!==18||road.deck||road.pts.length<2)continue;
      const [a,b]=road.pts[0],[u,v]=road.pts[road.pts.length-1];
      const L=Math.hypot(u-a,v-b);
      if(L<30)continue;
      const dx=(u-a)/L,dz=(v-b)/L;
      if(road.pts.some(([x,z])=>Math.abs((x-a)*dz-(z-b)*dx)>.2))continue;
      for(const side of [-1,1]){
        const point=(s:number,d:number)=>{
          const x=a+dx*s+dz*side*(9+d),z=b+dz*s-dx*side*(9+d);
          return {x,z,y:w.heightAt(x,z)};
        };
        // Check the central avenues and core in both profiles. Low admits one
        // of every two eligible trees and keeps Metro's baked footpath.
        for(let s=side>0?13:24;s<L-10;s+=29){
          const {x,y,z}=point(s,4.65);
          if(Math.hypot(x-450,z-100)>530 && Math.min(Math.abs(x-450),Math.abs(z-100))>85)continue;
          if(y<1.5||grid.paved(x,z,8,road)||grid.obstacle(x,z,2.35)||
             Math.abs(y-point(s,2.6).y)>.25)continue;
          const candidate=this.stats.candidates++;
          if(this.low && candidate%2)continue;
          const n=Math.sin(7.1*x+3.7*z);
          this.trees.push(new T.Matrix4().makeRotationY(x+z)
            .scale(new T.Vector3(.54+.07*n,.68+.08*n,.55-.04*n)).setPosition(x,y-.12,z));
        }
        if(this.low)continue;
        const stride=6;
        for(let s=4;s<=L-stride-4;s+=stride){
          const mid=point(s+stride/2,1.4);
          if(mid.y<1.5||grid.paved(mid.x,mid.z,5,road)||grid.structure(mid.x,mid.z,3.5))continue;
          const edge=[point(s,.08),point(s+stride,.08),point(s+stride,2.72),point(s,2.72)];
          if(edge.some(p=>Math.abs(p.y-mid.y)>.105))continue;
          const id=Math.floor(mid.x/300)+','+Math.floor(mid.z/300);
          let part=chunks.get(id);
          if(!part){part={pos:[],uv:[],rgb:[]};chunks.set(id,part)}
          const {pos,uv,rgb}=part;
          const quad=(lo:number,hi:number,y0:number,y1:number,tint:number)=>{
            const color=new T.Color(tint);
            for(const k of (side>0?[0,1,2,0,2,3]:[0,2,1,0,3,2])){
              const along=k===1||k===2?stride:0, cross=k<2?lo:hi;
              const p=point(s+along,cross);
              pos.push(p.x,p.y+(k<2?y0:y1),p.z);
              uv.push(along/stride,(cross+(k<2?y0:y1))/3);
              rgb.push(color.r,color.g,color.b);
            }
          };
          quad(.08,.08,-.12,.14,0x8a8f8c);
          quad(.08,.33,.14,.14,0xf6eee0);
          quad(.33,.385,.14,.11,0x696d69);
          quad(.385,2.72,.11,.11,(s%12===4)?0xe8e9e8:0xe2e3e2);
          quad(2.72,2.72,.11,-.12,0x82837b);
          this.stats.sidewalks++;
        }
      }
    }
    this.stats.trees=this.trees.length;
    for(const {pos,uv,rgb} of chunks.values()){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();geo.computeBoundingSphere();
      this.walks.push(geo);
    }
  }
}
