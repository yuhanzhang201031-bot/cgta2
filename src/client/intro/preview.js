// Offline demo only. A game supplies its own load and onEnter callbacks.
import { mountIntro } from './index.js';
import { prepareScene } from './scene.js';
import { posterURL } from './assets.js';

const parent = document.querySelector('main');
function begin() {
  mountIntro(parent, { onEnter: showFormation });
}
function showFormation() {
  const controller = new AbortController(),
    { signal } = controller;
  const canvas = document.createElement('canvas');
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '↶　返回标题';
  button.style.cssText =
    'position:absolute;top:max(5%,env(safe-area-inset-top));right:6.1%;background:#071e39a8;border:1px solid #ffffff6b;padding:12px 20px;color:white;cursor:pointer;font:600 14px Arial,sans-serif;letter-spacing:.1em';
  parent.append(canvas, button);
  button.focus({ preventScroll: true });
  let stage,
    raf,
    t = 0,
    prev = 0,
    x = 0,
    y = 0,
    u = 0,
    v = 0;
  function poster() {
    canvas.hidden = true;
    canvas.style.display = 'none';
    parent.style.background = 'center / cover url("' + posterURL(innerWidth / innerHeight) + '")';
  }
  function animate(now) {
    if (signal.aborted) return;
    const dt = prev ? Math.min(0.25, (now - prev) * 0.001) : 0;
    prev = now;
    x += (u - x) * (1 - Math.exp(-dt * 3));
    y += (v - y) * (1 - Math.exp(-dt * 3));
    t += dt;
    stage.draw(innerWidth, innerHeight, t, x, y);
    raf = requestAnimationFrame(animate);
  }
  function back() {
    controller.abort();
    cancelAnimationFrame(raf);
    stage?.dispose();
    parent.replaceChildren();
    parent.style.background = '';
    begin();
  }
  poster();
  window.addEventListener(
    'resize',
    () => {
      if (canvas.hidden) poster();
    },
    { signal },
  );
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    prepareScene(canvas, signal)
      .then((result) => {
        if (signal.aborted) {
          result.dispose();
          return;
        }
        stage = result;
        canvas.hidden = false;
        canvas.style.display = 'block';
        raf = requestAnimationFrame(animate);
      })
      .catch(() => {
        if (!signal.aborted) poster();
      });
  }
  parent.addEventListener(
    'pointermove',
    (e) => {
      u = (e.clientX / innerWidth - 0.5) * 5;
      v = (e.clientY / innerHeight - 0.5) * 5;
    },
    { signal },
  );
  canvas.addEventListener(
    'webglcontextlost',
    () => {
      cancelAnimationFrame(raf);
      poster();
    },
    { signal },
  );
  button.addEventListener('click', back, { signal });
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') back();
    },
    { signal },
  );
}
begin();
