// Original stationary Pacific scenery, in game units only. The visual and the
// walkable top share this rectangle. No spawn, servicing or ship equipment.
export const pacificSceneTop=Object.freeze({
 x:0,z:4100,y:18,heading:Math.PI/2,length:374,width:76,
});
const cos=Math.cos(pacificSceneTop.heading),sin=Math.sin(pacificSceneTop.heading);
export function overPacificTop(x:number,z:number) {
 const dx=x-pacificSceneTop.x,dz=z-pacificSceneTop.z;
 // Exclude the cosmetic side ledges and outer hull, which are below the top.
 return Math.abs(dx*cos-dz*sin)<pacificSceneTop.width*.5 &&
        Math.abs(dx*sin+dz*cos)<pacificSceneTop.length*.5;
}
