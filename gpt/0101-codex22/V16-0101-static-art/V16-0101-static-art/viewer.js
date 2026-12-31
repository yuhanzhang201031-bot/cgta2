"use strict";

const works = [
  {
    name: "松间潮汐", source: "art/pine.svg", medium: "套色木刻",
    alt: "一枝墨松伸入朱红日轮，远处青绿的海面铺满白色波纹。",
    description: "老松探出岸边，枝桠把日轮分作几片。海面上，疏密不一的刻线顺着潮水向远处散开。",
    colors: ["#152f2d", "#32706b", "#84a59a", "#dc5332", "#f1e5c9"]
  },
  {
    name: "梨与月", source: "art/pear.svg", medium: "丝网版画",
    alt: "靛蓝夜色中，两只金黄的梨置于浅色圆盘，窗外悬着一轮月亮。",
    description: "圆月、白盘和两只梨，三种弧线在蓝色的夜里相遇。叠印的暗部把果实的重量留在桌面。",
    colors: ["#172d57", "#355b99", "#819fc6", "#e3a63b", "#f3e6c9"]
  },
  {
    name: "花期", source: "art/bloom.svg", medium: "胶版刻印",
    alt: "杏色背景前，墨绿色陶壶里插着红色花朵和宽大的绿叶。",
    description: "几朵朱红的花从陶壶里舒展开来。长短交错的叶片之间，留出几块透亮的纸色。",
    colors: ["#183f38", "#56825d", "#c84130", "#ecad7b", "#fae6c9"]
  }
];
const byId = id => document.getElementById(id);
const action = byId("action");
const dialog = document.querySelector("dialog");
const catalogue = byId("works");
const formatNumber = number => String(number).padStart(2, "0");
let selected = 0;

class PictureError extends Error {}

async function loadPictures(source) {
  const controller = new AbortController();
  const images = [new Image(), new Image()];
  let objectURL;
  let timer;
  async function decode() {
    let url = source;
    if (location.protocol !== "file:") {
      const response = await fetch(source, {
        signal: controller.signal, cache: "no-store", redirect: "error"
      });
      if (!response.ok) {
        const reason = response.status === 404 ? "找不到图片" : "服务器返回错误";
        throw new PictureError(reason + "（HTTP " + response.status + "）");
      }
      const type = response.headers.get("Content-Type") || "";
      if (type.split(";")[0].trim().toLowerCase() !== "image/svg+xml") {
        throw new PictureError("响应类型与 SVG 图片不符");
      }
      const blob = await response.blob();
      controller.signal.throwIfAborted();
      objectURL = URL.createObjectURL(blob);
      url = objectURL;
    }
    for (const image of images) image.src = url;
    try {
      await Promise.all(images.map(image => image.decode()));
    } catch {
      throw new PictureError(location.protocol === "file:"
        ? "本地图片缺失或损坏" : "图片数据无法解码");
    }
    return images;
  }
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new PictureError("加载超时，请稍后重试")), 6000);
  });
  try {
    return await Promise.race([decode(), deadline]);
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (objectURL) URL.revokeObjectURL(objectURL);
  }
}

function renderPicture() {
  const work = works[selected];
  const ready = work.state === "ready";
  const failed = work.state === "error";
  const status = failed ? "图片暂不可用" : "正在加载图片";
  byId("frame").dataset.state = work.state;
  byId("notice").hidden = ready;
  byId("message").textContent = status;
  byId("reason").textContent = failed ? work.reason : "";
  if (ready) byId("picture").replaceChildren(work.image);
  else byId("picture").replaceChildren();
  action.setAttribute("aria-disabled", String(!ready && !failed));
  action.setAttribute("aria-haspopup", ready ? "dialog" : "false");
  byId("expand").toggleAttribute("hidden", !ready);
  byId("retry").toggleAttribute("hidden", !failed);
  byId("actionText").textContent = ready ? "放大查看" : failed ? "重新加载" : "加载中";
  const result = ready ? "图片已加载" : failed ? work.reason + "，可重新加载" : status;
  byId("announcement").textContent = work.name + "，" + result;
}

async function load(work) {
  if (work.state === "loading") return;
  work.state = "loading";
  work.thumbnail.textContent = "…";
  if (works[selected] === work) renderPicture();
  try {
    const [image, small] = await loadPictures(work.source);
    image.alt = work.alt;
    small.alt = "";
    work.image = image;
    work.thumbnail.replaceChildren(small);
    work.state = "ready";
  } catch (error) {
    work.reason = error instanceof PictureError ? error.message : "无法连接到图片资源";
    work.thumbnail.textContent = "缺图";
    work.state = "error";
  }
  // A late response may update its own thumbnail, never another work's preview.
  if (works[selected] === work) renderPicture();
}

function select(index) {
  selected = (index + works.length) % works.length;
  const work = works[selected];
  works.forEach((item, i) => item.button.setAttribute("aria-pressed", String(i === selected)));
  byId("position").textContent = formatNumber(selected + 1);
  byId("title").textContent = work.name;
  byId("medium").textContent = work.medium;
  byId("description").textContent = work.description;
  byId("palette").replaceChildren(...work.colors.map(color => {
    const swatch = document.createElement("li");
    swatch.style.backgroundColor = color;
    swatch.title = color;
    swatch.setAttribute("aria-label", color);
    return swatch;
  }));
  renderPicture();
}

byId("total").textContent = formatNumber(works.length);
works.forEach((work, index) => {
  const button = document.createElement("button");
  const thumbnail = document.createElement("span");
  thumbnail.className = "thumb";
  thumbnail.setAttribute("aria-hidden", "true");
  const number = document.createElement("span");
  number.className = "number";
  number.textContent = formatNumber(index + 1);
  button.append(thumbnail, number, work.name);
  button.addEventListener("click", () => select(index));
  catalogue.append(button);
  work.button = button;
  work.thumbnail = thumbnail;
  work.state = "idle";
});
select(0);
works.forEach(load);

catalogue.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  const index = works.findIndex(work => work.button === event.target);
  if (index < 0) return;
  const target = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: works.length - 1 };
  if (!Object.hasOwn(target, event.key)) return;
  event.preventDefault();
  select(target[event.key]);
  works[selected].button.focus();
});
byId("previous").addEventListener("click", () => select(selected - 1));
byId("next").addEventListener("click", () => select(selected + 1));

action.addEventListener("click", () => {
  const work = works[selected];
  if (work.state === "error") {
    load(work);
  } else if (work.state === "ready") {
    byId("zoomTitle").textContent = work.name;
    byId("large").replaceChildren(work.image);
    dialog.showModal();
  }
});
byId("close").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  byId("large").replaceChildren();
  const work = works[selected];
  if (work.state === "ready") byId("picture").replaceChildren(work.image);
  if (document.activeElement === document.body || document.activeElement === byId("close")) {
    action.focus();
  }
});
