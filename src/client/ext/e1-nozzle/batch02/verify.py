"""Optional UI regression test for the local art preview. Requires Playwright and Pillow."""
import argparse
import io
import json
import subprocess
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

planes = {"mig29":2, "su25":2, "tornado":2, "f5e":2, "viggen":1, "kf21":2,
          "f104c":1, "hunterf6":1, "canberrab2":2, "md450":1, "g91r3":1, "j35f":1}
parser = argparse.ArgumentParser()
parser.add_argument("--port", type=int, default=4664)
parser.add_argument("--chromium", help="Optional local browser binary")
parser.add_argument("--capture", type=Path, help="Separate output directory outside the patch")
parser.add_argument("--only", choices=planes)
args = parser.parse_args()
if args.capture:
    args.capture.mkdir(parents=True, exist_ok=True)


def different(a, b):
    # Count pixels whose RGB values differ, ignoring the page controls.
    bands = ImageChops.difference(a, b).split()
    return a.width*a.height - ImageChops.lighter(ImageChops.lighter(*bands[:2]), bands[2]).histogram()[0]


def pair(raw, rect):
    with Image.open(io.BytesIO(raw)) as shot:
        img = shot.convert("RGB")
        x, y, w, h = [round(rect[k]) for k in ("x", "y", "width", "height")]
        return [img.crop((x + i*(w//2)+6, y+56, x + (i+1)*(w//2)-6, y+h-48)) for i in (0, 1)]


def capture(data, name):
    if args.capture:
        (args.capture / (name + ".png")).write_bytes(data)


def check(browser, plane, base):
    page = browser.new_page(viewport={"width": 1240, "height": 840})
    errors, resources = [], set()
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("console", lambda e: errors.append(e.text) if e.type == "error" else None)
    page.on("response", lambda r: resources.add((r.url, r.status)))
    page.goto(base+'#'+plane)
    page.locator('[data-id="' + plane + '"]').click()
    page.locator('canvas[data-state="' + plane + '/macro/0/0.68"]').wait_for()
    assert int(page.locator('canvas').get_attribute("data-anchors")) == planes[plane]
    assert page.locator("#samples button").count() == len(planes)
    assert page.locator("#id").inner_text() == plane
    rect = page.locator("canvas").bounding_box()
    prefix = str(list(planes).index(plane)+1).zfill(2) + "-" + plane + "-"
    macro = page.screenshot()
    capture(macro, prefix + "A-macro")
    diff = different(*pair(macro, rect))
    assert diff > 1200, (plane, "insufficient visible difference", diff)
    page.locator('[data-camera="context"]').click()
    page.locator('canvas[data-state="' + plane + '/context/0/0.68"]').wait_for()
    context = page.screenshot()
    capture(context, prefix + "B-context")
    assert different(*pair(context, rect)) > 200
    page.locator('[data-camera="face"]').click()
    control = page.locator("#pose")
    controls = ["Home", "End"]
    rows = []
    for lod in (0, 1, 2):
        page.locator(f'[data-lod="{lod}"]').click()
        pairs = []
        for q in (0, 1):
            control.press(controls[q])
            page.locator(f'canvas[data-state="{plane}/face/{lod}/{q}.00"]').wait_for()
            assert page.locator("output").inner_text() == f"{q}.00"
            data = page.screenshot()
            if not lod and args.capture:
                name = prefix + ("C-dial0", "D-dial1")[q] + ".jpg"
                page.screenshot(path=str(args.capture / name), type="jpeg", quality=96)
            pairs.append(pair(data, rect))
        left = different(pairs[0][0], pairs[1][0])
        right = different(pairs[0][1], pairs[1][1])
        assert left == 0 and right > 100, (plane, lod, left, right)
        rows.append([left, right])
    page.locator('#reset').click()
    page.locator('canvas[data-state="' + plane + '/macro/0/0.68"]').wait_for()
    reset = pair(page.screenshot(), rect)
    assert all(different(a, b) == 0 for a, b in zip(pair(macro, rect), reset))
    # Verify the generated batches, independently of camera culling.
    tris = page.evaluate("""async id=>{
      const {portrait}=await import('./portraits.js'),{decorate}=await import('./appearance.js');
      const {enamel}=await import('./tessera.js'),tex=enamel(),b=portrait(id);
      const trim=decorate(id,b.ends,tex);
      const totals=[];
      for(let level=0;level<3;level++){
        for(const q of [-1,0,.5,1,2,NaN]){
          trim.show(level,q);
          let count=0;
          trim.root.traverseVisible(o=>{
            if(!o.isMesh)return;
            if(o.morphTargetInfluences[0]!==Math.max(0,Math.min(1,q||0)))throw Error('dial');
            const g=o.geometry;
            if(q===.5){
              for(const a of [...Object.values(g.attributes),...g.morphAttributes.position])
                if(!a.array.every(Number.isFinite))throw Error('invalid attribute');
              if(!g.index.array.every(i=>i<g.attributes.position.count))throw Error('index');
            }
            count+=g.index.count/3;
          });
          if(q===.5)totals.push(count);
        }
      }
      trim.dispose();tex.dispose();return totals;
    }""", plane)
    assert tris[0] > tris[1] > tris[2] > 0, tris
    if plane in ("mig29", "canberrab2"):
        page.mouse.move(615, 442)
        page.mouse.down()
        page.mouse.move(669, 486, steps=3)
        page.mouse.up()
        page.mouse.wheel(0, 130)
        page.wait_for_timeout(450)
        moved = pair(page.screenshot(), rect)
        assert all(different(a, b) > 5000 for a, b in zip(moved, reset))
        page.locator("canvas").dblclick()
        page.wait_for_timeout(250)
        assert all(different(a, b) == 0 for a, b in zip(pair(page.screenshot(), rect), reset))
        page.set_viewport_size({"width": 390, "height": 844})
        page.wait_for_timeout(250)
        assert page.evaluate("document.body.scrollWidth<=window.innerWidth")
        assert page.locator(".right").bounding_box()["y"] > page.locator(".left").bounding_box()["y"]+100
        assert len(page.screenshot()) > 10000
    if plane == "j35f":
        for key in planes:
            page.locator('[data-id="' + key + '"]').click()
            page.locator('canvas[data-state="' + key + '/macro/0/0.68"]').wait_for()
            assert page.locator('#id').inner_text() == key
        assert all(different(a, b) == 0 for a, b in zip(pair(page.screenshot(), rect), reset))
    assert not errors, errors
    assert all(url.startswith(base) and code == 200 for url, code in resources)
    page.close()
    print(json.dumps({"id": plane, "v0_vs_E1": diff, "endpoint_differences": rows,
                      "E1_triangles": tris, "requests": len(resources)}), flush=True)


server = subprocess.Popen(["node", str(Path(__file__).with_name("preview.mjs")), str(args.port)],
                          stdout=subprocess.PIPE, text=True)
try:
    base = "http://127.0.0.1:" + str(args.port) + "/"
    if base not in server.stdout.readline():
        raise RuntimeError("Local E1 preview failed to start")
    with sync_playwright() as pw:
        for key in planes:
            if args.only and args.only != key:
                continue
            browser = pw.chromium.launch(executable_path=args.chromium, headless=True,
                ignore_default_args=["--disable-dev-shm-usage"],
                args=["--enable-unsafe-swiftshader", "--use-angle=swiftshader",
                      "--no-zygote", "--renderer-process-limit=1", "--disable-features=Vulkan,BackForwardCache", "--disable-extensions",
                      "--disable-crash-reporter", "--js-flags=--max-old-space-size=192"])
            try:
                check(browser, key, base)
            finally:
                browser.close()
finally:
    server.terminate()
    server.wait()
