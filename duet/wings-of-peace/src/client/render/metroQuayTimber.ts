import * as T from 'three';

// Seven original, seamless-independent timber cuts and a neutral strip for the
// rest of the joined pier mesh. No imported image, runtime noise or extra pass.
export function quayTimberAtlas(low:boolean){
 const w=low?128:512,h=low?128:256,cell=h/8,data=new Uint8Array(w*h*4);
 let seed=0x4a82da;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return (seed>>>0)/4294967296;};
 for(let row=0;row<8;row++){
  const phase=row*2.37,kx=.18+.63*((row*37%61)/61),ky=.25+.5*((row*17%43)/43);
  for(let y=0;y<cell;y++)for(let x=0;x<w;x++){
   const i=((row*cell+y)*w+x)*4;data[i+3]=255;
   if(row===7){data[i]=data[i+1]=data[i+2]=255;continue;}
   const u=(x+.5)/w,v=(y+.5)/cell,noise=rand(),dx=(u-kx)*5.5,dy=v-ky,d2=dx*dx+dy*dy;
   const bend=.07*Math.sin(u*5.1+phase)+.038*Math.sin(u*14+phase)+.24*Math.exp(-4.3*d2);
   const bent=v+bend,latewood=Math.pow(.5+.5*Math.sin(43*bent+.5*Math.sin(24*u+phase)),3);
   const fine=.5+.5*Math.sin(126*bent+2*Math.sin(8*u+phase)),edge=Math.min(v,1-v);
   const knot=row%3!==0||d2>.25?0:(.4+.6*Math.pow(.5+.5*Math.cos(54*Math.sqrt(d2+.0001)),3))*Math.exp(-10*d2);
   const wash=Math.max(0,1-6*edge),score=(190+32*(1-latewood)+9*fine+9*noise-44*knot+13*wash);
   let r=score+5,g=score+1,b=score-6+wash*11;
   // Two recessed iron fixings at each end, with an oxidised rim.
   const fu=Math.min(u,1-u),fv=Math.min(Math.abs(v-.25),Math.abs(v-.75));
   const rr=Math.hypot((fu-.038)*7.4,fv);
   if(rr<.055){const core=rr<.033;r=core?129:164;g=core?143:145;b=core?145:119;}
   data[i]=Math.min(255,r);data[i+1]=Math.min(255,g);data[i+2]=Math.min(255,b);
  }
 }
 const tex=new T.DataTexture(data,w,h,T.RGBAFormat);tex.name='Quay timber · cut grain, salt rims and fixings';
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.anisotropy=2;tex.needsUpdate=true;return tex;
}
