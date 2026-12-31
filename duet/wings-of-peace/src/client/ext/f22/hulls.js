import {patch,rail,badge,shade,blend} from './surfaces.js';

// Stations describe the visible silhouette. No real-world scale or internal structure.
export function skin(p,stations,pal,{center=0,number='',style='slope',rails=true,decals=true}={}){
  const rows=stations.map(([z,w,y,base=w,rake=0])=>{
    const taper=style==='slope'?1.12:.94;
    const out=base*taper;
    return [
      [out*.67,-.35,z+rake], [out*.97,-.08,z+rake], [out,.049,z+rake*.95], [out,.099,z+rake*.89],
      [out*.56+w*.44,y*.52,z+rake*.48], [w,y-.049,z+rake*.05], [w,y,z]
    ];
  });
  const colors=[pal.keel,pal.keel,pal.shadow,pal.skin,pal.skin,pal.trim];
  const up=[.75,.85,.85,.88,1,.85],down=[.55,.78,.73,.52,.88,.79];
  const last=rows.length-1, top=rows[0].length-1;
  const at=(s,i,k)=>{const [x,y,z]=rows[i][k]; return [center+x*s,y,z]};
  const panel=(s,i,k)=>s>0
    ?patch(p,[at(s,i,k),at(s,i,k+1),at(s,i+1,k+1),at(s,i+1,k)])
    :patch(p,[at(s,i+1,k),at(s,i+1,k+1),at(s,i,k+1),at(s,i,k)]);
  for(let i=0;i<last;i++){
    for(const s of [-1,1]){
      for(let k=0;k<top;k++){
        const verts=[at(s,i,k),at(s,i,k+1),at(s,i+1,k+1),at(s,i+1,k)];
        if(s<0)verts.reverse();
        p.face(verts,colors[k],'coat',[down[k],up[k],up[k],down[k]]);
      }
      if(p.mid){
        const q=panel(s,i,4), lo=panel(s,i,3);
        const length=stations[i+1][0]-stations[i][0];
        const plateCount=Math.max(1,Math.round(length/.55));
        if(p.detail){
          for(let j=0;j<plateCount;j++){
            const u=j/plateCount, du=1/plateCount;
            const f=.94+.07*(.5+.5*Math.sin(31*i+17*j));
            q.tile(u,.014,du,.976,shade(pal.skin,f),.001,'coat',.88,1);
            q.tile(u,.015,du*.009,.96,pal.trim,.002);
            lo.tile(u,.02,du*.009,.945,pal.trim,.002);
            if(decals&&length>.43){
              for (const frac of [.12,.78]){
                q.tile(u+frac*du,.87,du*.018,.026,pal.rim,.004);
                if(j%2===0)q.tile(u+frac*du,.58,du*.013,.29,pal.trim,.003,'coat',1,.7);
              }
            }
          }
          lo.tile(0,.953,1,.041,pal.trim,.002);
        }
        q.tile(0,.925,1,.056,pal.trim,.004);
        q.tile(0,.977,1,.023,pal.rim,.005);
        if(decals&&length>.55){
          const n=Math.round(length/.38);
          for(let j=0;j<n;j++){
            const a=(j+.3)/n;
            q.tile(a,.708,.115/n,.091,pal.shadow,.006);
            if(p.detail) q.tile(a,.71,.116/n,.018,pal.rim,.007);
          }
        }
        if(number&&i===last-3)badge(p,q,.29,.10,.34,.51,number,pal);
        if(rails&&(i<2||i>=last-2)) rail(p,at(s,i,top),at(s,i+1,top),.085,pal.rim);
      }
    }
    p.face([at(-1,i,top),at(-1,i+1,top),at(1,i+1,top),at(1,i,top)],pal.deck);
    p.face([at(1,i,0),at(1,i+1,0),at(-1,i+1,0),at(-1,i,0)],pal.keel);
  }
  for(const i of [0,last])for(let k=0;k<top;k++){
    const quad=[at(1,i,k),at(1,i,k+1),at(-1,i,k+1),at(-1,i,k)];
    if(i===0)quad.reverse();
    p.face(quad,colors[k],'coat',[down[k],up[k],up[k],down[k]]);
  }
  if(p.mid){
    const stern=patch(p,[at(-1,0,4),at(-1,0,5),at(1,0,5),at(1,0,4)]);
    stern.tile(.042,.773,.916,.07,pal.trim);
    if(decals){
      for(const u of [.09,.73]){
        stern.tile(u,.398,.18,.243,pal.shadow,.005);
        if(p.detail)for(let j=0;j<6;j++)stern.tile(u+.014+j*.028,.408,.01,.207,pal.trim,.007);
      }
      if(number)badge(p,stern,.424,.214,.152,.4,number,pal);
    }
  }
  if(rails)rail(p,at(-1,0,top),at(1,0,top),.085,pal.rim);
}

// Vertical sections forming a bevelled, narrowing upper body.
// Rows [z,bottom y,lower half-width,top y,upper half-width].
export function fold(p,rows,pal){
  const at=(s,i,up)=>{
    const [z,base,w,y,v]=rows[i];
    return [s*(up?v:w),up?y:base,z];
  };
  const last=rows.length-1, panels=[];
  for(let i=0;i<last;i++){
    const band=[];
    for(const s of [-1,1]){
      const verts=[at(s,i,0),at(s,i,1),at(s,i+1,1),at(s,i+1,0)];
      if(s<0)verts.reverse();
      p.face(verts,pal.plate,'coat',[.64,1,1,.64]);
      band.push(patch(p,verts));
    }
    panels.push(band);
    p.face([at(-1,i,1),at(-1,i+1,1),at(1,i+1,1),at(1,i,1)],pal.deck);
    p.face([at(1,i,0),at(1,i+1,0),at(-1,i+1,0),at(-1,i,0)],pal.trim);
  }
  const ends=[];
  for(const i of [0,last]){
    const verts=[at(1,i,0),at(1,i,1),at(-1,i,1),at(-1,i,0)];
    if(i===0)verts.reverse();
    p.face(verts,pal.skin,'coat',[.68,1,1,.68]);
    ends.push(patch(p,verts));
  }
  return {panels,ends};
}

// Inlaid stripwork on deck. Broken joints give small scale cues without mapped textures.
export function paving(p,x,y,z,w,d,pal,cols=4){
  if(!p.mid) return;
  const count=p.detail?Math.ceil(d/.45):3;
  for(let i=0;i<cols;i++)for(let j=0;j<count;j++){
    const left=x-w*.5+i*w/cols, right=left+w/cols-.008;
    const near=z-d*.5+j*d/count, far=near+d/count-.009;
    const f=.91+.1*Math.cos(i*13+j*19);
    p.face([[left,y,near],[left,y,far],[right,y,far],[right,y,near]],shade(pal.deck,f));
  }
}
// Art collection insignia • two offset gull wings.
export function crest(p,x,y,z,size,pal){
  if(!p.mid)return;
  for(let j=0;j<2;j++)for(const s of [-1,1]){
    const pts=[[0,-.22],[1,.2],[.32,.11],[0,-.05]];
    const pos=pts.map(([u,v])=>[x+s*u*size,y,z+(v-j*.32)*size]);
    p.face(s>0?pos.reverse():pos,j?pal.gold:pal.ink);
  }
}
export function necklace(p,points,col,r=.009){
  if(!p.mid)return;
  for(let i=1;i<points.length;i++)p.edge(points[i-1],points[i],r,col);
}
export function brackets(p,a,b,h,w,pal,count){
  if(!p.detail)return;
  for(let i=0;i<count;i++){
    const point=blend(a,b,(i+.5)/count), [x,y,z]=point;
    p.edge(point,[x-Math.sign(x)*w,y-h,z],.017,pal.trim);
  }
}

