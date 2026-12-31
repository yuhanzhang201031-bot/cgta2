import { dockTrimMetal, clearTrim } from '../../render/boatyard';
import { palette, Relief, type Exterior, type Surface, type Point, type Finish } from './surface';

const tau = Math.PI*2, shadow = 0x364047, silver = 0xc2c6be;

// Raised circular rim, deep dark gasket, glass and a crescent drip hood. Each
// vertex uses the art loft, including on the curved shoulders near the stem.
function port(g: Relief, wall: Surface, a: number, b: number, style: Finish) {
  const point = (i: number, radius: number, out: number) =>
    wall(a+Math.cos(i*tau/12)*radius,b+Math.sin(i*tau/12)*radius,out);
  for (let i=0; i<12; i++) {
    const band = (r: number, x: number, s: number, y: number, k: number) =>
      g.quad(point(i,r,x),point(i+1,r,x),point(i+1,s,y),point(i,s,y),k);
    band(.326,.012,.268,.102, i<6 ? 0x838f91 : shadow);
    band(.268,.102,.207,.117, i<6 ? silver : style.rim);
    band(.207,.117,.182,.065, 0x212527);
    g.triangle(point(i,.182,.065),point(i+1,.182,.065),wall(a,b,.065),i<6?style.glass:0x172b36,0x233c46);
    if (i<6) band(.342,.026,.327,.182,style.frame);
    if (i%2===1) {
      const u=a+.242*Math.cos(i*tau/12), v=b+.242*Math.sin(i*tau/12);
      g.quad(wall(u-.016,v,.124),wall(u,v-.016,.124),wall(u+.016,v,.124),wall(u,v+.016,.124),
             0x27373d,0xe8e7d4);
    }
  }
  g.quad(wall(a-.112,b+.067,.077),wall(a+.038,b+.067,.077),
         wall(a+.073,b+.118,.077),wall(a-.075,b+.118,.077),0xb5dbe1);
}

// A little coil of rope on the margin plank. Small changes of shade suggest plaited fibres.
function rope(g: Relief, deck: Surface, u: number, v: number) {
  const n = 82;
  const turn = (i: number, off: number, t: number) => {
    const a = i/n*tau*3.4, r = .105 + .333*i/n + off;
    return deck(u+Math.sin(a)*r,v+Math.cos(a)*r,t);
  };
  for (let i=0; i<n; i++) {
    g.quad(turn(i,-.049,.018),turn(i+1,-.049,.018),turn(i+1,0,.081),turn(i,0,.081),0x69472f,i%2?0xccb081:0xbca171);
    g.quad(turn(i,0,.081),turn(i+1,0,.081),turn(i+1,.047,.021),turn(i,.047,.021),i%2?0xcab17e:0xdcc392,0x826449);
  }
}

// Paired low deck posts on a shared raised shoe.
function bitt(g: Relief, deck: Surface, u: number) {
  g.slab(deck,u-.84,.66,u+.84,1.35,.012,.093,0x46515a,0xa1adae,shadow);
  for (const du of [-.74,-.1,.1,.74]) for (const v of [.755,1.25]) {
    const p = u+du;
    g.slab(deck,p-.034,v-.034,p+.034,v+.034,.092,.126,0xa2a7a3,0x898d85,0x24292b);
  }
  for (const center of [u-.445,u+.445]) {
    const at = (i: number, r: number, y: number) => deck(center+Math.cos(i*tau/10)*r,1+Math.sin(i*tau/10)*r,y);
    for (let i=0; i<10; i++) {
      const band = (r: number, b: number, s: number, t: number, k: number) =>
        g.quad(at(i,r,b),at(i+1,r,b),at(i+1,s,t),at(i,s,t),k);
      band(.236,.088,.176,.169,0x7c8486);
      band(.176,.169,.176,.415,0x2f393c);
      band(.176,.415,.176,.455,0xa59b7e);
      band(.176,.455,.176,.51,0x434e50);
      band(.176,.51,.24,.546,0x282e32);
      band(.24,.546,.24,.615,0xabaeaa);
      band(.24,.615,.207,.642,0x7b8388);
      band(.207,.642,.183,.642,0x39424a);
      g.triangle(at(i,.183,.642),at(i+1,.183,.642),deck(center,1,.642),0x606a72);
    }
  }
}

export function finishHull(c: Exterior) {
  const style = palette(c);
  if (!style) return;
  const { L, hb, dy } = c;
  const fine = new Relief(), seams = new Relief(), broad = new Relief();
  for (const sign of [-1,1]) {
    // u is local to each side. Signed traversal gives the same outward winding.
    const wall: Surface = (u,v,t): Point => {
      const z = -sign*u, y = dy(z)+v;
      return [sign*(hb(z,y)+t),y,z];
    };
    const deck: Surface = (u,v,t): Point => {
      const z = -sign*u, y = dy(z);
      return [sign*(hb(z,y)-v),y+t,z];
    };
    const ports = style.banks.flatMap(bank => [-2,-1,0,1,2].map(k=>bank*L+k*(style.pitch+.68)))
      .filter(z => clearTrim(c.def.id,L,z,.47) && dy(z)>6.35 && Math.abs(z/L-.392)>=.012 &&
        Math.abs(dy(z-.4)-dy(z+.4))<=.16 && hb(z,dy(z)-3.12)>=2);
    const clearPort = (z: number) => ports.every(p=>Math.abs(p-z)>.54);
    // Edge work only rides the matching, high-resolution hull loft. Reusing
    // these strips on a reduced loft can make them appear to float near the bow.
    const divisions = 88;
    const span = (i: number) => L*(-.438 + .887*i/divisions);
    for (let i=0; i<divisions; i++) {
      const za = span(i), zb = span(i+1);
      const [a,b] = sign<0 ? [za,zb] : [-zb,-za];
      if (Math.min(hb(za,dy(za)),hb(zb,dy(zb))) < 1.95 || Math.abs(dy(za)-dy(zb))>.63) continue;
      broad.patch(deck,a,.04,b,.53,.036,0x929ba0);
      broad.patch(deck,a,.53,b,.61,.031,0x5b6367);
      broad.patch(wall,a,-.19,b,-.033,.044,0xb9bfc1,0xf1f1ed);
      fine.patch(deck,a,.37,b,.413,.046,silver);
      fine.patch(deck,a,.56,b,.62,.065,0x6b563f,style.rim);
      if (!clearTrim(c.def.id,L,(za+zb)/2,(zb-za)/2)) continue;
      if (i%3===1) {
        const p = (a+b)*.5;
        fine.slab(deck,p-.45,.12,p+.45,.49,.035,.068,0x283035,silver,shadow);
        for (let j=-3; j<=3; j++) {
          const u = p+j*.116;
          fine.patch(deck,u-.018,.144,u+.018,.46,.079,0x8b9597);
        }
      }
      // Slightly different vertical runout on each course of paint.
      const z = (za+zb)*.5, h = dy(z);
      if (h<4.1) continue;
      const bottom = Math.max(2.73-h,-.79*h);
      const fade = ((i*43+style.rivets*3)%11)/11;
      if (bottom< -3.3) {
        seams.patch(wall,a,bottom,b,bottom+.056,.032,0xa8aaa9);
        if (i%4===1 && clearPort(z)) {
          const u = (a+b)*.5;
          const drip = -1.42 - fade*1.95;
          seams.quad(wall(u-.016,drip,.024),wall(u+.014,drip,.024),wall(u+.088,-.45,.024),
                     wall(u-.074,-.45,.024),0xf8f7f6,0xb99d87);
          seams.patch(wall,u+.108,drip+.47,u+.139,-.52,.024,0xf7f5f4,0xceb6a3);
        }
        if (i%5===2) {
          const u = a+.19;
          seams.patch(wall,u,bottom+.08,u+.27+fade*.16,bottom+.28,.032,0x9e9690,0xd2ccc4);
        }
      }
    }

    for (let j=0; j<style.rivets; j++) {
      let z = (-.41+.827*(j+.5)/style.rivets)*L;
      if (!clearPort(z)) z += .96;
      if (!clearPort(z)) continue;
      if (!clearTrim(c.def.id,L,z,.2) || dy(z)<5.55 || Math.abs(z/L-.392)<.011) continue;
      const u = -sign*z, base = 2.78-dy(z);
      seams.patch(wall,u-.074,base,u+.074,-.48,.037,0xa3acb0);
      seams.patch(wall,u-.062,base,u-.019,-.48,.051,0xdddcd9);
      const n = Math.min(12,Math.floor((-base-.52)/.385));
      for (let i=0; i<n; i++) {
        const y = base+.17+i*(-base-.61)/n;
        const P = (du: number, dv: number, t: number) => wall(u+du,y+dv,t);
        seams.triangle(P(-.046,0,.066),P(0,-.046,.055),P(.046,0,.066),0x545a60);
        seams.triangle(P(-.046,0,.066),P(.046,0,.066),P(0,.047,.055),0xf8f9f4);
      }
    }
    for (const z of ports) {
      const u = -sign*z;
      port(fine,wall,u,-3.12,style);
      // A restrained run of wash below the lower rim. Breaks the uniform finish
      // without painting over a custom hull texture or applying a fixed decal.
      const length = Math.min(dy(z)-6.21,.55 + .39*Math.sin(z*1.13));
      if (length<.1) continue;
      for (const off of [-.113,.084]) {
        const a=u+off, v=-3.41-length*(off<0 ? 1 : .69);
        seams.quad(wall(a-.018,v,.02),wall(a+.006,v,.02),wall(a+.055,-3.39,.02),
                   wall(a-.048,-3.39,.02),0xf7f7f5,0xbda992);
      }
    }
    for (const f of [-.391,.315,.412]) {
      const z = L*f;
      if (hb(z,dy(z))<3.8 || Math.abs(dy(z-2)-dy(z+2))>.58 || !clearTrim(c.def.id,L,z,2)) continue;
      bitt(fine,deck,-sign*z);
      rope(fine,deck,-sign*z+1.59,1.53);
    }
  }
  broad.flush(c.dp,c.camo);
  seams.flush(c.dp,c.camo);
  fine.flush(c.dp,dockTrimMetal);
}
