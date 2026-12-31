import {strict as a} from 'node:assert';
import {createRequire} from 'node:module';
import {writeFileSync} from 'node:fs';
import * as T from 'three';
import {createModel,disposeModel} from '../src/client/render/models';
import {courseFace} from '../src/client/render/soloCourseCard';
import {FlightPanel,panelStyle,PANEL_ID} from '../src/client/render/flightPanel';
import {practiceFields} from '../src/client/practiceFields';
const {createCanvas}=createRequire(import.meta.url)('@napi-rs/canvas');
Object.assign(globalThis,{document:{documentElement:{dataset:{}},createElement:()=>createCanvas(1,1)}});
const m=createModel('kestrel','factory',true),panel=new FlightPanel(),style=panelStyle('kestrel');
const mesh=m.root.getObjectByName(PANEL_ID) as T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>;
const fields=practiceFields.map(f=>f.strip),aPose={speed:110,y:600,yaw:1,pitch:0,roll:0,thr:.6,gear:true};
const regions=[[45,75,150,118],[270,70,325,108],[653,87,75,89],[278,179,140,41],[442,179,142,41],[476,31,116,25],[730,59,102,143],[654,199,179,32]];
function show(f:typeof aPose,time:number,selected=0,chart=true){panel.show(m.root,style,f,time,false,chart?courseFace('kestrel',fields,fields[selected],()=>true):undefined);
 const im=mesh.material.map!.image as any,ctx=im.getContext('2d');return regions.map(([x,y,w,h])=>Buffer.from(ctx.getImageData(x,y,w,h).data));}
const A=show(aPose,1);for(const [i,delta] of [{speed:215},{pitch:.2},{y:2800},{thr:.12},{gear:false},{yaw:2.6}].entries()){
 const b=show({...aPose,...delta},3+i);for(let j=0;j<8;j++)a.equal(!A[j].equals(b[j]),j===i||(i===2&&j===7),`input ${i} region ${j}`);}
const B=show(aPose,12,1);for(let j=0;j<8;j++)a.equal(!A[j].equals(B[j]),j===6,`chosen strip ${j}`);
if(process.argv[2])writeFileSync(process.argv[2],(mesh.material.map!.image as any).toBuffer('image/png'));
panel.dispose();disposeModel(m);console.log('PASS: chart open retains six independent live controls, including analog+numeric height; selected strip changes only the chart region.');
