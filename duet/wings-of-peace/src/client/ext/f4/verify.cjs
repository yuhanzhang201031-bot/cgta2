const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
(async()=>{
 fs.mkdirSync('proof',{recursive:true});
 const {startGallery}=await import('./serve.mjs');
 const {url,close}=await startGallery();
 let browser;
 try{
 browser=await chromium.launch({executablePath:process.env.F4_BROWSER||chromium.executablePath(),headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-background-networking','--disable-gpu-shader-disk-cache']});
 const errors=[],network=new Set();
 const p=await browser.newPage({viewport:{width:1050,height:715}});
 p.on('pageerror',e=>errors.push(e.message));
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 p.on('request',r=>network.add(r.url()));
 p.setDefaultTimeout(90000);
 await p.goto(url);
 await p.locator('body[data-state]').waitFor({timeout:90000});
 const b=(id,i)=>p.locator('#'+id+' button').nth(i).click();

 const {exhibits}=await import('./index.mjs');
 const stats=[],cards=[];
 const reference=JSON.parse(fs.readFileSync('geometry.json')).counts;
 const shots={};
 const check=async(i,l,v,plain=false)=>{
  const key=[exhibits[i].id,l,v,Number(plain)].join('/');
  const data=await p.evaluate(()=>{
    const canvas=document.querySelector('canvas'),w=canvas.width,h=canvas.height;
    const gl=canvas.getContext('webgl2');
    const px=new Uint8Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,px);
    let count=0,x0=w,y0=h,x1=0,y1=0,sum=0,sq=0;
    const mask=Array(64*64).fill(0);
    for(let k=0;k<px.length;k+=4)if(px[k+3]>123){
      const x=(k/4)%w,y=Math.floor(k/4/w);
      x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
      const val=(px[k]+2*px[k+1]+px[k+2])/4;
      count++;sum+=val;sq+=val*val;
      mask[Math.floor(y/h*64)*64+Math.floor(x/w*64)]++;
    }
    return {state:document.body.dataset.state,triangles:Number(document.querySelector('#stat').textContent.replaceAll(',','')),size:[w,h],bounds:[x0,y0,x1,y1],fill:count/w/h,sd:Math.sqrt(sq/count-(sum/count)**2),glError:gl.getError(),mask};
  });
  const {mask,...meta}=data;
  assert.equal(meta.state,key);assert.equal(meta.glError,0);
  assert.equal(meta.triangles,reference[exhibits[i].id][l].triangles);
  assert.ok(meta.fill>.038&&meta.sd>8,key+' empty or flat');
  const [x0,y0,x1,y1]=meta.bounds;
  assert.ok(x0>1&&y0>1&&x1<meta.size[0]-2&&y1<meta.size[1]-2,key+' clipping');
  if(!plain){
   if(!l)shots[i+'/'+v]=mask;
   else{
    const before=shots[i+'/'+v];
    let union=0,both=0;
    for(let k=0;k<mask.length;k++){union+=Math.max(mask[k],before[k]);both+=Math.min(mask[k],before[k])}
    meta.maskOverlap=both/union;assert.ok(meta.maskOverlap>.89,key+' changed silhouette');
   }
  }
  stats.push(meta);
  if(v===0||(!l&&v===1)){
    const img=await p.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'));
    cards.push({i,l,v,plain,img,tri:meta.triangles});
  }
  if(v===0&&!plain&&!l&&meta.size[0]>500) await p.screenshot({path:'proof/'+exhibits[i].id+'-stage.png'});
 };
 for(const i of [0,1,2]){
   if(i){await b('planes',i);await b('levels',0);await b('views',0)}
   for(const l of [0,1,2]){
    if(l)await b('levels',l);
    for(const v of [0,1,2,3,4]){
      if(v||l)await b('views',v);
      await check(i,l,v);
      if(!v&&!l){
       await p.click('#material');await check(i,l,v,true);await p.click('#material');
      }
    }
    console.log(exhibits[i].id,'LOD',l,stats.length);
   }
 }
 await p.click('#reset');
 const state=()=>p.locator('body').getAttribute('data-state');
 assert.equal(await state(),'mig31k/2/0/0');
 await p.mouse.move(516,340);await p.mouse.down();await p.mouse.move(680,405);await p.mouse.up();
 assert.equal(await state(),'mig31k/2/-1/0');
 const size=async()=>p.evaluate(()=>document.querySelector('canvas').toDataURL().length);
 const start=await size();await p.mouse.wheel(0,-180);await p.waitForFunction(prev=>document.querySelector('canvas').toDataURL().length!==prev,start);
 await p.click('#reset');assert.equal(await state(),'mig31k/2/0/0');
 await p.setViewportSize({width:390,height:844});
 await p.waitForFunction(()=>document.querySelector('canvas').width===390);
 await b('levels',0);await b('views',0);await check(2,0,0);
 assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight));
 await p.screenshot({path:'proof/mobile.png'});
 assert.equal((await p.request.get(url+'src/shared/')).status(),404);
 assert.ok([...network].every(r=>r.startsWith(url)));assert.deepEqual(errors,[]);
 const report={browser:browser.version(),source:'preview.html through serve.mjs',requests:[...network].map(s=>s.slice(url.length)),errors,states:stats,actions:['drag','wheel','reset','390x844','non-gallery 404']};
 fs.writeFileSync('browser.json',JSON.stringify(report,null,2));
 console.log('frames',stats.length,'min overlap',Math.min(...stats.map(i=>i.maskOverlap||1)));
 await p.close();
 const page=await browser.newPage({viewport:{width:1840,height:1190}});
 const card=(i,l,v=0,plain=false)=>cards.find(r=>r.i===i&&r.l===l&&r.v===v&&r.plain===plain);
 const image=r=>'<img alt="" src="'+r.img+'">';
 const styles='<style>*{box-sizing:border-box}body{margin:0;background:#0e1b25;color:white;font:22px/1.45 system-ui,"Noto Sans CJK SC",sans-serif;padding:52px 66px}header,footer,section{display:flex;justify-content:space-between;align-items:center}header{height:114px;align-items:start}h1{font-size:44px;font-weight:600;margin:0;letter-spacing:-1px}strong{color:#ffbc90;font-size:19px;letter-spacing:2px}aside{text-align:right;color:#b4c9d4;font-size:19px}section{height:302px;gap:12px;margin-bottom:12px}article{height:100%;position:relative;background:radial-gradient(ellipse at center,#405669,#1d3140);flex:1;border-radius:10px;overflow:hidden}article img{width:100%;height:100%;object-fit:contain;filter:drop-shadow(3px 16px 14px #0b1a2955)}mark{background:none;position:absolute;top:14px;left:20px;color:#e5f5ff;font-size:17px}em{font-style:normal;font-size:18px;color:#bfd6e2}label{font:600 33px/1.7 system-ui;display:block;margin-bottom:16px}div{width:365px;padding-left:15px}section+section{border-top:1px solid #304858;padding-top:10px}footer{margin-top:24px;font-size:19px;color:#b5c4cf}</style>';
 for(const mode of ['catalog','detail','top']){
  const heading=mode==='catalog'?'v0 名录与新增展品':mode==='detail'?'三级细节对照':'俯视与前侧';
  const sub=mode==='catalog'?'原包未收录对应外观，左列列出近似项。<br>中列为 F4 新增素模，右列为同角度材质成稿。':mode==='detail'?'屏幕占比保持一致，便于比较轮廓。<br>每幅标记对应实际渲染三角面数。':'无挂载的独立展示外观<br>统一镜头，仅比较造型，不按实际尺寸';
  let html=styles+'<header><h1>'+heading+'</h1><aside><strong>和平之翼　 /　 F4</strong><br>'+sub+'</aside></header>';
  for(const [i,x] of exhibits.entries()){
   const desc=mode==='catalog'?['近似项　MiG-29','近似项　MiG-29','近似项　MiG-31BM'][i]:x.note;
   html+='<section><div><strong>0'+(i+1)+'　/　'+x.title+'</strong><label>'+x.label+'</label>'+(mode==='catalog'?'v0　无对应外观<br>':'')+'<em>'+desc+'</em></div>';
   const cells=mode==='catalog'?[[card(i,0,0,true),'新增 · 素模'],[card(i,0),'新增 · 材质']]:mode==='top'?[[card(i,0,1),'俯视'],[card(i,0),'前侧']]:[0,1,2].map(j=>[card(i,j),'LOD '+j+'　/　'+card(i,j).tri.toLocaleString('en-US')]);
   for(const [r,title] of cells)html+='<article>'+image(r)+'<mark>'+title+'</mark></article>';
   html+='</section>';
  }
  html+='<footer><span>三维美术独立预览　 ·　 未接入主游戏</span><span>F4　 /　 '+heading+'</span></footer>';
  await page.setContent(html);await page.evaluate(()=>Promise.all([...document.images].map(im=>im.decode())));
  await page.screenshot({path:'proof/'+mode+'.png'});
 }
 await page.close();
 }catch(e){console.error(e);throw e}finally{await browser?.close();close()}
})().catch(e=>{console.error(e);process.exitCode=1});
