import {surfaces,studioPrint,toLinear,studioIndex,type Surface,type Finish} from './atelier';
/**
 * Dock renderer. This projects the actual visible game meshes with a small
 * orthographic z-buffer. It's also the no-WebGL path (not a second, simplified
 * set of hand-drawn profiles). Rebuild only on ship change; repaint on demand.
 */
import * as T from 'three';
import { liveryColor } from './liveryShader';
export interface Pose {
  az:number; elev:number; zoom?:number; dx?:number; dy?:number;
  /** normalized photo frame: bow/transom endpoints, mean sea line */
  frame?:readonly [number,number,number];
  /** omit painted hull below the virtual waterline */
  afloat?:boolean;
  /** for a fine motion preview without contact shading */
  fast?:boolean;
}
type Tex = {px:Uint8ClampedArray; sizeX:number;sizeY:number;flip:boolean;};
type Batch={end:number;glass:boolean;spark:number;sheen:number;basic:boolean;i0:number;i1:number;side:number; sign:number; tex?:Tex; bias:number};
const pixels=new WeakMap<T.Texture,Tex>();
const linear = new Float32Array(256), srgb=new Uint8ClampedArray(8193);
for(let i=0;i<256;i++)linear[i]=Math.pow(i/255,2.2);
for(let i=0;i<8193;i++)srgb[i]=Math.round(255*Math.pow(i/8192,1/2.2));
function texel(tex?:T.Texture|null){
  if(!tex)return;
  const found=pixels.get(tex);if(found)return found;
  const img=tex.image as HTMLCanvasElement;
  if(!img?.width||typeof img?.getContext!=='function')return;
  // Down-filter the procedural paint to avoid aliasing in small projections.
  const scale=Math.min(1,(tex.name==="soviet-property-plate"?1024:128)/img.width);
  const c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));
  const ctx=c.getContext('2d',{willReadFrequently:true});if(!ctx)return;
  ctx.imageSmoothingQuality='high';ctx.drawImage(img,0,0,c.width,c.height);
  const t={px:ctx.getImageData(0,0,c.width,c.height).data,sizeX:c.width,sizeY:c.height,flip:tex.flipY};
  pixels.set(tex,t);return t;
}
const STRIDE=11;
const limit=(n:number)=>Math.max(0,Math.min(8192,(n*8192)|0));
export class OrthoStudy {
  private vertices:Float32Array;
  private idx:Uint32Array;
  private frame:Float32Array;
  private batches:Batch[]=[];
  private rgba?:ImageData;
  private depth:Float32Array=new Float32Array(0);
  private studio?:Finish;
  private H=0;
  private draft=0;
  constructor(root:T.Group,readonly length:number,private cutout=false){
    this.studio=surfaces[root.userData.studio as Surface];
    root.updateMatrixWorld(true);
    let n=0, ni=0;
    const list:T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>[]=[];
    root.traverseVisible(o=>{
      const m=o as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>;
      if(!m.isMesh||!m.geometry?.attributes.position||!m.material?.color||!m.material.visible||m.material.opacity<.22)return;
      n+=m.geometry.attributes.position.count;ni+=m.geometry.index?.count??m.geometry.attributes.position.count;
      list.push(m);
    });
    const v=this.vertices=new Float32Array(n*STRIDE);
    this.frame=new Float32Array(n*6);
    const idx=this.idx=new Uint32Array(ni);
    let k=0,j=0;
    const normal=new T.Matrix3(),q=new T.Vector3();
    for(const m of list){
      const g=m.geometry,mat=m.material;
      const gloss=1-(mat.roughness??.84),alloy=mat.metalness??.06;
      const sheen=gloss*gloss*(.16+alloy*.60);
      const glass=mat.transparent&&mat.opacity>.46&&mat.roughness<.21;
      // V166 liveries are painted by the GPU shader; here each vertex takes the layout's colour instead
      const lvS=mat.userData?.liveryScheme,lvG=mat.userData?.liveryGeo,aLv=g.attributes.aLv,aLvN=g.attributes.aLvN,liv=!!(lvS&&lvG&&aLv&&aLvN);
      const b:Batch={end:k+g.attributes.position.count*STRIDE,glass,
        spark:.007+sheen*.56,sheen:.003+gloss*(.025+alloy*.049),
        basic:!!(mat as unknown as T.MeshBasicMaterial).isMeshBasicMaterial,i0:j,i1:0,side:mat.side,sign:m.matrixWorld.determinant()<0?-1:1,tex:liv?texel(null):texel(mat.map),bias:mat.polygonOffset?.02:0};
      this.batches.push(b);
      const ix=g.index;const {position,normal:no,color:col,uv}=g.attributes;
      const base=k/STRIDE;
      if(ix)for(let i=0;i<ix.count;i++)idx[j++]=base+ix.getX(i);
      else for(let i=0;i<position.count;i++)idx[j++]=base+i;
      b.i1=j;
      normal.getNormalMatrix(m.matrixWorld);
      const tint=mat.color, emissive=mat.emissive;
      const vc=col&&mat.vertexColors, u=mat.map?.repeat.x??1, w=mat.map?.repeat.y??1;
      for(let i=0;i<position.count;i++){
        q.fromBufferAttribute(position,i).applyMatrix4(m.matrixWorld);
        v[k++]=q.x;v[k++]=q.y;v[k++]=q.z;
        this.H=Math.max(this.H,q.y);this.draft=Math.min(this.draft,q.y);
        if(no)q.fromBufferAttribute(no,i).applyMatrix3(normal).normalize();
        else q.set(0,1,0);
        v[k++]=q.x;v[k++]=q.y;v[k++]=q.z;
        const lc=liv?liveryColor(lvS,lvG,[aLv.getX(i),aLv.getY(i),aLv.getZ(i)],[aLvN.getX(i),aLvN.getY(i),aLvN.getZ(i)],.004).map(c=>Math.pow(c,2.2)):[1,1,1];
        v[k++]=tint.r*lc[0]*(vc?col.getX(i):1)+(emissive?.r??0);
        v[k++]=tint.g*lc[1]*(vc?col.getY(i):1)+(emissive?.g??0);
        v[k++]=tint.b*lc[2]*(vc?col.getZ(i):1)+(emissive?.b??0);
        v[k++]=uv?uv.getX(i)*u:0;v[k++]=uv?uv.getY(i)*w:0;
      }
    }
  }
  /** One cached, model-space light depth map. It is independent of pan,
   * tilt, zoom and the size of the output. Rebuild on changing the lit side,
   * not on every drag frame. All meshes cast a soft studio shadow. */
  private light?:{sign:number;px:Float32Array;depth:Float32Array;width:number;height:number;bias:number};
  get bounds(){return {maxY:this.H,minY:this.draft};}
  private buildLight(sign:number) {
    if(this.light?.sign===sign)return this.light;
    const v=this.vertices,ix=this.idx,px=new Float32Array(v.length/STRIDE*3);
    const lx=.53*sign,ly=.68,lz=.506,lm=Math.hypot(lx,lz),ln=Math.hypot(lx,ly,lz);
    const sa=lz/lm,ca=lx/lm,ce=lm/ln,se=ly/ln;
    let x1=Infinity,y1=Infinity,x2=-Infinity,y2=-Infinity;
    for(let i=0,k=0;i<v.length;i+=STRIDE,k+=3){
      const x=v[i],y=v[i+1],z=v[i+2];
      const a=px[k]=sa*x-ca*z,b=px[k+1]=se*(ca*x+sa*z)-ce*y;
      px[k+2]=ce*(ca*x+sa*z)+se*y;
      x1=Math.min(x1,a);x2=Math.max(x2,a);y1=Math.min(y1,b);y2=Math.max(y2,b);
    }
    const res=1460/Math.max(x2-x1,y2-y1,.01);
    const width=Math.ceil((x2-x1)*res)+8,height=Math.ceil((y2-y1)*res)+8;
    const depth=new Float32Array(width*height).fill(-1e7);
    for(let i=0;i<px.length;i+=3){px[i]=(px[i]-x1)*res+3;px[i+1]=(px[i+1]-y1)*res+3;}
    for(let i=0;i<ix.length;i+=3){
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
      const x=px[a],y=px[a+1],bx=px[b]-x,by=px[b+1]-y,cx=px[c]-x,cy=px[c+1]-y;
      const det=bx*cy-cx*by;
      if(Math.abs(det)<1e-5)continue;
      const x0=Math.ceil(x+Math.min(0,bx,cx)),xMax=Math.floor(x+Math.max(0,bx,cx));
      const y0=Math.ceil(y+Math.min(0,by,cy)),yMax=Math.floor(y+Math.max(0,by,cy));
      if(xMax<x0||yMax<y0)continue;
      const dbx=cy/det,dcx=-by/det,dby=-cx/det,dcy=bx/det;
      const dzb=px[b+2]-px[a+2],dzc=px[c+2]-px[a+2];
      for(let r=y0;r<=yMax;r++){
        let ub=(x0-x)*dbx+(r-y)*dby,uc=(x0-x)*dcx+(r-y)*dcy;
        for(let j=r*width+x0,stop=r*width+xMax;j<=stop;j++,ub+=dbx,uc+=dcx){
          if(ub<0||uc<0||ub+uc>1)continue;
          depth[j]=Math.max(depth[j],px[a+2]+dzb*ub+dzc*uc);
        }
      }
    }
    return this.light={sign,px,depth,width,height,bias:1.45/res};
  }
  /**
   * Samples the visible screen-space water contact line for subtle spray.
   * Uses the same z-buffer as the picture; no invisible guide geometry.
   */
  contactLine(cy:number,ppm:number,elev:number){
    const w=this.rgba?.width??0,h=this.rgba?.height??0;
    const out=new Int32Array(w);out.fill(-1);
    const c=Math.cos(elev),s=Math.sin(elev),eps=Math.max(.12,1.6/ppm);
    for(let x=0;x<w;x++){
      for(let y=h-1;y>=0;y--){
        const depth=this.depth[y*w+x];
        if(depth< -1e6)continue;
        const level=s*depth-c*(y+.5-cy)/ppm;
        if(level<=eps)out[x]=y;
        break;
      }
    }
    return out;
  }

  /** Width and height are backing pixels; the caller controls antialiasing
   * through the backing resolution, independently from battle graphics. */
  draw(canvas:HTMLCanvasElement,pose:Pose) {
    const {az,elev,frame,afloat,fast}=pose;
    const w=canvas.width,h=canvas.height,count=w*h,ctx=canvas.getContext('2d');
    if(!ctx||!w||!h)throw new Error('Canvas 2D unavailable');
    if(!this.rgba||this.rgba.width!==w||this.rgba.height!==h){
      this.rgba=ctx.createImageData(w,h);
      this.depth=new Float32Array(count);
    }
    const d=this.depth,rgba=this.rgba.data,v=this.vertices,p=this.frame,ix=this.idx;
    d.fill(-1e7);rgba.fill(0);
    const ca=Math.cos(az),sa=Math.sin(az),ce=Math.cos(elev),se=Math.sin(elev);
    let x1=Infinity,x2=-Infinity,y1=Infinity,y2=-Infinity;
    const viewX=ca*ce,viewY=se,viewZ=sa*ce;
    // Studio key on the side being inspected, cool bounce from the ground.
    const lightSign=ca<0?-1:1, lx=.53*lightSign,ly=.68,lz=.506;
    const shadowMap=fast?undefined:this.buildLight(lightSign);
    const style=this.studio;
    const rgb=style?toLinear:linear;
    const keyR=style===surfaces.ship?1.005:1.092,keyB=style===surfaces.ship?1.05:.962;
    let bi=0,batch=this.batches[0];
    const hs=1/Math.max(.0001,Math.hypot(lx+viewX,ly+viewY,lz+viewZ));
    for(let j=0,k=0;j<v.length;j+=STRIDE,k+=6){
      const x=v[j], y=v[j+1], z=v[j+2],nx=v[j+3],ny=v[j+4],nz=v[j+5];
      const z1=ca*x+sa*z;
      const a=p[k]=sa*x-ca*z, b=p[k+1]=se*z1-ce*y;
      p[k+2]=ce*z1+se*y;
      if(!afloat||y>=0){x1=Math.min(a,x1);x2=Math.max(a,x2);y1=Math.min(b,y1);y2=Math.max(b,y2);}
      const lit=Math.max(0,nx*lx+ny*ly+nz*lz);
      const spec=Math.max(0,(nx*(lx+viewX)+ny*(ly+viewY)+nz*(lz+viewZ))*hs);
      const s=spec*spec,s4=s*s,s8=s4*s4,s16=s8*s8;
      const facing=Math.min(1,Math.abs(nx*viewX+ny*viewY+nz*viewZ));
      const rim=1-facing;
      if(!style){
        const glint=s16*.083,blend=rim*rim*.055,fill=.39+.19*ny,ti=1.51;
        p[k+3]=v[j+6]*ti*(fill*.83+lit*1.09)+glint+blend*.51;
        p[k+4]=v[j+7]*ti*(fill*.97+lit*1.035)+glint+blend*.78;
        p[k+5]=v[j+8]*ti*(fill*1.2+lit*.94)+glint+blend;
        continue;
      }
      // Each rigid part keeps its own finish. Use one common 6-float projection
      // buffer and a batch cursor, not another material array per vertex.
      while(j>=batch.end)batch=this.batches[++bi];
      if(batch.basic){
        p[k+3]=v[j+6];p[k+4]=v[j+7];p[k+5]=v[j+8];continue;
      }
      const s32=s16*s16;
      if(batch.glass){
        // Sky and two studio bands reflected in a curved canopy. This is an
        // appearance approximation for a software gallery, not ray tracing.
        const h=Math.min(1,Math.max(-1,2*ny*facing-viewY));
        const visibleSky=Math.min(1,Math.max(0,(h+.075)*5));
        const strip=Math.max(0,1-Math.abs(h-.57)*6.6);
        const glint=strip*strip*.255+s32*s32*.41;
        const sky=.019+visibleSky*(.042+.062*Math.max(.0,h))+rim*rim*.16;
        const varnish=.16+lit*.68+visibleSky*.17;
        p[k+3]=v[j+6]*varnish+sky*.64+glint*.97;
        p[k+4]=v[j+7]*varnish+sky*.81+glint;
        p[k+5]=v[j+8]*varnish+sky+glint;
        continue;
      }
      const fill=style.ambient+ny*.13;
      const light=style.exposure;
      const glint=batch.sheen*s8+batch.spark*s32;
      const edge=rim*rim*(style.edge+batch.sheen)*(.60+.23*ny);
      const sky=style.sky;
      p[k+3]=v[j+6]*light*(fill*(1-.20*sky)+lit*keyR)+glint*1.01+edge*.75;
      p[k+4]=v[j+7]*light*(fill+lit*1.035)+glint+edge*.93;
      p[k+5]=v[j+8]*light*(fill*(1+.27*sky)+lit*keyB)+glint*.945+edge;
    }
    const zoom=pose.zoom??1;
    const ppm=frame?w*(frame[1]-frame[0])/this.length:
      Math.min(.934*w/Math.max(.01,x2-x1),.87*h/Math.max(.01,y2-y1))*zoom;
    const cx=frame?w*(frame[1]+frame[0])*.5:w*(.5+(pose.dx??0))-ppm*(x1+x2)*.5;
    const cy=frame?h*frame[2]:h*(.5+(pose.dy??0))-ppm*(y1+y2)*.5;
    for(let k=0;k<p.length;k+=6){p[k]=p[k]*ppm+cx-.5;p[k+1]=p[k+1]*ppm+cy-.5;}
    for(const batch of this.batches){
      const {side,sign,tex,bias}=batch;
      for(let i=batch.i0;i<batch.i1;i+=3){
        const a=ix[i]*6,b=ix[i+1]*6,c=ix[i+2]*6;
        const ax=p[a],ay=p[a+1],bx=p[b],by=p[b+1],cx=p[c],cy=p[c+1];
        const bx0=bx-ax,by0=by-ay,cx0=cx-ax,cy0=cy-ay,det=bx0*cy0-cx0*by0;
        if(Math.abs(det)<1e-7||side===T.FrontSide&&det*sign>=0||side===T.BackSide&&det*sign<=0)continue;
        const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx))),xMax=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)));
        const y0=Math.max(0,Math.ceil(Math.min(ay,by,cy))),yMax=Math.min(h-1,Math.floor(Math.max(ay,by,cy)));
        if(x0>xMax||y0>yMax)continue;
        const va=ix[i]*STRIDE,vb=ix[i+1]*STRIDE,vc=ix[i+2]*STRIDE;
        if(afloat&&v[va+1]<0&&v[vb+1]<0&&v[vc+1]<0)continue;
        const dbx=cy0/det,dcx=-by0/det,dby=-cx0/det,dcy=bx0/det;
        const px=(x0-ax)*dbx,py=(x0-ax)*dcx;
        for(let y=y0;y<=yMax;y++){
          let ub=px+(y-ay)*dby,uc=py+(y-ay)*dcy;
          for(let j=y*w+x0,stop=y*w+xMax;j<=stop;j++,ub+=dbx,uc+=dcx){
            const ua=1-ub-uc;
            if(ua<-.00003||ub<-.00003||uc<-.00003)continue;
            const depth=p[a+2]*ua+p[b+2]*ub+p[c+2]*uc+bias;
            if(depth<=d[j])continue;
            if(afloat&&(v[va+1]*ua+v[vb+1]*ub+v[vc+1]*uc)<0)continue;
            let r=p[a+3]*ua+p[b+3]*ub+p[c+3]*uc;
            let g=p[a+4]*ua+p[b+4]*ub+p[c+4]*uc;
            let blue=p[a+5]*ua+p[b+5]*ub+p[c+5]*uc;
            if(tex){
              const u=v[va+9]*ua+v[vb+9]*ub+v[vc+9]*uc;
              const f=(tex.flip?-1:1)*(v[va+10]*ua+v[vb+10]*ub+v[vc+10]*uc);
              const id=4*(Math.floor((u-Math.floor(u))*tex.sizeX)+Math.floor((f-Math.floor(f))*tex.sizeY)*tex.sizeX);
              if(this.cutout && tex.px[id+3]<96)continue;
              r*=rgb[tex.px[id]];g*=rgb[tex.px[id+1]];blue*=rgb[tex.px[id+2]];
            }
            if(shadowMap&&(!style||!batch.basic)){
              const {px:sp,depth:sd,width:stride,bias:eps}=shadowMap;
              const sa=ix[i]*3,sb=ix[i+1]*3,sc=ix[i+2]*3;
              const sx=sp[sa]*ua+sp[sb]*ub+sp[sc]*uc;
              const sy=sp[sa+1]*ua+sp[sb+1]*ub+sp[sc+1]*uc;
              const sz=sp[sa+2]*ua+sp[sb+2]*ub+sp[sc+2]*uc+eps;
              const mx=sx|0,my=sy|0,m=my*stride+mx;
              const wx=sx-mx,wy=sy-my;
              // A bilinear 2x2 comparison filter avoids hard stair steps.
              const a=(sd[m]>sz?1-wx:0)+(sd[m+1]>sz?wx:0);
              const b=(sd[m+stride]>sz?1-wx:0)+(sd[m+stride+1]>sz?wx:0);
              const shade=a*(1-wy)+b*wy;
              if(style){
                r*=1-shade*.43;g*=1-shade*.40;blue*=1-shade*.333;
              }else{r*=1-shade*.48;g*=1-shade*.42;blue*=1-shade*.34;}
            }
            d[j]=depth;const q=j*4;
            if(style){
              rgba[q]=studioPrint[studioIndex(r)];rgba[q+1]=studioPrint[studioIndex(g)];rgba[q+2]=studioPrint[studioIndex(blue)];
            }else{rgba[q]=srgb[limit(r)];rgba[q+1]=srgb[limit(g)];rgba[q+2]=srgb[limit(blue)];}
            rgba[q+3]=255;
          }
        }
      }
    }
    if(!fast){
      // Short-radius ambient contact shadows. No screen-space approximation is
      // used for the actual waterline, outline, view scale or silhouette.
      const step=Math.max(1,Math.round(ppm*.19)), radius=Math.min(.18,1.1/ppm);
      const around=[step,-step,step*w,-step*w,2*step*(w+1),2*step*(w-1),-2*step*(w+1),-2*step*(w-1)];
      for(let j=0;j<count;j++){
        if(d[j]<-1e6)continue;
        let shadow=0;
        for(let n=0;n<around.length;n++){
          const delta=d[j+around[n]]-d[j];
          if(delta>radius&&delta<7)shadow+=Math.min(1,(delta-radius)*2)*(n<4?.074:.046);
        }
        if(shadow>0){
          const k=j*4,f=style?Math.max(.62,1-shadow*.90):Math.max(.52,1-shadow);
          rgba[k]*=f;rgba[k+1]*=f;rgba[k+2]*=f+.012;
        }
      }
    }
    ctx.putImageData(this.rgba,0,0);
    return {cx,cy,ppm,steps:ix.length/3,height:this.H,draft:this.draft};
  }
}
