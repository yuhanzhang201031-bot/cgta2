// Capture the exact GLSL that three.js r186 generates for the patched material,
// using a stub WebGL2 context (no drawing), so it can be compiled by a real driver.
import * as THREE from 'three';
import fs from 'node:fs';
import { makeDetailMaterial, detailParams } from '../src/airframeDetail.js';
const out = process.argv[2];
const enums = { LINK_STATUS: 35714, COMPILE_STATUS: 35713, ACTIVE_UNIFORMS: 35718, ACTIVE_ATTRIBUTES: 35721,
  VERSION: 7938, SHADING_LANGUAGE_VERSION: 35724, MAX_TEXTURE_IMAGE_UNITS: 34930, MAX_VERTEX_TEXTURE_IMAGE_UNITS: 35660,
  MAX_TEXTURE_SIZE: 3379, MAX_CUBE_MAP_TEXTURE_SIZE: 34076, MAX_VERTEX_ATTRIBS: 34921, MAX_VERTEX_UNIFORM_VECTORS: 36347,
  MAX_VARYING_VECTORS: 36348, MAX_FRAGMENT_UNIFORM_VECTORS: 36349, MAX_SAMPLES: 36183, SCISSOR_BOX: 3088, VIEWPORT: 2978 };
const shaders = [];
let id = 1;
const gl = new Proxy({}, {
  get(t, k) {
    if (k in enums) return enums[k];
    if (typeof k === 'string' && /^[A-Z0-9_]+$/.test(k)) return 0x1000 + k.length;
    if (k === 'canvas') return { width: 640, height: 480, style: {}, addEventListener() {}, removeEventListener() {} };
    if (k === 'drawingBufferWidth') return 640; if (k === 'drawingBufferHeight') return 480;
    return (...a) => {
      switch (k) {
        case 'getParameter':
          if (a[0] === enums.VERSION) return 'WebGL 2.0'; if (a[0] === enums.SHADING_LANGUAGE_VERSION) return 'WebGL GLSL ES 3.00';
          if (a[0] === enums.SCISSOR_BOX || a[0] === enums.VIEWPORT) return new Int32Array([0, 0, 640, 480]);
          return 16;
        case 'getContextAttributes': return { alpha: true, antialias: false, depth: true, stencil: false, premultipliedAlpha: true };
        case 'getShaderPrecisionFormat': return { precision: 23, rangeMin: 127, rangeMax: 127 };
        case 'getExtension': return {};
        case 'getSupportedExtensions': return [];
        case 'getShaderParameter': return true;
        case 'getProgramParameter': return a[1] === enums.LINK_STATUS ? true : 0;
        case 'getShaderInfoLog': case 'getProgramInfoLog': return '';
        case 'shaderSource': shaders.push(a[1]); return;
        case 'getAttribLocation': case 'getUniformLocation': return -1;
        case 'isContextLost': return false;
        case 'checkFramebufferStatus': return 36053;
        default: return { id: id++ };
      }
    };
  },
});
const renderer = new THREE.WebGLRenderer({ canvas: gl.canvas, context: gl });
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
scene.add(new THREE.DirectionalLight(0xffffff, 2), new THREE.HemisphereLight(0xffffff, 0x444444, 1));
const g = new THREE.BoxGeometry(); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
g.setAttribute('aSkin', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 4), 4));
const base = new THREE.MeshStandardMaterial({ name: 'jet:paint', vertexColors: true, roughness: .6, metalness: .2 });
const spec = { id: 'test', L: 15, body: [] };
const m1 = makeDetailMaterial(base, detailParams(spec)), m2 = makeDetailMaterial(base, detailParams({ id: 'other', L: 30, body: [] }));
const a = new THREE.Mesh(g, m1), b = new THREE.Mesh(g, m2), c = new THREE.Mesh(g, base);
a.castShadow = true; scene.add(a, b, c);
renderer.compile(scene, cam);
const progs = renderer.info.programs;
console.log('programs compiled:', progs.length, progs.map(p => p.name + ':' + p.cacheKey.length).join(' '));
fs.mkdirSync(out, { recursive: true });
shaders.forEach((s, i) => fs.writeFileSync(`${out}/s${i}.${s.includes('gl_Position') ? 'vert' : 'frag'}`, s));
console.log('shaders captured:', shaders.length, 'with detail:', shaders.filter(s => s.includes('adEval')).length);
