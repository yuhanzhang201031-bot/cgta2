function measure({top,right,bottom,left}, expectedTitle) {
  const el = selector => document.querySelector(selector);
  const rect = selector => el(selector).getBoundingClientRect();
  const overflow = selector => el(selector).scrollWidth - el(selector).clientWidth;
  const strip = rect(".strip");
  const plane = rect("#subject");
  const title = el("#title");
  const label = el(".label");
  const buttons = ["#toggle", "#prev", "#next"].map(rect);
  const expanded = !el("#details").hidden;
  const issues = [];
  function check(condition, description) {
    if (!condition) issues.push(description);
  }
  check(document.documentElement.scrollWidth === innerWidth, "页宽");
  check(document.documentElement.scrollHeight === innerHeight, "页高");
  check(plane.top >= top && plane.bottom <= strip.top - 7 && plane.height > 10 && plane.width > 0, "插图纵向范围");
  check(plane.left >= left && plane.right <= innerWidth-right && el("#subject").naturalWidth > 0, "插图横向范围");
  check(strip.top >= top && strip.right <= innerWidth - right && strip.bottom <= innerHeight - bottom && strip.left >= left, "安全区");
  buttons.forEach((box,i) => {
    check(box.width >= 44 && box.height >= 44 && box.left >= strip.left && box.right <= strip.right, "按钮范围"+i);
    if (i>0) check(box.left>=buttons[i-1].right,"按钮重合");
  });
  check(overflow(".name")<=1 && overflow(".label")<=1 && overflow("#toggle")<=1 && overflow(".row")<=1, "按钮内容溢出");
  check(title.clientWidth>=32 && rect("#title").right <= rect(".caret").left,"标题碰撞");
  check(rect(".label").right <= rect(".caret").left && rect(".caret").right <= rect("#prev").left, "元数据碰撞");
  const css = getComputedStyle(title);
  check(css.textOverflow === "ellipsis" && css.whiteSpace === "nowrap" && css.overflow === "hidden","省略样式");
  check(expanded === (el("#toggle").getAttribute("aria-expanded")==="true"),"展开状态");
  if (expanded) {
    check(overflow("#details")<=1 && overflow("#headline")<=1 && overflow("#caption")<=1, "详情横向截断");
    check(rect("#details").bottom <= buttons[0].top && rect("#details").height>44,"详情遮挡");
    check(title.textContent==="收起详情" && el("#headline").textContent===expectedTitle, "展开标题");
  }
  const metadata = el("#count").textContent;
  return {
    issues, metadata, viewport:[innerWidth,innerHeight], scene:document.body.dataset.scene,
    open:expanded, titleOverflow:overflow("#title"), titleWidth:title.clientWidth,
    panelHeight:Math.round(strip.height),
    clearance:[strip.top, innerWidth-strip.right, innerHeight-strip.bottom, strip.left].map(Math.floor),
    gap:Math.round(strip.top-plane.bottom),
    tappable:buttons.map(b=>[b.x+b.width/2, b.y+b.height/2]),
    minTap:Math.floor(Math.min(...buttons.map(b=>Math.min(b.width,b.height)))),
    remains:expanded ? el("#details").scrollHeight-el("#details").clientHeight : 0
  };
}
