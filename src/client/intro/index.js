import { makeHUD } from './hud.js';
import { words } from './words.js';
import { prepareScene } from './scene.js';

const duration = 6.4;
const clamp = (x) => Math.min(1, Math.max(0, x));

/**
 * Mount in an empty, positioned container sized by the host.
 * load({signal, report}) resolves only when it is safe to start the game.
 * report(fraction, label) accepts 0..1. Without load the UI measures the
 * introductory sequence itself. The ready gate is always the load promise.
 * @returns {{skip:Function, replay:Function, retry:Function, dispose:Function}}
 */
export function mountIntro(parent, { load, onEnter, onError, onFallback, autoEnter = false, lang = 'zh-CN' } = {}) {
  if (!(parent instanceof HTMLElement)) throw TypeError('A5 requires a container');
  const ui = makeHUD(parent, lang),
    w = words(lang);
  const { view, canvas } = ui;
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const lifetime = new AbortController(),
    sceneRequest = new AbortController();
  const created = performance.now();
  const listen = (el, ev, f) => el.addEventListener(ev, f, { signal: lifetime.signal });
  let stage,
    attempt,
    frame = 0,
    deadline,
    previous = 0;
  let disposed = false,
    still = false,
    settled = false,
    skipped = false,
    paused = false;
  let t = 0,
    target = 0,
    displayed = 0,
    label = '',
    complete = false,
    failed = false,
    payload;
  let width = 1,
    height = 1,
    mouseX = 0,
    mouseY = 0,
    x = 0,
    y = 0,
    leaving = false,
    exitTime = 0;

  function wake() {
    if (!disposed && !frame && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function loadGame() {
    if (disposed || leaving) return;
    attempt?.abort();
    wake();
    const token = (attempt = new AbortController());
    complete = !load;
    failed = false;
    target = displayed = 0;
    label = w.load;
    if (!load) return;
    const report = (fraction, message) => {
      if (token.signal.aborted || disposed || complete || failed) return;
      wake();
      if (Number.isFinite(fraction)) target = Math.max(target, Math.min(0.99, clamp(fraction)));
      if (typeof message === 'string' && message.trim()) label = message;
    };
    Promise.resolve()
      .then(() => (token.signal.aborted ? null : load({ report, signal: token.signal })))
      .then(
        (result) => {
          if (disposed || token.signal.aborted) return;
          payload = result;
          target = 1;
          complete = true;
          wake();
        },
        (error) => {
          if (disposed || token.signal.aborted) return;
          failed = true;
          wake();
          skip();
          onError?.(error);
        },
      );
  }
  function resize() {
    width = Math.max(1, view.clientWidth);
    height = Math.max(1, view.clientHeight);
    if (still) ui.setPoster(width, height);
    if (paused && stage) stage.draw(width, height, t, x, y);
  }
  function setPause(value) {
    wake();
    paused = value;
    ui.setPaused(value);
    previous = 0;
  }
  function skip() {
    if (disposed || leaving) return;
    skipped = true;
    t = Math.max(t, duration);
    setPause(false);
    view.classList.remove('waiting');
  }
  function replay() {
    if (disposed || still || failed || leaving || !settled) return;
    skipped = false;
    t = 0;
    setPause(false);
    if (!load) displayed = 0;
    view.classList.add('waiting');
  }
  function retry() {
    if (failed) loadGame();
  }
  function enter() {
    if (failed) {
      retry();
      return;
    }
    if (!complete || !settled || t < duration || disposed || leaving) return;
    wake();
    leaving = true;
    view.classList.add('exiting');
    if (still) finish();
  }
  function finish() {
    const result = payload;
    dispose();
    onEnter?.(result);
  }
  function fallback(reason) {
    if (disposed || still) return;
    still = true;
    sceneRequest.abort();
    wake();
    clearTimeout(deadline);
    canvas.hidden = true;
    view.classList.add('still');
    ui.setPoster(width, height);
    stage?.dispose();
    stage = null;
    settled = true;
    skip();
    if (reason) onFallback?.(reason);
  }
  function tick(now) {
    frame = 0;
    if (disposed || document.hidden) return;
    const dt = previous ? Math.min(0.25, (now - previous) * 0.001) : 0;
    previous = now;
    if (leaving) {
      exitTime += dt;
      if (exitTime > 0.54) view.classList.add('fade');
      if (exitTime >= 1.03) {
        finish();
        return;
      }
    }
    if (settled && (!paused || leaving) && !still) {
      t += dt;
      x += (mouseX - x) * (1 - Math.exp(-dt * 3));
      y += (mouseY - y) * (1 - Math.exp(-dt * 3));
      try {
        stage.draw(width, height, t, x, y, exitTime);
      } catch (error) {
        fallback(error);
        return;
      }
    }
    if (t > 0.65 || paused || (!settled && now - created > 650)) view.classList.remove('waiting');
    const ended = settled && t >= duration;
    // The menu host goes straight into the existing fade. Keep preview/retry controls unchanged.
    if (autoEnter && ended && complete && !failed) {
      if (leaving) wake();
      else enter();
      return;
    }
    let message = label;
    if (!load) {
      target = settled ? clamp(t / duration) : 0;
      message = !settled
        ? w.boot
        : t < 2.5
          ? w.s1
          : t < 4.8
            ? w.s2
            : w.s3;
    } else if (complete) {
      message = w.done;
    }
    if (failed) message = w.fail;
    displayed =
      complete || still ? target : displayed + (target - displayed) * (1 - Math.exp(-7 * dt));
    if (Math.abs(displayed - target) < 0.0005) displayed = target;
    const state = failed
      ? 'error'
      : !settled
        ? 'boot'
        : ended && complete
          ? 'ready'
          : still
            ? 'static'
            : ended
              ? 'hold'
              : 'intro';
    ui.update(displayed, message, state, t);
    if ((!still && !paused) || leaving || displayed !== target) wake();
  }
  function dispose() {
    if (disposed) return;
    disposed = true;
    clearTimeout(deadline);
    cancelAnimationFrame(frame);
    lifetime.abort();
    sceneRequest.abort();
    if (!complete || !leaving) attempt?.abort();
    observer.disconnect();
    stage?.dispose();
    stage = null;
    ui.dispose();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(view);
  resize();
  view.classList.add('waiting');
  listen(ui.again, 'click', replay);
  listen(ui.pauseButton, 'click', () => setPause(!paused));
  listen(ui.start, 'click', enter);
  listen(view, 'keydown', (event) => {
    if (event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
    if (event.key === 'Escape' && t < duration) {
      event.preventDefault();
      skip();
    }
    if (event.target.tagName === 'BUTTON') return;
    if (event.key === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (t < duration) skip();
      else if (event.key === 'Enter') enter();
    }
  });
  listen(view, 'pointermove', (e) => {
    const r = view.getBoundingClientRect();
    mouseX = clamp((e.clientX - r.left) / width) * 2 - 1;
    mouseY = clamp((e.clientY - r.top) / height) * 2 - 1;
  });
  listen(view, 'pointerleave', () => {
    mouseX = mouseY = 0;
  });
  listen(document, 'visibilitychange', () => {
    previous = 0;
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
    } else if (!frame) frame = requestAnimationFrame(tick);
  });
  listen(motion, 'change', (e) => {
    if (e.matches) fallback();
  });
  listen(canvas, 'webglcontextlost', (e) => {
    e.preventDefault();
    fallback(Error('WebGL context lost'));
  });
  loadGame();
  if (motion.matches) fallback();
  else {
    deadline = setTimeout(() => fallback(Error('Intro scene timed out')), 12000);
    prepareScene(canvas, sceneRequest.signal)
      .then((result) => {
        if (disposed || still) {
          result.dispose();
          return;
        }
        clearTimeout(deadline);
        stage = result;
        settled = true;
        previous = 0;
        if (skipped) t = duration;
        stage.draw(width, height, t);
      })
      .catch(fallback);
  }
  wake();
  return { skip, replay, retry, dispose };
}
