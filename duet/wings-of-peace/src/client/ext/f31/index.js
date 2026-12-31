import * as T from 'three';
import {Batch,finish} from './geometry.js';
import {hayrick,milk,estate,bakery} from './road.js';
import {crawler,tipper,wire,trestle} from './yard.js';

const build=[hayrick,milk,estate,bakery,crawler,tipper,wire,trestle];
export const catalogue=Object.freeze([
 ['hayrick','麦垛','草料篷车','Canvas hay lorry','运输','长车头与四段帆布篷，后挡板上方露出扎好的方草捆。'],
 ['milk','白溪','鲜奶罐车','Dairy tanker','补给','双后轴、椭圆奶罐和束带，尾部带固定短梯。'],
 ['estate','榆湾','木框旅行车','Wooden estate car','运输','低矮的木饰侧板，车顶捆扎三件行李，车尾外挂备胎。'],
 ['bakery','晨炉','流动面包房','Travelling bakery','补给','烟囱、条纹遮篷和两层烤面包架，停放时打开侧摊。'],
 ['crawler','赭石','履带推土机','Canopy crawler','工程','敞开式遮棚、短履带和带弧度的宽铲。'],
 ['tipper','砾雀','前斗翻车','Front skip dumper','工程','偏置单座，前方的敞口斜斗盛着大小不一的碎石。'],
 ['wire','赤轮','卷线拖拉机','Reel tractor','工程','高低轮拖拉机与双轮挂车，橙色卷盘上绕着深色线圈。'],
 ['trestle','松架','木材跨运车','Timber straddle carrier','运输','驾驶室偏向一侧，木料从高架门框下方伸出。']
].map(([key,name,type,en,category,detail],i)=>Object.freeze({id:'f31-'+key,no:String(i+1).padStart(2,'0'),name,type,en,category,detail})));
export function makeGeometry(id,level=0){
 const i=catalogue.findIndex(e=>e.id===id);
 if(i<0)throw new RangeError('Unknown F31 visual ID');
 const batch=new Batch(level);build[i](batch);
 const geometry=batch.done();geometry.name=id+'-L'+level;return geometry;
}
export function makeVehicle(id,level=0){
 const mesh=new T.Mesh(makeGeometry(id,level),finish());
 mesh.name=mesh.geometry.name;mesh.castShadow=mesh.receiveShadow=true;return mesh;
}
export function makeVehicleLOD(id){
 const lod=new T.LOD();lod.name=id;
 const near=makeVehicle(id);const r=near.geometry.boundingSphere.radius;
 lod.addLevel(near,0);
 for(const level of [1,2]){
  const shell=new T.Mesh(makeGeometry(id,level),near.material);
  shell.name=shell.geometry.name;shell.castShadow=shell.receiveShadow=true;shell.visible=false;
  lod.addLevel(shell,r*(level===1?10:25),.09);
 }
 return lod;
}
export function disposeVehicle(root){
 root.removeFromParent();const mats=new Set();
 root.traverse(o=>{if(o.isMesh){o.geometry.dispose();mats.add(o.material)}});
 for(const mat of mats)mat.dispose();
}
