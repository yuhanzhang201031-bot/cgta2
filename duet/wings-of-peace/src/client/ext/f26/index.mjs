// F26 public entry point. No scene mutation, registrations, loops or game imports.
import { Atelier } from './atelier.mjs';
import { drawHull } from './hulls.mjs';
import { topsides } from './topsides.mjs';
import { folio } from './folio.mjs';
export { folio };

function minas({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(6.42,1.31,1.42,.43); S(4.77,1.24,1.34,.42,.39);
  S(-6.47,1.32,1.4,.44); S(-4.88,1.22,1.32,.433,.35);
  for(const side of [-1,1])S(-.68,.86,1.259,.41,.06,side*.97);
  C(1.87,1.04,1.99,3.91,.394,{windows:false});
  C(3.23,1.427,1.71,1.25,.358,{rail:true});
  C(3.22,1.785,1.04,1.01,.364,{round:true});
  G(3.14,2.194,1.854,1.046);
  C(3.24,2.194,.848,.756,.284);
  C(-2.513,.733,1.82,2.669,.665,{windows:false});
  C(-3.34,1.398,1.113,.833,.32,{rail:true});
  F(1.041,1.434,.684,.727,1.508,-.084);
  F(-1.91,1.39,.56,.689,1.246,-.08);
  B(1.143,1.517,.709,1.075);B(-2.049,1.485,.653,.888);
  const a=M(2.445,1.434,3.905,'tripod',true),b=M(-3.258,1.69,1.79);
  finish(a,b);
}
function danton({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(5.725,1.35,1.526,.51); S(-5.712,1.403,1.5,.506);
  C(.332,1.058,1.779,6.587,.42,{windows:false,cut:.676});
  for(const side of [-1,1])for(const z of [2.81,-.3,-2.51])S(z,.669,.887,.391,.01,side*1.096);
  C(3.698,1.069,1.36,1.928,.59,{round:true,windows:false});
  C(3.84,1.658,1.628,1.626,.38,{round:true,rail:true});
  C(3.73,2.038,.997,1.05,.328,{round:true});
  G(3.689,2.416,1.4,1.424,true);
  C(-3.689,.765,1.338,1.675,.787,{round:true});
  C(-3.723,1.552,.919,1.128,.301,{round:true,rail:true});
  for(const z of [2.418,1.617,.816])F(z,1.475,.531,.573,1.429,-.042,.151);
  for(const z of [-1.42,-2.221])F(z,1.475,.573,.596,1.292,-.043,.15);
  B(-.272,1.555,.607,1.112);
  finish(M(3.329,1.495,3.62,'pole',true),M(-3.433,1.481,3.263));
}
function viribus({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(5.993,1.524,1.521,.506); S(4.38,1.428,1.442,.48,.423);
  S(-5.942,1.524,1.521,.506); S(-4.344,1.428,1.442,.48,.425);
  C(-.03,.931,2.402,6.144,.518,{windows:false,cut:.48});
  C(.035,1.449,1.279,3.518,.206,{windows:false});
  C(2.483,1.44,1.434,1.791,.642,{cut:.784});
  G(2.493,2.129,2.108,1.024);
  C(2.727,2.129,1.12,1.059,.379,{round:true});
  C(-2.625,1.44,1.263,1.528,.457,{round:true,rail:true});
  F(.719,1.646,.732,.836,1.476,-.012);F(-.528,1.646,.734,.824,1.476,-.012);
  B(.844,1.526,.956,1.027);B(-.87,1.526,.956,1.008);
  finish(M(1.927,1.53,3.716,'pole',true),M(-1.93,1.446,3.658));
}
function nevada({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(6.848,1.62,1.75,.463); S(4.943,1.296,1.48,.48,.413);
  S(-6.901,1.645,1.758,.471); S(-4.983,1.359,1.486,.48,.392);
  C(.631,1.142,2.18,5.204,.416,{windows:false,cut:.14});
  C(3.141,1.144,1.711,1.82,.747,{cut:.624});
  C(3.385,1.891,1.203,1.176,.378,{rail:true});
  G(3.267,2.299,1.816,1.052);
  C(-3.132,.804,1.858,1.858,.591,{windows:false});
  C(-3.636,1.393,.871,.826,.369,{round:true});
  F(.424,1.544,1.051,1.24,1.963,-.093,.24);
  B(.871,1.636,.803,.912);B(-.749,1.636,.812,1.03);
  finish(M(2.155,1.535,3.978,'cage',true),M(-2.759,1.381,3.729,'cage'));
}
function fuso({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(7.87,1.486,1.64,.495);S(6.075,1.349,1.508,.465,.416);
  S(1.657,1.303,1.37,.413);S(-2.213,1.332,1.42,.44);
  S(-6.531,1.452,1.42,.435,.427);S(-8.285,1.457,1.59,.478);
  C(3.797,1.037,1.946,2.421,.624,{windows:false,cut:.57});
  C(3.772,1.649,.531,.697,1.736,{windows:false,cut:.63});
  const steps=[
    [3.752,1.66,1.934,1.846],[3.84,2.027,2.276,1.602],
    [3.66,2.414,1.86,1.361],[3.633,2.786,1.693,1.633],
    [3.677,3.172,1.959,1.307],[3.749,3.56,1.435,1.187],
    [3.624,3.936,1.706,1.372],[3.581,4.318,1.22,1.122],
    [3.568,4.693,1.014,1.213],[3.509,5.064,1.257,1.054]];
  steps.forEach(([z,y,w,e],i)=>{
    G(z,y,w,e,i===1||i===5);
    C(z,y,w*(i%2?.54:.69),e*.71,.334,{windows:i%3!==2,cut:.614});
  });
  C(-.352,1.038,2.247,1.889,.502,{windows:false});
  F(-.391,1.532,1.06,1.236,1.936,-.492,.311);
  B(-.146,1.615,.873,1.021);
  C(-4.246,1.023,1.844,2.271,.646,{windows:false});
  C(-4.11,1.669,1.409,1.62,.491,{rail:true});
  C(-4.104,2.158,.991,1.021,.67,{round:true});
  G(-4.137,2.892,1.67,1.072);
  C(-4.13,2.891,.715,.748,.371);
  finish(M(3.476,5.349,1.062,'pole',true),M(-4.099,2.174,2.04,'tripod'));
}
function nelson({cabin:C,shoulder:S,stack:F,mast:M,boats:B,finish,gallery:G}) {
  S(7.208,1.693,1.736,.491);S(5.109,1.682,1.734,.505,.424);
  S(2.95,1.687,1.721,.485,.028);
  C(-2.979,.987,2.148,7.199,.444,{windows:false,cut:.31});
  C(-.429,1.424,2.157,2.304,.609,{windows:false,cut:.309});
  C(-.297,2.032,1.464,1.794,1.013,{windows:true,cut:.331});
  G(-.327,3.114,1.984,2.018);
  C(-.352,3.113,1.555,1.86,.461,{rail:true,cut:.353});
  C(-.479,3.572,1.318,1.332,.392,{cut:.274});
  G(-.466,4.011,1.627,1.581);
  C(-.477,4.007,.835,.944,.388,{round:true});
  F(-3.483,1.417,1.185,1.606,2.109,-.218,.234);
  C(-5.791,1.426,1.298,1.578,.406,{rail:true});
  C(-6.521,.996,1.263,1.561,.418,{round:true});
  B(-2.141,1.511,.784,.88); B(-4.612,1.514,.777,.902);
  finish(M(-.609,4.354,.986),M(-5.693,1.803,3.131,'tripod',true));
}
const plans=[minas,danton,viribus,nevada,fuso,nelson];

export function buildF26(id,level='near') {
  const i=folio.findIndex(s=>s.id===id);
  if(i<0)throw new RangeError('Unknown F26 exhibit');
  if(level!=='near'&&level!=='far')throw new RangeError('Expected near or far');
  const m=new Atelier(level==='near'),s={...folio[i],ordinal:i};
  drawHull(m,s);
  plans[i](topsides(m,s));
  const group=m.build(id);
  group.userData={id,level,series:'F26'};
  return group;
}
export function releaseF26(group) {
  group.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.map?.dispose();o.material.dispose();}});
}
