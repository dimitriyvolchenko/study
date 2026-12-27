(function () {
'use strict';
// Only PiP uses these short readings. Originals still feed lessons, PDF and quizzes.
const pipGlosses = new Map(Object.entries(__PIP_GLOSSES__));
const pipKeywords = new Map(Object.entries(__PIP_KEYWORDS__));
const pipSchool = new Map(Object.entries(__PIP_SCHOOL__));
const wordSubjects = new Set(['en','fr-notes','ba','ege','st9','sr-sp3','yu-sp6']);
function pipLabel(entry, section) {
  const term = entry.target.trim();
  const translation = (entry.translation || '').trim();
  const language = /^(en(-kids)?|fr|ba)$/.test(entry.lang) || (!entry.lang && wordSubjects.has(section));
  const first = translation.split(/[,;()\/=]/,1)[0].trim();
  let cue;
  if (language) {
    cue = /\s/.test(first) || translation.includes('(') || first === term ? pipGlosses.get(term) : '';
    if (!cue) cue = (first || translation).match(/^(?:(?:не|без|для|из|к|на|в|с|по)\s+)?[^\s,;()]+/iu)?.[0];
  } else {
    // Identical answers (notably numbers) can refer to different school questions.
    const source = entry.sourceId || entry.id;
    cue = pipSchool.get(source + '|' + term) || pipKeywords.get(term) || pipKeywords.get(term.toLowerCase());
    if (!cue) {
      // Imported topics without a curated association: prefer a content word from the definition.
      const skip = /^(это|что|котор\p{L}*|такой|согласно|когда|между|через|после|если|быть|может|также|своего|один|является|означает)$/iu;
      cue = translation.match(/[\p{L}\p{M}]+(?:-[\p{L}\p{M}]+)*/gu)?.find(word =>
        word.length > 3 && !skip.test(word) && !term.toLowerCase().includes(word.toLowerCase()));
    }
  }
  if (!cue || cue === term) cue = '';
  const short = cue ? term + ' — ' + cue : term;
  const full = language && translation && term !== translation
    ? studyPairedWord(term, entry.ba) + ' — ' + translation : short;
  return {language, term, cue, short, full};
}

function createPipWordFrame(id) {
  const make = name => document.createElementNS('http://www.w3.org/2000/svg', name);
  const svg = make('svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('focusable', 'false');
  svg.style.pointerEvents = 'none';
  const defs = make('defs');
  const baseline = make('path');
  baseline.id = id + '-baseline';
  defs.append(baseline);
  const rule = make('rect');
  rule.setAttribute('fill', 'none');
  rule.setAttribute('stroke', '#dbdbdb');
  rule.setAttribute('stroke-width', '.75');
  rule.setAttribute('stroke-opacity', '.65');
  const type = make('g');
  const fontSize = 10.875;
  const fontFamily = 'system-ui, -apple-system, sans-serif';
  type.setAttribute('class', 'sp-ring-type');
  type.setAttribute('font-family', fontFamily);
  type.setAttribute('font-size', fontSize);
  type.setAttribute('font-weight', '500');
  type.setAttribute('text-anchor', 'middle');
  type.setAttribute('fill', '#fff');
  svg.append(defs, rule, type);

  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter(undefined, {granularity: 'grapheme'});
  const context = document.createElement('canvas').getContext('2d');
  const widths = new Map();
  let lastLayout;
  function measureCycle(cycle) {
    const glyphs = segmenter ? Array.from(segmenter.segment(cycle), s => s.segment)
      : cycle.match(/\P{M}\p{M}*|\p{M}+/gu) || [];
    // The SVG ruler also works when a privacy setting disables the canvas.
    const ruler = make('text');
    ruler.style.whiteSpace = 'pre';
    ruler.setAttribute('visibility', 'hidden');
    type.append(ruler);
    if (context) context.font = '500 ' + fontSize + 'px ' + fontFamily;
    const advances = glyphs.map(glyph => {
      if (!widths.has(glyph)) {
        if (context) widths.set(glyph, context.measureText(glyph).width);
        else { ruler.textContent = glyph; widths.set(glyph, ruler.getComputedTextLength()); }
      }
      return widths.get(glyph);
    });
    ruler.remove();
    const ink = context && context.measureText(cycle);
    return {
      glyphs, advances, width: advances.reduce((a, b) => a + b, 0),
      ascent: Math.max(fontSize * .76, ink && ink.actualBoundingBoxAscent || 0),
      descent: Math.max(fontSize * .22, ink && ink.actualBoundingBoxDescent || 0)
    };
  }
  let shown = 0;
  function update(width, height, words, radius, casing, compact, offset = 0) {
    if (!(width > 0 && height > 0)) return 0;
    const bands = casing || {left: 26, right: 26, top: 26, bottom: 26};
    const {left, right, top, bottom} = bands;
    const keepout = bands.topKeepout;
    const key = JSON.stringify([width,height,words,radius,left,right,top,bottom,bands.videoRadius,keepout,compact,offset]);
    if (key === lastLayout) return shown;
    lastLayout = key;
    shown = 0;
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('viewBox', '0 0 ' + width + ' ' + height);
    const insideWidth = Math.max(0, width - left - right);
    const insideHeight = Math.max(0, height - top - bottom);
    const innerRadius = Math.max(0, Math.min(bands.videoRadius ?? radius - top, insideWidth / 2, insideHeight / 2));
    rule.setAttribute('x', left);
    rule.setAttribute('y', top);
    rule.setAttribute('width', insideWidth);
    rule.setAttribute('height', insideHeight);
    rule.setAttribute('rx', innerRadius);
    type.replaceChildren();
    if (!words.length || !insideWidth || !insideHeight) return 0;

    // Place the baseline so ascenders and descenders fit between the screen and the video.
    // A wide video leaves very little room on the vertical sides of the iPhone.
    const ink = measureCycle(words.map(word => compact ? word.short : word.full).join(''));
    const inkHeight = ink.ascent + ink.descent;
    const scaleAcross = band => Math.min(1, Math.max(.01, band - 1) / inkHeight);
    const outset = band => (band - inkHeight * scaleAcross(band)) / 2 + ink.descent * scaleAcross(band);
    const lx = left, rx = width - right, ty = top, by = height - bottom;
    const x0 = lx - outset(left), x1 = rx + outset(right), y1 = by + outset(bottom);
    const r = innerRadius;
    const topStart = lx + r, topEnd = rx - r;
    // Follow the visible strip between the native status indicator and the video.
    // Smooth shoulders keep the text level on either side and under the island.
    function topBandAt(x) {
      if (!keepout) return top;
      const distance = Math.max(0, keepout.left - x - 4, x - keepout.right - 4);
      const t = Math.min(1, distance / 26);
      const tight = Math.min(top, keepout.band);
      return tight + (top - tight) * t * t * (3 - 2 * t);
    }
    const startLift = outset(topBandAt(topStart)), endLift = outset(topBandAt(topEnd));
    let topEdge = 'M ' + topStart + ' ' + (ty - startLift);
    let finish = ' Z';
    if (keepout && scaleAcross(keepout.band) < .72) {
      // A few pixels under the Dynamic Island cannot hold readable text.
      // Start after the island, ending before it so no pair is split by the gap.
      const start = Math.min(topEnd, Math.max(topStart, keepout.right + 30));
      const end = Math.max(topStart, Math.min(topEnd, keepout.left - 30));
      topEdge = 'M ' + start + ' ' + (ty - endLift) + ' H ' + topEnd;
      finish = ' H ' + end;
    } else if (keepout) {
      // Include the curved shoulders in the measured length of the actual guide.
      for (let x = topStart + 3; x < topEnd; x += 3) topEdge += ' L ' + x + ' ' + (ty - outset(topBandAt(x)));
      topEdge += ' L ' + topEnd + ' ' + (ty - endLift);
    } else topEdge += ' H ' + topEnd;
    const arc = (radX, radY, x, y) => ' A ' + radX + ' ' + radY + ' 0 0 1 ' + x + ' ' + y;
    baseline.setAttribute('d',
      topEdge + arc(r + outset(right), r + endLift, x1, ty + r) +
      ' V ' + (by - r) + arc(r + outset(right), r + outset(bottom), rx - r, y1) +
      ' H ' + (lx + r) + arc(r + outset(left), r + outset(bottom), x0, by - r) +
      ' V ' + (ty + r) + arc(r + outset(left), r + startLift, topStart, ty - startLift) + finish);
    const length = baseline.getTotalLength();
    if (!(length > 0)) return 0;
    // Never splice a translation across the end of a cycle. Prefer all five
    // full pairs, then all five cues, then continue on the second frame.
    const budget = length / .87;
    const parts = form => words.map(word => measureCycle(word[form] + ' · '));
    let labels = parts(compact ? 'short' : 'full');
    if (!compact && labels.reduce((sum,m)=>sum+m.width,0) > budget) labels = parts('short');
    const sequence = [];
    let used = 0;
    while (sequence.length < 80) {
      const item = labels[(offset + sequence.length) % labels.length];
      if (!(item.width > 0) || (used && used + item.width > budget)) break;
      sequence.push(item);
      used += item.width;
    }
    if (!used) return 0;
    shown = Math.min(sequence.length, words.length);
    const along = Math.min(1, length / used);
    const gap = Math.max(0, length - used * along) / sequence.length;
    const across = {left: scaleAcross(left), right: scaleAcross(right), bottom: scaleAcross(bottom)};
    const letters = document.createDocumentFragment();
    let cursor = 0;
    // Explicit positions avoid Safari's differing textLength behaviour on a closed textPath.
    for (const metrics of sequence) {
      cursor += gap / 2;
      metrics.glyphs.forEach((glyph, i) => {
        const advance = metrics.advances[i] * along;
        const middle = cursor + advance / 2;
        cursor += advance;
        if (!glyph.trim()) return;
        const p = baseline.getPointAtLength(middle);
        const after = baseline.getPointAtLength(Math.min(middle + .2, length));
        const dx = after.x - p.x, dy = after.y - p.y;
        const norm = Math.hypot(dx, dy) || 1;
        const tx = dx / norm, ty = dy / norm;
        const verticalBandScale = tx > 0 ? scaleAcross(topBandAt(p.x)) : across.bottom;
        const radial = ty * ty * (ty > 0 ? across.right : across.left) + tx * tx * verticalBandScale;
        const letter = make('text');
        letter.textContent = glyph;
        const scale = Math.min(along, radial);
        letter.setAttribute('transform', 'matrix(' + [tx * scale, ty * scale, -ty * scale, tx * scale, p.x, p.y].join(' ') + ')');
        letters.append(letter);
      });
      cursor += gap / 2;
    }
    type.append(letters);
    return shown;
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
  else {
    button.textContent = label;
    const ko = {reset:'초기화',done:'완료',full:'전체 목록',one:'한 단어'}[action];
    if (ko) {
      const sub = document.createElement('small');
      sub.lang = 'ko';
      sub.textContent = ko;
      button.appendChild(sub);
    }
  }
  return button;
}
function focusPip(node) {
  if (node && node.isConnected) node.focus({preventScroll: true});
}

function pipControls(card) {
  const code = card.dataset.apcode || card.dataset.v9Code;
  const head = card.querySelector('.v11-section-head');
  if (!head || !code || head.querySelector('.s20-pip-launch')) return;
  const button = pipButton('launch', 'Open ' + code + ' under the PiP video · 화면 속 화면', true, 's20-pip-launch');
  button.append(document.createTextNode('PiP'));
  button.setAttribute('aria-haspopup', 'dialog');
  button.setAttribute('aria-expanded', 'false');
  button.addEventListener('click', () => {
    if (card.closest('#sudak-glass-dialog')) SudakGlass.close();
    openPip(card);
  });
  head.append(button);
}

function pipCards() {
  return Array.from(document.querySelectorAll('#allBox #sudakSortList > .v9-sort-card'));
}

function pipEntries(card) {
  return v10Entries(card.dataset.v9Code).filter(entry => entry.target && entry.target.trim());
}

function selectPipCard(card, entries, index) {
  const a = pip;
  if (a.button) a.button.setAttribute('aria-expanded', 'false');
  a.button = card.querySelector('.s20-pip-launch');
  a.button.setAttribute('aria-expanded', 'true');
  a.code = card.dataset.v9Code;
  a.entries = entries;
  const section = v7Item(a.code)?.sec;
  a.labels = entries.map(entry => pipLabel(entry,section));
  a.index = index;
  if (!entries.length) {
    a.one = false;
    const item = v7Item(a.code);
    const excerpt = card.querySelector('.s19-reading-text');
    a.reading.textContent = [item && item.title, excerpt ? excerpt.textContent : item && item.desc,
      'No words in this lesson. · 이 수업에는 단어가 없습니다.'].filter(Boolean).join('\n\n');
    a.reading.scrollTop = 0;
  }
  a.heading.textContent = card.querySelector('.v11-section-name')?.textContent || 'Sudak';
  a.heading.append(a.count);
  // Lesson, Learned and Arrange are bound to a specific source card.
  const actions = window.SudakCardActions.create(card);
  actions.append(a.freeze);
  if (a.actions) a.actions.replaceWith(actions);
  else a.toolbar.append(actions);
  a.actions = actions;
}

function stepPip(direction) {
  const a = pip;
  if (!a || a.frozen) return;
  const index = a.index + direction;
  if (a.one && index >= 0 && index < a.entries.length) {
    a.index = index;
    renderPipPage();
    return;
  }
  // Read the current order so an Arrange operation takes effect immediately.
  const cards = pipCards();
  const origin = cards.findIndex(card => card.dataset.v9Code === a.code);
  if (origin < 0) return;
  for (let offset = 1; offset <= cards.length; offset++) {
    const card = cards[(origin + direction * offset + cards.length) % cards.length];
    if (!card.querySelector('.s20-pip-launch')) continue;
    const entries = pipEntries(card);
    if (!entries.length) continue;
    const first = a.one && direction < 0 ? entries.length - 1 : 0;
    if (card === cards[origin]) a.index = first;
    else selectPipCard(card, entries, first);
    renderPipPage();
    return;
  }
}

function updatePipArrows(a, cards = pipCards()) {
  const hasOther = cards.some(card => card.dataset.v9Code !== a.code &&
    card.querySelector('.s20-pip-launch') && pipEntries(card).length);
  a.prev.disabled = a.next.disabled = !hasOther && (!a.one || a.entries.length < 2);
}

function updatePipFrameWords(a) {
  const start = a.one ? a.index : Math.floor(a.index / 5) * 5;
  a.words = a.labels.slice(start, start + (a.one ? 1 : 5));
}

function trackPipScroll(a) {
  if (pip !== a || a.frozen || a.one || a.entries.length <= 5) return;
  const box = a.list.getBoundingClientRect();
  const selected = a.list.children[a.index].getBoundingClientRect();
  // Preserve the selected word when returning from One until it scrolls out of view.
  if (selected.bottom > box.top && selected.top < box.bottom) return;
  const first = Array.prototype.findIndex.call(a.list.children, row => row.getBoundingClientRect().bottom > box.top + 1);
  if (first < 0) return;
  const previous = a.index;
  a.index = first;
  if (Math.floor(previous / 5) !== Math.floor(first / 5)) {
    updatePipFrameWords(a);
    schedulePipLayout();
  }
}

function renderPipPage() {
  const a = pip;
  const start = a.one ? a.index : 0;
  const page = a.one ? [a.entries[a.index]] : a.entries;
  a.dialog.classList.toggle('sp-one', a.one);
  a.full.setAttribute('aria-pressed', String(!a.one));
  a.single.setAttribute('aria-pressed', String(a.one));
  a.single.disabled = !a.entries.length;
  updatePipArrows(a);
  a.prev.title = a.one ? 'Previous word · 이전 단어' : 'Previous card · 이전 카드';
  a.next.title = a.one ? 'Next word · 다음 단어' : 'Next card · 다음 카드';
  a.prev.setAttribute('aria-label', a.prev.title);
  a.next.setAttribute('aria-label', a.next.title);
  a.count.textContent = a.code + (a.one ? ' · ' + (a.index + 1) + ' / ' + a.entries.length : '');
  updatePipFrameWords(a);
  a.fitKey = '';
  a.list.replaceChildren();
  page.forEach((entry, index) => {
    const label = a.labels[start + index];
    const row = document.createElement('li');
    row.classList.toggle('sp-topic',!label.language);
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
    if (label.cue) {
      const cue = document.createElement('span');
      cue.className = 'sp-meaning sp-cue';
      cue.textContent = ' — ' + label.cue;
      copy.append(cue);
    }
    if (label.language && entry.ba) {
      const bashkir = document.createElement('span');
      bashkir.className = 'sp-meaning';
      bashkir.lang = 'ba';
      bashkir.textContent = entry.ba;
      copy.append(bashkir);
    }
    if (label.language && entry.translation && entry.translation !== entry.target) {
      const meaning = document.createElement('span');
      meaning.className = 'sp-meaning';
      meaning.lang = 'ru';
      meaning.textContent = entry.translation;
      copy.append(meaning);
    }
    if (label.language && entry.etymology) {
      const note = document.createElement('p');
      note.className = 'sp-origin';
      note.textContent = entry.etymology;
      copy.append(note);
    }
    row.append(number, copy);
    a.list.append(row);
  });
  a.list.hidden = !page.length;
  a.reading.hidden = !!page.length;
  a.list.scrollTop = 0;
  layoutPip();
  if (!a.one && a.index > 0) {
    const row = a.list.children[a.index];
    const bottom = row.getBoundingClientRect().bottom - a.list.getBoundingClientRect().bottom;
    if (bottom > 0) a.list.scrollTop = bottom;
  }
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
function pipFrameLayout(w, h, safe, geometry = pipPosition(w > h ? 'landscape' : 'portrait')) {
  const {left: safeLeft, right: safeRight, top: safeTop, bottom: safeBottom} = safe;
  const available = w - safeLeft - safeRight;
  // IMG_6323, 944 × 2048. Native frame [26,127 .. 923,632], lower card starts at [38,745].
  // A system PiP belongs to the video app. Both rings are drawn locally, behind it.
  // Keep existing saved video positions. The lettering can extend into any space
  // available outside the floating window, independently on each edge.
  const positionInset = Math.min(9, available * 20 / 944);
  const band = 26;
  const maxVideoWidth = Math.min(available * 897 / 944, 650, h * .38 * 897 / 505);
  const videoWidth = maxVideoWidth * (geometry ? geometry.size : 1);
  const videoHeight = videoWidth * 505 / 897;
  const gap = Math.max(band + 8, Math.min(available * 113 / 944, h * .065, 54));
  const leftMin = safeLeft + positionInset, leftMax = Math.max(leftMin, w - safeRight - positionInset - videoWidth);
  const topMin = positionInset + 1;
  const topMax = Math.max(topMin, h - safeBottom - 8 - Math.min(165, h * .39) - gap - videoHeight);
  const defaultLeft = safeLeft + (available - videoWidth) * 26 / 47;
  const defaultTop = clampPip(safeTop > 0 ? safeTop - 1 : Math.min(58, available * 127 / 944, h * .063), topMin, topMax);
  const videoX = geometry ? leftMin + geometry.x * (leftMax - leftMin) : clampPip(defaultLeft, leftMin, leftMax);
  const videoY = geometry ? topMin + geometry.y * (topMax - topMin) : defaultTop;
  const current = geometry || {x: (videoX - leftMin) / (leftMax - leftMin || 1), y: (videoY - topMin) / (topMax - topMin || 1), size: 1};
  const casing = {
    left: Math.min(band, videoX - safeLeft),
    right: Math.min(band, w - safeRight - videoX - videoWidth),
    top: Math.min(band, videoY),
    bottom: band,
    videoRadius: Math.min(33, videoWidth * .073)
  };
  // In a full-screen iPhone viewport, the clock and the expanded Dynamic Island
  // can occupy the strip above the video (IMG_6324). Use that strip's visible
  // height. The restriction disappears as soon as the video is moved down.
  if (safeTop >= 50 && w <= 500 && h > w) {
    casing.top = Math.min(casing.top, Math.max(3, videoY - (safeTop - 21)));
    const islandBand = Math.max(3, videoY - (safeTop - 7));
    if (islandBand < casing.top) {
      const frameX = videoX - casing.left;
      const middle = w / 2 - frameX;
      const halfWidth = Math.min(100, available * .224);
      casing.topKeepout = {left: middle - halfWidth, right: middle + halfWidth, band: islandBand};
    }
  }
  const outer = {x: videoX - casing.left, y: videoY - casing.top,
    width: videoWidth + casing.left + casing.right, height: videoHeight + casing.top + casing.bottom};
  const video = {x: videoX, y: videoY, width: videoWidth, height: videoHeight, radius: casing.videoRadius};
  return {outer, video, casing, gap, band, positionInset, current};
}
window.StudyPipFrame = {layout: pipFrameLayout};

// Measure actual wrapped lines, including the current font and the safe area.
// Reviews stay scrollable. Size them for a five-word group, not all 25 words.
function fitPipStudy(a,width,height) {
  const key = [width,height,innerWidth,innerHeight].join(':');
  if (key === a.fitKey) return;
  a.fitKey = key;
  const {list,panel} = a;
  if (!list.children.length) return;
  const rows = Array.from(list.children);
  const oldScroll = list.scrollTop;
  panel.classList.remove('sp-compact','sp-tight');
  const room = () => height - (list.getBoundingClientRect().top - panel.getBoundingClientRect().top)
    - parseFloat(getComputedStyle(panel).paddingBottom) - 1;
  let available = room();
  const fits = scale => {
    panel.style.setProperty('--sp-scale', String(scale));
    let total = 0;
    for (let i=0; i<rows.length; i++) {
      if (i % 5 === 0) total = 0;
      total += rows[i].getBoundingClientRect().height;
      if (total > available) return false;
    }
    return true;
  };
  // One shared scale for all text and spacing. Never squeeze horizontal strokes
  // or keep reducing type just to avoid scrolling on a very short viewport.
  function fit(minimum) {
    if (fits(1)) return true;
    if (!fits(minimum)) return false;
    let lo = minimum, hi = 1;
    for (let i=0; i<4; i++) {
      const mid = (lo + hi) / 2;
      if (fits(mid)) lo = mid;
      else hi = mid;
    }
    panel.style.setProperty('--sp-scale',String(lo));
    return true;
  }
  a.compact = !a.words.some(word => word.language) || !fit(.88);
  if (a.compact) {
    panel.classList.add('sp-compact');
    if (!fit(.9)) {
      // Long names benefit more from reclaiming space between rows than
      // shrinking the letters, particularly on a 320-point phone.
      panel.classList.add('sp-tight');
      available = room();
      fit(.82);
    }
  }
  list.scrollTop = oldScroll;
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
  const safe = {
    top: parseFloat(style.paddingTop) || 0, bottom: parseFloat(style.paddingBottom) || 0,
    left: parseFloat(style.paddingLeft) || 0, right: parseFloat(style.paddingRight) || 0
  };
  const key = w > h ? 'landscape' : 'portrait';
  if (a.orientation !== key) {
    a.orientation = key;
    a.geometry = pipPosition(key);
  }
  const {outer, video, casing, gap, band, positionInset, current} = pipFrameLayout(w, h, safe, a.geometry);
  a.current = current;
  Object.entries(current).forEach(([k,v]) => { a.sliders[k].value = String(Math.round(v * 1000)); });
  a.video.style.left = outer.x + 'px';
  a.video.style.top = outer.y + 'px';
  a.video.style.width = outer.width + 'px';
  a.video.style.height = outer.height + 'px';
  a.controls.dataset.narrow = String(video.width < 240);
  Object.assign(a.controls.style, {
    left: casing.left + 'px', top: casing.top + 'px',
    width: video.width + 'px', height: video.height + 'px', borderRadius: video.radius + 'px'
  });

  const available = w - safe.left - safe.right;
  const studyWidth = Math.min(available - 8, Math.min(available * 868 / 944, 610) + 2 * (band - positionInset));
  const studyLeft = safe.left + (available - studyWidth) / 2;
  const studyTop = video.y + video.height + gap;
  a.panel.style.left = studyLeft + 'px';
  a.panel.style.top = studyTop + 'px';
  a.panel.style.width = studyWidth + 'px';
  const studyHeight = Math.max(1, h - safe.bottom - 8 - studyTop);
  a.panel.style.maxHeight = studyHeight + 'px';
  fitPipStudy(a, studyWidth, studyHeight);
  const cardHeight = a.panel.getBoundingClientRect().height;
  const count = a.topFrame.update(outer.width,outer.height,a.words,video.radius+band,casing,a.compact);
  a.cardFrame.update(studyWidth,cardHeight,a.words,43,null,a.compact,count < a.words.length ? count : 0);
  const lineTop = outer.y + outer.height;
  a.line.style.left = clampPip(video.x + video.width / 2, studyLeft + 23, studyLeft + studyWidth - 23) + 'px';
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
  [['size','Video size',350], ['x','Horizontal',0], ['y','Vertical',0]].forEach(([k, caption, min]) => {
    const label = document.createElement('label');
    label.innerHTML = StudyWeek.pair(caption, {size:'동영상 크기',x:'가로',y:'세로'}[k]);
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
  const reset = pipButton('reset', 'Reset');
  const done = pipButton('done', 'Done');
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

function bindPipFreeze(a) {
  const button = pipButton('freeze', 'Lock screen · 화면 잠금', false, 'sp-freeze');
  const caption = document.createElement('small');
  caption.lang = 'ko';
  caption.textContent = '화면 잠금';
  button.replaceChildren('Lock',caption);
  button.setAttribute('aria-pressed', 'false');
  const capture = {capture: true, passive: false};
  const events = ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'lostpointercapture',
    'touchstart', 'touchmove', 'touchend', 'gesturestart', 'gesturechange', 'wheel',
    'click', 'dblclick', 'contextmenu', 'selectstart', 'dragstart', 'keydown', 'keyup', 'focusin'];
  let hold = null, timer = 0, suppressRelease = false;
  let listTop = 0, readingTop = 0;

  function cancelHold() {
    clearTimeout(timer);
    timer = 0;
    hold = null;
    button.classList.remove('sp-unlocking');
  }
  function setFrozen(frozen) {
    cancelHold();
    if (frozen) {
      listTop = a.list.scrollTop;
      readingTop = a.reading.scrollTop;
      if (!a.settings.hidden) togglePipSettings(false);
    }
    a.frozen = frozen;
    a.dialog.classList.toggle('sp-frozen', frozen);
    button.setAttribute('aria-pressed', String(frozen));
    button.firstChild.nodeValue = frozen ? 'Unlock · 3s' : 'Lock';
    caption.textContent = frozen ? '3초 눌러 해제' : '화면 잠금';
    button.title = frozen ? 'Hold for 3s to unlock · 3초 눌러 해제' : 'Lock screen · 화면 잠금';
    button.setAttribute('aria-label', button.title);
    focusPip(button);
    if (!frozen && a.refreshAfterUnlock) syncPipCard();
  }
  function beginHold(input) {
    if (document.hidden) return;
    hold = input;
    button.classList.add('sp-unlocking');
    timer = setTimeout(() => {
      if (!document.hidden && document.activeElement === button) {
        // The release of this same key/finger can synthesize a click after unlock.
        suppressRelease = true;
        setFrozen(false);
      } else cancelHold();
    }, 3000);
  }
  function guard(e) {
    const onButton = e.target instanceof Node && button.contains(e.target);
    if (suppressRelease && (e.type === 'pointerdown' || (e.type === 'keydown' && !e.repeat))) {
      suppressRelease = false;
    }
    if (!a.frozen) {
      if (!suppressRelease || !onButton || !['click','keydown','keyup'].includes(e.type)) return;
    } else if (e.type === 'pointerdown') {
      if (hold || e.isPrimary === false) cancelHold();
      else if (onButton && e.button === 0) {
        try { button.setPointerCapture(e.pointerId); } catch (_) {}
        beginHold({pointer: e.pointerId, x: e.clientX, y: e.clientY});
      }
    } else if (hold && e.type === 'pointermove' && hold.pointer === e.pointerId) {
      const r = button.getBoundingClientRect();
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) > 14 ||
          e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) cancelHold();
    } else if (e.type === 'pointerup' || e.type === 'pointercancel' || e.type === 'lostpointercapture') {
      if (hold && hold.pointer === e.pointerId) cancelHold();
    } else if (e.type === 'keydown') {
      if (!e.repeat) {
        if (!hold && onButton && (e.key === ' ' || e.key === 'Enter')) beginHold({key: e.key});
        else cancelHold();
      }
    } else if (e.type === 'keyup' && hold && hold.key === e.key) cancelHold();
    else if (e.touches && e.touches.length > 1) cancelHold();
    else if (e.type === 'focusin' && !onButton) { cancelHold(); focusPip(button); }
    if (e.cancelable) e.preventDefault();
    e.stopImmediatePropagation();
  }
  function restoreScroll(e) {
    if (a.frozen) e.target.scrollTop = e.target === a.list ? listTop : readingTop;
  }
  button.onclick = () => setFrozen(true);
  // The freeze belongs to this top-layer dialog. The native video has its own controls.
  for (const name of events) window.addEventListener(name, guard, capture);
  for (const name of ['blur','pagehide','resize']) window.addEventListener(name, cancelHold);
  document.addEventListener('visibilitychange', cancelHold);
  button.addEventListener('blur', cancelHold);
  a.list.addEventListener('scroll', restoreScroll);
  a.reading.addEventListener('scroll', restoreScroll);
  a.unbindFreeze = () => {
    cancelHold();
    for (const name of events) window.removeEventListener(name, guard, capture);
    for (const name of ['blur','pagehide','resize']) window.removeEventListener(name, cancelHold);
    document.removeEventListener('visibilitychange', cancelHold);
  };
  return button;
}

function openPip(card) {
  if (pip) closePip(false);
  const dialog = document.createElement('dialog');
  dialog.id = 'sudak-pip';
  dialog.lang = 'ru';
  dialog.setAttribute('aria-modal', 'true');
  dialog.setAttribute('aria-labelledby', 'sp-heading');
  dialog.innerHTML = '<div class="sp-video"></div><div class="sp-connector" aria-hidden="true"></div>' +
    '<section class="sp-study"><header class="sp-heading"><h2 id="sp-heading"></h2></header>' +
    '<ol class="sp-words" aria-label="Lesson words · 수업 단어" aria-live="polite"></ol><p class="sp-reading" hidden></p></section>' +
    '<div class="sp-settings" role="group" aria-label="Video frame position · 동영상 프레임 위치" hidden></div>';
  const find = selector => dialog.querySelector(selector);
  const a = pip = {dialog, one: false, tick: 0, words: [],
    profile: CURP, video: find('.sp-video'), line: find('.sp-connector'), panel: find('.sp-study'), list: find('.sp-words'),
    reading: find('.sp-reading'), heading: find('h2'), settings: find('.sp-settings'),
    topFrame: createPipWordFrame('sp-film'), cardFrame: createPipWordFrame('sp-card')};
  a.count = document.createElement('small');
  a.controls = document.createElement('div');
  a.controls.className = 'sudak-video-controls sp-card-controls';
  a.toolbar = document.createElement('div');
  a.toolbar.className = 'sp-toolbar';
  const nav = document.createElement('nav');
  nav.setAttribute('aria-label', 'Cards and words · 카드와 단어');
  a.full = pipButton('full', 'Full list');
  a.single = pipButton('one', 'One');
  a.full.lang = a.single.lang = 'en';
  a.prev = pipButton('previous', 'Previous card · 이전 카드', true);
  a.next = pipButton('next', 'Next card · 다음 카드', true);
  a.full.onclick = () => { if (a.one) { a.one = false; renderPipPage(); } };
  a.single.onclick = () => { if (!a.one) { a.one = true; renderPipPage(); } };
  a.prev.onclick = () => stepPip(-1);
  a.next.onclick = () => stepPip(1);
  nav.append(a.prev, a.full, a.single, a.next);
  a.toolbar.append(nav);
  a.freeze = bindPipFreeze(a);
  a.list.addEventListener('scroll', () => trackPipScroll(a), {passive: true});
  selectPipCard(card, pipEntries(card), 0);
  a.controls.append(a.toolbar);
  a.video.append(a.topFrame.svg, a.controls);
  a.panel.prepend(a.cardFrame.svg);
  a.align = pipButton('align','Fit video frame · 동영상 프레임 조정', true, 'sp-tool');
  a.align.setAttribute('aria-expanded','false');
  a.align.onclick = () => togglePipSettings(a.settings.hidden);
  const close = pipButton('close','Back to Sudak · 수다크로 돌아가기', true, 'sp-tool');
  close.onclick = () => closePip(true);
  a.toolbar.append(a.align, close);
  buildPipSettings(a);
  a.theme = document.querySelector('meta[name="theme-color"]');
  if (a.theme) { a.oldTheme = a.theme.content; a.theme.content = '#000000'; }
  document.body.append(dialog);
  document.documentElement.classList.add('sp-open');
  if (dialog.showModal) dialog.showModal();
  else { dialog.setAttribute('role','dialog'); dialog.setAttribute('open',''); }
  dialog.addEventListener('cancel', event => {
    event.preventDefault();
    if (a.frozen) return;
    if (!a.settings.hidden) togglePipSettings(false); else closePip(true);
  });
  dialog.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    if (!a.settings.hidden) togglePipSettings(false); else closePip(true);
  });
  renderPipPage();
  focusPip(a.full);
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
  a.unbindFreeze();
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
  const cards = pipCards();
  cards.forEach(pipControls);
  if (pip) syncPipCard(cards);
};
function syncPipCard(cards = pipCards()) {
  const a = pip;
  if (CURP !== a.profile || location.hash !== '#/all') { closePip(false); return; }
  if (a.frozen) { a.refreshAfterUnlock = true; return; }
  a.refreshAfterUnlock = false;
  const card = cards.find(el => el.dataset.v9Code === a.code);
  const launch = card?.querySelector('.s20-pip-launch');
  if (!launch) { closePip(false); return; }
  const entries = pipEntries(card);
  if (entries.length && entries.length === a.entries.length && entries.every((entry, i) => entry === a.entries[i])) {
    a.button = launch;
    launch.setAttribute('aria-expanded', 'true');
    updatePipArrows(a, cards);
    return;
  }
  const previous = a.entries[a.index];
  const match = previous ? entries.findIndex(entry => entry.id === previous.id && entry.target === previous.target) : -1;
  const index = match >= 0 ? match : clampPip(a.index, 0, Math.max(0, entries.length - 1));
  selectPipCard(card, entries, index);
  renderPipPage();
}
window.addEventListener('hashchange', () => { if (pip && location.hash !== '#/all') closePip(false); });
})();
