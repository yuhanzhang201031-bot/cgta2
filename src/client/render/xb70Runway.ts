import { Box3, type Camera, type Group, type Mesh } from 'three';

const bounds = new Box3();
const epsilon = 1e-5;

// V175M15 builds the near rig from single-material, rigid mesh slots.
// Empty slots have no box until rigJets.ts has copied their final geometry.
function lowestVisibleY(root: Group, camera: Camera, runwayY: number): number {
  const near = root.getObjectByName('near');
  if (!root.visible || !near?.visible) return runwayY;

  near.updateWorldMatrix(true, true);
  let bottom = runwayY;
  near.traverseVisible(node => {
    const mesh = node as Mesh;
    if (!mesh.isMesh || !camera.layers.test(mesh.layers)) return;
    const material = mesh.material;
    if (Array.isArray(material) ? material.every(m => !m.visible) : !material.visible) return;

    const box = mesh.geometry.boundingBox;
    if (!box || bounds.copy(box).applyMatrix4(mesh.matrixWorld).min.y >= bottom - epsilon) return;

    // A rotated box can put an empty corner below the strip. Only actual
    // vertices of candidate meshes can move the draw, including nested wheels.
    const pos = mesh.geometry.getAttribute('position');
    const m = mesh.matrixWorld.elements;
    for (let i = 0; i < pos.count; i++) {
      const y = m[1] * pos.getX(i) + m[5] * pos.getY(i) + m[9] * pos.getZ(i) + m[13];
      if (y < bottom) bottom = y;
    }
  });
  return bottom;
}

/** The practice root is a direct child of the untransformed scene.
 * Keep the camera, animation and next frame on the original transform. */
export function drawXb70OnRunway(root: Group, camera: Camera, runwayY: number, draw: () => void): void {
  const lift = runwayY - lowestVisibleY(root, camera, runwayY);
  if (lift <= epsilon) return draw();

  const baseY = root.position.y;
  root.position.y = baseY + lift;
  try {
    draw();
  } finally {
    root.position.y = baseY;
    root.updateMatrixWorld(true);
  }
}
