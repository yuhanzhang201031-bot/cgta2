// Per-type preview sheets: cockpit view with the HUD over a matching outside
// horizon, the HUD glass on its own, and the panel at four flight states.
import * as T from 'three';
import {createCanvas,loadImage} from '@napi-rs/canvas';
import * as fs from 'node:fs';
import {galleryCabin} from '../src/client/render/galleryCabin';
import {SPECS} from '../src/client/render/galleryCabinSpecs';
import {W,H} from '../src/client/render/galleryCabinFaces';
import {HUDS} from '../src/client/render/hudSymbology';
import {SAMPLES,fly} from './sim';
import {view} from './view';

const out=process.argv[2]!,only=process.argv[3]?.split(',');fs.mkdirSync(out,{recursive:true});
(globalThis as any).document={createElement:()=>createCanvas(1,1)};
(globalThis as any).matchMedia=()=>({matches:false});
const make=()=>createCanvas(W,H) as unknown as HTMLCanvasElement;
const level={name:'level',label:'平飞 650 km/h · 2000 m · 俯仰 +4° · 坡度 20°',V:180,alt:2000,pitchDeg:4,bankDeg:20,g:1.06,thr:.75,ab:false,gear:false,hdg:40};
const FONT='"DejaVu Sans","Noto Sans CJK SC","WenQuanYi Zen Hei",sans-serif';
(async()=>{
for(const spec of SPECS){
 const id=spec.id;if(only&&!only.includes(id))continue;
 const seat=new T.Object3D(),cab=galleryCabin({id,seat},new T.MeshBasicMaterial(),make)!;
 const face=createCanvas(W,H),fc=face.getContext('2d') as unknown as CanvasRenderingContext2D;
 const sheet=createCanvas(1800,1060),c=sheet.getContext('2d');c.fillStyle='#0e1112';c.fillRect(0,0,1800,1060);
 c.fillStyle='#ece8d8';c.font='bold 26px '+FONT;c.fillText(`${spec.name}  ·  ${id}`,20,36);
 c.font='15px '+FONT;c.fillStyle='#b9c2bf';
 const hud=HUDS[id];
 c.fillText(`仪表：${spec.basis}`.slice(0,118),20,62);
 c.fillText(`平显：${hud?hud.basis:'真机没有平显'}`.slice(0,118),20,84);
 c.fillText(`单位：${spec.theme.units==='imp'?'节 / 英尺 / 磅':'公里每小时 / 米 / 公斤'}    布局依据：${spec.fid==='photo'?'按公开照片/手册图':spec.fid==='partial'?'主要显示器已知，细节补全':'公开资料很少，推断'}`,20,106);
 // cockpit view, level flight
 const {v}=fly(id,level,8);cab.draw(fc,v);
 const vw=view(seat,face,1000,600,1,90,0,level.pitchDeg,level.bankDeg);
 c.drawImage(vw as any,20,120,1000,600);c.fillStyle='#ece8d8';c.font='14px '+FONT;c.fillText('座舱视角（软件渲染近似）：'+level.label,24,740);
 // HUD glass alone, turn state
 if(cab.hud){const t=fly(id,SAMPLES[0]!,8);cab.draw(fc,t.v);const img=(seat.getObjectByName('gallery-hud') as any).material.map.image;
  const sc=Math.min(740/img.width,600/img.height),hw=img.width*sc,hh=img.height*sc;c.fillStyle='#0b1a2a';c.fillRect(1040,120,740,600);
  c.drawImage(img,1040+(740-hw)/2,120+(600-hh)/2,hw,hh);c.fillStyle='#ece8d8';c.fillText('平显画面：'+SAMPLES[0]!.label,1044,740);}
 else{c.fillStyle='#8b9592';c.font='18px '+FONT;c.fillText('真机没有平显（不加）',1240,420);}
 // panel at four states
 for(const [k,s] of SAMPLES.entries()){const r=fly(id,s,12);cab.draw(fc,r.v);
  const x=20+(k%4)*440,y=760;c.drawImage(face as any,x,y+20,432,144);c.fillStyle='#cfd6d2';c.font='13px '+FONT;c.fillText(s.label,x,y+12);}
 c.fillStyle='#7f8a87';c.font='13px '+FONT;c.fillText('读数全部来自游戏：速度、高度、姿态、航向、油门、加力、起落架；过载由速度矢量变化测得；迎角按游戏升力规则推算；发动机按发动机数据的转速模型；燃油固定为半油参考值（游戏不耗油）。',20,1000);
 c.fillText('图为自写的简易渲染器出图，只看比例和摆位；没有在浏览器或手机上打开过。',20,1022);
 fs.writeFileSync(`${out}/${id}.png`,sheet.toBuffer('image/png'));
 cab.dispose();
}
})();
