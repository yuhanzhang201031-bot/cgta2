import * as T from 'three';
import {Noise2D,smoothstep} from '../../shared/noise';

// Render-only finish for the fictional metro causeway. The texture aligns to
// world height, so a deep foundation does not pull the damp band downward.
const base=[168,164,154] as const;
const damp=[104,116,112] as const;
const noise=new Noise2D(16249);
let finish:T.CanvasTexture|undefined;

export function causewayFinish(){
 if(finish)return finish;
 const c=document.createElement('canvas');
 c.width=64;c.height=512;
 const g=c.getContext('2d')!,img=g.createImageData(c.width,c.height);
 for(let j=0;j<c.height;j++)for(let i=0;i<c.width;i++){
  const x=(i+.5)/c.width,y=(c.height-j-.5)/c.height*160-128;
  const bend=noise.noise(x*6,31)*.58;
  const tide=(1-smoothstep(.48,2.75,y+bend))*.83;
  const drip=smoothstep(.14,.61,noise.noise(x*22,y*.17))*.24*smoothstep(1.6,3,y)*(1-smoothstep(15,22,y));
  const grain=noise.noise(x*32,y*3.7)*7+noise.noise(x*12,y*.32)*6;
  const join=Math.max(1-smoothstep(.025,.21,Math.abs(y-8.4)),1-smoothstep(.025,.21,Math.abs(y-16.8)))*.15;
  const tint=tide+drip+join,o=(j*c.width+i)*4;
  for(let ch=0;ch<3;ch++)img.data[o+ch]=base[ch]+(damp[ch]-base[ch])*tint+grain;
  img.data[o+3]=255;
 }
 g.putImageData(img,0,0);
 finish=new T.CanvasTexture(c);finish.name='Metro causeway | concrete and tide staining';
 finish.colorSpace=T.SRGBColorSpace;finish.anisotropy=4;
 return finish;
}

export function causewayFinishUV(g:T.BufferGeometry,centerY:number,index:number){
 const {position,uv}=g.attributes;
 // BoxGeometry has four vertices for each face. Top/bottom also sample at
 // their world height; texture edge clamping just extends the damp colour
 // below the rendered waterline.
 const widths=Array.from({length:6},(_,f)=>Math.max(...Array.from({length:4},(_,j)=>uv.getX(f*4+j))));
 for(let i=0;i<position.count;i++){
  const v=(position.getY(i)+centerY+128)/160;
  const face=Math.floor(i/4),u=(index*19+face*7)%37/64+uv.getX(i)/widths[face]*.40;
  uv.setXY(i,u,v);
 }
 return g;
}
