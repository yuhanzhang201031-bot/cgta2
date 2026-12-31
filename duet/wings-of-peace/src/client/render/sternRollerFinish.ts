/** Static painted lines and trim on the game model's rear roller shutters.
 * This finish follows the existing prop wall, and has no runtime behavior. */
import { MeshStandardMaterial, type Material } from 'three';
import { MAT, M, Part, box } from './kit';

interface AftWall { x: number; z0: number; w: number; base: number; top: number; lean: number }
const enamel = () => M('aft-roll:enamel', () => new MeshStandardMaterial({color:0xd5dde0,roughness:.69,metalness:.11}));
const seal = () => MAT.dark();
const metal = () => MAT.steel();

export function sternRollerFinish(body: Part, near: Part, wall: AftWall, floor: number, coat: Material) {
  const available = wall.w - 2 * (floor - wall.base) * wall.lean;
  const w = available * .4, h = (wall.top - floor) * .80;
  const theta = Math.atan(wall.lean);
  const mount = (p: Part, mat: Material, x: number, y: number, span: number, rise: number, off: number, depth: number, color?: number) => {
    const z = wall.z0 + (y - wall.base) * wall.lean - off;
    p.add(mat, box(span, rise, depth).rotateX(theta).translate(x,y,z), color);
  };
  for (const handed of [-1,1]) {
    const x = wall.x + handed * available * .24, y = floor + h * .5;
    mount(body,seal(),x,y,w+.34,h+.25,.081,.14);
    mount(body,enamel(),x,y,w-.14,h-.15,.173,.071);
    // Shutter seams are anchored along the slope at their own elevation,
    // instead of copying the depth at the center of the whole door.
    const count = 10;
    for (let k=1;k<count;k++) {
      const yy=floor+h*k/count;
      mount(near,seal(),x,yy,w-.22,.033,.220,.026);
      mount(near,enamel(),x,yy-.039,w-.23,.031,.213,.023);
    }
    for(const sign of [-1,1]) {
      mount(body,coat,x+sign*(w*.5+.035),y,.166,h+.17,.248,.12,0xd2d9df);
      mount(near,metal(),x+sign*(w*.5-.103),y,.052,h-.15,.233,.055);
    }
    mount(body,coat,x,floor+h+.122,w+.42,.22,.271,.31,0xdce1e4);
    mount(near,seal(),x,floor+h-.03,w+.18,.061,.289,.083);
    mount(body,metal(),x,floor+.051,w+.29,.102,.274,.24);
    // A shallow colored toe-strip is decorative, not a separate deck or ramp.
    mount(near,enamel(),x,floor+.48,w-.32,.097,.228,.038);
  }
}
