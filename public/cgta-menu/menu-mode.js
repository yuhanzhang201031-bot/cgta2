/* Made by CGTA · V169, hosting 172. DOM only. No network, persistence or game APIs. */
(() => {
  'use strict';
  const root = document.querySelector('#app > #ui');
  if (!root || !window.MutationObserver || !window.CSS?.supports('selector(:has(*))') ||
      getComputedStyle(root).getPropertyValue('--cgta-mode-css').trim() !== '172') return;

  const ids = ['combined','air','ground','naval'];
  const labels = {
    'zh-CN': ['选择模式','返回','离线','真人对战','进入离线房间设置','浏览全部房间，仅建房时预选模式','更多功能','联合作战','空战','陆战','海战'],
    en: ['Choose a mode','Back','Offline','Multiplayer','Open offline setup','Browse all rooms. Preset applies to new rooms only.','More options','Combined Arms','Air Battle','Ground Battle','Naval Battle'],
    ja: ['モード選択','戻る','オフライン','オンライン対戦','オフライン設定へ','公開ルーム一覧へ。新規作成時にモードを反映','その他の機能','諸兵科連合','空戦','陸戦','海戦']
  };
  const paths = [
    'M2 9 16 2l14 7-14 7L2 9Zm0 7 14 7 14-7M2 23l14 7 14-7',
    'M2 15 30 3 19 29l-4-11L2 15Zm13 3L30 3',
    'M2 26 13 6l11 20H2Zm16-12 4-6 9 18h-7M10 13l3 2 3-2',
    'M2 9q4-5 9 0t10 0q5-5 9 0M2 17q4-5 9 0t10 0q5-5 9 0M2 25q4-5 9 0t10 0q5-5 9 0'
  ];
  const make = (tag, text = '') => {
    const el = document.createElement(tag);
    if (tag === 'button') el.type = 'button';
    el.textContent = text;
    return el;
  };
  const icon = d => {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns,'svg');
    svg.setAttribute('viewBox','0 0 32 32');
    svg.setAttribute('aria-hidden','true');
    svg.append(document.createElementNS(ns,'path'));
    svg.firstChild.setAttribute('d',d);
    return svg;
  };

  // Never initiate a click. A real activation authorizes only the immediate native screen change.
  let pending = null;
  function follow(button, from, route, selection) {
    button.addEventListener('click', event => {
      if (!event.isTrusted || button.matches(':disabled') || from.parentElement !== root ||
          !from.contains(button) || button.closest('[hidden],[inert]')) return;
      const index = selection();
      if (!ids[index]) return;
      const intent = { from, route, index };
      pending = intent;
      setTimeout(() => { if (pending === intent) pending = null; }, 0);
    }, {capture:true});
  }
  function preset(screen, route, index) {
    const form = screen.querySelector(':scope > .form');
    const marker = route === 'offline' ? 'select#fleet' : 'select#mp';
    if (!form?.querySelector(marker) || form.querySelectorAll('select#mode').length !== 1) return;
    const select = form.querySelector('select#mode');
    if (select.multiple || select.matches(':disabled') || select.closest('[hidden],[inert]')) return;
    const choice = Array.from(select.options).find(o => o.value === ids[index]);
    if (!choice || choice.matches(':disabled') || choice.hidden || choice.selected) return;
    select.value = ids[index];
    // Notify only this select's own presentation listener, not ancestors.
    select.dispatchEvent(new Event('change'));
  }

  function mount(screen, restore) {
    const board = screen.querySelector(':scope > .sh-menu-board.menu-col');
    if (!board || board.hasAttribute('data-mode-menu') || !screen.querySelector(':scope > .brand > .sh-menu-credit')) return;
    const local = name => board.querySelector(name);
    const solo = local(':scope > button#b-offline, :scope > .row2 > button#b-offline');
    const online = local(':scope > button#b-online');
    const practice = local('button#b-flight-practice');
    const missions = local(':scope > button#b-missions');
    const call = local(':scope > label.field > input#name')?.parentElement;
    const language = local('select#lang');
    if (!solo || !online || !missions || !call || !practice || !language ||
        practice.parentElement !== solo.parentElement || !Object.hasOwn(labels,language.value)) return;
    const lang = language.value;
    const [title,backText,offlineText,onlineText,offlineNote,onlineNote,other,...modes] = labels[lang];
    const step = make('section'), next = make('section'), grid = make('div');
    const heading = make('h2',title), chosen = make('h2'), back = make('button',backText);
    const more = make('details'), summary = make('summary',other);
    step.setAttribute('aria-labelledby',heading.id = 'sh-mode-title');
    next.setAttribute('aria-labelledby',chosen.id = 'sh-method-title');
    more.className = 'sh-extras';
    grid.className = 'sh-choices';
    next.className = 'sh-method';
    next.hidden = true;
    step.append(heading,grid);
    more.append(summary);
    let selected = -1;
    const controls = modes.map((name,index) => {
      const b = make('button');
      b.append(icon(paths[index]),make('strong',name));
      b.addEventListener('click',() => {
        selected = index;
        chosen.textContent = name;
        step.hidden = true;
        next.hidden = false;
        (solo.matches(':disabled') ? online.matches(':disabled') ? back : online : solo).focus();
      });
      grid.append(b);
      return b;
    });
    function up() {
      const target = controls[selected];
      selected = -1;
      next.hidden = true;
      step.hidden = false;
      target?.focus();
    }
    back.addEventListener('click',up);
    next.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); up(); }
    });
    grid.addEventListener('keydown', e => {
      const delta = {ArrowRight:1,ArrowLeft:-1,ArrowUp:-2,ArrowDown:2}[e.key];
      const index = controls.indexOf(e.target);
      if (index >= 0 && delta) { e.preventDefault(); controls[(index+delta+4)%4].focus(); }
    });
    // Validate and build first. Preserve all original input, link and button objects.
    const original = Array.from(board.childNodes);
    const row = solo.parentNode, after = solo.nextSibling;
    const soloText = Array.from(solo.childNodes), onlineLabel = Array.from(online.childNodes);
    const focused = document.activeElement;
    const extras = Array.from(screen.children).filter(node => node.matches('.sh-release-note,.foot'));
    try {
      solo.replaceChildren(make('strong',offlineText),make('small',offlineNote));
      online.replaceChildren(make('strong',onlineText),make('small',onlineNote));
      next.append(chosen,solo,online,back);
      call.classList.add('sh-callsign');
      call.remove();
      more.append(...board.children);
      board.append(step,next,call,more);
      board.setAttribute('data-mode-menu',lang);
      grid.lang = lang;
      follow(solo,screen,'offline',() => selected);
      follow(online,screen,'browser',() => selected);
    } catch {
      board.removeAttribute('data-mode-menu');
      call.classList.remove('sh-callsign');
      board.replaceChildren(...original);
      row.insertBefore(solo,after);
      online.replaceChildren(...onlineLabel);
      solo.replaceChildren(...soloText);
      return;
    }
    more.append(...extras);
    if (focused === missions || restore === 'extras') summary.focus({preventScroll:true});
    else if (focused === language || restore === 'language') {
      more.open = true;
      language.focus();
    } else if (restore >= 0 && Number.isInteger(restore)) controls[restore]?.focus({preventScroll:true});
    else if (call.contains(focused)) focused.focus({preventScroll:true});
  }

  // UI.set replaces only the direct child of #ui. Ignore all other mutations.
  let last = null, active = -1;
  function sync() {
    const screen = root.children.length === 1 ? root.firstElementChild : null;
    if (screen === last) return;
    const prev = last;
    last = screen;
    const intent = pending && pending.from === prev ? pending : null;
    pending = null;
    if (!screen?.classList.contains('screen')) { active = -1; return; }
    if (screen.classList.contains('main')) {
      const restore = prev?.classList.contains('offline-missions') ? 'extras' :
        prev?.classList.contains('main') &&
        prev.querySelector('[data-mode-menu]')?.dataset.modeMenu !== screen.querySelector('#lang')?.value
          ? 'language' : active;
      active = -1;
      mount(screen,restore);
    } else if (screen.classList.contains('browser')) {
      if (intent?.route === 'browser') active = intent.index;
      else if (!prev?.classList.contains('create')) active = -1;
      const create = screen.querySelector('button#create');
      if (create && active >= 0) {
        const index = active;
        follow(create,screen,'create',() => index);
      }
    } else if (screen.classList.contains('create') && (intent?.route === 'create' || intent?.route === 'offline')) {
      active = intent.index;
      preset(screen,intent.route,active);
    } else active = -1;
  }
  new MutationObserver(sync).observe(root,{childList:true});
  sync();
})();
