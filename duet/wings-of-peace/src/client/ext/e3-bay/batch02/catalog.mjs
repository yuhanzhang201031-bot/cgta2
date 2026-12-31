// Read only the approved fields of the twelve v0 visual records.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import ts from 'typescript';
const reviewed={
  '../../../render/airkit.ts':'c75cd1985fe3667a97903fc63f6b2b6e239e777013a48a6995208732ad3dc5e9',
  '../../newjets/buildJet.js':'2655b0c1978664b77e4a83e79f2f8c73c29f1807e7d29089d8e42fd70bac2245',
  '../../newjets/specs.js':'cf2ced45f6c60d04c2165c2fb40452b50f0febd6d603d12cc7bfa89f274ca891',
  '../../coldwar/specs.js':'1cc76668813f03bba40cce0dc8c91d8400ecd911f3cf56c9a82096515ad999f0',
  '../../coldwar/shape.js':'2bdd25c30d1461fcb554ff0e68c29cb559e38b0e72dacddbdf004e396a18b9e8'
};
function lines(key){
  const s=readFileSync(new URL(key,import.meta.url),'utf8').replaceAll('\r\n','\n');
  if(createHash('sha256').update(s).digest('hex')!==reviewed[key])
    throw Error('Need unmodified v0 visual source '+key);
  return s.split('\n');
}
lines('../../../render/airkit.ts');
const base=lines('../../newjets/specs.js'), cold=lines('../../coldwar/specs.js');
const surface=lines('../../newjets/buildJet.js'), shape=lines('../../coldwar/shape.js');
const selected={
  mig29:[17,32], tornado:[119,133], f5e:[155,168], viggen:[175,188], kf21:[195,206],
  mig25:[116,128,104],su15:[153,163,107],su24:[183,196,109],yak38:[199,210,110],
  su47:[243,256,113],f101:[287,300,116],yf23:[439,449,127]
};

function plain(p){
  if(ts.isNumericLiteral(p))return Number(p.text);
  if(ts.isStringLiteral(p))return p.text;
  if(p.kind===ts.SyntaxKind.TrueKeyword||p.kind===ts.SyntaxKind.FalseKeyword)
    return p.kind===ts.SyntaxKind.TrueKeyword;
  if(ts.isPrefixUnaryExpression(p)&&p.operator===ts.SyntaxKind.MinusToken)return -plain(p.operand);
  if(ts.isArrayLiteralExpression(p))return p.elements.map(plain);
  if(ts.isObjectLiteralExpression(p))return Object.fromEntries(p.properties.map(f=>{
    if(!ts.isPropertyAssignment(f))throw Error('Unexpected visual structure');
    return [f.name.text,plain(f.initializer)];
  }));
  if(ts.isCallExpression(p)&&p.expression.text==='ki')return plain(p.arguments[0]);
  if(ts.isCallExpression(p)&&p.expression.text==='spine')return null;
  throw Error('Unexpected literal in '+ts.SyntaxKind[p.kind]);
}
function fields(source,allowed){
  const tree=ts.createSourceFile('v0.ts','const o={'+source+'\n}',ts.ScriptTarget.ESNext);
  if(tree.parseDiagnostics.length)throw Error('v0 literal parse failed');
  const obj=tree.statements[0].declarationList.declarations[0].initializer;
  return Object.fromEntries(obj.properties.filter(p=>!allowed||allowed.has(p.name?.text))
    .map(p=>[p.name.text,plain(p.initializer)]));
}
const readKeys=new Set('body wings lex stab canard fins canopy intakes pods ventral gear noz'.split(' '));
const depth=fields(cold.slice(485,489).join('\n'),new Set(Object.keys(selected)));
export function catalog(){
  const items={};
  for(const [id,[first,last,trim]] of Object.entries(selected)){
    const rows=(trim?cold:base).slice(first-1,last);
    if(!rows[0].includes("id: '"+id+"'"))throw Error('v0 record mismatch '+id);
    const L=Number(rows[0].match(/\bL:\s*([.\d]+)/)[1]);
    const s=fields(rows.slice(1).join('\n'),readKeys);
    if(!s.gear.nose||s.gear.nose.x||s.gear.nose.door===false)throw Error('No centered paint face '+id);
    const sh=trim?fields(shape[trim-1])[id]:null;
    if(trim&&!sh)throw Error('missing shape '+id);
    if(id==='yf23')s.fins=fields(shape[167]).yf23.fins;
    if(id==='su47')s.ventral=fields(shape[166]).su47.ventral;
    if(id==='mig25')s.canopy.h=.373;
    const nose=s.gear.nose;
    const k=fit(s,L);
    const {body,wings,lex,stab,canard,fins,canopy,intakes,pods}=s;
    items[id]={L,k,body,wings,lex,stab,canard,fins,canopy,intakes,pods:pods?.filter(Boolean),depth:depth[id],sh,
      sample:{z:L/2-nose.zf*k,t:nose.zf/L,r:nose.r,twin:!!nose.twin,base:s.gear.ground}};
  }
  return items;
}
// v0 display-space bounds only.
function fit(s,L){
  let k=1;
  for(const a of s.noz)if(a.kind==='round')k=Math.min(k,(L-.62*a.len)/a.zf);
  for(const q of [...s.wings,s.lex,s.stab,s.canard,...s.fins,s.ventral])
    if(q&&!q.swing)k=Math.min(k,L/Math.max(q.le0+q.c0,q.le1+q.c1));
  return k;
}
export function visualHelpers(){
  // Verified pure geometry only. Do not load either source as a module.
  return ["import * as THREE from 'three';",surface.slice(27,97).join('\n'),
    shape.slice(17,61).join('\n'), 'export {loft};',
    'export function oldFace({r,twin,z,base},ay){const spec={},x=0,isNose=true,wy=base+r;',
    surface.slice(835,845).join('\n'),'return cover;}'].join('\n');
}
