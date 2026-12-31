// Writes tools/three-shim.mjs and tools/stub-addon.mjs
const fs = require('fs');
const names = fs.readFileSync(process.argv[2], 'utf8').split(/\s+/).filter(Boolean);
const C = { FrontSide: 0, BackSide: 1, DoubleSide: 2, NoBlending: 0, NormalBlending: 1, AdditiveBlending: 2, SubtractiveBlending: 3, MultiplyBlending: 4, NoToneMapping: 0, LinearToneMapping: 1, ReinhardToneMapping: 2, CineonToneMapping: 3, ACESFilmicToneMapping: 4, CustomToneMapping: 5, AgXToneMapping: 6, NeutralToneMapping: 7, RepeatWrapping: 1000, ClampToEdgeWrapping: 1001, MirroredRepeatWrapping: 1002, NearestFilter: 1003, NearestMipmapNearestFilter: 1004, NearestMipmapLinearFilter: 1005, LinearFilter: 1006, LinearMipmapNearestFilter: 1007, LinearMipmapLinearFilter: 1008, UnsignedByteType: 1009, ByteType: 1010, ShortType: 1011, UnsignedShortType: 1012, IntType: 1013, UnsignedIntType: 1014, FloatType: 1015, HalfFloatType: 1016, AlphaFormat: 1021, RGBFormat: 1022, RGBAFormat: 1023, DepthFormat: 1026, DepthStencilFormat: 1027, RedFormat: 1028, RGFormat: 1030, SRGBColorSpace: 'srgb', LinearSRGBColorSpace: 'srgb-linear', NoColorSpace: '', StaticDrawUsage: 35044, DynamicDrawUsage: 35048, BasicShadowMap: 0, PCFShadowMap: 1, PCFSoftShadowMap: 2, VSMShadowMap: 3, REVISION: '186' };
const harvested = new Set(JSON.parse(fs.readFileSync(process.argv[3], 'utf8')));
const extra = ['Float32BufferAttribute', 'Uint8BufferAttribute', 'Uint16BufferAttribute', 'Uint32BufferAttribute', 'Int16BufferAttribute', 'Int32BufferAttribute'];
let out = `const T = globalThis.__THREE;\nconst U = globalThis.__UNIVERSAL;\n`;
out += `class Float32BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Float32Array(a), s, n); } }\n`;
out += `class Uint8BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Uint8Array(a), s, n); } }\n`;
out += `class Uint16BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Uint16Array(a), s, n); } }\n`;
out += `class Uint32BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Uint32Array(a), s, n); } }\n`;
out += `class Int16BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Int16Array(a), s, n); } }\n`;
out += `class Int32BufferAttribute extends T.BufferAttribute { constructor(a, s, n) { super(new Int32Array(a), s, n); } }\n`;
out += `export { ${extra.join(', ')} };\n`;
const all = new Set([...names, ...harvested, ...Object.keys(C)]);
for (const n of all) {
  if (extra.includes(n)) continue;
  if (n in C) out += `export const ${n} = ${JSON.stringify(C[n])};\n`;
  else if (harvested.has(n)) out += `export const ${n} = T.${n};\n`;
  else out += `export const ${n} = U(${JSON.stringify(n)});\n`;
}
fs.writeFileSync(__dirname + '/three-shim.mjs', out);
fs.writeFileSync(__dirname + '/stub-addon.mjs', `const U = globalThis.__UNIVERSAL;\nexport const DecalGeometry = U('DecalGeometry');\nexport const Sky = U('Sky');\nexport default U('addon');\n`);
console.log('shim names', all.size);
