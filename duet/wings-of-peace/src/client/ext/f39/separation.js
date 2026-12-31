/* F39 standalone art cue. No scene graph traversal or inferred attachment points.
 * Each matrix is row-major 3 x 4, relative to this display sample's common origin.
 * The two wing keys follow the v0 study convention (+Z forward, +X left).
 * Supply only explicit art selections. Time is a normalized preview scrub position.
 */
const F39Art = (() => {
  'use strict';
  const keys = Object.freeze(['left', 'right', 'tail']);
  const tags = Object.freeze({left: 'study-wing-art:left', right: 'study-wing-art:right', tail: 'f39:tail'});
  const clamp = v => Math.max(0, Math.min(1, v));
  function curve(t, start, end) {
    const x = clamp((t - start) / (end - start));
    return x * x * (3 - 2 * x);
  }
  const neutral = Object.freeze([1,0,0,0, 0,1,0,0, 0,0,1,0]);
  function card(pivot, offset, turn) {
    const [a,b,c] = turn, ca = Math.cos(a), sa = Math.sin(a),
      cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
    const m = [
      cb*cc, sa*sb*cc-ca*sc, ca*sb*cc+sa*sc, 0,
      cb*sc, sa*sb*sc+ca*cc, ca*sb*sc-sa*cc, 0,
      -sb,   sa*cb,          ca*cb,          0
    ];
    for (let i = 0; i < 3; i++) {
      const j = i*4;
      m[j+3] = pivot[i]+offset[i] - (m[j]*pivot[0]+m[j+1]*pivot[1]+m[j+2]*pivot[2]);
    }
    return m;
  }
  const stationary = Object.freeze({matrix: neutral, opacity: 1, rim: 0, visible: true});
  const off = Object.freeze({matrix: neutral, opacity: 0, rim: 0, visible: false});
  function frame(selected, progress) {
    if (!Number.isFinite(progress)) throw new TypeError('Expected a finite preview position');
    const t = clamp(progress);
    const parts = {base: stationary};
    for (const k of keys) {
      if (!selected?.[k] || t === 0) {
        parts[k] = stationary;
        parts[k + 'Edge'] = off;
        continue;
      }
      // A short color reveal, a held display pose, then a soft exit.
      const open = curve(t, .04, .57), exit = curve(t, .65, .99);
      const delta = open + .45*exit;
      const rim = curve(t, .02, .24);
      const alpha = 1 - curve(t, .68, .97);
      
      const matrix = k === 'tail'
        ? card([0,.65,-3.1], [.08*delta,.13*delta,-1.44*delta], [-.12*delta,.19*delta,.16*delta])
        : card([3.62,.69,1.96], [1.38*delta,-.39*delta,.08*delta], [.35*delta,.10*delta,-.27*delta]);
      if (k === 'right') {
        // Mirror the animation across the sample, preserving the original winding.
        for (const i of [1,2,3,4,8]) matrix[i] = -matrix[i];
      }
      parts[k] = {matrix, opacity: alpha, rim, visible: alpha > 0};
      parts[k + 'Edge'] = {matrix: neutral, opacity: rim, rim, visible: rim > 0};
    }
    return parts;
  }
  return Object.freeze({keys, tags, frame});
})();
