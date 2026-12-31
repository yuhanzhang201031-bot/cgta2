import { title } from './title.js';
import { words } from './words.js';
import { labelURL, numberURL, posterURL } from './assets.js';
import { styles } from './style.js';

const icon = (d, box = '0 0 24 24') =>
  `<svg aria-hidden="true" viewBox="${box}" fill="currentColor">${d}</svg>`;
const wing = icon(
  `<path d="M0 6h27l5 6H7zm102 0H75l-5 6h25zM10 15h24l4.5 6H17zm82 0H68l-4.5 6H85zM21 24h19l3 5-14 0zm60 0H62l-3 5H73z"/>
 <path fill="#ff963e" d="M51 0l5.2 13 14 .8-11 9 3.65 13.7L51 28.8 39.15 36.5 42.8 22.8l-11-9 14-.8z"/>`,
  '0 0 102 37',
);
const plane = icon(
  '<path d="M0 12.3l8-1.7L15 0h2.4l-3.3 10.1L23 10l4-3.6h1.6l-1.2 5.9 1.2 5.9H27l-4-3.6-8.9-.1 3.3 10.1H15L8 14z" transform="translate(30 0) scale(-1 1)"/>',
  '0 0 30 25',
);
const skip = icon('<path d="M3 4.5 16 12 3 19.5zM17 4.5h3v15h-3z"/>');
const replay = icon(
  '<path stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" fill="none" d="M4 11a8 8 0 1 1 2.1 6.7M4 4v7h7"/>',
);
const pause = icon('<path d="M5.6 4h4.5v16H5.6zm8.3 0h4.5v16h-4.5z"/>');
const play = icon('<path d="M6 3.3 20 12 6 20.7z"/>');
const double = icon('<path d="M0 2h5l7 10-7 10H0l7-10zm10 0h5l7 10-7 10h-5l7-10z"/>');
let labelFont, numberFont;
const fontUsers = new Set();

function compass() {
  let html = '';
  for (let i = -4; i <= 4; i++) {
    const label = i === 0 ? 'E' : String(90 + 15 * i).padStart(3, '0');
    html += `<b>${label}</b>`;
  }
  return `<div class="bearing" aria-hidden="true"><div>${html}</div></div>`;
}

export function makeHUD(parent, lang = 'zh-CN') {
  const w = words(lang);
  const host = document.createElement('div');
  host.style.cssText = 'position:absolute;inset:0;overflow:hidden;z-index:10;isolation:isolate';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `<style>${styles}</style>
    <section class="intro" lang="${lang}" aria-label="${w.name}" tabindex="-1">
      <div class="poster" aria-hidden="true"></div>
      <canvas aria-hidden="true"></canvas>
      <div class="shade"></div>
      <div class="hud">
        <header>
          <div class="brand" aria-hidden="true">${wing}</div>
          ${compass()}
          <div class="controls">
            <button class="control pause" type="button" aria-label="${w.pause}" title="${w.pause}">${pause}</button>
            <button class="control skip" type="button">${w.skip} ${skip}</button>
            <button class="control replay" type="button" hidden>${replay} ${w.replay}</button>
          </div>
        </header>
        <div class="identity">
          <h1 aria-label="${w.name}">${title}</h1>
          <div class="subtitle"><span></span><strong>WINGS OF PEACE</strong><span></span></div>
          <div class="actions">
            <button type="button" class="start" hidden><span>${w.start}</span>${double}</button>
          </div>
        </div>
        <div class="bottom">
          <div class="status">
            <div class="message"><i class="bars"></i><span role="status" aria-live="polite"></span></div>
            <div class="number" aria-hidden="true"><b>0</b><em>%</em></div>
          </div>
          <div class="track" role="progressbar" aria-label="${w.progress}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0">
            <div class="fill"></div>${plane}
          </div>
          <footer>
            <div class="telemetry" aria-hidden="true">
              <span>ALT</span><b class="alt">8600</b> M <i></i>
              <span>SPD</span><b class="speed">720</b> KM/H
            </div>
            <div class="credit">Made with Claude and OpenAI tools</div>
          </footer>
        </div>
      </div>
    </section>`;
  parent.append(host);
  const find = (sel) => root.querySelector(sel);
  const view = find('section'),
    canvas = find('canvas'),
    poster = find('.poster');
  const num = find('.number b'),
    track = find('.track'),
    text = find('[role=status]');
  const start = find('.start'),
    skipButton = find('.skip'),
    again = find('.replay'),
    pauseButton = find('.pause');
  const bearing = find('.bearing div'),
    alt = find('.alt'),
    speed = find('.speed');
  if (!labelFont) {
    labelFont = new FontFace('A5Labels', 'url("' + labelURL + '")');
    numberFont = new FontFace('A5Numbers', 'url("' + numberURL + '")');
  }
  fontUsers.add(host);
  for (const face of [labelFont, numberFont]) {
    document.fonts.add(face);
    face.load().catch(() => {}); // system sans-serif fallback is always available
  }
  const oldFocus = document.activeElement;
  view.focus({ preventScroll: true });
  let previous = -1,
    lastLabel = '',
    lastState = '',
    oldPoster = '',
    lastSecond = -1;
  function update(progress, message, state, time) {
    const n = Math.floor(progress * 100 + 1e-6);
    if (n !== previous) {
      previous = n;
      num.textContent = String(n);
      track.setAttribute('aria-valuenow', String(n));
    }
    if (lastLabel !== message) {
      text.textContent = message;
      lastLabel = message;
    }
    if (lastState !== state || (view.classList.contains('still') && !pauseButton.hidden)) {
      view.dataset.state = state;
      start.hidden = state !== 'ready' && state !== 'error';
      start.firstElementChild.textContent = state === 'error' ? w.retry : w.start;
      const locked = state === 'error' || state === 'static' || state === 'boot';
      skipButton.hidden = state !== 'intro';
      again.hidden = state !== 'ready' && state !== 'hold';
      if (locked || view.classList.contains('still')) again.hidden = true;
      pauseButton.hidden = locked || view.classList.contains('still');
      if (
        root.activeElement?.hidden ||
        (!root.activeElement && document.activeElement === document.body)
      )
        view.focus({ preventScroll: true });
      lastState = state;
    }
    track.style.setProperty('--progress', progress * 100 + '%');
    bearing.style.transform = 'translateX(' + (-50 + Math.sin(time * 0.44) * 1.45) + '%)';
    if (Math.floor(time * 4) !== lastSecond) {
      lastSecond = Math.floor(time * 4);
      alt.textContent = String(
        Math.round(8600 - 1340 * Math.exp(-time * 0.61) + 14 * Math.sin(time * 0.52)),
      );
      speed.textContent = String(
        Math.round(720 + 100 * Math.exp(-time * 0.48) + 4 * Math.cos(time * 0.53)),
      );
    }
  }
  function setPoster(width, height) {
    const url = posterURL(width / height);
    if (url !== oldPoster) {
      poster.style.backgroundImage = 'url("' + url + '")';
      oldPoster = url;
    }
  }
  function setPaused(value) {
    const label = value ? w.resume : w.pause;
    pauseButton.innerHTML = value ? play : pause;
    pauseButton.title = label;
    pauseButton.setAttribute('aria-label', label);
    view.classList.toggle('paused', value);
  }
  function dispose() {
    const restore = document.activeElement === host;
    host.remove();
    fontUsers.delete(host);
    if (!fontUsers.size) for (const face of [labelFont, numberFont]) document.fonts.delete(face);
    if (restore && oldFocus?.isConnected) oldFocus.focus({ preventScroll: true });
  }
  return {
    view,
    canvas,
    start,
    skipButton,
    again,
    pauseButton,
    update,
    setPaused,
    setPoster,
    dispose,
  };
}
