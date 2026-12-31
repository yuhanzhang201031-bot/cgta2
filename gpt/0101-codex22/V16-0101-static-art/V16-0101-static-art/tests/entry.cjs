// Integration runner for a computer with Node.js and librsvg, but no browser.
// Requests, timeout, blob URLs, decoding and viewer.js are real. DOM and focus are test doubles.
const assert = require("node:assert/strict");
const { spawn } = require("node:child_process");
const { once } = require("node:events");
const { readFile } = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const { pathToFileURL } = require("node:url");
const vm = require("node:vm");
const sharp = require("sharp");

async function waitFor(condition) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > 9000) throw new Error("Timed out: " + condition);
    await delay(25);
  }
}

function domDouble(html) {
  const doc = {};
  class Element extends EventTarget {
    attributes = {};
    dataset = {};
    style = {};
    children = [];
    set textContent(text) { this.children = [text]; }
    get textContent() { return this.children.join(""); }
    replaceChildren(...items) { this.children = items; }
    append(...items) { this.children.push(...items); }
    setAttribute(key, value) { this.attributes[key] = value; }
    toggleAttribute(key, on) { this.attributes[key] = on; }
    focus() { doc.activeElement = this; }
    click() { this.dispatchEvent(new Event("click")); }
    showModal() { this.open = true; doc.getElementById("close").focus(); }
    close() { this.open = false; this.dispatchEvent(new Event("close")); }
  }
  const ids = new Map([...html.matchAll(/\bid="([^"]+)"/g)].map(match => [match[1], new Element()]));
  const dialog = html.includes("<dialog ") && new Element();
  doc.querySelector = selector => selector === "dialog" ? dialog : null;
  doc.getElementById = id => ids.get(id);
  doc.createElement = () => new Element();
  return doc;
}

async function open(root, mode) {
  const base = mode ? new URL("cases/" + mode + "/run/", root) : root;
  const requests = [];
  async function request(path, options) {
    const url = new URL(path, base);
    requests.push(url.pathname);
    if (url.protocol === "file:") return new Response(await readFile(url));
    return fetch(url, options);
  }
  const html = await (await request("index.html")).text();
  const document = domDouble(html);
  const source = html.match(/<script src="([^"]+)"/)[1];
  const css = html.match(/rel="stylesheet" href="([^"]+)"/)[1];
  assert((await request(css)).ok);
  const script = await (await request(source)).text();
  class Image {
    async decode() {
      const response = this.src.startsWith("blob:") ? await fetch(this.src) : await request(this.src);
      const bytes = Buffer.from(await response.arrayBuffer());
      const { info } = await sharp(bytes).resize(100).raw().toBuffer({ resolveWithObject: true });
      assert.equal(info.height, 70);
    }
  }
  vm.runInNewContext(script, {
    document, Image, location: base, URL, fetch: request, AbortController, setTimeout, clearTimeout
  }, { filename: source });
  const get = document.getElementById;
  const buttons = get("works").children;
  const current = () => get("frame").dataset.state;
  const wait = state => waitFor(() => current() === state);
  const loaded = () => waitFor(() => buttons.every(b => b.children[0].children[0] instanceof Image));
  function key(button, value) {
    const event = new Event("keydown", { cancelable: true });
    Object.defineProperty(event, "target", { value: button });
    event.key = value;
    get("works").dispatchEvent(event);
    assert(event.defaultPrevented);
  }
  return { get, document, buttons, wait, current, loaded, key, requests };
}

async function run(root) {
  console.log("Node", process.version, "HTTP fixtures + sharp, simulated DOM/focus");
  for (const url of [root, pathToFileURL(process.cwd() + "/")]) {
    const { get, loaded, buttons } = await open(url);
    await loaded();
    assert.equal(buttons.length, 3);
    for (const [index, title] of ["松间潮汐", "梨与月", "花期"].entries()) {
      buttons[index].click();
      assert.equal(get("title").textContent, title);
      assert(get("picture").children[0].alt);
      assert.equal(buttons.filter(b => b.attributes["aria-pressed"] === "true").length, 1);
    }
    get("next").click();
    assert.equal(get("position").textContent, "01");
    get("previous").click();
    assert.equal(get("position").textContent, "03");
    console.log("PASS", url.protocol, "entry, three images, switch, wrap");
  }
  const { get, loaded, key, buttons, document } = await open(root);
  await loaded();
  buttons[0].focus();
  for (const [value, index] of [["ArrowLeft", 2], ["ArrowRight", 0], ["End", 2], ["Home", 0]]) {
    key(document.activeElement, value);
    assert.equal(document.activeElement, buttons[index]);
    assert.equal(buttons[index].attributes["aria-pressed"], "true");
  }
  get("action").click();
  assert(document.querySelector("dialog").open);
  get("close").click();
  assert.equal(document.activeElement, get("action"));
  assert(get("picture").children[0].alt);
  console.log("PASS simulated keyboard selection and close handler");
  for (const [mode, reason] of [["missing","404"], ["error","500"], ["html","响应类型"],
      ["broken","无法解码"], ["empty","无法解码"], ["offline","无法连接"], ["timeout","超时"]]) {
    const page = await open(root, mode);
    await page.wait("error");
    const el = page.get;
    assert(el("reason").textContent.includes(reason), el("reason").textContent);
    assert.equal(el("picture").children.length, 0);
    assert.equal(el("actionText").textContent, "重新加载");
    assert.equal(page.buttons[0].children[0].textContent, "缺图");
    assert(el("description").textContent);
    el("next").click();
    await page.wait("ready");
    assert(el("picture").children[0].alt.includes("梨"));
    el("previous").click();
    assert.equal(page.current(), "error");
    assert.equal(el("picture").children.length, 0);
    console.log("PASS", mode, el("reason").textContent, "isolation");
  }
  const retry = await open(root, "retry");
  await retry.wait("error");
  assert(retry.get("reason").textContent.includes("503"));
  const action = retry.get("action");
  action.focus();
  action.click();
  action.click();
  assert.equal(retry.current(), "loading");
  assert.equal(action.attributes["aria-disabled"], "true");
  await retry.wait("ready");
  assert.equal(retry.requests.filter(path => path.endsWith("/pine.svg")).length, 2);
  assert.equal(retry.document.activeElement, action);
  console.log("PASS 503 then 200, no duplicate retry, stable simulated focus");
  const slow = await open(root, "slow");
  assert.equal(slow.current(), "loading");
  slow.get("next").focus();
  slow.get("next").click();
  await slow.loaded();
  assert.equal(slow.get("title").textContent, "梨与月");
  assert(slow.get("picture").children[0].alt.includes("梨"));
  assert.equal(slow.document.activeElement, slow.get("next"));
  console.log("PASS late completion leaves selected image and simulated focus intact");
}

async function main() {
  const server = spawn("python3", ["-B", "tests/serve.py"], { stdio: ["ignore", "pipe", "inherit"] });
  try {
    const [message] = await once(server.stdout, "data");
    await run(new URL(".", message.toString().trim()));
  } finally {
    server.kill();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
