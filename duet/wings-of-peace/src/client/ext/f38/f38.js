/* Wings of Peace • F38 云母流光 / Mica Bloom. Load as a classic browser script.
   Only registers the factory. No scene, clock, events, audio, or implicit draw.
   Texture sources and upstream hashes are listed in CREDITS.md. */
(() => {
  "use strict";
  const home = document.currentScript?.src || document.baseURI;
  const files = ["smoke_01", "smoke_07", "flare_01", "light_01"];
  const pi = Math.PI, tau = 2 * pi, { cos, sin, abs, min, max } = Math;
  const unit = x => min(1, max(0, x));
  function smooth(a, b, t) {
    const u = unit((t - a) / (b - a));
    return u * u * (3 - 2 * u);
  }
  // Art keys, in fractions of the clip. No integration or previous-frame state.
  function arc(t, rise, fall, end) {
    return smooth(0, rise, t) * (1 - smooth(fall, end, t));
  }
  function dice() {
    let s = 380941;
    return () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  }
  const r = dice();
  const hex = (rgb, a) => "rgba(" + rgb + "," + unit(a) + ")";
  const apricot = "255,153,72", honey = "255,207,124", ivory = "255,249,210";
  const sky = "125,212,255";
  function surface(size) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    return c;
  }
  function tint(image, size, rgb, edge) {
    const c = surface(size), g = c.getContext("2d");
    g.drawImage(image, 0, 0, size, size);
    g.globalCompositeOperation = "source-atop";
    // Preserve the alpha and some of the original grains.
    const ink = g.createLinearGradient(0, size * .5, size, size * .5);
    ink.addColorStop(0, rgb);
    ink.addColorStop(1, edge);
    g.fillStyle = ink;
    g.fillRect(0, 0, size, size);
    return c;
  }
  function palette(images) {
    const cards = [];
    for (const img of images.slice(0, 2)) {
      cards.push({
        veil: tint(img, 384, "rgba(159,185,206,.69)", "rgba(26,36,66,.92)"),
        firelight: tint(img, 384, "rgba(255,167,68,.99)", "rgba(145,45,23,.99)"),
        shadow: tint(img, 256, "#574451", "#0a2137")
      });
    }
    return {
      cards,
      flare: tint(images[2], 512, "#ffaf5b", "#ffddb4"),
      lens: tint(images[3], 256, "#fcb07b", "#7cc8ef")
    };
  }
  // All coordinates below are in artwork space. The short side is 900 units.
  function show(g, sprite, x, y, w, h, theta, a) {
    if (a < .002 || w <= 0 || h <= 0) return;
    g.save();
    g.translate(x, y);
    g.rotate(theta);
    g.globalAlpha *= unit(a);
    g.drawImage(sprite, -w / 2, -h / 2, w, h);
    g.restore();
  }
  function aura(g, x, y, w, h, rgb, a) {
    if (a < .002 || w <= 0 || h <= 0) return;
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const p = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    p.addColorStop(0, hex(rgb, a));
    p.addColorStop(.19, hex(rgb, a * .7));
    p.addColorStop(.48, hex(rgb, a * .28));
    p.addColorStop(.8, hex(rgb, a * .052));
    p.addColorStop(1, hex(rgb, 0));
    g.fillStyle = p;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function stroke(g, p, rgb, a, w) {
    g.strokeStyle = hex(rgb, a);
    g.lineWidth = w;
    g.stroke(p);
  }
  function glint(g, x, y, size, rgb, a, star) {
    if (a < .005) return;
    aura(g, x, y, size * 5, size * 4, rgb, a * .43);
    const p = new Path2D();
    if (star) {
      p.moveTo(x - 5 * size, y);
      p.quadraticCurveTo(x, y, x, y - size * 2.8);
      p.quadraticCurveTo(x, y, x + size * 5, y);
      p.quadraticCurveTo(x, y, x, y + size * 2.8);
      p.quadraticCurveTo(x, y, x - size * 5, y);
    } else {
      p.arc(x, y, size, 0, tau);
    }
    g.fillStyle = hex(rgb, a);
    g.fill(p);
  }

  // Fixed cloud placements: two broken, overlapping curls with a gap in the middle.
  const wisps = [
    [-98,-57,196], [68,40,179], [9,-104,175], [-26,89,147],
    [122,-47,152], [-136,23,151], [171,38,136], [-69,-126,115],
    [77,-102,131], [-118,88,125], [96,97,133], [-186,-51,140],
    [-11,130,97], [191,-34,102], [-127,-96,118], [50,-144,112],
    [-34,53,102], [48,-36,137], [19,94,109], [-74,-14,158]
  ].map(([x,y,d],i) => ({x,y,d, k:i%2, twist:r()-.5, lag:r()*.085, lift:r()}));
  function veil(g, kit, t, far, lower) {
    const n = far ? 7 : wisps.length;
    for (let i = 0; i < n; ++i) {
      const b = wisps[i], u = unit((t - b.lag) / (1 - b.lag));
      const a = arc(u, .25, .46 + b.lift * .12, .9 + b.lift * .1);
      if (!a) continue;
      const curl = smooth(.18, .96, u);
      const span = .17 + .87 * smooth(0, .44, u) + .21 * curl;
      const x = (b.x - b.y * .39) * span + (60 * curl + 24 * b.twist) * curl;
      const y = (b.y - b.x * .14) * span - curl * (50 + b.lift * 54);
      const d = b.d * (.35 + .98 * smooth(0, .45, u) + .37 * curl) * (far ? 1.19 : 1);
      const tilt = Math.atan2(b.y, b.x) + b.twist * (1 + curl);
      const card = kit.cards[b.k];
      if (lower) {
        g.globalCompositeOperation = "source-over";
        show(g, card.shadow, x, y, d * 1.3, d, tilt, .75 * a);
        show(g, card.veil, x, y - d * .065, d * 1.34, d, tilt, a * .96);
      } else {
        g.globalCompositeOperation = "screen";
        const warm = a * (1 - smooth(.31, .73, u));
        show(g, card.firelight, x * .81, y * .81, d * .94, d * .76, tilt, warm * .57);
      }
    }
  }
  const rays = Array.from({length: 25}, (_, i) => ({
    angle: i * 2.4 + r() * .18,
    reach: .4 + r() * .59,
    width: 3 + r() ** 3 * 31
  }));
  function light(g, kit, t, far, soft) {
    const e = arc(t, .19, .2, .615), a = arc(t, .13, .17, .47);
    if (e <= .001) return;
    g.save();
    g.globalAlpha *= soft ? .39 : 1;
    g.globalCompositeOperation = "screen";
    aura(g, 0, 0, 320, 228, apricot, .48 * e);
    const stretch = 115 + 237 * smooth(.02, .4, t);
    if (!far) {
      for (const b of rays) {
        const size = b.reach * stretch;
        g.save();
        g.rotate(b.angle);
        const ink = g.createLinearGradient(0, 0, size, 0);
        ink.addColorStop(0, hex(ivory, .11 * e));
        ink.addColorStop(.38, hex(honey, .12 * e));
        ink.addColorStop(1, hex(apricot, 0));
        const ray = new Path2D();
        ray.moveTo(0, 0);
        ray.lineTo(size, -b.width);
        ray.lineTo(size, b.width);
        ray.closePath();
        g.fillStyle = ink;
        g.fill(ray);
        g.restore();
      }
      show(g, kit.lens, 0, 0, 540, 520, .35 * t, .15 * e);
      show(g, kit.lens, 265, 9, 69, 65, 1, .11 * a);
      show(g, kit.lens, -184, -6, 34, 31, 1, .09 * a);
    }
    const w = 1 + .35 * a;
    aura(g, 0, 0, 107 * w, 95 * w, honey, e);
    aura(g, 0, 0, 67 * w, 53 * w, ivory, .98 * e);
    aura(g, 0, 0, 484, 13, apricot, .72 * e);
    aura(g, 0, 0, 420, 2.6, ivory, e);
    show(g, kit.flare, 0, 0, 1260, 304, 0, e * .97);
    if (!far) show(g, kit.flare, 0, 0, 658, 318, -1.01, a * .58);
    g.restore();
  }

  // Graphic brush marks arranged along curved sweeps. Each is a quadratic
  // with its own offsets, never updated from the previous sample.
  const brushes = Array.from({length: 187}, (_, i) => {
    const angle = 2.4 * i + .25 * r();
    const arm = 82 + 315 * Math.pow(r(), .64);
    const bow = (r() - .4) * 100;
    return { x: arm * cos(angle) * 1.25, y: arm * sin(angle) * .85,
      midX: .59 * arm * cos(angle) - bow * sin(angle),
      midY: .38 * arm * sin(angle) + bow * cos(angle),
      size: .63 + r() ** 3 * 2.35, phase:r(), delay:r() * .23,
      star:i%9===0, trail:i%4===0, cool:i%6===0 };
  });
  function flecks(g, t, far) {
    g.globalCompositeOperation = "lighter";
    const n = far ? 34 : brushes.length;
    for (let i = 0; i < n; i++) {
      const b = brushes[i], u = unit((t - b.delay) / (1 - b.delay));
      const a = arc(u, .09, .29 + b.phase * .24, .64 + b.phase * .36)
        * (.68 + .32 * cos(b.phase * 91 + u * 15));
      if (a <= .005) continue;
      const p = .08 + .79 * (1 - (1 - u) ** 4) + .13 * u;
      const x = q => q * (q * b.x + 2 * (1 - q) * b.midX);
      const y = q => q * (q * b.y + 2 * (1 - q) * b.midY);
      const c = b.cool ? sky : i % 3 ? honey : ivory;
      if (b.trail && u < .52) {
        const h = p - (.15 + .18 * b.phase) * (1 - smooth(.2, .52, u));
        const path = new Path2D();
        const start = max(0, h);
        path.moveTo(x(start), y(start));
        for (let j = 1; j <= 6; ++j) {
          const q = start + j * (p - start) / 6;
          path.lineTo(x(q), y(q));
        }
        const ink = g.createLinearGradient(x(start), y(start), x(p), y(p));
        ink.addColorStop(0, hex(c, 0));
        ink.addColorStop(1, hex(c, a * .85));
        g.strokeStyle = ink;
        g.lineWidth = b.size * (far ? 1.5 : .72);
        g.stroke(path);
      }
      glint(g, x(p), y(p), b.size * (far ? 1.6 : 1), c, a, b.star);
    }
  }
  // Flecks tracing three calligraphic sweeps, including a cool counterstroke.
  const curls = [
    [-285,69, -111,254, 388,-61, 254,-155],
    [-213,174, -378,-53, 215,-264, 325,35],
    [-230,-108, -188,-201, 99,277, 235,154],
  ];
  function silk(g,t,far) {
    const a = arc(t,.29,.35,.68);
    if(a<.01) return;
    const length = smooth(.04,.47,t);
    const start = smooth(.27,.68,t);
    g.save();
    g.globalCompositeOperation="lighter";
    g.scale(.62+.48*length,.58+.56*length);
    g.rotate((t-.33)*.74);
    for(let i=0; i<(far ? 1 : curls.length); ++i) {
      const c = curls[i], ink=i===1 ? sky : honey;
      for(let j=0;j<(far ? 1 : 3);j++) {
        const p = new Path2D();
        let x=0, y=0;
        for(let k=0;k<=60;k++){
          const u=start+(length-start)*k/60, v=1-u;
          const ripple=j*4*sin(7*u+3*i+j)+j*4;
          x=v**3*c[0]+3*v*v*u*c[2]+3*v*u*u*c[4]+u**3*c[6]+ripple;
          y=v**3*c[1]+3*v*v*u*c[3]+3*v*u*u*c[5]+u**3*c[7]+ripple;
          if(k===0) p.moveTo(x,y); else p.lineTo(x,y);
          if(!far && !j && k%7===1) glint(g,x,y,1.5,ink,.71*a,false);
        }
        const ramp=g.createLinearGradient(c[0],c[1],c[6],c[7]);
        const opacity = a*(j===0 ? .85 : .32);
        ramp.addColorStop(0,hex(ink,0));
        ramp.addColorStop(.32,hex(ink,opacity*.56));
        ramp.addColorStop(.72,hex(ink,opacity));
        ramp.addColorStop(1,hex(ink,0));
        g.strokeStyle=ramp;
        g.lineWidth=far ? 2.8 : j===0 ? 1.45 : .68;
        g.stroke(p);
        if (!j) glint(g,x,y,2.6,ink,a*(1-smooth(.31,.48,t)),true);
      }
    }
    g.restore();
  }

  // Four different hand-cut mica leaves. Each has a folded ridge and a fan
  // of triangular faces. The z coordinates are for visible facets only.
  const cuts = [
    [[-1,-.26,-.1],[.22,-.46,.12],[1,-.13,-.17],[.29,.32,.08],[-.7,.21,-.08]],
    [[-.83,-.56,.14],[.46,-.27,-.2],[1,.28,.02],[.28,.5,.12],[-.82,.11,-.16]],
    [[-1,.13,-.1],[-.46,-.42,.04],[.31,-.35,-.14],[.89,.55,.04]],
    [[-.94,-.19,.05],[-.1,-.38,-.05],[1,-.2,.15],[.03,.18,-.15],[-.46,.47,.01],[-.86,.22,-.02]]
  ];
  // First six are common to both detail levels.
  const leaves = [
    [-297,-148,41,.77], [211,-204,35,-.69], [309,101,42,.55],
    [-141,186,35,-.26], [109,189,23,1.05], [-91,-222,29,-1.24],
    [-321,45,18,-.42], [118,-215,14,.76], [-188,-81,19,-.19],
    [202,119,15,-1.2], [34,-153,18,1.27], [352,-54,15,-.33],
    [-239,129,17,.15], [147,-65,16,-1.02], [-52,127,19,.4],
    [63,145,12,-.71], [-194,-178,12,1.12], [242,-58,15,-.22]
  ].map(([x,y,size,rot],i) => ({x,y,size,rot,cut:cuts[i%4], curl:r()-.5, phase:r(),
    depth:r(), cool:i%3===1, lag:r()*.09}));
  function leaf(g, b, t, far, soft) {
    const u = unit((t - b.lag) / (1 - b.lag));
    const alpha = arc(u, .17, .53 + .06 * b.phase, .84 + .16 * b.depth);
    if (alpha < .002) return;
    const p = .08 + .92 * (1 - (1 - u) ** 4);
    const x = b.x * p + b.curl * 82 * sin(pi * u);
    const y = b.y * p + 40 * b.curl * sin(tau * u);
    const scale = b.size * (.42 + .58 * smooth(.02, .36, u)) * (far ? 1.35 : 1);
    const pitch = b.curl * 1.63 + (u - .33) * (5 + 5 * b.phase);
    const yaw = (b.depth - .5) * 1.84 - (u - .33) * 4;
    const cp = cos(pitch), sp = sin(pitch), cy = cos(yaw), sy = sin(yaw);
    const project = ([x,y,z]) => {
      const h = y * sp + z * cp;
      return [x * cy + h * sy, y * cp - z * sp, h * cy - x * sy];
    };
    const pts = b.cut.map(project);
    const pivot = project([-.15,-.06,.25]);
    const gleam = (.5 + .5 * cos(pitch * 3.8 + yaw)) ** 6;
    g.save();
    g.globalCompositeOperation = "source-over";
    g.globalAlpha *= alpha;
    g.translate(x,y);
    g.rotate(b.rot + (u - .33) * (1 + b.curl * 8));
    g.scale(scale,scale);
    const faces = pts.map((v,i) => [v,pts[(i + 1) % pts.length]]);
    // Painter order for the rotating folds. No backface cull on a thin leaf.
    faces.sort(([a,b],[c,d]) => (a[2] + b[2]) - (c[2] + d[2]));
    for (const [v,w] of faces) {
      const p = new Path2D();
      p.moveTo(v[0], v[1]); p.lineTo(w[0], w[1]); p.lineTo(pivot[0],pivot[1]); p.closePath();
      const slope = (w[0] - v[0]) * (pivot[1] - v[1]) - (w[1] - v[1]) * (pivot[0] - v[0]);
      const brightness = unit(.15 + .4 * abs(slope) + .48 * (v[2] - w[2]) + .27 * gleam);
      const ramp = g.createLinearGradient(v[0],v[1],pivot[0],pivot[1]);
      const hue = b.cool ? 198 : 26;
      ramp.addColorStop(0, "hsl(" + hue + ",57%," + (12 + 73 * brightness) + "%)");
      const band = .46 + .29 * sin(6 * yaw + pitch);
      ramp.addColorStop(band, "hsl(" + (hue+6) + ",65%," + (14 + 67 * brightness) + "%)");
      ramp.addColorStop(band + .075, "hsl(" + (hue+10) + ",71%," + (22 + 71 * brightness) + "%)");
      ramp.addColorStop(1, "hsl(" + (hue+12) + ",78%," + (17 + 70 * brightness) + "%)");
      g.fillStyle = ramp;
      g.fill(p);
      stroke(g,p,b.cool ? sky : honey,.26,.65 / scale);
      if (brightness > .52) {
        const edge = new Path2D();
        edge.moveTo(v[0],v[1]); edge.lineTo(w[0],w[1]);
        stroke(g,edge,ivory,.85,1.25 / scale);
      }
    }
    if (!far && !soft && gleam > .22) {
      g.globalCompositeOperation = "lighter";
      glint(g,pivot[0],pivot[1],.15,b.cool ? sky : ivory,gleam,true);
    }
    g.restore();
  }

  async function create({ textureRoot = new URL("./textures/", home).href } = {}) {
    const base = new URL(textureRoot.replace(/\/?$/, "/"), document.baseURI);
    const images = await Promise.all(files.map(async id => {
      const image = new Image();
      image.src = new URL(id + ".png", base).href;
      await image.decode();
      return image;
    }));
    let kit = palette(images);
    function draw(g, phase, options = {}) {
      if (!kit) throw new Error("F38 has been disposed");
      if (!Number.isFinite(phase)) throw new TypeError("F38 needs a finite phase");
      const { x = g.canvas.width / 2, y = g.canvas.height / 2,
        size = min(g.canvas.width, g.canvas.height), lod = "near", soft = false,
        layers = {} } = options;
      if (![x,y,size].every(Number.isFinite) || size <= 0) throw new RangeError("F38 invalid viewport");
      if (lod !== "near" && lod !== "far") throw new RangeError("F38 invalid LOD");
      if (phase <= 0 || phase >= 1) return;
      const far = lod === "far";
      g.save();
      try {
        g.translate(x, y);
        g.scale(size / 900, size / 900);
        if (layers.mist !== false) veil(g, kit, phase, far, true);
        if (layers.mist !== false) veil(g, kit, phase, far, false);
        if (layers.light !== false) light(g, kit, phase, far, soft);
        if (layers.dust !== false) {
          silk(g, phase, far);
          flecks(g, phase, far);
        }
        if (layers.mica !== false) {
          const n = far ? 6 : leaves.length;
          for (let i = 0; i < n; ++i) leaf(g, leaves[i], phase, far, soft);
        }
      } finally {
        g.restore();
      }
    }
    return Object.freeze({ draw, dispose() { kit = null; } });
  }
  globalThis.WingsF38Mica = Object.freeze({
    id: "f38.mica-bloom", create,
    detail: Object.freeze({
      near: Object.freeze({wisps:20, flecks:187, leaves:18, rays:25}),
      far: Object.freeze({wisps:7, flecks:34, leaves:6, rays:0})
    })
  });
})();
