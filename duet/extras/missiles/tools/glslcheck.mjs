// Compiles the trail and plume shaders with glslang (WebAssembly build).
// three.js adds a prefix to ShaderMaterial shaders; we add an equivalent prefix,
// then rewrite the result into Vulkan-style GLSL 450 (uniform block, explicit
// locations) because this glslang build only targets SPIR-V for Vulkan.
// That checks syntax, types and undeclared names; it is not a test on a GPU.
import { createRequire } from 'node:module';
const glslangInit = createRequire(import.meta.url)('@webgpu/glslang/dist/node-devel/glslang.js');
import { TRAIL_SHADERS } from '../src/missileTrails.js';
import { PLUME_SHADERS } from '../src/missilePlume.js';

const glslang = await new Promise(res => { const m = glslangInit(); m.then(mm => { delete mm.then; res(mm); }); });
const VP = `#define attribute in\n#define varying out\n#define texture2D texture\nprecision highp float;\nprecision highp int;\nuniform mat4 modelMatrix;\nuniform mat4 modelViewMatrix;\nuniform mat4 projectionMatrix;\nuniform mat4 viewMatrix;\nuniform mat3 normalMatrix;\nuniform vec3 cameraPosition;\nattribute vec3 position;\nattribute vec3 normal;\nattribute vec2 uv;\n`;
const FP = `#define varying in\nout highp vec4 pc_fragColor;\n#define gl_FragColor pc_fragColor\n#define texture2D texture\nprecision highp float;\nprecision highp int;\nuniform mat4 viewMatrix;\nuniform vec3 cameraPosition;\n`;

function toVulkan(src, stage) {
  // expand the #defines we added so the regexes below see real keywords
  src = src.replace(/#define attribute in\n|#define varying (in|out)\n|#define texture2D texture\n|#define gl_FragColor pc_fragColor\n/g, '');
  if (stage === 'vertex') src = src.replace(/\battribute\b/g, 'in').replace(/\bvarying\b/g, 'out');
  else src = src.replace(/\bvarying\b/g, 'in').replace(/\bgl_FragColor\b/g, 'pc_fragColor');
  src = src.replace(/\btexture2D\b/g, 'texture');
  const uni = [], samp = []; let loc = { in: 0, out: 0 };
  src = src.replace(/^\s*uniform\s+(\w+)\s+([^;]+);/gm, (m, type, names) => { if (type.startsWith('sampler')) { samp.push(`layout(set=0,binding=${1 + samp.length}) uniform ${type} ${names};`); } else uni.push(`  ${type} ${names};`); return ''; });
  src = src.replace(/^\s*(?:highp\s+)?(in|out)\s+(?:highp\s+)?(\w+)\s+([^;]+);/gm, (m, io, type, names) => names.split(',').map(n => `layout(location=${loc[io]++}) ${io} ${type} ${n.trim()};`).join('\n'));
  const head = `#version 450\n${uni.length ? `layout(set=0,binding=0) uniform U {\n${uni.join('\n')}\n};\n` : ''}${samp.join('\n')}\n`;
  // precision statements are fine in 450; vec4(...) gl_Position exists
  return head + src;
}
let fail = 0;
const jobs = [['trail ribbon', TRAIL_SHADERS.ribbonVert, TRAIL_SHADERS.ribbonFrag], ['trail puffs', TRAIL_SHADERS.puffVert, TRAIL_SHADERS.puffFrag], ['plume', PLUME_SHADERS.vert, PLUME_SHADERS.frag]];
for (const [name, vs, fs] of jobs) for (const [stage, src] of [['vertex', VP + vs], ['fragment', FP + fs]]) {
  const v = toVulkan(src, stage);
  try { const spv = glslang.compileGLSL(v, stage, false); console.log(`ok   ${name} ${stage} (${spv.length * 4} bytes SPIR-V)`); }
  catch (e) { fail++; console.log(`FAIL ${name} ${stage}\n${String(e.message || e).slice(0, 1500)}`); if (process.env.DUMP) console.log(v); }
}
process.exit(fail ? 1 : 0);
