import type { OrthoStudy,Pose } from './ortho';
/**
 * Optional sea-level studio backdrop in the viewer only. Unlike a flipped
 * screenshot the mirror is a second orthographic projection from below the
 * plane. It lines up at any yaw. Only requested when a drag has finished;
 * nothing here runs in the match or in the idle frame loop.
 */
type View={cx:number;cy:number;ppm:number};
const sat=(n:number)=>Math.min(1,Math.max(0,n));
export function seaStudy(target:HTMLCanvasElement, model:OrthoStudy, pose:Pose,
                         frame:View, beam:number) {
  const ctx=target.getContext('2d')!;
  const {cx,cy,ppm}=frame;
  const {elev,az,fast}=pose;
  const W=target.width,H=target.height;
  const sin=Math.sin(elev),cos=Math.cos(elev),ca=Math.cos(az),sa=Math.sin(az);
  // High views see a continuous water plane. At the waterline, leave a
  // narrow band for the far shore and a glint below the sky.
  const reach=ppm*(Math.abs(sa)*beam*.54+Math.abs(ca)*model.length*.52);
  const horizon=Math.floor(Math.min(H*.91,cy-H*.047-sin*(reach+H*.65)));
  const y0=Math.max(0,horizon);
  const ocean=document.createElement('canvas');
  ocean.width=W;ocean.height=H;
  const c=ocean.getContext('2d')!;
  let seed=78773;
  const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)>>>0)/4294967296;
  if(horizon>0){
    const sky=c.createLinearGradient(0,0,0,y0+1);
    sky.addColorStop(0,'#668da8');sky.addColorStop(.48,'#b0cad5');
    sky.addColorStop(.88,'#e8e7d9');sky.addColorStop(1,'#f3e3c9');
    c.fillStyle=sky;c.fillRect(0,0,W,y0+1);
    const glow=c.createRadialGradient(W*.816,y0*.67,0,W*.816,y0*.67,W*.45);
    glow.addColorStop(0,'#fff2c9bb');glow.addColorStop(1,'#f8e2b200');
    c.fillStyle=glow;c.fillRect(0,0,W,y0);
    if(!fast){
      for(let i=0;i<72;i++){
        const x=rnd()*W,y=(.16+rnd()*.76)*y0;
        const r=(.023+rnd()*.091)*W;
        c.save();c.translate(x,y);c.scale(1,.052+rnd()*.093);
        const puff=c.createRadialGradient(0,0,0,0,0,r);
        puff.addColorStop(0,'#fffbea31');puff.addColorStop(1,'#f6f3e800');
        c.fillStyle=puff;c.fillRect(-r,-r,r*2,r*2);c.restore();
      }
    }
    // Atmospheric silhouettes, with multiple frequency bands for the ridges.
    for(let j=0;j<3;j++){
      c.beginPath();c.moveTo(0,y0);
      let v=0;
      for(let i=0;i<=800;i++){
        const u=i/800;
        v=v*.92+(rnd()-.5)*.006;
        const range=.012+.026*Math.sin(9.91*u+4.4*j)+.009*Math.cos(24*u+3.2*j)+
          .006*Math.sin(68*u+1.1*j)+.002*Math.cos(223*u+.1*j)+v;
        const fall=(1-j*.26)*(.72+.62*Math.cos(4.49*u+2.69*j));
        c.lineTo(W*u,y0-H*Math.max(0,.008+range)*fall);
      }
      c.lineTo(W,y0);c.closePath();c.fillStyle=['#8a9fac62','#6f899659','#536f845d'][j];c.fill();
    }
  }
  let gradient=c.createLinearGradient(0,Math.max(-H,horizon),0,H);
  gradient.addColorStop(0,'#8baab5');gradient.addColorStop(.24,'#47788f');
  gradient.addColorStop(.57,'#325f76');gradient.addColorStop(1,'#24475f');
  c.fillStyle=gradient;c.fillRect(0,y0,W,H-y0);
  if(!fast){
    // A small height field: layered, stretched waves with an off-axis sun path.
    // The mirror uses a half-size canvas to keep RAM bounded on mobile.
    const wet=model.contactLine(cy,ppm,elev);
    const mirror=document.createElement('canvas');
    const scale=Math.min(.64,1050/W);
    mirror.width=Math.max(1,Math.round(W*scale));mirror.height=Math.max(1,Math.round(H*scale));
    const bounds=ppm*model.length*.5;
    let reflected:Uint8ClampedArray|undefined;
    if(cos>.23){
      model.draw(mirror,{az,elev:-elev,afloat:true,frame:[(cx-bounds)/W,(cx+bounds)/W,(H-cy)/H],fast:true});
      reflected=mirror.getContext('2d')!.getImageData(0,0,mirror.width,mirror.height).data;
    }
    const w=mirror.width,h=mirror.height;
    const img=c.getImageData(0,y0,W,H-y0),rgb=img.data;
    const grid=new Float32Array(256*256);
    for(let j=0;j<grid.length;j++)grid[j]=rnd()-.5;
    const noise=(x:number,y:number)=>{
      const a=Math.floor(x),b=Math.floor(y);
      const x0=(a&255),x1=(a+1)&255,y0=(b&255)<<8,y1=((b+1)&255)<<8;
      const u=x-a,v=y-b;
      return (grid[x0+y0]*(1-u)+grid[x1+y0]*u)*(1-v)+(grid[x0+y1]*(1-u)+grid[x1+y1]*u)*v;
    };
    const sx=w/W,sy=h/H,inv=1/Math.max(11,H-horizon);
    const hullDepth=Math.max(.028,sin);
    for(let r=y0;r<H;r++){
      const fv=(r-horizon)*inv;
      const back=1/(.148+fv+.48*sin);
      const oy=47*Math.log(.16+fv+.54*sin);
      const height=.6+Math.max(0,fv)*.87;
      const mirrorShare=.51*cos*cos;
      const crest=(r-y0)/(H-y0);
      const reflectionFocus=.814+Math.sin(oy*.63)*.013;
      const ox=19+Math.cos(oy*.31)*.588;
      for(let j=0,k=(r-y0)*W*4;j<W;j++,k+=4){
        const u=j/W;
        const a=u*12*back+ox;
        const low=noise(a,oy),mid=noise(a*2.91+.5*low,oy*2.23);
        const high=noise(a*9.32,oy*4.03+mid*.61);
        const ripple=low*.68+mid*.67+high*.43;
        const delta=Math.abs(u-reflectionFocus);
        const spark=sat((ripple-.19)*4)*sat(1-delta*4.4)*(1-.61*crest);
        const glitter=spark*spark*1.15;
        const fog=sat((ripple-.27)*4)*.37;
        const sway=.91+ripple*.57+(rnd()-.5)*.108;
        let light=1;
        // A soft contact zone projected into the plane, plus a thin near
        // wake. This gives the hull weight, without changing the mesh.
        const screenX=(j-cx)/ppm,screenZ=(r-cy)/(ppm*hullDepth);
        const side=sa*screenX+ca*screenZ;
        const along=(-ca*screenX+sa*screenZ)/model.length+.5;
        if(along>-.006&&along<1.006){
          const taper=along<.19?.72+1.48*along:along>.62?1-Math.pow((along-.62)/.395,1.59):1;
          const edge=Math.max(0,taper)*beam*.49;
          const d=Math.max(0,Math.abs(side)-edge)*hullDepth;
          const fall=sat((along+.006)*28)*sat((1.006-along)*9);
          const weight=sat(1-d/Math.max(.83,beam*.18));
          light=1-.48*fall*weight*weight;
        }
        const f=light*sway;
        let red=rgb[k]*f+glitter*197+fog*113;
        let green=rgb[k+1]*f+glitter*174+fog*123;
        let blue=rgb[k+2]*f+glitter*143+fog*128;
        if(reflected){
          const mx=Math.floor((j+height*(mid+low)*W*.0074)*sx);
          const my=Math.floor((H-r-1+ripple*height*H*.044)*sy);
          if(mx>=0&&my>=0&&mx<w&&my<h){
            const n=(mx+my*w)*4;
            if(reflected[n+3]){
              const g=mirrorShare*(1-Math.abs(mid)*.52)*light;
              red=red*(1-g)+reflected[n]*g*.74;
              green=green*(1-g)+reflected[n+1]*g*.87;
              blue=blue*(1-g)+reflected[n+2]*g*.954;
            }
          }
        }
        const edge=wet[j],dy=r-edge;
        if(edge>=0&&dy>=0&&dy<H*.023){
          const span=Math.max(.62,(.0042+.0037*low)*H);
          const white=sat(1-dy/(span*(1.62+mid)))*sat(.55+ripple*.84+high*.48);
          const amount=white*white*.86;
          red+=(216-red)*amount;green+=(228-green)*amount;blue+=(231-blue)*amount;
        }
        const mist=.53*sat(1-fv*14);
        red+=(193-red)*mist;green+=(202-green)*mist;blue+=(206-blue)*mist;
        rgb[k]=red;rgb[k+1]=green;rgb[k+2]=blue;
      }
    }
    c.putImageData(img,0,y0);
  }
  ctx.save();ctx.globalCompositeOperation='destination-over';ctx.drawImage(ocean,0,0);ctx.restore();
}
