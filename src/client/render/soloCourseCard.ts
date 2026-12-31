// A paper-course diagram for fictional solo trainers. Only authored, fixed
// land strips can be passed in. This is not a sensor or a moving-world map.
type Strip = Readonly<{x:number; z:number}>;
type Pen = CanvasRenderingContext2D;
export type SoloCourseFace = (c:Pen, seconds:number) => void;
export function courseFace(airframe:string, fields:readonly Strip[], active:Strip, still:()=>boolean):SoloCourseFace|undefined {
  if (!['kestrel','horizon','heron'].includes(airframe)) return;
  const chart=airframe!=='heron' && fields.length>0;
  const speed=airframe==='horizon'?1/2:1/5;
  // Chart north is -Z. Use a single scale so diagonal courses stay truthful.
  const x=fields.map(f=>f.x), z=fields.map(f=>f.z);
  const l=Math.min(...x),r=Math.max(...x),t=Math.min(...z),b=Math.max(...z);
  const scale=Math.min(123/Math.max(1,r-l),69/Math.max(1,b-t));
  const marks=fields.map((f,i)=>({x:735+(f.x-(l+r)/2)*scale,y:141+(f.z-(t+b)/2)*scale,
    n:String(i+1).padStart(2,'0'),chosen:f===active}));
  return (c,time)=>{
    c.save();
    c.fillStyle='#07191d';c.fillRect(650,30,167,200);
    c.textBaseline='middle';c.textAlign='left';
    c.font='bold 16px monospace';c.fillStyle=chart?'#a4dddf':'#adbab3';
    c.fillText(chart?'ROUTE / SIM':'FLIGHT LOG',655,47);
    if(!chart){
      // No scope, scan or dots on the transport. A static plate, not a dead instrument.
      c.strokeStyle='#486061';c.strokeRect(657,74,151,128);
      c.fillStyle='#92a4a2';c.font='bold 14px monospace';c.fillText('LOCAL TRAINER',668,100);
      for(let i=0;i<3;i++){c.fillStyle='#314747';c.fillRect(669,125+i*22,122-i*11,2);}
    } else {
      c.fillStyle='#102b30';c.fillRect(656,76,154,121);
      c.strokeStyle='#213f44';c.lineWidth=1;
      for(let i=0;i<6;i++){c.beginPath();c.moveTo(660+i*28,78);c.lineTo(660+i*28,194);c.stroke();}
      for(let i=0;i<5;i++){c.beginPath();c.moveTo(657,82+i*27);c.lineTo(808,82+i*27);c.stroke();}
      const brush=658+((still() ? .42 : time*speed)%1)*147;
      c.fillStyle='#c3eceb15';c.fillRect(brush-4,77,4,119);
      c.fillStyle='#b1e7e970';c.fillRect(brush,77,2,119);
      if(marks.length>1){c.lineWidth=2;c.strokeStyle='#68949a';c.setLineDash([3,4]);c.beginPath();
        marks.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));c.stroke();c.setLineDash([]);}
      c.font='bold 12px monospace';
      for(const p of marks){
        c.fillStyle=p.chosen?'#ffd394':'#a4dcdf';c.fillRect(p.x-3.5,p.y-3.5,7,7);
        if(p.chosen){c.strokeStyle='#eab777';c.lineWidth=1.5;c.strokeRect(p.x-7,p.y-7,14,14);}
        c.fillText(p.n,p.x-7,p.y-15);
      }
      c.fillStyle='#b8d4cf';c.font='bold 13px monospace';
      const selected=marks.find(p=>p.chosen);
      c.fillText(selected?'STRIP '+selected.n:'LAND STRIPS',658,215);
      c.fillStyle='#82adaf';c.textAlign='right';c.fillText('N ↑',808,215);
    }
    c.restore();
  };
}
