import { Fabric, Front, Plan, Tier, Finish, shadow, black, rng, cut, oval, rotate } from './g4Fabric';

export const offices = [
  '潮汐弧湾','棱帆','双桅连廊','回旋晶庭',
  '金穗阶塔','石廊中庭','铜冠八角楼','雁翼',
  '叠砚','双筒云台','望空门廊','层园'
];

type Style = {
  wall: Finish; stone: number; metal: number; glass: number; pitch: number;
  pier: number; depth: number; sill: number; group: number;
};
const styles:Style[] = [
  {wall:'alloy',stone:0xd2e1e0,metal:0xbcced0,glass:0x94d6ea,pitch:1.92,pier:.13,depth:.29,sill:.26,group:4},
  {wall:'alloy',stone:0x33464d,metal:0xb69e75,glass:0xa9c5cb,pitch:1.72,pier:.14,depth:.38,sill:.18,group:3},
  {wall:'alloy',stone:0x71958f,metal:0xc2c9be,glass:0x82c9be,pitch:2.12,pier:.2,depth:.46,sill:.22,group:2},
  {wall:'alloy',stone:0x95a7c3,metal:0xd3d9e3,glass:0xa9badf,pitch:1.82,pier:.12,depth:.28,sill:.43,group:5},
  {wall:'stone',stone:0xffedca,metal:0xa18756,glass:0x99a59b,pitch:2.5,pier:.68,depth:.59,sill:.75,group:3},
  {wall:'stone',stone:0xe5ba94,metal:0x53362a,glass:0xafd4d4,pitch:3.5,pier:.95,depth:.68,sill:1.02,group:2},
  {wall:'stone',stone:0xd6d4c7,metal:0xc89459,glass:0x9aafae,pitch:2.68,pier:.56,depth:.56,sill:.68,group:4},
  {wall:'stone',stone:0xd39a77,metal:0x95704a,glass:0xadc9d5,pitch:3.28,pier:.74,depth:.59,sill:.52,group:2},
  {wall:'concrete',stone:0xe3e4db,metal:0x50605c,glass:0x9fbab9,pitch:2.26,pier:.25,depth:.52,sill:1.13,group:3},
  {wall:'concrete',stone:0xfff4dc,metal:0x695853,glass:0x88bbc3,pitch:2.7,pier:.24,depth:.65,sill:1.27,group:2},
  {wall:'concrete',stone:0xc8c4b7,metal:0x735747,glass:0xafc0c9,pitch:2.95,pier:.53,depth:.74,sill:.65,group:3},
  {wall:'concrete',stone:0xf2e6cf,metal:0xb4834d,glass:0x86b7b8,pitch:2.1,pier:.24,depth:.46,sill:.88,group:4},
];
const tenants=['MERIS','VELA','PORTAL','ORBIT','LAUREL','ARBOUR','AUREL','VISTA','SLATE','SOLAR','ARCH','TERRAE'];
// Original strokes in a two-by-three unit field. The face glows, the returns are metal.
const outlines:Record<string,string>={
  A:'00 13 20/01 21',B:'00 03 23 22 12 21 20 00/02 12',C:'23 03 00 20',
  E:'23 03 00 20/02 22',H:'00 03/02 22/20 23',I:'10 13/03 23/00 20',L:'03 00 20',
  M:'00 03 11 23 20',O:'00 03 23 20 00',P:'00 03 23 21 01',R:'00 03 23 21 01/11 20',
  S:'23 03 02 21 20 00',T:'03 23/13 10',U:'03 00 20 23',V:'03 10 23'
};
function nameplate(m:Fabric,id:number,x:number,z:number,y:number,w:number,metal:number){
  const text=tenants[id], width=Math.min(w*.8,1.15*text.length+1.4);
  m.box(x,z,width,.26,y,.97,'alloy',0x1e3036);
  m.box(x,z+.11,width+.09,.08,y+.95,.034,'alloy',metal);
  m.box(x,z+.11,width+.09,.08,y,.034,'alloy',metal);
  const edge=new Front(m,x-(text.length-1)*.47-.187,z+.138,1,0,width);
  [...text].forEach((char,i)=>{
    for(const part of outlines[char].split('/')){
      const coords=part.split(' ').map(p=>[i*.94+Number(p[0])*.187,y+.22+Number(p[1])*.173]);
      for(let k=1;k<coords.length;k++){
        const [a,c]=coords[k-1], [b,t]=coords[k];
        edge.brace(a,b,c,t,.057,0,.064,0xffe4ab,'lamp');
      }
    }
  });
}

const floor=3.82, lobby=9.4;
const grade=(n:number)=>lobby+n*floor;

export function officeGeometry(id:number,level:Tier) {
  const m=new Fabric(level), style=styles[id], close=m.close;
  if(!style) throw new RangeError('G4 office index');
  const {wall,stone,metal,glass}=style;
  const seed=173*id+21;
  function cornice(plan:Plan,y:number,h:number,r:number,f:Finish,c:number) {
    m.edges(plan,e=>e.rail(-.02,e.length+.02,y,y+h,-.08,r,f,c,true));
  }
  function facade(e:Front,edge:number,base:number,rows:number,kind:'office'|'lobby'|'link'|'screen',key:number) {
    const ground=kind==='lobby', link=kind==='link';
    const length=e.length, high=ground?lobby:base+rows*floor;
    const bays=Math.max(1,Math.round(length/(ground?2.45:link?1.85:style.pitch)));
    const unit=length/bays;
    const frame=ground||link?'alloy':wall;
    const coat=ground||link?metal:stone;
    const projection=ground?.24:link?.2:style.depth;
    if(kind==='screen'){
      e.panel(0,length,base,high,0,wall,stone);
      if(length>12 && (id===5||id===7||id===8||id===11)){
        // A vertical strip of recessed glazing interrupts the end wall.
        const start=length*.28, stop=length*.57;
        e.panel(start,stop,base,high,.045,'pane',glass,4,rows,seed+key*57+edge,0);
        for(let j=0;j<=4;j++){
          const s=start+(stop-start)*j/4;
          e.rail(s-.081,s+.081,base,high,0,.34,'alloy',metal);
        }
        for(let row=0;row<rows;row++){
          const y=base+row*floor;
          e.panel(start,stop,y,y+.34,.081,'alloy',black);
        }
      }
      if(close){
        const panels=Math.max(1,Math.round(length/1.44));
        for(let j=1;j<panels;j++)e.panel(j*length/panels-.015,j*length/panels+.015,base,high,.012,'alloy',black);
        for(let f=1;f<rows;f++)e.panel(0,length,base+f*floor-.019,base+f*floor+.019,.014,'alloy',black);
      }
      return;
    }
    e.panel(0,length,base,high,0,'pane',ground?0xdde7db:glass,bays,rows,seed+edge*23+key*53,ground?1:0);
    if (!close) {
      if(!ground && !link && wall!=='alloy'){
        for(let i=0;i<rows;i++){
          const y=base+i*floor;
          e.panel(0,length,y,y+style.sill,projection*.73,wall,stone);
        }
        for(let j=0;j<=bays;j+=style.group){
          const span=style.pier*.63, s=j*unit;
          e.panel(Math.max(0,s-span),Math.min(length,s+span),base,high,projection,wall,stone);
        }
      }
      if(!ground && (id===1||id===10||link) && length>6){
        const panels=Math.max(1,Math.round(length/8)), span=length/panels;
        const levels=Math.max(1,Math.round(rows/4));
        for(let r=0;r<levels;r++)for(let j=0;j<panels;j++){
          const rise=(high-base)/levels, odd=(r+j)%2;
          const s=(j+odd)*span,t=(j+1-odd)*span,height=base+r*rise, o=projection+.42;
          m.quad('alloy',metal,e.p(s-.26,height,o),e.p(s+.26,height,o),e.p(t+.26,height+rise,o),e.p(t-.26,height+rise,o));
        }
      }
      return;
    }
    // Mullions sit on the glazing rebate. Some bays carry a deeper sun blade.
    for(let j=0;j<=bays;j++){
      const s=j*unit;
      const wide=!ground&&!link&&((j+edge)%style.group===0||j===0||j===bays);
      const width=ground?.105:link?.108:wide?style.pier*1.52:style.pier;
      const half=Math.min(width/2,unit*.29);
      const depth=projection*(wide?1.28:.82);
      const col=ground?black:wide?coat:frame==='alloy'?metal:coat;
      e.rail(s-half,s+half,base,high,-.045,depth,frame,col);
      if(!ground&&!link&&wide&&length>3){
        const fin=(id===1||id===4||id===7||id===10)?.56:.24;
        e.rail(s-.044,s+.044,base+.04,high-.04,depth-.01,depth+fin,'alloy',metal);
      }
      if(!ground&&!link&&wall==='stone'&&j<bays&&unit>2.9){
        e.rail(s+unit*.5-.04,s+unit*.5+.04,base,high,0,.105,'alloy',black);
      }
    }
    const apron=ground?.24:link?.2:style.sill;
    for(let row=0;row<rows;row++){
      const y=base+row*(high-base)/rows;
      e.rail(0,length,y,y+apron,-.018,projection*.71,frame,coat);
      e.rail(0,length,y+apron,y+apron+.065,-.024,projection*.82,'alloy',metal);
      if(!ground && !link && (id===0||id===3||id===8||id===9||id===11||row%3===2)){
        const reach=id===9?.91:id===8?.65:.34;
        e.rail(-.03,length+.03,y+apron+.081,y+apron+.16,-.015,projection+reach,'alloy',id===9?stone:metal);
      }
      if(ground) e.rail(0,length,y+3.48,y+3.64,-.04,.24,'alloy',black);
    }
    if(id===1||id===10||link){
      if(length>6 && !ground){
        const panels=Math.max(1,Math.round(length/8)), span=length/panels;
        const levels=Math.max(1,Math.round(rows/4));
        for(let r=0;r<levels;r++)for(let j=0;j<panels;j++){
          const top=(high-base)/levels, odd=(r+j)%2;
          e.brace((j+odd)*span,(j+1-odd)*span,base+r*top,base+(r+1)*top,link?.24:.43,projection+.055,projection+.34,metal);
        }
      }
    }
  }
  function parapet(plan:Plan,y:number) {
    m.cap(plan,y,'concrete',0x989b92);
    cornice(plan,y-.2,.92,.22,wall,stone);
    if(close)cornice(plan,y+.72,.092,.32,'alloy',metal);
  }
  function roofPlant(x:number,z:number,y:number,size:number,variant:number) {
    const h=(2.7+(variant%3)*.72)*size;
    m.box(x,z,7*size,5.2*size,y,h,'concrete',0xa7aaa1);
    m.box(x,z,7.35*size,5.57*size,y+h,.23,'alloy',metal);
    if(!close)return;
    for(let i=0;i<9;i++)
      m.box(x,z+2.68*size,6.1*size,.16,y+.28+h*.083*i,.1,'alloy',black);
    const fans=2+variant%3;
    for(let j=0;j<fans;j++){
      const px=x+(j-(fans-1)/2)*2.06*size, pz=z+4.33*size;
      m.box(px,pz,1.9*size,2.12*size,y,.91,'alloy',0xadb7b5);
      m.mass(oval(1.57*size,1.57*size,12,px,pz),y+.91,.07,'alloy',shadow);
      for(let i=-2;i<=2;i++)
        m.box(px+i*.23*size,pz,.042,1.13*size,y+.99,.042,'alloy',metal);
    }
    if(variant%3===1){
      for(let i=0;i<8;i++)m.box(x,z+(.55*i-1.95)*size,6.41*size,.17,y+h+.25,.36,'alloy',black);
    }
    if(variant%2===0) {
      const tank=oval(2.15*size,2.15*size,16,x-1.75*size,z);
      m.mass(tank,y+h+.24,1.26,'alloy',0xa6aca6);
      cornice(tank,y+h+1.35,.13,.075,'alloy',black);
    }
  }
  function roofDeck(x:number,z:number,y:number,w:number,d:number,kind:'solar'|'lantern'|'shade'){
    if(!close)return;
    if(kind==='shade'){
      for(const sx of [-1,1])for(const sz of [-1,1])
        m.box(x+sx*(w/2-.22),z+sz*(d/2-.26),.15,.15,y,2.71,'alloy',black);
      for(const sz of [-1,1])m.box(x,z+sz*(d/2-.26),w,.2,y+2.65,.19,'alloy',metal);
      for(let j=0;j<16;j++)m.box(x-w/2+.13+j*(w-.26)/15,z,.17,d,y+2.84,.21,'alloy',metal);
      return;
    }
    const pitch=kind==='solar'?1.89:2.64, count=Math.ceil(d/pitch);
    for(let row=0;row<count;row++){
      const mz=z-d/2+row*d/count, end=mz+d/count-.12;
      const roof=new Front(m,x-w/2,mz,1,0,w);
      const y0=y+.21, y1=y+(kind==='solar'?.74:1.4);
      m.box(x,mz+.21,w-.31,.21,y,y1-y,'alloy',black);
      m.box(x,end-.21,w-.31,.21,y,.32,'alloy',black);
      const panes=Math.max(2,Math.round(w/1.17));
      for(let j=0;j<panes;j++){
        const a=j*w/panes+.025,b=(j+1)*w/panes-.025;
        m.quad('alloy',kind==='solar'?0x355778:0x8db2c2,roof.p(a,y0,end-mz),roof.p(b,y0,end-mz),roof.p(b,y1,0),roof.p(a,y1,0));
        m.quad('alloy',metal,roof.p(a-.025,y0+.02,end-mz),roof.p(a+.022,y0+.02,end-mz),roof.p(a+.022,y1+.02,0),roof.p(a-.025,y1+.02,0));
      }
    }
  }
  let key=0;
  function stack(plan:Plan,start:number,rows:number,roof?:[number,number,number],screens:number[]=[],link=false) {
    const y=grade(start), top=grade(start+rows);
    key++;
    m.edges(plan,(e,i)=>facade(e,i,y,rows,link?'link':screens.includes(i)?'screen':'office',key));
    m.cap(plan,y,'concrete',0x87877d,true);
    parapet(plan,top);
    if(roof)roofPlant(roof[0],roof[1],top,roof[2],id+key);
    if(close&&rows>10) {
      const belt=y+Math.floor(rows*.55)*floor;
      cornice(plan,belt-.29,.38,.51,'alloy',black);
      cornice(plan,belt+.1,.12,.55,'alloy',metal);
    }
  }
  function garden(x:number,z:number,w:number,d:number,y:number) {
    m.box(x,z,w,d,y,.54,'stone',0xb1a695);
    m.box(x,z,w-.22,d-.22,y+.54,.21,'concrete',0x526139);
    if(!close)return;
    const count=Math.ceil(w*d/.56);
    for(let i=0;i<count;i++){
      const k=i*8+y+id*61;
      const px=x+(rng(k)-.5)*(w-.54), pz=z+(rng(k+1)-.5)*(d-.5);
      const tint=[0x465831,0x4c653b,0x707a3e,0x708355,0x375843][i%5];
      const r=.38+rng(k+3)*.48;
      const bed=oval(r,r*.8,6,px,pz,rng(k+4)), crown=y+.83+rng(k+2)*.55;
      if(y<1)for(let blade=0;blade<5;blade++){
        const a=blade*1.37+k, tx=Math.sin(a),tz=Math.cos(a);
        const bx=px+tx*.29,bz=pz+tz*.29;
        const hi=crown+.08+rng(k+blade)*.27;
        m.quad('concrete',blade%2===0?0x7d904c:0x35552e,[bx-tz*.061,y+.7,bz+tx*.061],[bx+tz*.061,y+.7,bz-tx*.061],
          [bx+tx*.18+tz*.009,hi,bz+tz*.18-tx*.009],[bx+tx*.18-tz*.009,hi,bz+tz*.18+tx*.009]);
      }
      m.edges(bed,e=>{
        const a=e.p(0,y+.62,0), b=e.p(e.length,y+.62,0);
        m.quad('concrete',tint,a,b,[px+(b[0]-px)*.42,crown,pz+(b[2]-pz)*.42],[px+(a[0]-px)*.42,crown,pz+(a[2]-pz)*.42]);
      });
      m.cap(bed.map(([bx,bz])=>[px+(bx-px)*.42,pz+(bz-pz)*.42]),crown,'concrete',tint);
    }
  }
  // Entrance court. Keep a setback in front of the glass line for the canopy, steps and seats.
  const entry=id%4===1?-3:id%4===2?3:0;
  const bevel=[5,2,3,6,1,.8,5,3,.6,6,1.5,2][id];
  const plinth=cut(46,36,bevel,0,-3);
  m.box(0,0,54,52,0,.17,'paving',0xf8f4e7);
  m.mass(cut(47,37,bevel,0,-3),.17,.52,'stone',0xc8bbab);
  m.edges(plinth,(e,i)=>facade(e,i,.69,2,'lobby',0));
  parapet(plinth,lobby);
  cornice(plinth,lobby-.94,.84,.49,wall,stone);
  const cover=10.7+(id%4)*1.52;
  m.box(entry,17.1,cover,5.1,4.39,.38,'alloy',metal);
  if(close){
    nameplate(m,id,entry,19.36,4.77,cover,metal);
    const entrance=new Front(m,entry,16.27,1,0,cover);
    const accent=wall==='alloy'?0xb0875d:metal;
    for(const s of [-1,1]){
      const post=s*(cover*.5-.68);
      switch(id%6){
        case 0:
          for(let i=0;i<5;i++)entrance.brace(post+s*(i*.32+.48),post+s*(1.95+i*.32),.73,8.59,.18,0,.31,accent);
          break;
        case 1:
          entrance.brace(post+s*.47,post+s*4,.73,8.59,.47,0,.52,metal);
          entrance.brace(post+s*4,post+s*.47,.73,8.59,.47,.03,.51,metal);
          break;
        case 2:
          for(let i=0;i<13;i++)entrance.rail(post+s*(1+i*.275)-.056,post+s*(1+i*.275)+.056,.82,8.53,-.56,.36,'alloy',accent);
          break;
        case 3:
          for(let i=0;i<7;i++)entrance.rail(Math.min(post,post+s*4.3),Math.max(post,post+s*4.3),4.49+i*.59,4.59+i*.59,-.73,.17,'alloy',accent);
          break;
        case 4:
          for(let i=0;i<3;i++){
            const x=entry+post+s*(.83+i*.62);
            m.box(x,16.19,.53,.84,.69,7.84,'stone',stone);
            m.box(x,16.66,.11,.14,.7,7.69,'alloy',metal);
            m.box(x,16.19,.64,1,8.39,.25,'alloy',metal);
          }
          break;
        case 5:
          for(let i=0;i<3;i++)entrance.brace(post+s*(1+i*.32),post+s*(3.9+i*.32),.73,8.59,.27,0,.48,accent);
          garden(entry+post+s*2.5,18,4,1.86,.17);
          break;
      }
    }
    for(let i=-4;i<=4;i++)m.box(entry+i*cover/10.3,17.05,.083,4.87,4.79,.124,'alloy',metal);
    for(let i=0;i<3;i++)m.box(entry,15.8+i*.58,cover+2+i*.78,1.22,.17,.51-.168*i,'stone',0xe6d8c4);
    for(let i=-1;i<=1;i++){
      const x=entry+i*2.15;
      m.box(x,15.32,2.11,.39,.69,2.94,'alloy',black);
      new Front(m,x-.97,15.54,1,0,1.94).panel(0,1.94,.74,3.47,0,'pane',0xe5ebd9,2,1,seed+i+17,1);
      m.box(x,15.59,.063,.11,.73,2.79,'alloy',metal);
      for(const s of [-1,1])m.box(x+s*.14,15.67,.038,.085,1.42,1.03,'alloy',0xe5d8b1);
    }
    m.box(entry,17.2,cover-.3,4.65,4.29,.105,'alloy',black);
    for(let i=-2;i<=2;i++)m.box(entry+i*1.83,17.31,.087,3.8,4.25,.041,'lamp',0xffdca1);
    for(const s of [-1,1]){
      const x=entry+s*(cover*.5-.61);
      m.box(x,18.8,.28,.28,.17,4.17,'alloy',metal);
      m.box(x,18.98,.051,.074,.61,3.68,'lamp',0xf6d49b);
      m.box(x,18.8,.4,.4,.17,.43,'stone',stone);
      for(let i=0;i<3;i++){
        const sx=s*(10.6+i*(bevel>3?2.72:4.19));
        m.box(sx,15.52,.83,.85,.69,7.92,wall,stone);
        m.box(sx,16,.094,.06,.86,7.63,'alloy',metal);
      }
      garden(16*s,20.1,9.7,2.2,.17);
      for(let i=-1;i<=1;i++)m.box(15*s+i*2.6,22,.23,.68,.17,.47,'alloy',black);
      for(let i=0;i<5;i++)m.box(15*s,21.7+i*.154,6.48,.127,.64,.098,'alloy',0xb57845);
      for(let j=0;j<4;j++){
        const x=s*(4.4+j*1.98);
        m.box(x,23,.135,.135,.17,.83,'alloy',black);
        m.box(x,23,.14,.14,.9,.07,'lamp',0xffdeb2);
      }
    }
    for(let j=-4;j<=4;j++)m.box(j*2.6,21.56,.07,8.3,.17,.007,'stone',0x766d5e);
  }
  switch(id){
    case 0:
      stack(oval(41,31,30,0,-2),0,24);
      stack(oval(35,26,30,0,-2),24,6,[1,-4,1.2]);
      cornice(oval(35,26,30,0,-2),grade(30)+.4,1.32,.48,'alloy',metal);
      roofDeck(-9,-2,grade(30),5.9,9,'solar');
      roofDeck(9,-2,grade(30),5.9,9,'solar');
      break;
    case 1:
      for(let i=0;i<3;i++){
        const r=i*2;
        stack([[-19+r,10-r],[12-r,13-r],[20-r,5-r],[8,-17+r],[-2,-19+r],[-20+r,-4]],i*12,12,i===2?[1,-4,1.04]:undefined,[3]);
      }
      roofDeck(-6,-3,grade(36),5,8,'lantern');
      break;
    case 2:
      stack(cut(15,29,2.7,-12,-2),0,30,[-12,-5,.95],[5]);
      stack(cut(15,24,1.2,12,-4),0,24,[12,-4,.86],[2]);
      for(const start of [6,19])stack(cut(9,10,0,0,-2),start,2,undefined,[],true);
      roofDeck(-12,5,grade(30),10,6,'shade');
      roofDeck(12,-12,grade(24),9,4.5,'solar');
      break;
    case 3:
      for(let i=0;i<9;i++){
        const r=32-i*.81;
        const turn=rotate(cut(r,r-7,2.9),i*.174);
        stack(turn,i*4,4,i===8?[0,-2,1.2]:undefined);
        cornice(turn,grade(i*4+4)-.52,.59,.51,'alloy',0xb6c6dd);
      }
      roofDeck(6,0,grade(36),3,8,'solar');
      break;
    case 4:
      stack(cut(39,31,3,0,-2),0,14,undefined,[1,3,5,7]);
      stack(cut(32,25,3,0,-2),14,8);
      stack(cut(24,19,2,0,-2),22,6,undefined,[1,3,5,7]);
      stack(cut(15,12,2,0,-2),28,3,[0,-3,.85]);
      for(const s of [-1,1])m.mass(cut(1.7,6.8,.4,s*5.36,-2),grade(31),3.7,'stone',stone);
      break;
    case 5:
      stack(cut(13,31,1,-13.8,-2),0,24,[-14,-6,1.05],[2]);
      stack(cut(13,29,1,13.8,-3),0,19,[14,-7,.87],[6]);
      stack(cut(14.6,16,0,0,-8),0,21,[0,-10,1.12],[],true);
      garden(0,9,11,2.8,lobby);
      roofDeck(14,4,grade(19),10,7,'lantern');
      roofDeck(-14,6,grade(24),8,6,'solar');
      break;
    case 6:
      stack(cut(35,34,10,0,-2),0,25,undefined,[3,7]);
      stack(cut(29,28,8,0,-2),25,3,[0,-4,1.31]);
      for(let i=0;i<4;i++)cornice(cut(29,28,8,0,-2),grade(28)+.73+i*.57,.27,.57,'alloy',metal);
      m.edges(cut(29,28,8,0,-2),e=>{
        const y=grade(28);
        e.rail(.25,e.length-.25,y+2.54,y+2.96,-.4,.7,'alloy',metal,true);
        for(let i=0;i<4;i++)e.rail(e.length*i/4,e.length*i/4+.38,y+.74,y+4.33,-.56,.72,wall,stone,true);
      });
      roofDeck(0,6,grade(28),12,4,'shade');
      break;
    case 7:
      stack([[-20,5],[0,13],[20,5],[20,-11],[0,-5],[-20,-11]],0,23,undefined,[2,5]);
      stack(oval(15,18,18,0,-7),0,28,[0,-9,.86]);
      for(const side of [-1,1])roofDeck(side*13,-2,grade(23),7.3,8,'solar');
      break;
    case 8:
      for(let j=0;j<5;j++){
        const shift=[-3,3,0,-3.3,2.6][j];
        stack(cut(33,25,.85,shift,-2+j%2*2.6),j*5,5,j===4?[6,-3,1.2]:undefined,[j%2===0?2:6]);
        if(j===1||j===4)garden(-17,-3,2.3,9,grade(j*5));
        if(j===2||j===3)garden(j===2?18:15,-3,2.3,9,grade(j*5));
      }
      roofDeck(-6,-2,grade(25),10,16,'solar');
      break;
    case 9:
      stack(oval(23,24,26,-10.2,1.6),0,21,[-10,-1,1.14]);
      stack(oval(22,22,24,10.6,-6.9),0,28,[11,-8,1.18]);
      stack(cut(8,12,0,0,-5),0,18,undefined,[0,2]);
      roofDeck(-10,6.5,grade(21),11,3.7,'shade');
      roofDeck(11,-14,grade(28),9,3.5,'lantern');
      break;
    case 10:
      stack(cut(14,26,1,-13,-2),0,21,undefined,[2]);
      stack(cut(14,26,1,13,-2),0,21,undefined,[6]);
      stack(cut(12,19,0,0,-4),0,8,undefined,[],true);
      stack(cut(40,26,1,0,-2),21,6,[9,-4,1.21]);
      roofPlant(-12,1,grade(27),.87,1);
      roofDeck(-2,-2,grade(27),9,16,'lantern');
      break;
    case 11:
      stack(cut(10,30,.64,15,-2),0,28,[15,-4,.84],[0,6]);
      for(let j=0;j<6;j++){
        const span=30-j*3.45;
        stack(cut(span,26,1.4,10-span*.5,-2),j*4,4,j===5?[3,-4,.85]:undefined,[2]);
        for(let k=-1;k<=1;k++)garden(11.55-span,-2+k*7.6,2,6.62,grade((j+1)*4));
      }
      roofDeck(15,6.5,grade(28),6.55,7.6,'shade');
      break;
  }
  return m.build();
}
