import {Studio} from './studio';
import type {Palette} from './workshop';
import {f22,f35a,hornet,phantom} from './english';
import {flanker,felon,gripen,rafale} from './europe';
import {j20,j16,j35,j10c} from './chinese';

type Study=[(art:Studio)=>void,Palette['language'],string,string,string,string];
const studies = new Map<string,Study>([
  ['f22',[f22,'en','#454a50','#212729','#a5fff1','#fbb15a']],
  ['f35a',[f35a,'en','#4b5357','#23292f','#91daf5','#e7c46e']],
  ['fa18e',[hornet,'en','#616c70','#303a3e','#a4edc9','#ffca6e']],
  ['f4e',[phantom,'en','#57554c','#2b2d29','#a9e9a1','#f2ab69']],
  ['su27',[flanker,'ru','#5da89f','#256862','#afe6b1','#ffc173']],
  ['su57',[felon,'ru','#444b53','#171c21','#83e2f1','#ecb36e']],
  ['rafale',[rafale,'fr','#484949','#242327','#ffca83','#94ebe3']],
  ['gripen',[gripen,'sv','#555f64','#2b353b','#fde09a','#8fe6d2']],
  ['j20',[j20,'zh','#434d53','#171f26','#92eed8','#efca79']],
  ['j16',[j16,'zh','#636c74','#353c44','#9ae0ff','#ffd49b']],
  ['j35',[j35,'zh','#3c454e','#181e24','#c4e6fb','#debd7b']],
  ['j10c',[j10c,'zh','#535654','#272d31','#c3eda4','#ffbc85']]
]);

// Static preview only. Unknown IDs never request a canvas.
export function createE5Series2(id:string,make:()=>HTMLCanvasElement,detail:0|1=0){
  const config=studies.get(id);
  if(!config)return;
  const [layout,language,top,base,light,accent]=config;
  const art=new Studio(id,{language,top,base,light,accent,ink:'#f4f0d9'},make(),detail===1);
  layout(art);
  return art.finish();
}
