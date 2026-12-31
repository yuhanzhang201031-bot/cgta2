/* Local F38 viewer only. No game imports. */
(() => {
  "use strict";
  const byId = id => document.getElementById(id);
  const scene = byId("scene"), g = scene.getContext("2d");
  const plate = document.createElement("canvas");
  const scrub = byId("scrub"), play = byId("play"), soft = byId("soft");
  const checkpoints = [...document.querySelectorAll("[data-frame]")];
  const layers = ["light", "mist", "dust", "mica"];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  soft.checked = reduced.matches;
  let fx, raf, running = false, visible = true, lod = "near";
  const span = 3600;

  // A fixed, fictional twilight matte for direct A/B inspection.
  function backdrop() {
    const w = plate.width = scene.width, h = plate.height = scene.height;
    const pen = plate.getContext("2d");
    let seed = 8218;
    function rand() {
      seed = (Math.imul(1664525,seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    }
    function wash(top, bottom, colors) {
      const gradient = pen.createLinearGradient(0,top,0,bottom);
      for (const [at,c] of colors) gradient.addColorStop(at,c);
      pen.fillStyle = gradient;
      pen.fillRect(0,top,w,bottom-top);
    }
    const horizon = Math.round(h * .819);
    wash(0,horizon+1,[[0,"#071425"],[.44,"#142f4c"],[.75,"#405575"],[.92,"#9a777a"],[1,"#e5a67f"]]);
    for(let i=0;i<690;i++) {
      const x = w * rand(), y = horizon * .78 * rand();
      pen.fillStyle = "rgba(197,219,255," + (.08 + rand() ** 4 * .43) + ")";
      pen.beginPath(); pen.arc(x,y,(.24 + rand() ** 4 * .85) * h/740,0,Math.PI*2); pen.fill();
    }
    for (let i=0;i<118;i++) {
      const x = w * rand(), y = h * (.46 + .31 * rand());
      const width = w * (.02 + rand()*.27), height = h * (.002 + rand()*.011);
      pen.save(); pen.translate(x,y); pen.scale(width,height);
      const c = pen.createRadialGradient(0,0,0,0,0,1);
      c.addColorStop(0, "rgba(255,211,172,.053)"); c.addColorStop(1,"rgba(255,211,172,0)");
      pen.fillStyle = c; pen.fillRect(-1,-1,2,2); pen.restore();
    }
    const ridges = ["#4c5068","#333e57","#21364a","#15293c","#0d1f30"];
    ridges.forEach((color,k) => {
      let heights = [0,0];
      for(let j=0;j<11;j++) {
        const pts = [];
        for(let i=0;i<heights.length-1;i++) {
          pts.push(heights[i], .5*(heights[i]+heights[i+1]) + (rand()-.5)*.15*(.60 ** j));
        }
        pts.push(heights[heights.length-1]); heights = pts;
      }
      pen.beginPath();
      pen.moveTo(0,horizon+1);
      heights.forEach((v,i)=>{
        const u = i/(heights.length-1);
        const height = .058 - k*.006 + (.25 - k*.032)*Math.abs(2*u-1)**1.3 + v;
        pen.lineTo(u*w,horizon-h*Math.max(.001,height));
      });
      pen.lineTo(w,horizon+1); pen.closePath(); pen.fillStyle = color; pen.fill();
      if(k < 4) wash(horizon-h*.2,horizon,[[0,"rgba(255,207,162,0)"],[1,"rgba(251,176,141,.22)"]]);
    });
    wash(horizon,h,[[0,"#284259"],[.35,"#142b43"],[1,"#071421"]]);
    for(let i=0;i<2100;i++) {
      const u = rand(), v = rand(), y = horizon + (h-horizon)*v;
      const width = w * (.001 + rand()*.042) * (.31 + 1.4*v);
      pen.fillStyle = Math.abs(u-.5)<(.063+.07*rand()) && rand()<.3 ?
        "rgba(255,182,139," + rand()*.26*(1-v) + ")" : "rgba(135,166,196," + rand()*.10 + ")";
      pen.fillRect(w*u,y,width,(.29+rand()*.71)*h/700);
    }
    const shade = pen.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)*.52);
    shade.addColorStop(.35,"rgba(0,7,22,0)");
    shade.addColorStop(1,"rgba(0,7,20,.55)");
    pen.fillStyle=shade; pen.fillRect(0,0,w,h);
  }
  function paint() {
    if (!fx) return;
    const position = Number(scrub.value);
    const progress = position/1000;
    const active = Object.fromEntries(layers.map(k => [k, byId(k).checked]));
    const w = scene.width, h = scene.height;
    g.drawImage(plate,0,0);
    const size = Math.min(h * 1.13,w * .97);
    if (visible) fx.draw(g,progress,{x:w/2, y:h*.495, size:size*(lod === "far" ? .46 : 1),
      layers:active, lod, soft:soft.checked});
    byId("pct").value = (progress*100).toFixed(1)+"%";
    scrub.style.setProperty("--at", (progress*100)+"%");
    byId("label").textContent = visible ?
      (lod==="near" ? "近景" : "远景") + "  /  " +
        (progress<=0 || progress>=1 || !Object.values(active).some(Boolean) ? "空帧" :
          progress < .245 ? "初闪" : progress < .524 ? "展开" : "余烟")
      : "原景  /  无特效";
    for (const b of checkpoints) b.classList.toggle("active", position===Number(b.dataset.frame));
  }
  function resize() {
    const box = scene.getBoundingClientRect();
    const scale = Math.min(devicePixelRatio || 1, 2, 2400/Math.max(1,box.width));
    const width = Math.max(1,Math.round(box.width * scale));
    const height = Math.max(1,Math.round(box.height * scale));
    if (width===scene.width && height===scene.height && plate.width===width && plate.height===height) return;
    scene.width=width; scene.height=height; backdrop(); paint();
  }
  function stop() {
    cancelAnimationFrame(raf);
    running=false;
    play.classList.remove("playing");
    play.setAttribute("aria-label", "播放一次");
  }
  function setVisible(on) {
    visible = on;
    byId("after").setAttribute("aria-pressed",String(on));
    byId("before").setAttribute("aria-pressed",String(!on));
    paint();
  }
  function playOnce() {
    if (running) { stop(); return; }
    if (!visible) setVisible(true);
    const start = performance.now() - (play.dataset.resume==="1" && Number(scrub.value)<1000 ? Number(scrub.value)/1000*span : 0);
    play.dataset.resume="1"; running=true;
    play.classList.add("playing"); play.setAttribute("aria-label","暂停");
    function tick(now) {
      if (!running) return;
      scrub.value = String(Math.round(1000*Math.min(1,Math.max(0,(now-start)/span))));
      paint();
      if (Number(scrub.value)>=1000) { stop(); play.dataset.resume="0"; }
      else raf=requestAnimationFrame(tick);
    }
    raf=requestAnimationFrame(tick);
  }
  for (const level of ["near","far"]) byId(level).onclick=()=>{
    lod=level;
    byId("near").setAttribute("aria-pressed",String(lod==="near"));
    byId("far").setAttribute("aria-pressed",String(lod==="far"));
    paint();
  };
  for(const name of [...layers,"soft"]) byId(name).onchange=paint;
  byId("before").onclick=()=>{ stop(); setVisible(false); };
  byId("after").onclick=()=>setVisible(true);
  scrub.oninput=()=>{ stop(); play.dataset.resume="1"; paint(); };
  for (const button of checkpoints) button.onclick=()=>{
    stop(); play.dataset.resume="0"; scrub.value = button.dataset.frame; paint();
  };
  play.onclick = playOnce;
  document.addEventListener("visibilitychange",()=>{ if(document.hidden) stop(); });
  reduced.addEventListener("change", ev=>{if(ev.matches){ stop(); soft.checked=true; paint(); }});
  const watcher = new ResizeObserver(resize);
  watcher.observe(scene);
  window.addEventListener("pagehide",event=>{
    stop();
    if(!event.persisted) { watcher.disconnect(); fx?.dispose(); }
  });
  async function init(){
    resize();
    fx=await WingsF38Mica.create();
    paint();
    play.disabled=false;
    document.documentElement.dataset.ready="true";
  }
  init().catch(err=>{
    byId("failure").hidden=false;
    byId("failure").textContent="预览载入失败。请完整解压并保留 textures 目录。";
    byId("label").textContent="未就绪";
    console.error(err);
  });
})();
