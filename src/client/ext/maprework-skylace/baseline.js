var BayOriginal = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);
  var clean_art_exports = {};
  __export(clean_art_exports, {
    CLOUD_RELIEF: () => CLOUD_RELIEF,
    GRID_SIDE: () => GRID_SIDE,
    ISLANDS: () => ISLANDS,
    MAX_CHUNKS: () => MAX_CHUNKS,
    Noise2D: () => Noise2D,
    PATCH_INDICES: () => PATCH_INDICES,
    RADIUS: () => RADIUS,
    RINGS: () => RINGS,
    RNG: () => RNG,
    STEPS: () => STEPS,
    TILE: () => TILE,
    WATER_BANDS: () => WATER_BANDS,
    WATER_LIGHT: () => WATER_LIGHT,
    art: () => art,
    clamp: () => clamp,
    lerp: () => lerp,
    mayContainLand: () => mayContainLand,
    relief: () => relief,
    smoothstep: () => smoothstep,
    tileData: () => tileData,
    waterPhase: () => waterPhase
  });
  class RNG {
    s;
    constructor(seed) {
      this.s = seed >>> 0 || 1;
    }
    next() {
      let t = this.s += 1831565813;
      t = Math.imul(t ^ t >>> 15, t | 1);
      t ^= t + Math.imul(t ^ t >>> 7, t | 61);
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
    range(a, b) {
      return a + (b - a) * this.next();
    }
    int(a, b) {
      return Math.floor(this.range(a, b + 1));
    }
    pick(arr) {
      return arr[Math.floor(this.next() * arr.length) % arr.length];
    }
    chance(p) {
      return this.next() < p;
    }
  }
  class Noise2D {
    perm = new Uint8Array(512);
    grad;
    constructor(seed) {
      const r = new RNG(seed);
      const p = new Uint8Array(256);
      for (let i = 0; i < 256; i++) p[i] = i;
      for (let i = 255; i > 0; i--) {
        const j = Math.floor(r.next() * (i + 1));
        const t = p[i];
        p[i] = p[j];
        p[j] = t;
      }
      for (let i = 0; i < 512; i++) this.perm[i] = p[i & 255];
      this.grad = new Float32Array(512);
      for (let i = 0; i < 256; i++) {
        const a = r.next() * Math.PI * 2;
        this.grad[i * 2] = Math.cos(a);
        this.grad[i * 2 + 1] = Math.sin(a);
      }
    }
    /** Gradient noise in roughly [-1,1]. */
    noise(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const X = xi & 255, Y = yi & 255;
      const p = this.perm, g = this.grad;
      const aa = p[p[X] + Y] << 1, ab = p[p[X] + Y + 1] << 1, ba = p[p[X + 1] + Y] << 1, bb = p[p[X + 1] + Y + 1] << 1;
      const u = xf * xf * xf * (xf * (xf * 6 - 15) + 10);
      const v = yf * yf * yf * (yf * (yf * 6 - 15) + 10);
      const daa = g[aa] * xf + g[aa + 1] * yf;
      const dba = g[ba] * (xf - 1) + g[ba + 1] * yf;
      const dab = g[ab] * xf + g[ab + 1] * (yf - 1);
      const dbb = g[bb] * (xf - 1) + g[bb + 1] * (yf - 1);
      const x1 = daa + u * (dba - daa);
      const x2 = dab + u * (dbb - dab);
      return (x1 + v * (x2 - x1)) * 1.41;
    }
    fbm(x, y, oct = 5, lac = 2, gain = 0.5) {
      let a = 1, f = 1, s = 0, n2 = 0;
      for (let i = 0; i < oct; i++) {
        s += a * this.noise(x * f, y * f);
        n2 += a;
        a *= gain;
        f *= lac;
      }
      return s / n2;
    }
    ridged(x, y, oct = 5) {
      let a = 1, f = 1, s = 0, n2 = 0;
      for (let i = 0; i < oct; i++) {
        const v = 1 - Math.abs(this.noise(x * f, y * f));
        s += a * v * v;
        n2 += a;
        a *= 0.5;
        f *= 2.02;
      }
      return s / n2;
    }
  }
  const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (a, b, v) => {
    const t = clamp((v - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const RADIUS = 25e4;
  const TILE = 4096;
  const STEPS = 32;
  const GRID_SIDE = STEPS + 1;
  const RINGS = 3;
  const MAX_CHUNKS = (2 * RINGS + 1) ** 2;
  const WATER_BANDS = [[0.011, 6e-3], [0.014, -0.017], [0.086, 0.062], [0.19, -0.053], [35e-4, -18e-4]];
  const turn = 2 * Math.PI;
  function waterPhase(x, z) {
    return WATER_BANDS.map(([a, b]) => ((x * a + z * b) % turn + turn) % turn);
  }
  const n = new Noise2D(69817);
  const hills = new Noise2D(49312);
  const rock = new Noise2D(99181);
  const ISLANDS = [
    [-232500, -19e3, 2950, 2270, 605],
    [234500, -19e3, 3380, 2850, 1150]
  ];
  const extentX = 1.43;
  const extentZ = 1.38;
  function mayContainLand(a, b) {
    const x = a * TILE, z = b * TILE;
    return ISLANDS.some(([cx, cz, w, d]) => x <= cx + w * extentX && x + TILE >= cx - w * extentX && z <= cz + d * extentZ && z + TILE >= cz - d * extentZ);
  }
  function relief(x, z) {
    let y = -136 + 12 * n.noise(x * 42e-5, z * 43e-5);
    for (const [i, [cx, cz, w, d, rise]] of ISLANDS.entries()) {
      if (Math.abs(x - cx) > w * extentX || Math.abs(z - cz) > d * extentZ) continue;
      const a = x - cx + 0.19 * (z - cz), b = z - cz;
      const warp = n.fbm(x * 12e-4, z * 132e-5, 4);
      const r = Math.hypot(a / w, b / d) + warp * 0.093;
      const land = 1 - smoothstep(0.79, 1.07, r);
      const crags = rock.ridged((x + z * 0.22) * 91e-5, (z - x * 0.18) * 1e-3, 4);
      const folds = hills.fbm(x * 135e-5, z * 15e-4, 4);
      const saddle = i === 0 ? 1 : 0.41 + 0.59 * smoothstep(350, 1250, Math.abs(a - 0.48 * b));
      const face = (15 + rise * (1 - smoothstep(0.09, 0.98, r)) * (0.45 + 0.6 * crags) * saddle + 94 * folds) * land;
      if (land > 0) y = Math.max(y, lerp(y, face, land));
    }
    return y;
  }
  const PATCH_INDICES = (() => {
    const a = new Uint16Array(STEPS * STEPS * 6);
    let o = 0;
    for (let j = 0; j < STEPS; j++) for (let i = 0; i < STEPS; i++) {
      const v = j * GRID_SIDE + i, r = v + 1, b = v + GRID_SIDE, c = b + 1;
      a.set([v, b, r, r, b, c], o);
      o += 6;
    }
    return a;
  })();
  const colors = [
    [0.048, 0.201, 0.232],
    [0.16, 0.39, 0.39],
    [0.66, 0.65, 0.4],
    [0.16, 0.32, 0.2],
    [0.24, 0.36, 0.25],
    [0.35, 0.36, 0.31],
    [0.71, 0.74, 0.7]
  ];
  function tileData(a, b) {
    const side = GRID_SIDE, cell = TILE / STEPS, s = side + 2;
    const sample = new Float32Array(s * s);
    for (let j = -1; j <= side; j++) for (let i = -1; i <= side; i++)
      sample[(j + 1) * s + i + 1] = relief(a * TILE + i * cell, b * TILE + j * cell);
    const pos = new Float32Array(side * side * 3), normal = new Float32Array(pos.length), color = new Float32Array(pos.length);
    for (let j = 0; j < side; j++) for (let i = 0; i < side; i++) {
      const k = (j * side + i) * 3, q = (j + 1) * s + i + 1, y = sample[q];
      const dx = (sample[q - 1] - sample[q + 1]) / (2 * cell), dz = (sample[q - s] - sample[q + s]) / (2 * cell);
      const l = Math.hypot(dx, 1, dz), grade = Math.hypot(dx, dz);
      const x = a * TILE + i * cell, z = b * TILE + j * cell, dune = n.noise(x * 612e-6, z * 813e-6), fold = rock.noise(x * 34e-5, z * 43e-5);
      pos[k] = i * cell;
      pos[k + 1] = y;
      pos[k + 2] = j * cell;
      normal[k] = dx / l;
      normal[k + 1] = 1 / l;
      normal[k + 2] = dz / l;
      let cold = clamp((x - 13500) / 4e4, 0, 1);
      const tint = y < 0 ? lerp(0, 1, smoothstep(-125, 4, y)) : y < 75 ? lerp(2, 3, smoothstep(5, 75, y + 14 * dune)) : lerp(lerp(3, 4, smoothstep(165, 1e3, y)), 5, smoothstep(0.2, 0.53, grade));
      const t = Math.max(0, Math.min(5, tint)), i0 = Math.floor(t), snow = (1 - smoothstep(0.65, 1.22, grade)) * smoothstep(930 - cold * 410, 1240 - cold * 480, y + 130 * fold) * smoothstep(15e3, 37e3, x);
      for (let v = 0; v < 3; v++) color[k + v] = lerp(lerp(colors[i0][v], colors[i0 + 1][v], t - i0), colors[6][v], snow) * (1 + 0.049 * dune + 0.043 * fold + 0.019 * Math.sin((x * 0.34 + z * 0.9) * 0.045));
    }
    return { pos, normal, color };
  }
  const CLOUD_RELIEF = `
   float l=field(lo),m=field(mi),q=field(hi*vec2(1.6,1.02));
   float low=smoothstep(.47,.70,l)*smoothstep(.33,.44,v.y)*(1.-smoothstep(.62,.78,v.y));
   float middle=smoothstep(.46,.71,m)*smoothstep(.45,.58,v.y);
   float high=smoothstep(.49,.73,q)*smoothstep(.55,.75,v.y);
   // A displaced single octave gives broad self-shading without another 4-octave field or texture.
   float lip=clamp(.48+2.2*(foglet(mi)-foglet(mi+vec2(.28,.17))),0.,1.);
   float pockets=smoothstep(.54,.77,m)*(.7+.3*(1.-lip));
   float facing=clamp(dot(arc,vec2(.91,-.414)),0.,1.);
   float glow=pow(facing,8.)*(1.-smoothstep(.37,.86,v.y));
   horizon=mix(horizon,vec3(.63,.49,.37),gold);
   top=mix(top,vec3(.16,.26,.40),gold);
   vec3 rgb=mix(horizon,top,h)+mix(vec3(.045,.049,.042),vec3(.22,.11,.029),gold)*glow;
   rgb=mix(rgb,mix(vec3(.77,.82,.89),vec3(.88,.76,.68),gold),high*.36);
   vec3 crown=mix(vec3(.92,.94,.92),vec3(1.,.83,.60),gold);
   vec3 belly=mix(vec3(.37,.46,.53),vec3(.39,.37,.41),gold);
   vec3 cloud=mix(belly,crown,clamp(.29+.64*lip+.29*(1.-pockets),0.,1.));
   rgb=mix(rgb,cloud,middle*.88);
   rgb=mix(rgb,mix(cloud,belly,.32*(1.-lip)),low*.84);
`;
  const WATER_LIGHT = `
   // Fresnel tint and broken silver/gold path. Fade short crests out before distant pixels alias.
   vec3 eye=normalize(cameraPosition-v);
   float grazing=1.-clamp(eye.y,0.,1.);
   float towards=max(0.,dot(-eye.xz,vec2(.91,-.414)));
   float reflected=grazing*grazing;
   float band=smoothstep(.82,.992,towards)*reflected;
   float glitter=smoothstep(.26,1.3,waveLight)*fade;
   c=mix(c,mix(vec3(.20,.34,.42),vec3(.33,.31,.31),gold),.38*reflected);
   c+=mix(vec3(.24,.30,.31),vec3(.78,.43,.16),gold)*band*(.14+.85*glitter);
`;
  function art(T, sc, scSky) {
    sc.fog = new T.Fog(11125965, 6500, 11500);
    const gold = { value: 0 };
    const sky = new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms: { gold, clock: { value: 0 }, hd: { value: 0 }, aspect: { value: 1 }, coord: { value: new T.Vector2() } },
      vertexShader: "varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}",
      fragmentShader: `varying vec2 v;uniform float clock,hd,aspect,gold;uniform vec2 coord;
  float rnd(vec2 p){return fract(sin(dot(p,vec2(71.7,195.3)))*43758.5453);}
  float foglet(vec2 p){
   vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(rnd(i),rnd(i+vec2(1,0)),u.x),mix(rnd(i+vec2(0,1)),rnd(i+1.),u.x),u.y);
  }
  float field(vec2 p){return .52*foglet(p)+.27*foglet(p*2.22)+.14*foglet(p*4.31)+.07*foglet(p*8.33);}
  void main(){
   vec3 horizon=vec3(.3968,.5520,.6105),top=vec3(.097,.265,.46);
   float h=smoothstep(.32,1.,v.y);
   float lon=(v.x-.5)*aspect*.83+hd;
   // Continuous heading at the \xB1pi seam via a circular sample path.
   vec2 arc=vec2(cos(lon),sin(lon));
   float lowV=max(.04,v.y-.333),midV=max(.055,v.y-.30),highV=max(.065,v.y-.28);
   vec2 lo=arc*(.38/lowV)*1.42+vec2(clock*.009,.42)+coord*.00019;
   vec2 mi=arc*(.82/midV)*1.60+vec2(11.2,-clock*.0035)+coord*.000071;
   vec2 hi=arc*(1.42/highV)*1.93+vec2(19.3,-4.7+clock*.0011)+coord*.000028;
   ${CLOUD_RELIEF}
   gl_FragColor=vec4(rgb,1.);
   #include <colorspace_fragment>
  }`
    });
    scSky.add(new T.Mesh(new T.PlaneGeometry(2, 2), sky));
    const sea = new T.Mesh(new T.PlaneGeometry(4e4, 4e4), new T.ShaderMaterial({
      uniforms: {
        gold,
        time: { value: 0 },
        phase: { value: new Float32Array(5) },
        haze: { value: new T.Color(11125965) }
      },
      vertexShader: `varying vec3 v;void main(){vec4 p=modelMatrix*vec4(position,1.);v=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec3 v;uniform float time,gold;uniform float phase[5];uniform vec3 haze;
 void main(){
   vec2 x=v.xz;float d=length(v-cameraPosition);
   float swell=sin(x.x*.011+x.y*.006+phase[0]+time*.49)+.58*cos(x.x*.014-x.y*.017+phase[1]-time*.60);
   float fine=sin(x.x*.086+x.y*.062+phase[2]+time*.85+2.65*swell)+.50*cos(x.x*.19-x.y*.053+phase[3]-time*.96-1.64*swell);
   fine*=1.-smoothstep(.65,2.7,length(fwidth(x))*.105);
   float wash=cos(x.x*.0035-x.y*.0018+phase[4]+time*.077);
   float fade=1.-smoothstep(650.,4300.,d),mid=1.-smoothstep(2600.,8700.,d);
   vec3 c=vec3(.027,.135,.183)+vec3(.01,.027,.033)*wash*mid+vec3(.009,.025,.031)*mid*swell+
          vec3(.014,.022,.025)*fade*fine;
   float waveLight=fine+.35*swell;
   ${WATER_LIGHT}
   gl_FragColor=vec4(mix(c,haze,smoothstep(6500.,11500.,d)),1.);
   #include <colorspace_fragment>
 }`
    }));
    sea.rotation.x = -Math.PI / 2;
    sea.position.y = 1;
    sc.add(sea);
    sc.add(new T.HemisphereLight(15266541, 8031346, 2.15));
    const sun = new T.DirectionalLight(16773327, 1.52);
    sun.position.set(-0.7, 1, -0.45);
    sc.add(sun);
    return { sky, sea, gold };
  }
  return __toCommonJS(clean_art_exports);
})();
