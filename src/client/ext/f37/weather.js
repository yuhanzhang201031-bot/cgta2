/* F37 • Local weather art. See NOTICES.md.
 * Includes adaptations of noisejs (ISC), Snowflake (MIT) and weather-effects (MIT).
 * Keep the notices with all copies.
 */
(function (root) {
'use strict';
/*
 * A speed-improved perlin and simplex noise algorithms for 2D.
 *
 * Based on example code by Stefan Gustavson (stegu@itn.liu.se).
 * Optimisations by Peter Eastman (peastman@drizzle.stanford.edu).
 * Better rank ordering method by Stefan Gustavson in 2012.
 * Converted to Javascript by Joseph Gentle.
 *
 * Version 2012-03-09
 *
 * This code was placed in the public domain by its original author,
 * Stefan Gustavson. You may use it as you see fit, but
 * attribution is appreciated.
 *
 */

function makeNoise(seed){
  var module = {};

  function Grad(x, y, z) {
    this.x = x; this.y = y; this.z = z;
  }
  
  Grad.prototype.dot2 = function(x, y) {
    return this.x*x + this.y*y;
  };

  Grad.prototype.dot3 = function(x, y, z) {
    return this.x*x + this.y*y + this.z*z;
  };

  var grad3 = [new Grad(1,1,0),new Grad(-1,1,0),new Grad(1,-1,0),new Grad(-1,-1,0),
               new Grad(1,0,1),new Grad(-1,0,1),new Grad(1,0,-1),new Grad(-1,0,-1),
               new Grad(0,1,1),new Grad(0,-1,1),new Grad(0,1,-1),new Grad(0,-1,-1)];

  var p = [151,160,137,91,90,15,
  131,13,201,95,96,53,194,233,7,225,140,36,103,30,69,142,8,99,37,240,21,10,23,
  190, 6,148,247,120,234,75,0,26,197,62,94,252,219,203,117,35,11,32,57,177,33,
  88,237,149,56,87,174,20,125,136,171,168, 68,175,74,165,71,134,139,48,27,166,
  77,146,158,231,83,111,229,122,60,211,133,230,220,105,92,41,55,46,245,40,244,
  102,143,54, 65,25,63,161, 1,216,80,73,209,76,132,187,208, 89,18,169,200,196,
  135,130,116,188,159,86,164,100,109,198,173,186, 3,64,52,217,226,250,124,123,
  5,202,38,147,118,126,255,82,85,212,207,206,59,227,47,16,58,17,182,189,28,42,
  223,183,170,213,119,248,152, 2,44,154,163, 70,221,153,101,155,167, 43,172,9,
  129,22,39,253, 19,98,108,110,79,113,224,232,178,185, 112,104,218,246,97,228,
  251,34,242,193,238,210,144,12,191,179,162,241, 81,51,145,235,249,14,239,107,
  49,192,214, 31,181,199,106,157,184, 84,204,176,115,121,50,45,127, 4,150,254,
  138,236,205,93,222,114,67,29,24,72,243,141,128,195,78,66,215,61,156,180];
  // To remove the need for index wrapping, double the permutation table length
  var perm = new Array(512);
  var gradP = new Array(512);

  // This isn't a very good seeding function, but it works ok. It supports 2^16
  // different seed values. Write something better if you need more seeds.
  module.seed = function(seed) {
    if(seed > 0 && seed < 1) {
      // Scale the seed out
      seed *= 65536;
    }

    seed = Math.floor(seed);
    if(seed < 256) {
      seed |= seed << 8;
    }

    for(var i = 0; i < 256; i++) {
      var v;
      if (i & 1) {
        v = p[i] ^ (seed & 255);
      } else {
        v = p[i] ^ ((seed>>8) & 255);
      }

      perm[i] = perm[i + 256] = v;
      gradP[i] = gradP[i + 256] = grad3[v % 12];
    }
  };

  module.seed(seed);



  // Skewing and unskewing factors for 2, 3, and 4 dimensions
  var F2 = 0.5*(Math.sqrt(3)-1);
  var G2 = (3-Math.sqrt(3))/6;


  // 2D simplex noise
  module.simplex2 = function(xin, yin) {
    var n0, n1, n2; // Noise contributions from the three corners
    // Skew the input space to determine which simplex cell we're in
    var s = (xin+yin)*F2; // Hairy factor for 2D
    var i = Math.floor(xin+s);
    var j = Math.floor(yin+s);
    var t = (i+j)*G2;
    var x0 = xin-i+t; // The x,y distances from the cell origin, unskewed.
    var y0 = yin-j+t;
    // For the 2D case, the simplex shape is an equilateral triangle.
    // Determine which simplex we are in.
    var i1, j1; // Offsets for second (middle) corner of simplex in (i,j) coords
    if(x0>y0) { // lower triangle, XY order: (0,0)->(1,0)->(1,1)
      i1=1; j1=0;
    } else {    // upper triangle, YX order: (0,0)->(0,1)->(1,1)
      i1=0; j1=1;
    }
    // A step of (1,0) in (i,j) means a step of (1-c,-c) in (x,y), and
    // a step of (0,1) in (i,j) means a step of (-c,1-c) in (x,y), where
    // c = (3-sqrt(3))/6
    var x1 = x0 - i1 + G2; // Offsets for middle corner in (x,y) unskewed coords
    var y1 = y0 - j1 + G2;
    var x2 = x0 - 1 + 2 * G2; // Offsets for last corner in (x,y) unskewed coords
    var y2 = y0 - 1 + 2 * G2;
    // Work out the hashed gradient indices of the three simplex corners
    i &= 255;
    j &= 255;
    var gi0 = gradP[i+perm[j]];
    var gi1 = gradP[i+i1+perm[j+j1]];
    var gi2 = gradP[i+1+perm[j+1]];
    // Calculate the contribution from the three corners
    var t0 = 0.5 - x0*x0-y0*y0;
    if(t0<0) {
      n0 = 0;
    } else {
      t0 *= t0;
      n0 = t0 * t0 * gi0.dot2(x0, y0);  // (x,y) of grad3 used for 2D gradient
    }
    var t1 = 0.5 - x1*x1-y1*y1;
    if(t1<0) {
      n1 = 0;
    } else {
      t1 *= t1;
      n1 = t1 * t1 * gi1.dot2(x1, y1);
    }
    var t2 = 0.5 - x2*x2-y2*y2;
    if(t2<0) {
      n2 = 0;
    } else {
      t2 *= t2;
      n2 = t2 * t2 * gi2.dot2(x2, y2);
    }
    // Add contributions from each corner to get the final noise value.
    // The result is scaled to return values in the interval [-1,1].
    return 70 * (n0 + n1 + n2);
  };
  return module.simplex2;
}

const W = 1440, H = 810, PI = Math.PI, TAU = 2 * PI;
const clamp = x => Math.max(0, Math.min(1, x));
const smooth = x => (x = clamp(x), x * x * (3 - 2 * x));
const fract = x => x - Math.floor(x);
const mix = (x, y, u) => x + (y - x) * u;
function random(seed) {
  let state = seed >>> 0;
  return () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
}
function sheet(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return canvas.getContext('2d');
}
function raster(w, h, fill) {
  const c = sheet(w, h);
  const buf = c.createImageData(w, h);
  for (let y = 0, i = 0; y < h; ++y)
    for (let x = 0; x < w; ++x, i += 4)
      fill((x + .5) / w, (y + .5) / h, buf.data, i);
  c.putImageData(buf, 0, 0);
  return c.canvas;
}
function octaves(n, x, y) {
  return n(x, y) + .5 * n(x * 2.04, y * 2.04) + .25 * n(x * 4.12, y * 4.12) +
         .125 * n(x * 8.45, y * 8.45) + .0625 * n(x * 17.1, y * 17.1);
}

// The envelope is a continuous height field. Sample towards the sun for
// self-shadowing, then keep only two colour variants and one small mip each.
function cloud(n, seed, w, h, peak) {
  const rand = random(seed), lobes = [];
  const add = (x, y, rx, ry, k) => lobes.push([x, y, rx, ry, k]);
  add(.51, .68, .41, .18, .52);
  for (let j = 0; j < 13; j++) {
    const x = .14 + .72 * (j + rand() * .5) / 13;
    const r = .06 + .09 * rand();
    const v = Math.exp(-Math.pow((x - peak) / .23, 2));
    const y = .62 - v * (.10 + rand() * .16);
    add(x, y, r, r * (1.2 + .6 * rand()), .57 + rand() * .6);
    for (let k = 0; k < 3; k++)
      add(x + (rand() - .5) * r * 2.4, y + (rand() - .63) * r * 2.8,
          r * .47, r * .75, .24 + rand() * .57);
  }
  const a = new Float32Array(w * h), density = new Float32Array(w * h);
  for (let y = 0, i = 0; y < h; ++y) {
    for (let x = 0; x < w; ++x, ++i) {
      const u = x / w, v = y / h;
      const grain = octaves(n, 15 * u, 6 * v + 37);
      const X = u + .012 * grain, Y = v + .028 * octaves(n, 12 * u, v * 5 + 3);
      let z = -.7;
      for (let j = 0; j < lobes.length; ++j) {
        const b = lobes[j], dx = (X - b[0]) / b[2], dy = (Y - b[1]) / b[3];
        const zz = (1 - dx * dx - dy * dy) * b[4];
        if (zz > z) z = zz;
      }
      z += .146 * grain + .06 * octaves(n, u * 52, v * 21);
      density[i] = smooth((z + .22) * 2.9) * smooth(u * 10) * smooth((1 - u) * 10) *
        smooth(v * 9) * smooth((1 - v) * 8);
      a[i] = Math.sqrt(Math.max(0, z + .2));
    }
  }
  const light = raster(w, h, (u, v, data, p) => {
    const i = p >> 2;
    if (!density[i]) return;
    const value = a[i];
    let cover = 0;
    for (let s = 2; s < 130; s = Math.ceil(s * 1.7)) {
      const other = a[i - s * w + s] || 0;
      cover += clamp((other - value + .036) / (.11 + s * .009)) * .16;
    }
    const rim = 1 - density[i];
    const key = smooth(1 - .74 * v - cover * .81 + .092 * value + .27 * rim);
    const warm = 16 * (1 - cover) * (1 - key);
    data[p] = 82 + key * 172 + warm;
    data[p + 1] = 104 + key * 145;
    data[p + 2] = 132 + key * 105;
    data[p + 3] = 255 * density[i];
  });
  const storm = sheet(w, h);
  storm.drawImage(light, 0, 0);
  storm.globalCompositeOperation = 'source-atop';
  const shade = storm.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, '#4c546e96');
  shade.addColorStop(.7, '#20354dde');
  shade.addColorStop(1, '#5e7489b0');
  storm.fillStyle = shade;
  storm.fillRect(0, 0, w, h);
  return [light, storm.canvas];
}
function streamer(n) {
  return raster(635, 180, (u,v,b,p) => {
    const wave = octaves(n, u * 4, 12 + v * 1.1);
    const q = octaves(n, 9 * u, 4 * v + .8 * wave);
    const Y = (v - .48 + .078 * wave + .03 * q) * 2.3;
    const f = smooth(Math.min(u, 1-u) * 4.5) * smooth(1.22 - Y*Y - .3 * q + .16 * wave);
    b[p] = 226 + 13 * q;
    b[p+1] = 237 + 8 * q;
    b[p+2] = 239 + 5 * q;
    b[p+3] = 220 * f * smooth(6 * Math.min(v, 1-v));
  });
}
function shower(n) {
  return raster(820, 344, (u, v, b, p) => {
    const x = u - .125 * v - .015 * v * v;
    const stripes = n(x * 164, v * 1.4) + .38 * n(x * 615, v * 16);
    const edge = octaves(n, x * 4, 4 + v * .65);
    const fade = smooth(Math.min(v,1-v) * 4.2) * smooth(7 * Math.min(u,1-u));
    const field = smooth(1.1 - Math.pow((x - .42) * 2.7, 2) + .45 * edge);
    const grain = .6 * n(x * 30, v) + .47 * stripes;
    b[p] = 163 + 38 * grain;
    b[p+1] = 187 + 36 * grain;
    b[p+2] = 206 + 32 * grain;
    b[p+3] = 240 * fade * field * (.76 + .29 * grain);
  });
}

// Port of Markus Tacker's BranchPath / SnowflakeSVG (MIT). The six arms
// share a sorted branch list. Baking avoids per-flake paths during playback.
function crystal(branches) {
  const c = sheet(64,64);
  c.translate(32,32);
  c.fillStyle = '#f7fdff';
  function arm(x, length, width, angle) {
    c.save();
    c.translate(x,0);
    c.rotate(angle);
    c.beginPath();
    c.moveTo(0, width);
    c.lineTo(length, width);
    c.lineTo(length + width / 1.5, 0);
    c.lineTo(length, -width);
    c.lineTo(0, -width);
    c.closePath();
    c.fill();
    c.restore();
  }
  const core = branches[0][0];
  for (let j = 0; j < 6; ++j) {
    arm(core, 28-core, 1.75, 0);
    arm(core, core, 1.55, -2*PI/3);
    for (const [position, length] of branches) {
      arm(position, length, 1.45, PI/4);
      arm(position, length, 1.45, -PI/4);
    }
    c.rotate(PI/3);
  }
  return c.canvas;
}
function atlas(src) {
  const low = sheet(Math.ceil(src.width/3), Math.ceil(src.height/3));
  low.imageSmoothingQuality = 'high';
  low.drawImage(src, 0, 0, low.canvas.width, low.canvas.height);
  return [src, low.canvas];
}
// Local cap and lee streamer. The crest stays fixed while fine vapour
// shifts down the leeward tail. Coordinates are normalized art anchors.
function crestCloud(n) {
  return raster(676,178,(u,v,b,p)=>{
    const billow=octaves(n,u*5.8+13,v*2.2);
    const shape=Math.exp(-Math.pow((u-.21)/.205,2));
    const spine=.66-.34*shape+.048*Math.sin(u*14)+.022*billow;
    const radius=.033+.075*shape+.045*Math.sin(PI*u);
    const cross=(v-spine)/radius;
    const f=smooth((1-Math.abs(cross)+.19*billow)*1.7);
    const tail=smooth(1.3-Math.abs(cross-1.44+.7*Math.sin(11*u))+.37*billow)*smooth(3*u);
    const coverage=smooth(u*6)*smooth(2.4*(1-u))*(.89*f+.41*tail);
    const light=clamp(.65-.42*cross+.15*billow);
    b[p]=138+118*light;
    b[p+1]=160+94*light;
    b[p+2]=185+54*light;
    b[p+3]=255*coverage;
  });
}

const modes = Object.freeze(['off', 'cloud', 'rain', 'snow', 'fog']);
const passes = Object.freeze(['sky','valley','shore','front']);
function create(options = {}) {
  const seed = (options.seed ?? 3701) >>> 0, n = makeNoise(seed), rand = random(seed);
  const large = cloud(n, seed + 1, 840, 356, .58).map(atlas);
  const small = cloud(makeNoise(seed+6), seed + 2, 531, 229, .38).map(atlas);
  const mist = atlas(streamer(n)), curtain = atlas(shower(n)), cap=atlas(crestCloud(n));
  const ice = [
    crystal([[6,6],[12,12],[21,7]]), crystal([[8,12],[17,10]]),
    crystal([[5,7],[10,8],[15,9],[20,6],[24,4]])
  ];
  const blur = raster(32,32,(u,v,b,i) => {
    const f = smooth(1 - Math.hypot(u-.5,v-.5)*2);
    b[i] = 239; b[i+1] = 249; b[i+2] = 255; b[i+3] = 255 * f;
  });
  const flakes = Array.from({length:980}, (_, i) => ({
    x:rand(), y:rand(), depth:rand(), phase:TAU*rand(), jitter:rand(), shape:i%3
  }));
  const drops = Array.from({length:236}, () => ({
    x:rand(), y:rand(), phase:rand(), size:rand(), rate:1.09 + rand()*.86
  }));
  let time=0, range=0, level=1, waterY=1, duration=0, elapsed=0, dead=false;
  let crestX=.25, crestY=.28;
  let state = [0,0,0,0,0], start, end;
  const check = () => { if (dead) throw new Error('F37 was disposed'); };
  const unit = x => {
    if (!Number.isFinite(x)) throw new RangeError('F37 expected a finite number');
    return clamp(x);
  };
  function target(mode, seconds=1.6) {
    check();
    if (!modes.includes(mode) || !Number.isFinite(seconds) || seconds<0)
      throw new RangeError('Invalid weather or transition duration');
    start = state.slice();
    end = modes.map(x => +(x===mode));
    elapsed=0;
    duration=seconds;
    if (!seconds) state=end.slice();
  }
  function advance(dt) {
    check();
    if (!Number.isFinite(dt) || dt<0) throw new RangeError('Invalid animation delta');
    time+=dt;
    if (duration>0) {
      elapsed+=dt;
      const t=smooth(elapsed/duration);
      state = end.map((v,i) => mix(start[i],v,t));
      if (elapsed>=duration) duration=0;
    }
  }
  function setDistance(x) { check(); range=unit(x); }
  function setIntensity(x) { check(); level=unit(x); }
  function setWaterline(x) { check(); waterY=unit(x); }
  function setCrest(x,y) {
    check();
    const u=unit(x), v=unit(y);
    crestX=u; crestY=v;
  }
  function stats() {
    check();
    return {time, range, intensity: level, weights:state.slice(), transitioning:duration>0,
      flakes: level*state[3]>.0001 ? Math.ceil(mix(980,210,smooth(range))) : 0,
      impacts: waterY<1 && level*state[2]>.0001 ? Math.ceil(236*(1-smooth(range/.86))) : 0};
  }
  // Normalized distance controls both mip choice and the particle budget.
  // The last few members fade out before their loop is pruned.
  function draw(c, pass, width=c.canvas.width, height=c.canvas.height) {
    check();
    if (!passes.includes(pass)) throw new RangeError('Invalid F37 layer');
    const C=level*state[1], R=level*state[2], S=level*state[3], F=level*state[4];
    if (C+R+S+F < .0001) return;
    const d=smooth(range), t=time;
    c.save();
    try {
      c.scale(width/W,height/H);
      const incoming = c.globalAlpha;
      function image(pair,x,y,w,h,alpha) {
        if (alpha<.002) return;
        // A short cross-fade avoids changing density abruptly at the mip boundary.
        const far=smooth((range-.46)/.2);
        if (far>0) {
          c.globalAlpha=incoming*clamp(alpha*far);
          c.drawImage(pair[1],x,y,w,h);
        }
        if (far<1) {
          c.globalAlpha=incoming*clamp(alpha*(1-far)/(1-alpha*far));
          c.drawImage(pair[0],x,y,w,h);
        }
      }
      function veil(color,opacity,top=0,bottom=H) {
        if (opacity<.001) return;
        c.globalAlpha=incoming*clamp(opacity);
        c.fillStyle=color;
        c.fillRect(0, top, W, bottom-top);
      }
      function bank(sprite,x,y,w,h,alpha,shade) {
        // A single baked tone per bank. Do not tint with another full sprite.
        image(sprite[shade],x,y,w,h,alpha);
      }
      // Adapted from weather-effects drawVeil (MIT). The bank centres sway
      // independently behind the ridges, above the lake and in the foreground.
      function fogRow(y,h,weight,phase) {
        if (weight<.001) return;
        const count=4, sway=.14;
        for (let i=0;i<count;i++) {
          const x = W*i/(count-1) + Math.sin(t*(.084+phase*.009)+i+phase)*W*sway;
          const w = 850 + 135*Math.cos(i+phase);
          // Faint distant rows can drop both outer banks.
          const strength = (i===0 || i===3) ? weight*smooth((weight-.22)/.10) : weight;
          image(mist,x-w*.5,y+h*.15*Math.sin(i*3+phase+t*.12)-h*.5,w,h,strength);
        }
      }
      function rainVeil(x,y,w,h,weight,offset) {
        image(curtain,x+48*Math.sin(t*.134+offset),y+5*Math.sin(t*.57),w,h,weight);
        if (d<.99) image(curtain,x-52+80*Math.sin(t*.2+offset),y-12+17*Math.sin(t*.61+offset),w*.89,h*1.08,weight*.56*(1-d));
      }
      if (pass==='sky') {
        veil('#496584',C*.09);
        veil('#1c3552',R*.78+S*.51);
        veil('#dde6ec',F*.45);
        const sweep=58*Math.sin(t*.076);
        const light=C+.29*S+.15*F, dark=R+.41*S;
        bank(small,880+sweep*.56,107,780,239,light*.81,0);
        bank(large,-146+sweep,-12,1110,386,light*.99,0);
        bank(small,-402-sweep*.34,75,856,215,(C+.15*F)*.77,0);
        bank(large,800-sweep,-249,1170,423,(C+.15*F)*.66,0);
        if(d<1) bank(small,573+sweep*1.3,199+14*d,427,88,C*.58*(1-d),0);
        bank(large,-337+sweep,-214,1642,575,dark,1);
        bank(small,576-sweep*.7,-164,1165,516,dark,1);
        rainVeil(79,95,1309,524,R*.89,1);
        fogRow(375,265,F*.79+.19*S,1);
      }
      if (pass==='valley') {
        if(C>.001) {
          const w=574+46*Math.sin(t*.39), h=161+9*Math.cos(t*.27);
          const x=W*crestX-.21*w, y=H*crestY-h*.31+5*Math.sin(t*.42);
          image(cap,x,y,w,h,C*.95);
          image(cap,x+16+27*Math.sin(t*.56),y+10,w*.89,h*.69,C*.64*(1-d));
        }
        rainVeil(-294,146,1120,468,R*.59,3);
        rainVeil(834,131,768,453,R*.52,0);
        fogRow(456,182,F*.89+.21*S+.13*R,5);
        fogRow(508,132,F*.54*(1-.53*d),2);
      }
      if (pass==='shore') {
        fogRow(542,126,F*.84+.15*S,4);
        if (d<1) image(mist,136+95*Math.sin(t*.13),433,1175,143,(1-d)*F*.73);
      }
      if (pass==='front') {
        veil('#15324d',R*.37);
        veil('#64819e',S*.34);
        veil('#f0ebdb',F*.1);
        fogRow(593,117,F*.55,8);
        if (d<1) image(mist,-180+100*Math.sin(t*.21),579,1216,120,F*.51*(1-d));
        if (R>.0001 && waterY<1) {
          // Surface-local ellipses from weather-effects drawSplash, plus
          // paired crest and short-lived crown. No camera rain streaks here.
          const budget=236*(1-smooth(range/.86));
          for(let i=0; i<budget; ++i) {
            const a=drops[i], f=fract(a.phase+t*a.rate), life=1-f;
            const depth=a.y*a.y, size=(.32+depth*1.57)*(.7+a.size*.66);
            const x=W*a.x, y=waterY*H+((1-waterY)*H+11)*depth, r=(f*8+1)*size;
            const fade=R*clamp((budget-i)/12)*(.62+.38*depth);
            c.lineWidth=.64+.47*size;
            c.globalAlpha=incoming*fade*life*.73;
            c.strokeStyle='#d0ebf8';
            c.beginPath(); c.ellipse(x,y,r,r*.28,0,0,TAU); c.stroke();
            if (f<.4 && range<.65) {
              c.globalAlpha=incoming*fade*(1-f/.4)*.88*smooth((.65-range)*4);
              c.beginPath();
              for(let j=-1;j<=1;++j) {
                const hop=size*(1-j*j*.35)*Math.sin(PI*f/.4)*8.5;
                c.moveTo(x+r*j,y-hop);
                c.lineTo(x+r*j*.72,y-hop+size*1.9);
              }
              c.stroke();
            }
          }
        }
        if (S>.0001) {
          const budget=mix(980,210,d);
          for(let i=0;i<budget;++i) {
            const a=flakes[i], z=a.depth**4*(1-d), b=a.jitter;
            const y=fract(a.y+t*(.034+.092*z+.044*b));
            const spin=t*(.65+b)+a.phase;
            const x=fract(a.x+t*(.012+.036*z)+(.006+z*.021)*Math.sin(spin)+.008*Math.cos(.53*t));
            const px=x*(W+66)-33, py=y*(H+66)-33;
            const size=1.2+b*2.1+z*z*(5+12*b);
            c.globalAlpha=incoming*S*clamp((budget-i)/18)*(.35+.50*b+.13*z);
            if(size>6) {
              const glint = smooth((size-6)/4);
              if(glint<1) {
                c.save();
                c.globalAlpha*=1-glint;
                c.drawImage(blur,px-size,py-size,2*size,2*size);
                c.restore();
              }
              c.save();
              c.globalAlpha*=glint;
              c.translate(px,py); c.rotate(spin); c.scale(1,.55+.45*Math.abs(Math.cos(1.6*spin)));
              c.drawImage(ice[a.shape],-size*.56,-size*.56,size*1.12,size*1.12);
              c.restore();
            } else if(size>2.6) {
              c.drawImage(blur,px-size,py-size,2*size,2*size);
            } else {
              c.fillStyle='#f8feff';
              c.fillRect(px,py,size,size);
            }
          }
        }
      }
    } finally { c.restore(); }
  }
  function dispose() {
    if (dead) return;
    dead=true;
    for (const img of [...large.flat(), ...small.flat(), ...mist, ...curtain, ...cap, ...ice, blur])
      img.width = img.height = 0;
    flakes.length=drops.length=0;
  }
  target(options.mode ?? 'cloud',0);
  setDistance(options.distance ?? 0);
  setIntensity(options.intensity ?? 1);
  setWaterline(options.waterline ?? 1);
  return { target, advance, setDistance, setIntensity, setWaterline, setCrest, stats, draw, dispose };
}
root.F37Weather = Object.freeze({create, modes, passes, makeNoise});
})(globalThis);

