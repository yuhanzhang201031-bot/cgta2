import type { Object3D } from 'three';

/** Art-only prototype; never inferred from HP, module status, load or motion. */
export type WingArtSide = 'left' | 'right';
export type DetachedWingArt = 'none' | WingArtSide | 'both';
// Model nose is +Z, so +X is the aircraft's left (port).
export const wingArtSide = (sign: number): WingArtSide => sign > 0 ? 'left' : 'right';
export const wingArtGroup = (side: WingArtSide) => 'study-wing-art:' + side;

export function showDetachedWingFixture(model: Object3D, cue?: DetachedWingArt) {
  model.traverse(o => {
    const left = o.name === wingArtGroup('left'), right = o.name === wingArtGroup('right');
    if (left || right) o.visible = cue !== 'both' && !(left && cue === 'left') && !(right && cue === 'right');
  });
}
