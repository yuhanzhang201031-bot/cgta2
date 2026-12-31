import {Shell,Plate,both,cream,ink,satin,sea,gold,red,rim,steel} from './surface';
import {emblem,grille,lamp,mirror,plate,roofFan,wheel} from './trim';

export function bus(g:Shell){
 // Recessed undertray. Lower panels stop at the wheel openings.
 const scarlet=0xe55c3c,teal=0x135763;
 g.hull([[.284,1.997,-5.514,5.51,.205],[1.102,2.03,-5.514,5.51,.19],
  [1.127,2.469,-5.57,5.57,.19],[1.29,2.469,-5.57,5.57,.19],
  [1.367,2.469,-5.57,5.57,.19],[2.815,2.469,-5.57,5.476,.19],
  [2.997,2.455,-5.51,5.43,.193],[3.128,2.201,-5.414,5.297,.149]],
  [ink,teal,cream,scarlet,ink,cream,cream]);
 for(const [a,b] of [[-5.559,-3.936],[-2.763,2.639],[3.808,5.565]]){
  g.box(0,.715,(a+b)/2,2.46,.851,b-a,teal,.081);
 }
 for(const s of both){
  const side=g.side(s,1.235,0,0);
  for(const z of [-3.352,3.224]){
   wheel(g,s,1.223,z,.492,.327);
   // A curved outline over the tyre, tucked underneath the belt moulding.
   const n=g.near?16:g.mid?8:5;
   for(let i=0;i<n;i++){
    const p=(j:number,r:number)=>[-s*z+r*Math.cos(j*Math.PI/n),.493+r*Math.sin(j*Math.PI/n)];
    side.poly([p(i,.532),p(i+1,.532),p(i+1,.588),p(i,.588)],teal,.008);
    if(g.mid)side.poly([p(i,.527),p(i+1,.527),p(i+1,.549),p(i,.549)],ink,.011);
   }
  }
  for(let j=0;j<8;j++){
   const z=-4.671+j*1.319;
   if(s===1&&(j===3||j===7))continue;
   side.pane(-s*z,2.112,1.349,1.362,.006,j===1||j===6);
   if(g.mid)side.rect(-s*z,2.434,1.225,.034,ink,.03);
  }
  if(s===1)for(const z of [-.714,4.562]){
   side.rect(-z,1.554,1.367,2.504,ink,.011,.042);
   for(const t of both){
    const a=-z+t*.315;
    side.rect(a,1.541,.593,2.38,scarlet,.015,.043);
    side.pane(a,1.644,.513,2.047,.021);
    if(g.mid)side.rect(a,.504,.574,.051,rim,.029);
    if(g.near)side.rect(a,1.353,.491,.034,ink,.037);
   }
   g.box(1.225,.344,z,.119,.061,1.413,satin);
  }
  emblem(side,-s*1.299,.818,.712,cream,scarlet);
  if(!g.mid)continue;
  mirror(g,s,1.225,2.229,5.118);
  grille(side,s*4.668,.755,1.179,.49,6);
  side.rect(-s*4.912,2.739,.709,.267,ink,.039);
  side.label('07',-s*4.912,2.734,.163,gold,.044);
  side.label('BAY',-s*1.988,.825,.216,cream);
  for(const v of [-5.19,-3.553,3.24,5.232])side.rect(-s*v,1.158,.165,.058,gold,.011);
  if(!g.near)continue;
  for(const z of [-2.556,-1.51,.097,2.439]){
   side.rect(-s*z,.755,.017,.779,ink,.013);
   side.rect(-s*(z-.199),1.004,.129,.033,rim,.012);
  }
  side.label('TIDE CITY',s*2.057,.834,.129,cream,.011);
  side.rect(s*2.039,.673,.895,.026,scarlet,.012);
  side.label('0721',s*4.651,1.203,.105,ink);
 }
 const wind=new Plate(g,[0,2.092,5.523],[1,0,0],[0,1,-.065],[0,0,1]);
 wind.pane(0,-.167,2.125,1.247,.009);
 wind.rect(0,.568,2.071,.341,ink,.011);
 if(g.mid){
  wind.label('07  QUAY',0,.563,.22,gold,.02);
  wind.rect(0,-.124,.039,1.124,ink,.038);
  for(const s of both)wind.line(s*.054,-.683,s*.839,-.524,.026,ink,.044);
 }else wind.rect(0,.563,1.313,.104,gold,.014);
 const front=g.end(1,5.565,.741),back=g.end(-1,-5.559,.741);
 for(const p of [front,back]){
  for(const s of both)lamp(p,s*.852,-.046,.368,.218,p===back);
  plate(p,'T-072',-.154);
  emblem(p,0,.14,.467,cream,scarlet);
  p.rect(0,-.328,2.204,.065,ink,.012);
 }
 const rear=g.end(-1,-5.57,2.105);
 rear.pane(0,0,2.116,1.33);
 rear.rect(0,.371,.552,.266,ink,.031);
 if(g.mid)rear.label('07',0,.368,.173,gold,.038);
 grille(back,0,.289,1.776,.128,3);
 for(const s of both)rear.rect(s*.878,.799,.133,.071,red,.018);
 g.box(0,3.213,-1.604,1.856,.237,4.798,satin,.115);
 g.box(0,3.19,2.672,1.293,.167,1.515,cream,.063);
 if(g.mid){
  const p=g.roof(3.332,-1.604);
  for(const s of both)for(const d of both)roofFan(p,s*.431,d*1.704,.397);
  grille(p,0,0,1.61,2.135,22);
  if(g.near)for(const s of both)g.box(s*1.086,3.115,0,.047,.045,10.387,rim);
 }
}
