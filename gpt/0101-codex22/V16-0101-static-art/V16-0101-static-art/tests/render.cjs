// Render the actual SVG files with librsvg. This is an artwork proof, not a DOM capture.
const { strict: assert } = require("node:assert");
const { createHash } = require("node:crypto");
const { writeFileSync } = require("node:fs");
const sharp = require("sharp");

async function render() {
  console.log("sharp", sharp.versions.sharp, "librsvg", sharp.versions.rsvg);
  const layers = [];
  for (const name of ["pine", "pear", "bloom"]) {
    const svg = sharp("art/" + name + ".svg");
    const { data, info } = await svg.raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 1200);
    assert.equal(info.height, 840);
    assert.equal(info.channels, 4);
    const hash = createHash("sha256").update(data).digest("hex");
    console.log(name, info.width, info.height, "RGBA", hash);
    const input = await sharp(data, { raw: info }).resize(500).png().toBuffer();
    layers.push({ input, left: 12 + layers.length * 512, top: 12 });
  }
  const sheet = await sharp({ create: {
    width: 1548, height: 374, channels: 3, background: "#f7f5ee"
  }}).composite(layers).jpeg({ quality: 91, chromaSubsampling: "4:4:4" }).toBuffer();
  writeFileSync("tests/art-proof.jpg", sheet);
  console.log("art-proof.jpg", sheet.length, "bytes");
}
render().catch(error => { console.error(error); process.exitCode = 1; });
