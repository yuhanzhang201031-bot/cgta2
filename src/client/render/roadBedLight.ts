import type {BufferAttribute} from 'three';
import {CELL, GRID, HALF} from '../../shared/world';

const W = GRID + 1;
type Normal = [number, number, number];

/**
 * Continuous lighting for draped asphalt. Folding the road onto the real
 * ground introduces duplicate cut vertices, so mesh-local averaging alone
 * can light two coincident vertices differently. Reuse the ground's
 * smoothly interpolated slope field; there is no shader or mesh change.
 * Cache just the heightfield corners sampled during this road build.
 */
export class RoadBedLight {
  private corners = new Map<number, Normal>();

  constructor(private readonly heights: Float32Array) {}

  private corner(x: number, z: number): Normal {
    const k = z * W + x;
    const hit = this.corners.get(k);
    if (hit) return hit;
    const h = this.heights;
    // Same central differences as the terrain's vertex lighting.
    const nx = h[z*W+Math.max(0,x-1)]-h[z*W+Math.min(GRID,x+1)];
    const ny = 2*CELL;
    const nz = h[Math.max(0,z-1)*W+x]-h[Math.min(GRID,z+1)*W+x];
    const l = 1/Math.hypot(nx,ny,nz);
    const result:Normal = [nx*l,ny*l,nz*l];
    this.corners.set(k,result);
    return result;
  }

  paint(positions: BufferAttribute, normals: BufferAttribute, drape: readonly number[]) {
    for(let i=0;i<drape.length;i++){
      if(!drape[i])continue; // not for bridge decks or tunnel floors
      const gx = Math.max(0, Math.min(GRID, (positions.getX(i)+HALF)/CELL));
      const gz = Math.max(0, Math.min(GRID, (positions.getZ(i)+HALF)/CELL));
      const x = Math.min(GRID-1,Math.floor(gx)), z = Math.min(GRID-1,Math.floor(gz));
      const u = gx-x, v = gz-z;
      const a = this.corner(x,z), d = this.corner(x+1,z+1);
      const b = u>v?this.corner(x+1,z):this.corner(x,z+1);
      const wa = 1-Math.max(u,v), wb = Math.abs(u-v), wd = Math.min(u,v);
      const nx = wa*a[0]+wb*b[0]+wd*d[0], ny = wa*a[1]+wb*b[1]+wd*d[1], nz = wa*a[2]+wb*b[2]+wd*d[2];
      const l = 1/Math.hypot(nx,ny,nz);
      normals.setXYZ(i,nx*l,ny*l,nz*l);
    }
  }
}
