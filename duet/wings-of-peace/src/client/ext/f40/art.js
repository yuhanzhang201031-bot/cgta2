/* F40 — original exhibition paint. Standalone classic script, no project imports. */
(() => {
  'use strict';
  const rows = [
    ['cn','中国','绛云流金','Crimson sky','朱砂、鎏金与绢白。云尾在长侧面收作细金线。','af1529 f4bd62 fff0d5 4e1329 f45132'],
    ['cn','中国','青瓷花信','Porcelain','从青花瓷的缠枝和开光取色，深浅两层钴蓝围住瓷白。','f7f3df 18558a 93cbcf 152c58 d39754'],
    ['jp','日本','花吹雪','Petal drift','暮紫的留白间，枝梢与樱瓣从前缘向后飘散。','39294c ff8697 ffe5d5 181f3b d44465'],
    ['jp','日本','绀海扇','Indigo fan','江户风格的扇面和青海波，留纸色，边缘用暖赭收口。','ece2be 155070 df6b3d 192d48 55a5a7'],
    ['fr','法国','光之穹','Glass arc','蓝色天幕中，珊瑚色光轨穿过玻璃拱廊。','142972 ea4764 f9efcf 171939 5c9cf2'],
    ['fr','法国','鸢尾橱窗','Iris window','取意新艺术时期的招贴。卷草、花窗和成束鸢尾作纵向装饰。','164a49 e3b46b f2dfb0 182f38 9ebcb2'],
    ['it','意大利','水城棱光','Lagoon prism','水绿、橘红和孔雀蓝组成玻璃碎片，细白线勾出切面。','007e82 ff6b46 fff0b7 0a3857 41cfb6'],
    ['it','意大利','锡耶纳回廊','Siena arcade','陶土与石灰色的连续拱券，夹着深色的细嵌边。','ad492c ebaa54 f5e2bf 442e35 7a2930'],
    ['us','美国','峡谷夜航','Mesa twilight','暮色层层叠入峡谷，桃色晚霞上有弧形的细长星迹。','301e5c f55950 ffd772 181634 9b4c9b'],
    ['us','美国','爵士年代','Jazz age','装饰艺术的放射线和退台轮廓，以墨黑、铜和奶油白分层。','182332 da9b47 f5dfac 0c1624 476379'],
    ['br','巴西','雨林回声','Canopy','热带花叶的镂空剪影，黄绿叶脉横跨大面积釉绿。','005850 b3dc44 ffe788 112f3c f39533'],
    ['br','巴西','蓝砖舞曲','Blue tiles','现代主义瓷砖的交错弧线与橙黄小块，像铺开的街道。','f7edcf 127ea1 f6aa30 173858 5abfac'],
    ['nl','荷兰','风车花田','Tulip fields','不等宽花田色带环绕橙色折瓣，保留一条冷青色的地平线。','153e57 ff7028 ffdfa0 202947 50c1bc'],
    ['nl','荷兰','运河之窗','Canal window','以早期几何抽象的原色块分格，加入锯齿状的河畔屋顶。','f3eede c73530 f2c23f 132634 275498'],
    ['ca','加拿大','北境星帘','Aurora','湖面上的青绿极光，成束的光带由深蓝向薄荷色聚拢。','112653 48d8bb d4fce7 0a173a 8570ee'],
    ['ca','加拿大','枫林版画','Maple woodcut','旧旅行版画的纸棕与砖红，松林与山脊以粗线错开。','ead8ab c8412f f9efcc 243c3c 97824d']
  ];
  const list = Object.freeze(rows.map(([code,country,title,en,description,colors],i) => Object.freeze({
    id:'f40-'+code+(i%2?'-heritage':'-now'), code, country, title, en, description,
    era:i%2?'heritage':'now', colors:Object.freeze(colors.split(' ').map(s=>'#'+s)), index:i
  })));
  // Inherit the surface distinctions of v0 / render/atelier.ts. These units are visual.
  const finishes=Object.freeze({
    air:Object.freeze({roughness:.54, metalness:.127, label:'丝光烤漆'}),
    ship:Object.freeze({roughness:.72, metalness:.093, label:'半哑釉漆'}),
    ground:Object.freeze({roughness:.82, metalness:.087, label:'细砂哑漆'})
  });
  function find(id){
    const value=list.find(x=>x.id===id);
    if(!value) throw new RangeError('Unknown F40 design: '+id);
    return value;
  }
  const tau=Math.PI*2;
  function draw(c, d, family, near, panel) {
    const [base,a,b,ink,soft]=d.colors;
    let state=(d.index+17)*8701;
    const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/4294967296);
    function paint(color,width=0){
      if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
      else {c.fillStyle=color;c.fill();}
    }
    function rect(col,x,y,w,h){c.fillStyle=col;c.fillRect(x,y,w,h)}
    function line(col,pts,w=0){
      c.beginPath();for(let i=0;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);if(!w)c.closePath();paint(col,w)
    }
    function dot(col,x,y,r,w=0,s=r){
      c.beginPath();c.ellipse(x,y,r,s,0,0,tau);paint(col,w)
    }
    function arc(col,x,y,r,f,t,w){c.beginPath();c.arc(x,y,r,f,t);paint(col,w)}
    function shape(col,path,w=0){
      const p=new Path2D(path);
      if(w){c.lineWidth=w;c.strokeStyle=col;c.stroke(p)}
      else{c.fillStyle=col;c.fill(p)}
    }
    function at(x,y,rot,scale,fn){
      c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale);fn();c.restore()
    }
    function faded(alpha,fn){c.save();c.globalAlpha*=alpha;fn();c.restore()}
    function flower(x,y,r,n,col,center){
      at(x,y,.19,r/85,()=>{
        for(let i=0;i<n;i++)at(0,0,tau*i/n,1,()=>{
          shape(col,'M0 1 Q-50 -64 -8 -88 L0 -75 L10 -87 Q52 -66 0 1');
          if(near)line(center,[0,-12,1,-53],2)
        });
        dot(center,0,0,14);
        if(near)for(let k=0;k<12;k++)dot(center,Math.cos(k*tau/12)*21,Math.sin(k*tau/12)*21,3);
      })
    }
    function leaf(x,y,angle,size,col,vein){
      at(x,y,angle,size/120,()=>{
        shape(col,'M0 0 Q-66 -50 0 -128 Q62 -48 0 0');
        line(vein,[0,0,0,-111],3);
        if(near)for(let i=1;i<5;i++)for(const s of [-1,1])line(vein,[0,-17*i,s*(24-2*i),-17*i-16],1.6)
      })
    }
    function star(x,y,size){
      at(x,y,0,size,()=>line(b,[-1,0,-.2,-.2,0,-1.5,.2,-.2,1,0,.2,.2,0,1.5,-.2,.2]))
    }
    function badge(x,y,r,fill,edge){
      dot(fill,x,y,r);dot(edge,x,y,r-5,4);
      if(near)dot(edge,x,y,r-15,1.6)
    }
    c.lineJoin='round';c.lineCap='round';
    rect(base,0,0,1200,360);
    // Long side panels, upper surfaces, and trim all have separate crops.
    if(panel==='edge'){
      rect(ink,0,0,1200,360);
      rect(a,0,50,1200,244);rect(b,0,74,1200,16);
      rect(soft,0,252,1200,32);return;
    }
    c.save();
    if(panel==='top'){c.translate(1200,0);c.scale(-1,1)}
    if(family==='ground'){c.translate(-25,-8);c.scale(1.045,1.048)}
    switch(d.index){
      case 0: { // Long, re-entrant curls, knotted clouds and gilded edging
        shape(ink,'M-20 225 Q310 390 676 168 T1240 132 V420 H-20Z');
        shape(soft,'M-20 140 C315 370 475 196 807 52 S1090 36 1250 70 V-10 H-20Z');
        for(const [width,color] of [[33,a],[19,base],[6,b]])
          shape(color,'M-10 245 C360 393 590 113 842 110 S1030 281 1240 100',width);
        const cloud=(x,y,s,col)=>at(x,y,0,s,()=>{
          shape(col,'M-192 27 H-92 C-143 -4 -96 -53 -50 -29 C-45 -100 78 -112 86 -32 C160 -49 149 43 77 38 H-160 Z');
          shape(ink,'M-132 26 H36 C86 26 87 -34 42 -34 C14 -34 9 -5 32 -4 H50',7);
          if(near)shape(ink,'M-42 4 C-59 -58 26 -91 62 -60',3)
        });
        cloud(195,125,.82,b);cloud(478,127,.48,a);cloud(954,208,1.38,a);cloud(726,278,.56,b);
        for(let i=0;i<18;i++)star(1200*random(),68+random()*230,3+random()*6);break
      }
      case 1: {
        for(let j=0;j<2;j++)for(let x=-5;x<1380;x+=240)
          at(x,180,j*Math.PI,1,()=>{
            shape(a,'M-120 0 C-120 -124 40 -96 0 -30 C-25 4 -75 -20 -51 -53',5);
            leaf(-77,-72,-.93,57,a,b);leaf(-40,-80,.35,50,b,ink);
            dot(soft,-50,-42,6)
          });
        for(let x=120;x<1200;x+=240){
          const r=x===840?139:78;badge(x,180,r,ink,b);
          flower(x,180,r*.74,8,base,soft);flower(x,180,r*.37,8,a,b)
        }break
      }
      case 2: {
        dot(soft,836,160,201);
        for(const [w,col] of [[33,ink],[4,a]])shape(col,'M-3 334 Q229 204 430 201 T771 119 L1067 64 M392 201 L264 108 L128 87 M625 177 L679 60 L789 -10 M810 109 L945 222 L1209 266',w);
        for(const [x,y,s] of [[195,87,57],[307,148,43],[509,188,76],[673,86,48],[840,137,103],[998,233,45],[1092,74,55]])
          flower(x,y,s,5,s>54?b:a,soft);
        for(let i=0;i<(near?56:17);i++)at(random()*1200,random()*334,random()*5,1,()=>dot(i%2?a:b,0,0,4,0,10));break
      }
      case 3: {
        rect(a,0,148,1200,212);
        for(let j=0;j<5;j++)for(let x=-(j%2)*63;x<1330;x+=126){
          dot(a,x,155+j*48,73);
          for(let r=13;r<73;r+=near?11:21)arc(base,x,155+j*48,r,-Math.PI,0,4);
        }
        for(const x of [231,833]){
          const y=252;for(let i=0;i<14;i++){
            const t=-2.66+i*.152;
            const pt=(k,r)=>[x+Math.cos(k)*r,y+Math.sin(k)*r];
            line(i%2?b:base,[...pt(t,22),...pt(t,210),...pt(t+.154,210),...pt(t+.154,22)]);
            line(ink,[...pt(t,0),...pt(t,190)],3)
          }
          arc(ink,x,y,194,-2.66,-.53,7);dot(soft,x,y,15)
        }break
      }
      case 4: {
        for(let x=45;x<=1200;x+=110){
          arc(soft,x,234,119,-Math.PI,0,7);line(soft,[x-119,233,x-119,358],7)
        }
        dot(ink,810,140,197);
        for(let t=0;t<4;t++)arc(t%2?b:soft,810,140,95+t*28,-2.8,.82+t*.56,t%2?4:10);
        for(let i=0;i<3;i++)at(0,i*31,0,1,()=>shape([a,b,soft][i],'M-20 191 C420 -51 555 429 1222 36',i===0?46:10));
        for(let i=0;i<18;i++)star(random()*1200,random()*285,4+random()*9);
        star(803,122,42);break
      }
      case 5: {
        for(let x=0;x<1310;x+=196){
          arc(a,x,193,96,-Math.PI,0,5);rect(a,x-96,189,5,171);
          if(near)arc(soft,x,193,85,-Math.PI,0,2);
          leaf(x,295,.57,103,soft,ink);leaf(x,295,-.57,103,soft,ink)
        }
        for(const x of [196,588,980]){
          badge(x,143,135,ink,a);
          for(const t of [-.95,-.42,0,.42,.95])leaf(x,202,t,t===0?174:119,t===0?b:soft,base);
          shape(a,'M'+(x-76)+' 207 q76 -50 152 0 q-76 -12 -152 0',9);rect(a,x-5,202,10,145)
        }break
      }
      case 6: {
        for(let x=-130,j=0;x<1330;x+=118,j++){
          const y=60+random()*223;
          const p=[x,-5,x+146,y,x+35,365,x-65,130,x,-5];
          line([a,soft,ink,base,b][j%5],p);line(b,p,3);
          line(j%3?base:a,[x,0,x+146,y,x+75,133]);
          if(near)line(b,[x-44,126,x+28,312,x+112,y],2)
        }
        for(const x of [166,667,1057])at(x,172,.76,1,()=>{rect(ink,-52,-52,104,104);rect(b,-43,-43,86,86);rect(a,-33,-33,66,66)});
        break
      }
      case 7: {
        for(let x=-33;x<1300;x+=157){
          dot(a,x,91,63,8);dot(soft,x,91,51);
          rect(ink,x-65,179,130,193);dot(ink,x,182,65);
          arc(b,x,182,71,-Math.PI,0,16);arc(a,x,182,84,-Math.PI,0,5);
          for(let i=0;i<10;i++)at(x,182,i*Math.PI/10,1,()=>rect(base,-80,-2,15,4));
          rect(b,x-78,180,24,160);rect(a,x-84,179,37,12);
          if(near)for(let i=0;i<3;i++)rect(soft,x-75+7*i,194,2,120);
          dot(a,x,170,13);rect(soft,x-48,263,96,84)
        }
        break
      }
      case 8: {
        dot(b,814,151,122);
        for(let i=0;i<8;i++)rect(a,642,150+i*14,350,3+i*.6);
        for(let i=0;i<33;i++)star(16+random()*587,random()*159,2+random()*6);
        line(soft,[-5,170,238,104,514,240,750,178,899,205,1137,60,1250,50,1250,405,-5,405]);
        line(a,[-5,248,158,215,236,220,259,163,275,83,389,80,411,183,589,244,880,280,969,137,1036,131,1049,96,1110,96,1150,176,1260,186,1260,365,-5,365]);
        line(ink,[0,288,388,208,389,121,404,169,432,227,609,271,847,294,1000,185,1099,157,1220,229,1220,390,0,390]);
        shape(b,'M-25 164 Q426 -40 640 24 M405 316 Q810 363 1250 160',5);break
      }
      case 9: {
        for(let x=0;x<=1200;x+=300){
          for(let i=-6;i<=6;i++){
            const y=31+Math.abs(i)*33;
            line(i%2?soft:ink,[x,361,x+i*26,y,x+(i+1)*26,y+25]);line(a,[x,361,x+i*26,y],4)
          }
          for(let i=4;i>=0;i--)for(const s of [-1,1]){
            const y=82+i*47;
            line(ink,[x,y,x+s*(i+1)*21,y+22,x+s*(i+1)*21,360,x,360]);
            line(i%2?b:a,[x,y,x+s*(i+1)*21,y+22,x+s*(i+1)*21,360],5)
          }star(x,82,16)
        }break
      }
      case 10:{
        for(let i=0;i<18;i++){
          const x=i*73, up=i%2, y=up?369:-10;
          leaf(x,y,(up?0:Math.PI)+random()*1.44-.72,104+random()*185,[ink,a,b][i%3],base)
        }
        for(let x of [207,717,1015])for(let i=0;i<5;i++)leaf(x,266,-1+i*.47,110+55*Math.sin(i*.79),i%2?b:soft,ink);
        break
      }
      case 11:{
        for(let x=0;x<1270;x+=120)for(let y=0;y<360;y+=120)at(x+60,y+60,Math.floor(random()*4)*Math.PI/2,1,()=>{
          rect(ink,-60,-60,120,120);
          for(const [r,col] of [[120,a],[91,soft],[66,base],[29,b]]){
            c.beginPath();c.moveTo(-60,-60);c.arc(-60,-60,r,0,Math.PI/2);paint(col);
          }dot(base,36,36,10)
        });break
      }
      case 12:{
        for(let i=0;i<8;i++)line([a,b,soft,ink][i%4],[524,146,i*216-262,370,i*216-51,370]);
        rect(soft,0,123,1200,25);dot(b,532,95,49);
        for(let x of [160,860,1030]){
          const y=x===860?76:130;
          at(x,y,0,x===860?1.13:.78,()=>{
            leaf(0,246,.9,120,soft,ink);leaf(0,246,-.98,134,base,soft);
            rect(ink,-4,69,8,190);
            shape(a,'M-94 6 L-38 47 L0 -22 L38 47 L94 6 Q85 154 0 148 Q-85 154 -94 6');
            shape(b,'M-94 6 Q56 100 0 148 Q-73 139 -94 6');shape(ink,'M91 10 Q-15 113 0 145',6)
          })
        }break
      }
      case 13:{
        rect(soft,0,0,1200,92);
        for(let i=0;i<10;i++){
          const x=120*i,y=i%3===0?60:126;
          rect([a,base,b,base,soft][i%5],x,y,120,360-y);
          for(let z=0;z<3;z++)rect(ink,x+z*18,y-z*21,120-z*36,22);
          rect(ink,x,y,9,320);
          for(let col=0;col<2;col++)for(let row=0;row<2;row++)rect(ink,x+27+col*44,y+43+row*65,25,42)
        }
        rect(ink,0,310,1200,11);break
      }
      case 14:{
        for(let i=36;i>=0;i--)at(0,78-i*3.55,0,1,()=>faded(.15+.017*(36-i),()=>{
          shape(i>18?soft:a,'M-10 111 C300 -110 354 363 670 141 S1056 273 1220 49',6)
        }));
        for(let i=0;i<(near?93:28);i++)star(random()*1200,random()*273,1+random()*6);
        star(760,114,20);
        line(ink,[0,280,200,188,315,269,462,217,530,273,590,245,660,286,890,216,1007,279,1130,147,1200,206,1200,365,0,365]);
        for(let i=0;i<50;i++)rect(i%2?a:soft,random()*1200,295+random()*55,random()*104,1.8);break
      }
      case 15:{
        dot(a,414,120,88);
        for(let i=0;i<2;i++){
          const p=[-20,366];
          for(let x=-20;x<1320;x+=76)p.push(x,75+i*69+random()*109);
          line(i?ink:soft,[...p,1270,361])
        }
        for(let x=3;x<1250;x+=28){
          const y=110+random()*202;
          for(let j=0;j<5;j++)line(x<660?ink:soft,[x-15-j*4,y+57+j*32,x,y+j*32,x+15+j*4,y+57+j*32])
        }
        at(839,178,.21,1.17,()=>{
          badge(0,0,134,b,ink);
          line(a,[0,-112,25,-61,45,-78,36,-17,86,-52,81,-22,107,-15,57,36,63,59,4,50,6,105,-5,105,-3,50,-65,59,-56,37,-108,-15,-79,-22,-89,-55,-35,-17,-47,-78,-25,-61]);
          if(near)line(b,[-61,-11,0,33,60,-11,0,33,0,-74],4)
        });break
      }
    }
    c.restore();
    const h={air:13,ship:28,ground:18}[family];
    rect(ink,0,0,1200,h);rect(ink,0,360-h,1200,h);
    for(const y of [h,354-h])rect(d.index%2===0?b:a,0,y,1200,6);
    if(family==='ship')for(let x=10;x<1200;x+=35)dot(b,x,13,3);
    if(near){
      // Restrained panel joins and reflected grain on close views only.
      faded(.2,()=>{
        const step={air:146,ship:296,ground:380}[family];
        for(let x=31;x<1200;x+=step){
          rect('#030918',x,0,1.4,360);rect('#ffffff',x+1.4,0,1,360);
          if(family!=='ship')for(let y=30;y<336;y+=32)dot('#081123',x+6,y,1.8)
        }
      });
      const count=family==='ground'?4600:1500;
      faded(.115,()=>{for(let i=0;i<count;i++)rect(i%2?'#ffffff':'#121322',random()*1200,random()*360,family==='ground'?1.8:4,1.2)});
    }
  }
  function artwork(id,family,lod='near',panel='side'){
    const d=find(id);
    if(!Object.hasOwn(finishes,family)||!['near','far'].includes(lod)||!['side','top','edge'].includes(panel))throw new RangeError('Invalid F40 material variant');
    const surface=document.createElement('canvas');
    const near=lod==='near';
    surface.width=panel==='edge'?64:near?1536:384;surface.height=panel==='edge'?128:near?512:128;
    const ctx=surface.getContext('2d',{alpha:false});
    ctx.scale(surface.width/1200,surface.height/360);
    draw(ctx,d,family,near,panel);
    return surface
  }
  globalThis.F40=Object.freeze({list,find,finishes,artwork});
})();
