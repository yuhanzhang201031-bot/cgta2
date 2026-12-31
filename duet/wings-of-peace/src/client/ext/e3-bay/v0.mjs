// Select literal visual data only. Never import a model registry or the game entry.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import ts from 'typescript';

const files = {
  '../../render/serviceBays.ts': 'd158b48b359562a8e283cc077f42ac6d9f655c955fc0da276941fe0557971645',
  '../../render/models_air.ts': 'ea53e27f42c6427f5f2fde09f89aae7f226280d7a6452e8b7f1b49b129eccf4f',
  '../../render/airkit.ts': 'c75cd1985fe3667a97903fc63f6b2b6e239e777013a48a6995208732ad3dc5e9',
  '../newjets/specs.js': 'cf2ced45f6c60d04c2165c2fb40452b50f0febd6d603d12cc7bfa89f274ca891',
  '../newjets/buildJet.js': '2655b0c1978664b77e4a83e79f2f8c73c29f1807e7d29089d8e42fd70bac2245'
};
function read(path) {
  const raw = readFileSync(new URL(path, import.meta.url), 'utf8').replaceAll('\r\n','\n');
  if (createHash('sha256').update(raw).digest('hex') !== files[path])
    throw Error('E3 preview requires the reviewed v0 file ' + path);
  return raw.split('\n');
}

// Strictly numeric shape data and paint literals. No interpretation of JS expressions.
function literal(node) {
  if (ts.isNumericLiteral(node)) return Number(node.text);
  if (ts.isStringLiteral(node)) return node.text;
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.MinusToken)
    return -literal(node.operand);
  if (node.kind === ts.SyntaxKind.TrueKeyword || node.kind === ts.SyntaxKind.FalseKeyword)
    return node.kind === ts.SyntaxKind.TrueKeyword;
  if (ts.isArrayLiteralExpression(node)) return node.elements.map(literal);
  if (ts.isObjectLiteralExpression(node))
    return Object.fromEntries(node.properties.filter(ts.isPropertyAssignment)
      .map(p => [p.name.text, literal(p.initializer)]));
  if (ts.isCallExpression(node) && ['st','ki'].includes(node.expression.text))
    return literal(node.arguments[0]);
  throw Error('Unexpected preview data type ' + ts.SyntaxKind[node.kind]);
}
function parse(rows) {
  const file = ts.createSourceFile('art.ts','const a={\n'+rows.join('\n')+'\n}',ts.ScriptTarget.Latest);
  if (file.parseDiagnostics.length) throw Error('E3 art fixture syntax changed');
  return literal(file.statements[0].declarationList.declarations[0].initializer);
}

export function fixtures() {
  read('../../render/airkit.ts');
  const air = read('../../render/models_air.ts');
  const jet = read('../newjets/specs.js');
  const f14d = parse(air.slice(174,190));
  const su35 = parse(air.slice(262,275));
  const trim = parse(air.slice(444,449));
  for (const [k,v] of Object.entries(trim)) {
    if (Array.isArray(v)) Object.assign(su35[k][0],v[0]);
    else Object.assign(su35[k],v);
  }
  function sample(start,end) {
    const rows = jet.slice(start-1,end).filter(s => !s.includes('spine('));
    rows[0] = rows[0].slice(rows[0].indexOf('L: ')).split('real:')[0];
    return parse(rows);
  }
  const all = {f14d,su35,av8b:sample(95,111),f117:sample(139,150),mig21:sample(39,53)};
  return Object.fromEntries(Object.entries(all).map(([id,s])=>{
    const {L,body,wings,lex,stab,fins,canopy,gear,livery,facet,pods,intakes,noseIntake,stinger,noz} = s;
    // Match the artistic fit of these five v0 meshes only.
    let k=1;
    for (const n of noz) if (n.kind==='round'||id==='su35') k=Math.min(k,(L-.62*n.len)/n.zf);
    for (const w of [...wings,lex,stab,...fins,s.ventral])
      if (w&&!w.swing) k=Math.min(k,L/Math.max(w.le0+w.c0,w.le1+w.c1));
    const z = L/2 - gear.nose.zf*k - (id==='f14d'?.2:id==='su35'?.15:0);
    return [id,{L,k,z,stamp:{r:gear.nose.r,v:gear.nose.zf/L,floor:gear.ground},body,wings,lex,stab,fins,canopy,livery,facet,pods,intakes,noseIntake,stinger}];
  }));
}

// Only the checked v0 cross-section helper block. No builder or module-level imports.
export function contourSource() {
  const exterior=read('../newjets/buildJet.js');
  return "import * as THREE from 'three';\n" +
    exterior.slice(27,97).join('\n') + '\nexport {loft};\n' +
    'export function stamp(spec,r,ay,wy,z){const isNose=true,x=0,twin=false;\n' +
    exterior.slice(835,845).join('\n') + '\nreturn cover;}';
}

export function clipSource(){
  return read('../../render/serviceBays.ts').slice(0,69).join('\n') + '\nexport {extract};';
}
