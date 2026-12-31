// 钢铁前线 · 机体蒙皮细节着色器片段（铆钉、口盖、面板接缝）
// Steel Horizon — procedural airframe skin detail, GLSL shared by the three.js
// material patch (airframeDetail.js) and the offline preview tool. Written in
// the common subset of GLSL ES 3.00 and GLSL 3.30 so the same text runs in
// both. No textures: everything comes from the per-vertex skin coordinates
// (aSkin) and a few uniforms per aircraft type.
//
// aSkin = (x, y, part, w)
//   part 1 fuselage, 5 intake/pod tube: x = metres from nose, y = arc metres
//          from the top centre line (+ right), w = local half perimeter (m)
//   part 2 wing upper, 3 wing lower, 4 fin: x = chord fraction from leading
//          edge, y = span metres from root, w = local chord (m)
//   part 0: no detail
//
// Detail fades with the screen footprint (metres per pixel), so it costs
// nothing visible at a distance and never shimmers: each line or rivet is
// widened to at least about one pixel and its depth reduced by the same
// ratio, which keeps its average darkness constant.

export const DETAIL_GLSL = /* glsl */ `
uniform vec4 uAD0;      // frame pitch (m), stringer pitch (m), seed, strength
uniform vec4 uAD1;      // rib pitch (m), rivet pitch (m), rivet head radius (m), seam half width (m)
uniform vec4 uAD2;      // hatch chance: fuselage, wing upper, wing lower; grime 0..1
uniform vec4 uADSeam[3];// up to 12 main fuselage joints, metres from nose (<= 0 unused); [0].x = radome joint

struct ADOut {
  float hg; vec2 gg;    // grooves (<= 0) and their gradient (per metre in skin uv)
  float hr; vec2 gr;    // rivet / fastener heads (>= 0) and gradient
  float ao;             // dirt in recesses 0..1
  float tone;           // per-panel paint tone multiplier
  float rivet;          // rivet head mask (slightly shinier)
  float w;              // overall detail weight after distance fade
};

float adHash(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

// recessed line; d = signed distance (m) from its centre, dir = d's gradient in uv
void adGroove(inout ADOut o, float d, vec2 dir, float halfW, float depth, float fw) {
  float hw = max(halfW, fw * 0.75);
  float k = halfW / hw;
  float a = depth * k;
  float ad = abs(d);
  if (ad < hw) {
    float h = -a * (1.0 - (ad * ad) / (hw * hw));
    if (h < o.hg) { o.hg = h; o.gg = dir * (2.0 * a * d / (hw * hw)); }
  }
  // narrow dirt line in the groove; widened lines (far away) get lighter
  float halo = hw * 1.6 + 0.0015;
  o.ao = max(o.ao, (1.0 - smoothstep(0.0, halo, ad)) * (0.12 + 0.88 * k) * 0.5);
}

// one row of round heads along a line; da = signed distance from the row line,
// b = coordinate along it; dirA / dirB = uv directions of da and b
void adRow(inout ADOut o, float da, float b, vec2 dirA, vec2 dirB, float pitch, float rr, float fw, float vis) {
  if (vis <= 0.0 || abs(da) > rr * 2.0 + fw) return;
  float cb = (fract(b / pitch) - 0.5) * pitch;
  vec2 q = vec2(da, cb);
  float r = length(q);
  float re = max(rr, fw * 0.7);
  float k = (rr / re) * (rr / re) * vis;
  float amp = rr * 0.3 * k;
  if (r < re) {
    float x2 = (r * r) / (re * re);
    float h = amp * (1.0 - x2);
    if (h > o.hr) { o.hr = h; o.gr = -(2.0 * amp / (re * re)) * (q.x * dirA + q.y * dirB); }
    o.rivet = max(o.rivet, (1.0 - x2) * k);
  }
  // thin dark ring where the head meets the skin
  o.ao = max(o.ao, (smoothstep(re * 1.25, re * 1.0, r) - smoothstep(re * 1.0, re * 0.8, r)) * 0.3 * k);
}

// rounded rectangle access panel with a ring of fasteners; p relative to its centre
// fl flips p's axes back into skin uv (p.y may be measured on |v|)
void adHatch(inout ADOut o, vec2 p, vec2 hb, float cr, float sw, float rr, float fw, float vis, vec2 fl) {
  vec2 q = abs(p) - hb + cr;
  vec2 qm = max(q, 0.0);
  float d = length(qm) + min(max(q.x, q.y), 0.0) - cr;
  vec2 sg = vec2(p.x < 0.0 ? -1.0 : 1.0, p.y < 0.0 ? -1.0 : 1.0);
  vec2 dir = (qm.x > 0.0 || qm.y > 0.0) ? normalize(qm + 1e-6) * sg : (q.x > q.y ? vec2(sg.x, 0.0) : vec2(0.0, sg.y));
  dir *= fl;
  adGroove(o, d, dir, sw * 0.85, sw * 0.12, fw);
  bool corner = abs(p.x) > hb.x - cr - 0.02 && abs(p.y) > hb.y - cr - 0.02;
  if (d > -0.06 && d < 0.0 && !corner) {
    float inset = 0.022;
    bool alongY = (abs(p.x) - hb.x) > (abs(p.y) - hb.y);
    float b = alongY ? p.y : p.x;
    vec2 dirB = (alongY ? vec2(0.0, 1.0) : vec2(1.0, 0.0)) * fl;
    adRow(o, d + inset, b + 0.5 * 0.05, dir, dirB, 0.05, rr * 1.35, fw, vis);
  }
  o.tone *= 1.0 + 0.04 * step(d, 0.0) * uAD2.w;
}

// fuselage, intakes and pods
void adBody(inout ADOut o, vec4 sk, float fw, float vr, float tube) {
  float u = sk.x, v = sk.y, P = max(sk.w, 0.05);
  float fp = uAD0.x, sp = uAD0.y, seed = uAD0.z;
  float rp = uAD1.y, rr = uAD1.z, sw = uAD1.w, depth = sw * 0.14;
  float av = abs(v), sv = v < 0.0 ? -1.0 : 1.0;
  vec2 dU = vec2(1.0, 0.0), dV = vec2(0.0, sv);

  // main joints (radome, section breaks) always show as seams
  float dm = 1e3;
  for (int i = 0; i < 3; i++) {
    vec4 m = uADSeam[i];
    if (m.x > 0.0 && abs(u - m.x) < abs(dm)) dm = u - m.x;
    if (m.y > 0.0 && abs(u - m.y) < abs(dm)) dm = u - m.y;
    if (m.z > 0.0 && abs(u - m.z) < abs(dm)) dm = u - m.z;
    if (m.w > 0.0 && abs(u - m.w) < abs(dm)) dm = u - m.w;
  }
  if (tube < 0.5) adGroove(o, dm, dU, sw, depth * 1.2, fw);
  float radome = uADSeam[0].x;
  if (tube < 0.5 && u < radome) return;            // smooth radome / nose cone

  // frames: rivet row on each, about a third are skin joints
  float fid = floor(u / fp + 0.5);
  float du = u - fid * fp;
  bool fseam = adHash(vec2(fid, seed + tube * 7.0)) < 0.36;
  if (fseam) {
    adGroove(o, du, dU, sw, depth, fw);
    float off = sw * 2.0 + rr * 2.4;
    adRow(o, du - off, v, dU, dV * sv, rp, rr, fw, vr);
    adRow(o, du + off, v, dU, dV * sv, rp, rr, fw, vr);
  } else {
    adRow(o, du, v, dU, dV * sv, rp, rr, fw, vr);
  }

  // long seams at fixed fractions of the half perimeter (spine, upper side,
  // waterline, lower side), rivets along every other stringer
  float f = av / P;
  float bl = 0.0, bh = 1.0, best = 1e3;
  float bands[4];
  bands[0] = 0.09; bands[1] = 0.34; bands[2] = 0.58; bands[3] = 0.84;
  for (int i = 0; i < 4; i++) {
    float bp = bands[i];
    float dd = (f - bp) * P;
    if (abs(dd) < abs(best)) best = dd;
    if (bp <= f) bl = max(bl, bp);
    if (bp > f) bh = min(bh, bp);
  }
  adGroove(o, best, dV, sw, depth, fw);
  adRow(o, best - (sw * 2.0 + rr * 2.4), u, dV, dU, rp, rr, fw, vr);
  adRow(o, best + (sw * 2.0 + rr * 2.4), u, dV, dU, rp, rr, fw, vr);
  float sid = floor(av / (sp * 2.0) + 0.5);
  float ds = av - sid * sp * 2.0;
  if (abs(best) > sp * 0.6) adRow(o, ds, u, dV, dU, rp * 1.25, rr * 0.85, fw, vr * 0.8);

  // panel cell = frame bay x band; some get an access panel
  float cell = floor(u / fp);
  float band = floor(bl * 10.0 + 0.5);
  float hsh = adHash(vec2(cell * 1.37 + band * 17.1, seed * 3.1 + tube));
  o.tone *= 1.0 + (adHash(vec2(cell + 0.5 * band, band + seed)) - 0.5) * 0.06 * uAD2.w;
  float bandH = (bh - bl) * P;
  if (hsh < uAD2.x && bandH > 0.16 && fp > 0.25) {
    float j = adHash(vec2(cell, band + 9.0));
    vec2 c = vec2((cell + 0.5) * fp, ((bl + bh) * 0.5) * P);
    vec2 hb = vec2(fp * (0.28 + 0.12 * j), min(bandH * (0.26 + 0.14 * fract(j * 7.3)), 0.45));
    vec2 p = vec2(u - c.x, av - c.y);
    adHatch(o, p, hb, min(hb.x, hb.y) * 0.3, sw, rr, fw, vr, vec2(1.0, sv));
  } else if (hsh > 0.93 && bandH > 0.12) {
    // small round filler / servicing cap
    vec2 c = vec2((cell + 0.5) * fp, ((bl + bh) * 0.5) * P);
    vec2 p = vec2(u - c.x, av - c.y);
    float rad = 0.055;
    float d = length(p) - rad;
    vec2 nr = normalize(p + 1e-6);
    adGroove(o, d, nr * vec2(1.0, sv), sw * 0.8, depth, fw);
    float ang = atan(p.y, p.x);
    adRow(o, d + 0.016, ang * (rad - 0.016), nr * vec2(1.0, sv), vec2(-nr.y, nr.x) * vec2(1.0, sv), 0.04, rr, fw, vr);
  }
}

// wings, tailplanes, canards, fins
void adSurface(inout ADOut o, vec4 sk, float fw, float vr, float part) {
  float cf = sk.x, w = max(sk.w, 0.05), v = sk.y, u = cf * w;
  float seed = uAD0.z, rib = uAD1.x, rp = uAD1.y, rr = uAD1.z, sw = uAD1.w, depth = sw * 0.14;
  vec2 dU = vec2(1.0, 0.0), dV = vec2(0.0, 1.0);
  float lower = part > 2.5 && part < 3.5 ? 1.0 : 0.0;

  // leading-edge skin joint and the joint aft of the rear spar
  adGroove(o, (cf - 0.10) * w, dU, sw, depth, fw);
  adGroove(o, (cf - 0.72) * w, dU, sw, depth, fw);
  // spars: double fastener rows
  for (int i = 0; i < 2; i++) {
    float c = i == 0 ? 0.16 : 0.66;
    float d = (cf - c) * w;
    adRow(o, d - 0.012, v, dU, dV, rp * 1.3, rr * 1.15, fw, vr);
    adRow(o, d + 0.012, v, dU, dV, rp * 1.3, rr * 1.15, fw, vr);
  }
  // ribs: rivet rows; about one in three is a skin joint
  float rid = floor(v / rib + 0.5);
  float dr = v - rid * rib;
  bool rseam = adHash(vec2(rid, seed + part * 5.0)) < 0.33;
  if (rseam) adGroove(o, dr, dV, sw, depth, fw);
  adRow(o, dr, u, dV, dU, rp, rr, fw, vr);

  float cell = floor(v / rib);
  o.tone *= 1.0 + (adHash(vec2(cell, part + seed)) - 0.5) * 0.05 * uAD2.w;
  // access panels between the spars
  float chance = lower > 0.5 ? uAD2.z : uAD2.y;
  float hsh = adHash(vec2(cell * 2.13 + part, seed + 41.0));
  float span = (0.66 - 0.16) * w;
  if (hsh < chance && span > 0.3 && rib > 0.2) {
    float j = adHash(vec2(cell, part + 3.0));
    vec2 c = vec2((0.41 + 0.08 * (j - 0.5)) * w, (cell + 0.5) * rib);
    vec2 hb = vec2(min(span * (0.22 + 0.12 * j), 0.5), rib * (0.3 + 0.1 * fract(j * 5.1)));
    adHatch(o, vec2(u, v) - c, hb, min(hb.x, hb.y) * 0.3, sw, rr, fw, vr, vec2(1.0));
  }
}

ADOut adEval(vec4 sk, vec2 uvm) {
  ADOut o;
  o.hg = 0.0; o.gg = vec2(0.0); o.hr = 0.0; o.gr = vec2(0.0);
  o.ao = 0.0; o.tone = 1.0; o.rivet = 0.0; o.w = 0.0;
  float part = floor(sk.z + 0.5);
  if (part < 0.5 || uAD0.w <= 0.0) return o;
  vec2 fwv = fwidth(uvm);
  float fw = max(fwv.x, fwv.y);
  // whole detail fades out beyond about 6 cm per pixel; rivets beyond ~1.6 cm
  o.w = 1.0 - smoothstep(0.03, 0.07, fw);
  if (o.w <= 0.0) return o;
  float vr = 1.0 - smoothstep(uAD1.z * 1.6, uAD1.z * 3.6, fw);
  if (part < 1.5) adBody(o, sk, fw, vr, 0.0);
  else if (part > 4.5) adBody(o, sk, fw, vr, 1.0);
  else adSurface(o, sk, fw, vr, part);
  float s = uAD0.w * o.w;
  o.hg *= s; o.gg *= s; o.hr *= s; o.gr *= s;
  o.ao *= s * (0.55 + 0.45 * uAD2.w);
  o.rivet *= s;
  o.tone = mix(1.0, o.tone, o.w);
  return o;
}

// skin uv in metres (what the gradients are measured against)
vec2 adUv(vec4 sk) {
  float part = floor(sk.z + 0.5);
  return (part > 1.5 && part < 4.5) ? vec2(sk.x * sk.w, sk.y) : sk.xy;
}

// bump the shading normal with the analytic height gradient (surface gradient
// method); pos and N in the same space (view space in three.js)
vec3 adPerturb(vec3 pos, vec3 N, vec2 uvm, vec2 g, float k) {
  vec3 q0 = dFdx(pos), q1 = dFdy(pos);
  vec2 st0 = dFdx(uvm), st1 = dFdy(uvm);
  vec3 r1 = cross(q1, N), r2 = cross(N, q0);
  float D = dot(q0, r1);
  if (abs(D) < 1e-12) return N;
  vec3 gu = (r1 * st0.x + r2 * st1.x) / D;
  vec3 gv = (r1 * st0.y + r2 * st1.y) / D;
  vec3 sg = g.x * gu + g.y * gv;
  return normalize(N - k * sg);
}
`;

// three.js material patch strings (MeshStandardMaterial / MeshPhysicalMaterial)
export const VERT_PARS = /* glsl */ `
attribute vec4 aSkin;
varying vec4 vAdSkin;
`;
export const FRAG_COLOR = /* glsl */ `
ADOut ad = adEval(vAdSkin, adUv(vAdSkin));
`;
export const FRAG_AFTER_COLOR = /* glsl */ `
diffuseColor.rgb *= ad.tone * (1.0 - ad.ao);
`;
export const FRAG_AFTER_ROUGH = /* glsl */ `
roughnessFactor = clamp(roughnessFactor * (1.0 + 0.25 * ad.ao) - 0.22 * ad.rivet, 0.04, 1.0);
`;
export const FRAG_AFTER_NORMAL = /* glsl */ `
if (ad.w > 0.0) normal = adPerturb(-vViewPosition, normal, adUv(vAdSkin), ad.gg + ad.gr, 1.0);
`;
