'use strict';
// Plain gallery fixture. The optional marker receives no application data.
function before(pen, extra, paint) {
  if (this.gallery) this.gallery.draw(pen);
  const slot = this.gallery?.extra;
  if (slot && extra) { pen.save(); extra(pen, ...slot); pen.restore(); }
  else paint(pen, this.background);
}

function after(pen, extra, paint) {
  if (this.gallery) {
    this.gallery.draw(pen);
    const slot = this.gallery?.extra;
    if (slot && extra) { pen.save(); extra(pen, ...slot); pen.restore(); }
  } else {
    paint(pen, this.background);
  }
}

// CLI uses a trace double. Open canvas-regression.html for actual Canvas 2D.
const browser = typeof document !== 'undefined';
function surface() {
  if (browser) {
    const c = document.createElement('canvas');
    c.width = c.height = 8;
    return c.getContext('2d');
  }
  return {
    canvas: {}, save() {}, restore() {},
    fillRect(x, y, w) {
      if (w === 8) this.canvas.center = this.fillStyle;
      this.canvas.corner = this.fillStyle;
    },
    drawImage(image) {
      if (image == null) throw new TypeError('Missing image (trace double)');
      this.canvas.center = image.center;
      this.canvas.corner = image.corner;
    }
  };
}

function pixel(pen, x) {
  if (!browser) return x ? pen.canvas.center : pen.canvas.corner;
  const bytes = pen.getImageData(x, x, 1, 1).data;
  return '#' + Array.from(bytes.slice(0, 3), n => n.toString(16).padStart(2, '0')).join('');
}

const paper = '#e6ad53', art = '#187061', accent = '#b72a42';
function fill(pen, color, size = 8) {
  pen.fillStyle = color;
  pen.fillRect(0, 0, size, size);
}
const bg = surface();
fill(bg, paper);
// name, gallery, marker slot, marker callback, valid background
const cases = [
  ['gallery-only',        true,  false, false, false],
  ['no-slot',             true,  false, true,  false],
  ['no-callback',         true,  true,  false, false],
  ['marker',              true,  true,  true,  false],
  ['avoid-overpaint',     true,  false, false, true ],
  ['avoid-overpaint-2',   true,  true,  false, true ],
  ['plain-background',    false, false, false, true ],
  ['plain-with-callback', false, false, true,  true ]
];

function run(render, [id, hasGallery, hasSlot, hasExtra, hasImage]) {
  const pen = surface();
  const calls = [];
  const gallery = {
    extra: hasSlot ? [] : undefined,
    draw(p) { calls.push('gallery'); fill(p, art); }
  };
  function marker(p) { calls.push('marker'); fill(p, accent, 2); }
  function paint(p, image) { calls.push('background'); p.drawImage(image, 0, 0); }
  const state = {gallery: hasGallery ? gallery : undefined, background: hasImage ? bg.canvas : undefined};
  let error = null;
  try { render.call(state, pen, hasExtra ? marker : undefined, paint); }
  catch (e) { error = e.name + ': ' + e.message; }
  const mark = hasGallery && hasSlot && hasExtra;
  const wanted = hasGallery ? (mark ? 'gallery,marker' : 'gallery') : 'background';
  const center = pixel(pen, 4), corner = pixel(pen, 0);
  const expected = hasGallery ? art : paper;
  const pass = !error && calls.join() === wanted && center === expected && corner === (mark ? accent : expected);
  return {id, pass, calls, center, corner, error};
}

function report(render) {
  const rows = cases.map(t => run(render, t));
  let typeErrors = 0, correct = 0;
  for (let n = 0; n < 60; n++) {
    const r = run(render, cases[0]);
    if (r.error?.startsWith('TypeError:')) typeErrors++;
    if (r.pass) correct++;
  }
  return {passed: rows.filter(r => r.pass).length, total: rows.length, repeat: {runs:60, typeErrors, correct}, rows};
}
const initial = report(before), fixed = report(after);
const reproduced = initial.passed === 3 && initial.repeat.typeErrors === 60 &&
  initial.rows.slice(0, 3).every(r => r.error?.startsWith('TypeError:') && r.calls.join() === 'gallery,background') &&
  initial.rows.slice(4, 6).every(r => !r.error && r.center === paper);
const pass = reproduced && fixed.passed === cases.length && fixed.repeat.correct === 60;
const result = {engine: browser ? 'Canvas 2D' : 'Node trace double', reproduced, pass, before: initial, after: fixed};
if (browser) {
  window.canvasReport = result;
  document.getElementById('status').textContent = pass ? '通过 · 原问题已复现，修复后 8 项均通过' : '未通过';
  document.getElementById('log').textContent = JSON.stringify(result, null, 2);
} else {
  console.log(JSON.stringify(result, null, 2));
  if (!pass) process.exitCode = 1;
}
