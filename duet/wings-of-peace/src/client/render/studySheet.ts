import type { OrthoStudy } from './ortho';
import { BRAND_CAPS } from '../brand';
export const SHEET_RATIO=1.72;
export const numberTag=(n:number)=>n.toFixed(2).replace(/\.?0+$/,'');
export type PlateLabels={name:string;order:number;source:string;beam:number;legend:string;unit:string;bowLeft?:boolean};
/**
 * Orthographic art, not a builder's plan. Metric labels report only overall
 * shell length and beam; u = uncalibrated game units. Both views have the
 * same pixels per unit; compute a shared fit before placing any annotation.
 */
export function studySheet(target:HTMLCanvasElement, model:OrthoStudy, labels:PlateLabels) {
  const w=target.width,h=target.height=Math.round(w/SHEET_RATIO);
  const c=target.getContext('2d')!;
  c.clearRect(0,0,w,h);
  const bg=c.createLinearGradient(0,0,w,h);
  bg.addColorStop(0,'#142f45');bg.addColorStop(1,'#081b2e');
  c.fillStyle=bg;c.fillRect(0,0,w,h);
  const line=(x1:number,y1:number,x2:number,y2:number,color:string,thick=.00068)=>{
    c.strokeStyle=color;c.lineWidth=Math.max(.82,w*thick);c.beginPath();c.moveTo(w*x1,w*y1);c.lineTo(w*x2,w*y2);c.stroke();
  };
  const type=(s:string,x:number,y:number,size:number,col:string,anchor:CanvasTextAlign='left',weight=600,width?:number)=>{
    c.fillStyle=col;c.font=(Math.round(weight/100)*100)+' '+(w*size)+'px "Segoe UI","Noto Sans CJK SC",system-ui,sans-serif';
    c.textAlign=anchor;c.textBaseline='middle';c.fillText(s,w*x,w*y,w*(width??1));
  };
  const light='#e3eff3',dim='#a9bfcd',orange='#ffd08a',blue='#87d2d7';
  for(let i=0;i<=64;i++){
    const tone=i%4===0?'#234156':'#1a374d';
    line(i/64,.067,i/64,.516,tone,.00044);
    if(i<29)line(0,.067+i/64,1,.067+i/64,tone,.00044);
  }
  line(.024,.065,.976,.065,'#37536a');
  line(.024,.516,.976,.516,'#37536a');
  type('SH / '+String(labels.order).padStart(2,'0'),.032,.033,.014,orange);
  type(labels.name,.126,.033,.0235,light,'left',650,.606);
  type('DOCKYARD   /   MATCHED SCALE',.965,.033,.011,dim,'right');
  const {maxY,minY}=model.bounds;
  // Reserve the label row above the tallest point. Keep the full hull
  // clear of the plan even for tall profiles and wide historical hulls.
  const width=Math.min(.812, .251*model.length/(maxY-minY), .112*model.length/labels.beam);
  const left=.47-width/2,right=.47+width/2,plan=.445;
  const ppm=width/model.length,half=labels.beam*.5*ppm;
  const sea=.366+minY*ppm;
  const buffer=document.createElement('canvas');
  buffer.width=w;buffer.height=h;
  for(const [center,elev] of [[sea,0],[plan,Math.PI/2]]){
    model.draw(buffer,{az:labels.bowLeft?0:Math.PI,elev,frame:[left,right,center*w/h]});
    const work=buffer.getContext('2d')!;
    work.save();work.globalCompositeOperation='source-atop';work.fillStyle='rgba(192,220,236,.17)';work.fillRect(0,0,w,h);work.restore();
    c.drawImage(buffer,0,0);
  }
  c.setLineDash([w*.004,w*.0035]);
  line(.034,sea,.933,sea,blue,.00072);
  line(.034,plan,right+.008,plan,'rgba(117,190,197,.68)',.00061);
  for(const x of [left,right]){line(x,.103,x,sea,'#648399',.0006);line(x,sea+.01,x,plan+half,'#648399',.0006);}
  c.setLineDash([]);
  const arrow=(x:number,y:number,angle:number)=>{
    const dx=Math.cos(angle)*.009,dy=Math.sin(angle)*.009;
    for(const s of [-1,1])line(x,y,x+dx+dy*.34*s,y+dy-dx*.34*s,orange,.0012);
  };
  const dimY=.091;
  line(left,.081,left,.103,orange);line(right,.081,right,.103,orange);
  line(left,dimY,.4,dimY,orange);line(.54,dimY,right,dimY,orange);
  arrow(left,dimY,0);arrow(right,dimY,Math.PI);
  type('L  '+numberTag(model.length)+' '+labels.unit,.47,dimY,.015,orange,'center');
  const bx=right+.022;
  line(bx,plan-half,bx,plan+half,orange);
  for(const y of [plan-half,plan+half])line(right+.004,y,bx+.011,y,orange);
  arrow(bx,plan-half,Math.PI*.5);arrow(bx,plan+half,-Math.PI*.5);
  type('B',bx+.046,plan-.011,.014,orange,'center');
  type(numberTag(labels.beam)+' '+labels.unit,bx+.046,plan+.01,.0117,orange,'center');
  type('01   /   PROFILE',.031,.132,.011,dim);
  type('02   /   PLAN',.031,.379,.011,dim);
  type('WL',.966,sea,.0105,blue,'right');
  type(labels.legend,.033,.541,.0132,light,'left',560,.45);
  type(labels.source,.968,.541,.013,dim,'right',540,.434);
  type(BRAND_CAPS+'    /    DOCKYARD      ·      GAME MESH, NOT A CONSTRUCTION DRAWING',.033,.563,.0091,dim);
  return {left,right,profileTop:sea-maxY*ppm,profileBottom:sea-minY*ppm,planTop:plan-half,planBottom:plan+half};
}
