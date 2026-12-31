// Ship navigation lights on a ship whose bridge node is an empty marker (as every ship model builds it): no glow may
// get a NaN position. usage: npx tsx dev/navlightcheck.ts
import * as THREE from 'three';
import { shipNavLights } from '../src/client/render/glow';
const root = new THREE.Group();
const hull = new THREE.Mesh(new THREE.BoxGeometry(12, 4, 120), new THREE.MeshBasicMaterial()); hull.position.y = 2; root.add(hull);
const house = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 14), new THREE.MeshBasicMaterial()); house.position.set(0, 8, 20); root.add(house);
const bridge = new THREE.Object3D(); bridge.position.set(0, 11, 24); bridge.userData.role = 'bridge'; root.add(bridge);
root.updateMatrixWorld(true);
const out = shipNavLights(root);
const bad = out.filter((g) => !Number.isFinite(g.x + g.y + g.z));
console.log(`${out.length} glows, ${bad.length} with NaN positions`);
const pts = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out.flatMap((g) => [g.x, g.y, g.z]), 3));
pts.computeBoundingSphere();
console.log('bounding radius', pts.boundingSphere!.radius);
if (bad.length || !Number.isFinite(pts.boundingSphere!.radius)) { console.log('FAIL'); process.exit(1); } else console.log('PASS');
