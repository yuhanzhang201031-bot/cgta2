// Original F27 print. All dimensions here are in pixels or local display space.
const atlasSize = 1024;
const palette = [
  [101,117,86], [116,130,91], [73,91,70], [58,76,63],
  [145,145,106], [176,161,117], [93,109,80]
];
function noise(x,y) {
  let h = Math.imul(x,0x4e18a75b) ^ Math.imul(y,0x2d9bc237);
  h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Draw stepped islands at two scales. Scratch marks and drips use fixed seeds.
function swatches() {
  const n=64, grid=new Uint8Array(n*n);
  function brush(x,y,w,h,index) {
    for(let j=0;j<h;j++) for(let i=0;i<w;i++) grid[((y+j)&63)*n+((x+i)&63)]=index;
  }
  for (let i=0;i<90;i++){
    const x=Math.floor(noise(i,1)*n), y=Math.floor(noise(i,2)*n);
    const hue=[1,2,2,6,3,5,4][i%7];
    let offset=0;
    for(let j=0;j<4;j++){
      const span=2+Math.floor(noise(i,j+4)*6);
      brush(x+offset,y+2*j,span,2,hue);
      offset+=Math.round(noise(i,12+j)*5)-1;
    }
    brush(x+offset+1,y+6,2,3,hue);
    brush(x+offset+4,y+8,1,1,hue);
  }
  return grid;
}

export function makeSurface(T) {
  const n=atlasSize, data=new Uint8Array(n*n*4), grid=swatches();
  for(let y=0;y<n;y++) for(let x=0;x<n;x++) {
    const paint = y<768, base = paint ? palette[grid[(y>>3)*64+(x>>4) & 4095]] : null;
    const grit=noise(x,y), cloud=noise(x>>3,y>>3), drip=noise(x>>1,47);
    const edge=x>0 && (x&15)===0 && paint && grid[((y>>3)*64+(x>>4)-1)&4095]!==grid[((y>>3)*64+(x>>4))&4095];
    const stain=(grit-.5)*15+(cloud-.5)*3+(drip-.5)*3+Math.sin(x*.9+y*.016)*1.3
      +(grit>.994?23:grit<.01?-18:0)+(edge?4:0);
    const i=(y*n+x)*4;
    for(let c=0;c<3;c++)data[i+c]=Math.min(255,Math.max(0,(base?base[c]:246)+stain));
    data[i+3]=255;
  }
  for(let i=0;i<1300;i++) {
    const x=Math.floor(noise(i,51)*n),y=Math.floor(noise(i,52)*n);
    const length=Math.round(noise(i,53)*18), slope=noise(i,54)-.5;
    for(let j=0;j<length;j++) {
      const at=4*(((y+Math.round(slope*j))&1023)*n+((x+j)&1023));
      for(let c=0;c<3;c++)data[at+c]=Math.min(255,Math.max(0,data[at+c]+(i%3===0?-17:22)*(1-j/length)));
    }
  }
  const map=new T.DataTexture(data,n,n,T.RGBAFormat);
  map.colorSpace=T.SRGBColorSpace;
  map.magFilter=T.LinearFilter;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;
  map.anisotropy=4;
  map.needsUpdate=true;
  map.name='f27 · 峡谷迷彩';
  const material=new T.MeshStandardMaterial({map,vertexColors:true,roughness:.79,metalness:.13});
  material.name='f27 · 细砂哑光';
  return material;
}
