"use strict";

const photos = [
  {
    scene: "coast",
    title: "盛夏海岸，沿着云影飞过蓝色海湾",
    caption: "午后，海面碎成一片银光。小飞机轻轻压低左翼，白色浪线从橙红的翼尖下掠过。",
    alt: "橙白色单翼小飞机飞过晴日海湾"
  },
  {
    scene: "sunset",
    title: "落日归航",
    caption: "最后一缕橘色的光照在机身上，远处的山影已经变成深紫色。",
    alt: "小飞机在橘色晚霞中向右飞去"
  },
  {
    scene: "twilight",
    title: "蓝调时刻 · The Quiet Blue Hour",
    caption: "天还没有全黑，云边透着一点粉色。从空中望去，深蓝的山脊和海面几乎连成了一片。",
    alt: "橙白色小飞机掠过暮蓝色的海面"
  }
];

const toggle = document.getElementById("toggle");
const title = document.getElementById("title");
const count = document.getElementById("count");
const details = document.getElementById("details");
const headline = document.getElementById("headline");
const caption = document.getElementById("caption");
const subject = document.getElementById("subject");
const announcement = document.getElementById("announcement");
let current = 0;

function setExpanded(open) {
  details.hidden = !open;
  toggle.setAttribute("aria-expanded", String(open));
  title.textContent = open ? "收起详情" : photos[current].title;
  toggle.setAttribute("aria-label", [
    open ? "收起详情" : "展开详情",
    count.textContent,
    photos[current].title
  ].join("，"));
  if (open) details.scrollTop = 0;
}

function showPhoto(offset) {
  current = (current + offset + photos.length) % photos.length;
  const photo = photos[current];
  document.body.dataset.scene = photo.scene;
  subject.alt = photo.alt;
  headline.textContent = photo.title;
  caption.textContent = photo.caption;
  count.textContent = String(current + 1).padStart(2, "0") + " / " + String(photos.length).padStart(2, "0");
  setExpanded(!details.hidden);
  if (offset) announcement.textContent = count.textContent + "，" + photo.title;
}

toggle.addEventListener("click", () => setExpanded(details.hidden));
document.getElementById("prev").addEventListener("click", () => showPhoto(-1));
document.getElementById("next").addEventListener("click", () => showPhoto(1));

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "Escape" && !details.hidden) {
    setExpanded(false);
    toggle.focus();
  }
  if (event.key === "ArrowLeft") showPhoto(-1);
  if (event.key === "ArrowRight") showPhoto(1);
});

showPhoto(0);
