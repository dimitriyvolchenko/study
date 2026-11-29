(function () {
'use strict';
function createPipWordFrame(id) {
  const namespace = 'http://www.w3.org/2000/svg';
  const linkNamespace = 'http://www.w3.org/1999/xlink';
  const make = (name) => document.createElementNS(namespace, name);
  const svg = make('svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.style.pointerEvents = 'none';
  const defs = make('defs');
  const baseline = make('path');
  baseline.id = id + '-baseline';
  defs.appendChild(baseline);
  const rule = make('rect');
  rule.setAttribute('fill', 'none');
  rule.setAttribute('stroke', '#dbdbdb');
  rule.setAttribute('stroke-width', '.75');
  rule.setAttribute('stroke-opacity', '.65');
  const text = make('text');
  text.setAttribute('fill', '#fff');
  text.setAttribute('font-family', 'system-ui, sans-serif');
  text.setAttribute('font-weight', '500');
  text.setAttribute('font-size', '7.25');
  const track = make('textPath');
  const ref = '#' + baseline.id;
  track.setAttribute('href', ref);
  track.setAttributeNS(linkNamespace, 'xlink:href', ref);
  track.setAttribute('startOffset', '1');
  text.appendChild(track);
  svg.append(defs, rule, text);
  const measure = document.createElement('canvas').getContext('2d');
  if (measure) measure.font = '500 7.25px system-ui, sans-serif';
  let lastCycle = '';
  let cycleWidth = 0;

  function update(width, height, words, radius) {
    if (!(width > 0 && height > 0)) return;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    // Clockwise text rises toward the outer edge. Leave room for its ascenders.
    const inset = Math.min(6.7, width / 4, height / 4);
    const right = width - inset;
    const bottom = height - inset;
    const r = Math.max(.1, Math.min(radius - inset, (right - inset) / 2, (bottom - inset) / 2));
    const arc = ' A ' + r + ' ' + r + ' 0 0 1 ';
    baseline.setAttribute('d',
      'M ' + (inset + r) + ' ' + inset + ' H ' + (right - r) + arc + right + ' ' + (inset + r) +
      ' V ' + (bottom - r) + arc + (right - r) + ' ' + bottom +
      ' H ' + (inset + r) + arc + inset + ' ' + (bottom - r) +
      ' V ' + (inset + r) + arc + (inset + r) + ' ' + inset + ' Z');
    const inner = inset + 1.4;
    rule.setAttribute('x', inner);
    rule.setAttribute('y', inner);
    rule.setAttribute('width', Math.max(0, width - 2 * inner));
    rule.setAttribute('height', Math.max(0, height - 2 * inner));
    rule.setAttribute('rx', Math.max(0, r - 1.4));

    const terms = words.map((word) => word.trim()).filter(Boolean);
    if (!terms.length) { track.textContent = ''; return; }
    const separator = '\u00a0·\u00a0';
    const cycle = terms.join(separator) + separator;
    if (cycle !== lastCycle) {
      lastCycle = cycle;
      cycleWidth = measure ? measure.measureText(cycle).width : cycle.length * 3.9;
    }
    const perimeter = 2 * (right - inset + bottom - inset) + (2 * Math.PI - 8) * r;
    const available = Math.max(1, perimeter - 2);
    const repeats = Math.max(1, Math.round(available / Math.max(1, cycleWidth)));
    // Fit whole cycles, including the terminal separator, around the seam.
    text.setAttribute('font-size', Math.min(7.5, 7.25 * available / (repeats * Math.max(1, cycleWidth))));
    text.setAttribute('textLength', available);
    text.setAttribute('lengthAdjust', 'spacingAndGlyphs');
    track.textContent = cycle.repeat(repeats);
  }
  return {svg, update};
}

const pipIcons = {
  launch: '<rect x="2.5" y="4" width="19" height="16" rx="3"/><rect x="10" y="10" width="8.5" height="6.5" rx="1" fill="currentColor" stroke="none"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  align: '<path d="M3 7h8m5 0h5M3 17h3m6 0h9"/><circle cx="13.5" cy="7" r="2.5"/><circle cx="8.5" cy="17" r="2.5"/>',
  previous: '<path d="m15 5-7 7 7 7"/>', next: '<path d="m9 5 7 7-7 7"/>'
};
const clampPip = (value, low, high) => Math.max(low, Math.min(high, value));
const percentKey = 'study.sudak.pip.geometry.v1.';
let pip = null;

function pipIcon(name) {
  return '<svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">' + pipIcons[name] + '</svg>';
}
function pipButton(action, label, icon, className) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.pipAction = action;
  button.setAttribute('aria-label', label);
  button.title = label;
  button.className = className || '';
  if (icon) button.innerHTML = pipIcon(action);
  else button.textContent = label;
  return button;
}
function focusPip(node) {
  if (node && node.isConnected) node.focus({preventScroll: true});
}

function pipControls(card) {
  const code = card.dataset.apcode || card.dataset.v9Code;
  const head = card.querySelector('.v11-section-head');
  if (!head || !code || head.querySelector('.s20-pip-launch')) return;
  const button = pipButton('launch', 'Открыть ' + code + ' под видео PiP', true, 's20-pip-launch');
  button.append(document.createTextNode('PiP'));
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    if (card.closest('#sudak-glass-dialog')) SudakGlass.close();
    openPip(card, code, button);
  });
  head.append(button);
}

function renderPipPage() {
  const a = pip;
  const start = Math.min(a.page * 5, Math.max(0, a.entries.length - 5));
  const page = a.entries.slice(start, start + 5);
  a.words = page.map(entry => entry.target);
  a.list.replaceChildren();
  page.forEach((entry, index) => {
    const row = document.createElement('li');
    const number = document.createElement('span');
    number.className = 'sp-index';
    number.setAttribute('aria-hidden', 'true');
    number.textContent = String(start + index + 1).padStart(2, '0');
    const copy = document.createElement('div');
    const word = document.createElement('strong');
    word.className = 'sp-word';
    if (entry.lang) word.lang = entry.lang;
    word.textContent = entry.target;
    copy.append(word);
    if (entry.translation && entry.translation !== entry.target) {
      const meaning = document.createElement('span');
      meaning.className = 'sp-meaning';
      meaning.lang = 'ru';
      meaning.textContent = entry.translation;
      copy.append(meaning);
    }
    if (entry.etymology) {
      const note = document.createElement('details');
      note.className = 'sp-origin';
      const summary = document.createElement('summary');
      summary.title = 'Этимология · ' + entry.target;
      summary.textContent = entry.etymology;
      note.append(summary);
      copy.append(note);
    }
    row.append(number, copy);
    a.list.append(row);
  });
  a.list.scrollTop = 0;
  a.pager.hidden = a.entries.length <= 5;
  a.prev.disabled = a.page === 0;
  a.next.disabled = (a.page + 1) * 5 >= a.entries.length;
  a.count.textContent = page.length ? (start + 1) + '–' + (start + page.length) + ' / ' + a.entries.length : '';
  a.list.hidden = !page.length;
  a.reading.hidden = !!page.length;
  layoutPip();
}

function pipPosition(key) {
  try {
    const value = JSON.parse(localStorage.getItem(percentKey + key));
    if (value && ['x','y','size'].every(k => Number.isFinite(value[k]))) {
      return {x: clampPip(value.x, 0, 1), y: clampPip(value.y, 0, 1), size: clampPip(value.size, .35, 1)};
    }
  } catch (_) {}
  return null;
}
function layoutPip() {
  const a = pip;
  if (!a) return;
  const d = a.dialog;
  const vv = window.visualViewport;
  const w = vv ? vv.width : window.innerWidth, h = vv ? vv.height : window.innerHeight;
  if (w <= 0 || h <= 0) return;
  d.style.width = w + 'px';
  d.style.height = h + 'px';
  d.style.left = (vv ? vv.offsetLeft : 0) + 'px';
  d.style.top = (vv ? vv.offsetTop : 0) + 'px';
  const style = getComputedStyle(d);
  const safeTop = parseFloat(style.paddingTop) || 0, safeBottom = parseFloat(style.paddingBottom) || 0;
  const safeLeft = parseFloat(style.paddingLeft) || 0, safeRight = parseFloat(style.paddingRight) || 0;
  const available = w - safeLeft - safeRight;
  const key = w > h ? 'landscape' : 'portrait';
  if (a.orientation !== key) {
    a.orientation = key;
    a.geometry = pipPosition(key);
  }
  // IMG_6323, 944 × 2048. Native frame [26,127 .. 923,632], lower card starts at [38,745].
  // A system PiP belongs to the video app. Both rings are drawn locally, behind it.
  const band = Math.min(9, available * 20 / 944);
  const maxVideoWidth = Math.min(available * 897 / 944, 650, h * .38 * 897 / 505);
  const videoWidth = maxVideoWidth * (a.geometry ? a.geometry.size : 1);
  const videoHeight = videoWidth * 505 / 897;
  const gap = Math.min(available * 113 / 944, h * .065, 54);
  const leftMin = safeLeft + band, leftMax = Math.max(leftMin, w - safeRight - band - videoWidth);
  const topMin = band + 1;
  const topMax = Math.max(topMin, h - safeBottom - 8 - Math.min(165, h * .39) - gap - videoHeight);
  const defaultLeft = safeLeft + (available - videoWidth) * 26 / 47;
  const defaultTop = clampPip(safeTop > 0 ? safeTop - 1 : Math.min(58, available * 127 / 944, h * .063), topMin, topMax);
  const videoX = a.geometry ? leftMin + a.geometry.x * (leftMax - leftMin) : clampPip(defaultLeft, leftMin, leftMax);
  const videoY = a.geometry ? topMin + a.geometry.y * (topMax - topMin) : defaultTop;
  a.current = a.geometry || {x: (videoX - leftMin) / (leftMax - leftMin || 1), y: (videoY - topMin) / (topMax - topMin || 1), size: 1};
  Object.entries(a.current).forEach(([k,v]) => { a.sliders[k].value = String(Math.round(v * 1000)); });
  const frameWidth = videoWidth + band * 2, frameHeight = videoHeight + band * 2;
  a.video.style.left = (videoX - band) + 'px';
  a.video.style.top = (videoY - band) + 'px';
  a.video.style.width = frameWidth + 'px';
  a.video.style.height = frameHeight + 'px';
  a.topFrame.update(frameWidth, frameHeight, a.words, Math.min(33, videoWidth * .073) + band);

  const studyWidth = Math.min(available * 868 / 944, 610);
  const studyLeft = safeLeft + (available - studyWidth) / 2;
  const studyTop = videoY + videoHeight + gap;
  a.panel.style.left = studyLeft + 'px';
  a.panel.style.top = studyTop + 'px';
  a.panel.style.width = studyWidth + 'px';
  a.panel.style.maxHeight = Math.max(1, h - safeBottom - 8 - studyTop) + 'px';
  const cardHeight = a.panel.getBoundingClientRect().height;
  a.cardFrame.update(studyWidth, cardHeight, a.words, 23);
  const lineTop = videoY + videoHeight + band;
  a.line.style.left = clampPip(videoX + videoWidth / 2, studyLeft + 23, studyLeft + studyWidth - 23) + 'px';
  a.line.style.top = lineTop + 'px';
  a.line.style.height = Math.max(0, studyTop - lineTop) + 'px';
}
function schedulePipLayout() {
  if (!pip || pip.tick) return;
  pip.tick = requestAnimationFrame(() => { if (pip) { pip.tick = 0; layoutPip(); } });
}

function buildPipSettings(a) {
  const panel = a.settings;
  a.sliders = {};
  [['size','Размер видео',350], ['x','По горизонтали',0], ['y','По вертикали',0]].forEach(([k, caption, min]) => {
    const label = document.createElement('label');
    label.append(document.createTextNode(caption));
    const input = document.createElement('input');
    input.type = 'range';
    input.min = min;
    input.max = 1000;
    input.step = 1;
    input.addEventListener('input', () => {
      a.geometry = Object.assign({}, a.current, {[k]: Number(input.value) / 1000});
      layoutPip();
    });
    input.addEventListener('change', () => {
      try { localStorage.setItem(percentKey + a.orientation, JSON.stringify(a.geometry)); } catch (_) {}
    });
    a.sliders[k] = input;
    label.append(input);
    panel.append(label);
  });
  const footer = document.createElement('footer');
  const reset = pipButton('reset', 'Как на скриншоте');
  const done = pipButton('done', 'Готово');
  reset.onclick = () => {
    a.geometry = null;
    try { localStorage.removeItem(percentKey + a.orientation); } catch (_) {}
    layoutPip();
  };
  done.onclick = () => togglePipSettings(false);
  footer.append(reset, done);
  panel.append(footer);
}
function togglePipSettings(show) {
  if (!pip) return;
  pip.settings.hidden = !show;
  pip.align.setAttribute('aria-expanded', String(show));
  focusPip(show ? pip.sliders.size : pip.align);
}

function openPip(card, code, button) {
  if (pip) closePip(false);
  const dialog = document.createElement('dialog');
  dialog.id = 'sudak-pip';
  dialog.lang = 'ru';
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'sp-heading');
  dialog.innerHTML = '<div class="sp-video" aria-hidden="true"></div><div class="sp-connector" aria-hidden="true"></div>' +
    '<section class="sp-study"><header class="sp-heading"><h2 id="sp-heading"></h2></header>' +
    '<ol class="sp-words" aria-label="Слова подраздела"></ol><p class="sp-reading" hidden></p><nav class="sp-pager" aria-label="Группы слов" hidden></nav></section>' +
    '<div class="sp-settings" role="group" aria-label="Положение рамки видео" hidden></div>';
  const find = selector => dialog.querySelector(selector);
  const a = pip = {dialog, code, button, page: 0, tick: 0, words: [], entries: v10Entries(code).filter(e => e.target && e.target.trim()),
    profile: CURP, video: find('.sp-video'), line: find('.sp-connector'), panel: find('.sp-study'), list: find('.sp-words'),
    reading: find('.sp-reading'), pager: find('.sp-pager'), settings: find('.sp-settings'),
    topFrame: createPipWordFrame('sp-film'), cardFrame: createPipWordFrame('sp-card')};
  const heading = find('h2');
  heading.textContent = (card.querySelector('.v11-section-name') || {}).textContent || 'Судак';
  const subtitle = document.createElement('small');
  subtitle.textContent = code;
  heading.append(subtitle);
  a.video.append(a.topFrame.svg);
  a.panel.prepend(a.cardFrame.svg);
  a.align = pipButton('align','Подогнать рамку под видео', true, 'sp-tool');
  a.align.setAttribute('aria-expanded','false');
  a.align.onclick = () => togglePipSettings(a.settings.hidden);
  const close = pipButton('close','Вернуться в Судак', true, 'sp-tool');
  close.onclick = () => closePip(true);
  find('.sp-heading').append(a.align, close);
  a.prev = pipButton('previous','Предыдущие пять слов',true);
  a.next = pipButton('next','Следующие пять слов',true);
  a.prev.onclick = () => { if (a.page > 0) { a.page--; renderPipPage(); } };
  a.next.onclick = () => { if ((a.page + 1) * 5 < a.entries.length) { a.page++; renderPipPage(); } };
  a.count = document.createElement('span');
  a.count.setAttribute('aria-live','polite');
  a.pager.append(a.prev, a.count, a.next);
  if (!a.entries.length) {
    const item = v7Item(code);
    const excerpt = card.querySelector('.s19-reading-text');
    a.reading.textContent = [item && item.title, excerpt ? excerpt.textContent : item && item.desc, 'В этом подразделе нет слов для заучивания.'].filter(Boolean).join('\n\n');
  }
  buildPipSettings(a);
  a.theme = document.querySelector('meta[name="theme-color"]');
  if (a.theme) { a.oldTheme = a.theme.content; a.theme.content = '#000000'; }
  document.body.append(dialog);
  document.documentElement.classList.add('sp-open');
  button.setAttribute('aria-expanded','true');
  if (dialog.showModal) dialog.showModal();
  else { dialog.setAttribute('role','dialog'); dialog.setAttribute('open',''); }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (!a.settings.hidden) togglePipSettings(false); else closePip(true);
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (!a.settings.hidden) togglePipSettings(false); else closePip(true);
  });
  renderPipPage();
  focusPip(close);
  if (window.ResizeObserver) {
    a.observer = new ResizeObserver(schedulePipLayout);
    a.observer.observe(a.panel);
  }
  window.addEventListener('resize', schedulePipLayout);
  if (window.visualViewport) {
    visualViewport.addEventListener('resize', schedulePipLayout);
    visualViewport.addEventListener('scroll', schedulePipLayout);
  }
}
function closePip(restore) {
  const a = pip;
  if (!a) return;
  pip = null;
  if (a.tick) cancelAnimationFrame(a.tick);
  if (a.observer) a.observer.disconnect();
  window.removeEventListener('resize', schedulePipLayout);
  if (window.visualViewport) {
    visualViewport.removeEventListener('resize', schedulePipLayout);
    visualViewport.removeEventListener('scroll', schedulePipLayout);
  }
  if (a.dialog.open && a.dialog.close) a.dialog.close();
  a.dialog.remove();
  document.documentElement.classList.remove('sp-open');
  if (a.theme) a.theme.content = a.oldTheme;
  a.button.setAttribute('aria-expanded', 'false');
  if (restore) focusPip(a.button);
}

const drawBeforePip = renderAllN;
renderAllN = function () {
  drawBeforePip();
  const cards = Array.from(document.querySelectorAll('#allBox #sudakSortList > .v9-sort-card'));
  cards.forEach(pipControls);
  if (pip) {
    const card = cards.find(el => (el.dataset.apcode || el.dataset.v9Code) === pip.code);
    if (!card || CURP !== pip.profile || location.hash !== '#/all') { closePip(false); return; }
    const entries = v10Entries(pip.code).filter(e => e.target && e.target.trim());
    pip.entries = entries;
    pip.page = Math.min(pip.page, Math.max(0, Math.ceil(entries.length / 5) - 1));
    pip.button = card.querySelector('.s20-pip-launch');
    if (pip.button) pip.button.setAttribute('aria-expanded','true');
    renderPipPage();
  }
};
window.addEventListener('hashchange', () => { if (pip && location.hash !== '#/all') closePip(false); });
})();
