import * as T from 'three';
import { flat, rod } from './airkit';
import { M, Part, box } from './kit';
import type { LegShape } from './airGearDetail';

type Outline = [number, number][];
const trim = () => M('typhoon:well-trim', () => new T.MeshStandardMaterial({
  vertexColors: true, roughness: .66, metalness: .24,
}));
const enamel = () => M('typhoon:gear-enamel', () => new T.MeshStandardMaterial({
  color: 0x939fa4, roughness: .58, metalness: .31,
}));

// In local artwork coordinates +x points towards the tip. The forward corner
// is clipped to follow the swept edge, including when viewed from above.
const rim: Outline = [
  [-.37,-.73], [-.26,-.84], [.25,-.84], [.37,-.72],
  [.37,.34], [.08,.82], [-.23,.82], [-.37,.69],
];

function lining(frame: T.Group, side: number) {
  const p = new Part();
  const outline: Outline = rim.map(([x,z]) => [x*side,z]);
  // Shallow relief under the intact skin. Dark backing remains visible in
  // the seam when both painted leaves have shut.
  p.add(trim(), flat(outline,.09).translate(0,.045,0), 0x27323e);
  p.add(trim(), flat(outline,.006).scale(.89,1,.95).translate(0,-.003,0), 0x384854);
  for (let i=0; i<outline.length; i++) {
    const [x,z] = outline[i], [u,v] = outline[(i+1)%outline.length];
    p.add(trim(), rod(new T.Vector3(x,0,z),new T.Vector3(u,0,v),.012,6), 0x78848a);
  }
  for (const z of [-.67,-.52,.24,.42]) {
    p.add(trim(),box(.55,.015,.026).translate(0,-.011,z),0x647683);
  }
  for (const s of [-1,1]) {
    p.add(trim(),box(.024,.015,1.02).translate(s*.254,-.012,-.13),0x879299);
    for (const z of [-.6,.23]) {
      p.add(trim(),box(.07,.035,.12).translate(s*.344,-.01,z),0x586570);
      p.add(trim(),box(.024,.01,.067).translate(s*.344,-.029,z),0xc39b62);
    }
  }
  // Shadow pads at the existing pivot and the previously exposed brace tip.
  p.add(trim(),new T.CylinderGeometry(.159,.152,.026,16).translate(0,-.012,0),0x202832);
  p.add(trim(),new T.CylinderGeometry(.131,.124,.029,16).translate(0,-.016,0),0x6d7d84);
  p.add(trim(),box(.13,.02,.154).translate(0,-.01,.714),0x667681);
  p.build(frame);
}

function leaf(frame: T.Group, side: number, outer: boolean, paint: T.Material) {
  const sign = outer ? side : -side;
  const hinge = new T.Group();
  hinge.position.set(sign*.35,-.031,0);
  // The inner cover tucks away before the stock leg swings across its edge.
  // Both channels already follow the display's door fraction in animateAir.
  hinge.userData = {role:outer ? 'wellLeaf' : 'wellCover', side:sign};
  frame.add(hinge);

  // Work from the hinge towards the common seam. Use the existing paint slot
  // on the outside so livery changes also reach the closed doors.
  const nose = outer ? .338 : .68;
  const shoulder = outer ? .28 : .13;
  const points: Outline = [[0,-.71],[.105,-.821],[.343,-.821],[.343,.799],[shoulder,.799],[0,nose]];
  const shape: Outline = points.map(([x,z]) => [-sign*x,z]);
  const panel = new Part();
  panel.add(paint,flat(shape,.019),0xf3f5f6);
  panel.add(trim(),flat(shape,.008).scale(.91,1,.95).translate(-sign*.015,.013,0),0x485966);
  // Recessed fields with a narrow reveal replace the bright rectangular grid.
  for (const [z,length] of [[-.53,.31],[-.14,.37],[.24,.29]]) {
    const pocket: Outline = [[0,-.5],[.76,-.5],[1,-.34],[1,.5],[.2,.5],[0,.35]];
    const inset: Outline = pocket.map(([x,t]) => [-sign*(.074+x*.196), z+t*length]);
    panel.add(trim(),flat(inset,.004).translate(0,.018,0),0x2b3944);
    panel.add(trim(),box(.178,.007,.017).translate(-sign*.172,.02,z-length*.5-.018),0x889397);
  }
  panel.add(trim(),box(.018,.008,1.15).translate(-sign*.045,.02,-.154),0x75858c);
  panel.add(trim(),box(.021,.008,1.38).translate(-sign*.301,.02,-.006),0x75858c);
  for (const z of [-.631,.17,.56]) {
    panel.add(trim(),box(.032,.005,.044).translate(-sign*.297,.026,z),0xb4b8b4);
  }
  panel.build(hinge);
}

/** Typhoon near detail only. The stock leg, shortened brace and far proxy
 * keep their existing pivots, visibility and animation. */
export function typhoonMainWell(gear: T.Group, leg: T.Group, paint: T.Material,
  original: T.Material, shape: LegShape, wheelX: number) {
  const frame = new T.Group();
  frame.name = 'typhoon-main-well';
  frame.position.copy(leg.position);
  frame.position.y -= .069;
  frame.rotation.x = -.028;
  gear.add(frame);
  lining(frame,shape.side);
  leaf(frame,shape.side,true,paint);
  leaf(frame,shape.side,false,paint);

  // Replace only this leg's material reference. The shared gear swatch is
  // also used on other aircraft and on the nose wheel.
  for (const child of leg.children) {
    if (child instanceof T.Mesh && child.material === original) child.material = enamel();
  }
  const wheel = new Part();
  // Bridge the small gaps where the tyre and hub use different segment counts.
  const seat = new T.LatheGeometry([
    new T.Vector2(.201,-.077), new T.Vector2(.244,-.092),
    new T.Vector2(.244,.092), new T.Vector2(.201,.077),
  ],24).rotateZ(Math.PI/2);
  wheel.add(trim(),seat.translate(wheelX,shape.axle,0),0x4d595d);
  const bands = [[.205,.081,0x414b50],[.182,.082,0x828e91],[.083,.103,0x556169]];
  for (const [radius,depth,tint] of bands) {
    const ring = new T.TorusGeometry(radius,.012,5,24).rotateY(Math.PI/2);
    wheel.add(trim(),ring.translate(wheelX+shape.side*depth,shape.axle,0),tint);
  }
  wheel.build(leg);
}
