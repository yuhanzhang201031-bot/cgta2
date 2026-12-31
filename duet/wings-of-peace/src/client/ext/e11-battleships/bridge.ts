import { dockTrimMetal } from '../../render/boatyard';
import { palette, Relief, type Exterior, type Point, type Surface } from './surface';

type Wall = [number, number, number, number]; // XZ endpoints, walked clockwise from above
const ink = 0x1a2c36, shade = 0x3c4850, edge = 0xd5d9cc;

// Follow each stepped house individually, including both chamfered corners.
// Only glazed houses enter this branch. Stock lenses remain for coarser tiers.
export function bridge(c: Exterior, x: number, top: number, z: number, w: number, d: number,
                       h: number, cf: number, cb: number, lean: number) {
  const style = palette(c);
  if (!style || h < 1.7) return;
  const fine = new Relief(), distant = new Relief();
  const halfW = w/2 - h*lean, halfD = d/2 - h*lean;
  const walls: Wall[] = [
    [-halfW, -halfD+cb, -halfW, halfD-cf],
    [-halfW, halfD-cf, -halfW+cf, halfD],
    [-halfW+cf, halfD, halfW-cf, halfD],
    [halfW-cf, halfD, halfW, halfD-cf],
    [halfW, halfD-cf, halfW, -halfD+cb]
  ];
  walls.forEach(([x0,z0,x1,z1],face) => {
    const dx = x1-x0, dz = z1-z0, span = Math.hypot(dx,dz);
    if (span < .82) return;
    const side = face === 0 || face === 4;
    const diagonal = face === 1 || face === 3;
    const at: Surface = (u,v,t): Point => {
      const layer = t - v*lean*(diagonal ? Math.SQRT2 : 1);
      return [x+x0 + (dx*u-dz*layer)/span, top+v, z+z0 + (dz*u+dx*layer)/span];
    };
    const left = side && face === 0 ? span*.22 : .03;
    const right = side && face === 4 ? span*.78 : span-.03;
    const n = Math.max(1, Math.floor((right-left)/(style.pitch*(side ? 1.34 : 1))));
    const pitch = (right-left)/n;
    const over = style.brow*(side ? .69 : 1);
    // Broad shapes read through the first detail cut, including a projecting shade.
    distant.slab(at,left,-.39,right,-.26,.002,over,0xcbd0d4,0xf1f2f2,0x787c82);
    distant.slab(at,left,-1.53,right,-1.41,.002,.19,0xbac1c6,0xe3e3dc,0x666971);
    if (diagonal) distant.patch(at,left,-1.38,right,-.44,.036,0x565b65);
    // Deep window recesses with a narrow pale return and a warm sill.
    fine.patch(at,left,-1.42,right,-.38,.078,shade,ink);
    fine.patch(at,left,-1.48,right,-1.41,.2,style.rim);
    fine.patch(at,left,-.373,right,-.329,over+.01,edge);
    for (let i=0; i<n; i++) {
      const l = left+i*pitch, r = l+pitch;
      const a = l+.09, b = r-.09;
      fine.patch(at,l+.031,-1.375,r-.031,-.425,.093,style.frame,0xa5afb5);
      fine.patch(at,a-.022,-1.344,b+.022,-.47,.1,0x101d21);
      fine.patch(at,a,-1.292,b,-.519,.111,0x192b39,style.glass);
      const m = (b-a)*.24;
      const drift = Math.sin((i+1)*5.3+face*.9+z)*.05;
      // Sky reflection breaks at each mullion. No transparent sorting or HDRI needed.
      fine.quad(at(a,-.98+drift,.118),at(b,-.90+drift,.118),at(b,-.64,.118),at(a,-.61,.118),
                style.glass,i%3===1 ? 0x9ac2c2 : 0x87a9b9);
      if ((i+face)%3!==0) fine.quad(at(a+m*.2,-1.19,.122),at(a+m*.53,-1.19,.122),at(a+m*1.35,-.62,.122),
                at(a+m*.84,-.62,.122),0x395462,0xb0cacf);
      fine.slab(at,l+.004,-1.41,l+.075,-.39,.079,.153,style.frame,edge,shade);
      fine.ledge(at,a-.03,b+.03,-1.323,.1,.16,0xadbac0);
      for (const v of [-1.285,-.49]) fine.patch(at,l+.017,v,l+.063,v+.038,.16,0x303b40,0xb0ad9a);
      if (i%2===0) {
        for (const u of [l+.014,l+.064]) {
          fine.triangle(at(u,-.397,.12),at(u,-.397,over-.02),at(u,-.61,.12),style.frame);
        }
      }
      // Short ribs and recessed panel below the glazing, kept clear of the sill.
      if (!side && h > 2.6) {
        const bottom = Math.max(-h+.32,-2.79);
        fine.slab(at,l+.056,bottom,r-.056,bottom+.066,.01,.078,style.frame,edge,shade);
        fine.slab(at,l+.019,bottom,l+.075,-1.56,.01,.075,style.frame,edge,shade);
        if ((i+face)%3===1 && bottom < -2.24) {
          fine.patch(at,a+.074,-2.16,b-.074,-1.78,.042,shade);
          for (let row=0; row<4; row++) {
            const y = -2.106+row*.086;
            fine.quad(at(a+.086,y,.096),at(b-.086,y,.096),at(b-.086,y+.051,.048),
                      at(a+.086,y+.051,.048),style.frame,0xc2cac8);
          }
        }
      }
    }
    fine.slab(at,right-.069,-1.4,right,-.4,.081,.151,style.frame,edge,shade);
  });
  distant.flush(c.p,c.camo);
  fine.flush(c.dp,dockTrimMetal);
}
