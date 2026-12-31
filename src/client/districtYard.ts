/** Fictional open-top exhibit bays. Only constructed in the opt-in, unarmed solo district. */
export const districtBuildings=[
  {id:'workshop',x:40,z:28,gx:-4,gz:4,tint:0x90dcc6},
  {id:'supply',x:68,z:28,gx:5,gz:3,tint:0xf5c577},
  {id:'inspection',x:96,z:28,gx:0,gz:5,tint:0xadc8ff},
] as const;
export type DistrictId=typeof districtBuildings[number]['id'];
type P={x:number;z:number};
type Rect=readonly [number,number,number,number]; // cx, cz, width, depth
export const districtWalls:readonly Rect[]=[
  [-10,0,.42,22],[10,0,.42,22],[0,11,20.42,.42],
  [-8,-11,4,.42],[8,-11,4,.42],
];
export const districtDoor:Rect=[0,-11,12,.34];
// The round gameplay proxy for a walker and the rotated bounds for the unarmed trainer.
export function districtBody(tank:boolean,yaw=0){
  if(!tank)return {x:.34,z:.34};
  const c=Math.abs(Math.cos(yaw)),s=Math.abs(Math.sin(yaw));
  return {x:2.08*c+4.30*s,z:4.30*c+2.08*s};
}
const near=(x:number,z:number,r:Rect,b:P)=>Math.abs(x-r[0])<r[2]/2+b.x&&Math.abs(z-r[1])<r[3]/2+b.z;
export class DistrictYard{
  readonly gates=districtBuildings.map(()=>({opening:false,amount:0,logged:false,hold:0}));
  nearest(p:P){
    let near=0;for(let i=1;i<3;i++)if(Math.hypot(p.x-districtBuildings[i].x,p.z-28)<Math.hypot(p.x-districtBuildings[near].x,p.z-28))near=i;
    return near;
  }
  tick(dt:number){for(const g of this.gates)if(g.opening)g.amount=Math.min(1,g.amount+dt*1.65);}
  clear(p:P,b:P,pushing=false){
    for(const [i,h] of districtBuildings.entries()){
      const x=p.x-h.x,z=p.z-h.z;
      if(Math.abs(x)>11+b.x||Math.abs(z)>12+b.z)continue;
      // Frames and returns stay solid even if the player pushes against the side.
      if(districtWalls.some(r=>near(x,z,r,b)))return false;
      const g=this.gates[i];
      if(g.amount<.99&&near(x,z,districtDoor,b)){
        if(pushing&&Math.abs(x)+b.x<6)g.opening=true;
        return false;
      }
    }
    return true;
  }
  visit(p:P,stopped:boolean,h:number){
    for(const [i,b] of districtBuildings.entries()){
      const g=this.gates[i];if(g.logged)continue;
      if(stopped&&g.amount>=.99&&Math.hypot(p.x-b.x-b.gx,p.z-b.z-b.gz)<=2.4){
        g.hold+=h;if(g.hold>=.5-1e-6)g.logged=true;
      }else g.hold=0;
    }
  }
  /** Clip an orbit ray against the same solids (including the moving shutter).
      Don't teleport the camera through the opaque side when viewing the interior. */
  clipOrbit(a:{x:number;y:number;z:number},b:{x:number;y:number;z:number}){
    let best=1;
    const delta=[b.x-a.x,b.y-a.y,b.z-a.z];
    for(const [i,h] of districtBuildings.entries()){
      for(const [j,r] of [...districtWalls,districtDoor].entries()){
        const door=j===districtWalls.length;
        const low=door?this.gates[i].amount*6.2:0,high=door?6.2:7;
        if(high-low<.03)continue;
        let t0=0,t1=best;
        const origin=[a.x-h.x-r[0],a.y,a.z-h.z-r[1]],lo=[-r[2]/2-.08,low-.08,-r[3]/2-.08],hi=[r[2]/2+.08,high+.08,r[3]/2+.08];
        for(let k=0;k<3;k++){
          const d=delta[k],v=origin[k];
          if(Math.abs(d)<1e-7){if(v<lo[k]||v>hi[k]){t0=2;break;}}
          else{const n=(lo[k]-v)/d,m=(hi[k]-v)/d;t0=Math.max(t0,Math.min(n,m));t1=Math.min(t1,Math.max(n,m));}
        }
        if(t0<=t1&&t0>0)best=Math.max(.003,t0-.12/Math.max(1,Math.hypot(...delta)));
      }
    }
    return best;
  }
}
