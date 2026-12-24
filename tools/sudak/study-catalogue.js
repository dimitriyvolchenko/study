/* Group the entire course before deciding which blocks are on the shelf.
   Changing the view must never renumber a lesson or regroup the next five. */
(() => {
  'use strict';
  const originalGroups = sectionBlocks;
  const lesson = v7Item, entries = v10Entries;
  const sentKey = id => 'menu.sent.' + id;
  const gradeKey = id => 'blockReviewGrade:' + id;
  const reviews = new Map(), reviewCodes = new Map(), active = new Set();
  const waiting = new Map(), live = new Map();
  let catalogue = [], lessons = [];
  const members = group => group.list.map(item => item.code).join('|');

  // Retain every group with evidence of a previous session, including cleared
  // marks, removed assignments and unfinished attempts on another device.
  function usedCodes() {
    const used = new Set();
    for (const field of ['marks','wordMarks','rockets','checks']) {
      for (const code of Object.keys(state[field] || {})) used.add(code);
    }
    for (const row of Object.values(state.rocketDays || {})) if (row?.code) used.add(row.code);
    for (const field of ['stageLog','wordLog']) {
      for (const key of Object.keys(state[field] || {})) used.add(key.slice(key.indexOf('|')+1));
    }
    const prefix = lessonPrefix();
    for (const key of Object.keys(state.lessonStates || {})) {
      if (lessonKeyAllowed(key)) used.add(key.slice(prefix.length));
    }
    try {
      for (let i=0; i<localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && lessonKeyAllowed(key)) used.add(key.slice(prefix.length));
      }
    } catch (_) {}
    for (const key of Object.keys(state.uiPrefs || {})) {
      if (key.startsWith('menu.sent.')) {
        const sent = v7Pref(key,null);
        if (Array.isArray(sent)) for (const code of sent) used.add(code);
      }
    }
    return used;
  }

  function buildReview(section, group) {
    const first = group.list[0], last = group.list.at(-1);
    // Lesson codes are unique across a profile. These derived rows never
    // enter ALL or the source list used to generate review questions.
    let code = 'R-' + first.code + (last===first ? '' : '-' + last.code);
    // Imported lessons may have their own R- codes. Never overwrite those packs.
    if (!RX_CODE.test(code) || lesson(code) || reviews.has(code) || Object.prototype.hasOwnProperty.call(PACKS,code)) {
      code = 'R-' + sha256hex(group.id+'|'+members(group)).slice(0,12);
      while (lesson(code) || reviews.has(code) || Object.prototype.hasOwnProperty.call(PACKS,code)) code += '_';
    }
    const item = {code, sec:section.id, secTitle:section.title, reviewId:group.id,
      title:'Review all ' + group.list.length + ' subdivisions', guide:false,
      desc:group.list.map(i => i.code).join(' · ')};
    const review = {item, group, members:members(group)};
    reviews.set(code, review);
    reviewCodes.set(group.id, code);
    // Use the ordinary pack format for Sudak, including the fourth field
    // for paired French/Bashkir vocabulary. Only materialize it on demand.
    Object.defineProperty(PACKS,code,{configurable:true, enumerable:false, get() {
      const rows = [];
      for (const it of group.list) {
        const original = PACKS[it.code] || [];
        entries(it.code).forEach((word,index) => {
          const row = original[index] || [];
          rows.push([word.translation || row[0] || '', word.target, row[2] || '', word.ba || row[3] || '']);
        });
      }
      Object.defineProperty(PACKS,code,{configurable:true,enumerable:false,value:rows});
      return rows;
    }});
    return item;
  }

  function index() {
    const used = usedCodes();
    for (const code of reviews.keys()) {
      if (Object.getOwnPropertyDescriptor(PACKS,code)?.enumerable === false) delete PACKS[code];
    }
    reviews.clear(); reviewCodes.clear(); active.clear(); waiting.clear(); live.clear();
    catalogue = []; lessons = [];
    for (const section of SECTIONS) {
      const fresh = [], items = [];
      waiting.set(section.id,fresh);
      live.set(section.id,items);
      for (const group of originalGroups(section)) {
        const id = group.id;
        const started = group.list.some(it=>used.has(it.code)) || state.checks?.['block-review|'+id] ||
          state.uiPrefs?.[v10ReviewKey(id)] || state.uiPrefs?.[gradeKey(id)] ||
          state.uiPrefs?.['learnt.visible.'+id] || state.blockDim?.[id];
        if (!started) { fresh.push(group); continue; }
        active.add(id);
        const review = buildReview(section, group);
        lessons.push(...group.list);
        catalogue.push(...group.list, review);
        for (const it of [...group.list,review]) {
          items.push({c:it.code,t:it.title,d:it.desc,guide:it.guide,pkg:it.pkg});
        }
      }
    }
  }

  const originalBuild = rebuild;
  rebuild = function () { originalBuild(); index(); };
  sectionBlocks = section => originalGroups(section).filter(group => active.has(group.id));
  v7Item = code => reviews.get(code)?.item || lesson(code);
  v10Entries = function (code) {
    const review = reviews.get(code);
    if (!review) return entries(code);
    // Make each review attempt independent even if a member is scheduled on the same day.
    return review.group.list.flatMap(it => entries(it.code)).map((word,i) =>
      ({...word, sourceCode:word.code, sourceId:word.id, id:code+':'+i, code}));
  };
  function activate(sectionId,id) {
    const group = waiting.get(sectionId)?.find(g => g.id===id);
    if (!group || curSec !== sectionId) return false;
    v7SetPref(sentKey(id),group.list.map(it => it.code));
    renderAll();
    return active.has(id);
  }

  window.StudyShelf = Object.freeze({
    groups: section => waiting.get(section.id) || [],
    activate, catalogue: () => catalogue, lessons: () => lessons,
    items: section => live.get(section.id) || []
  });
  window.StudyReviews = Object.freeze({
    code: id => reviewCodes.get(id),
    find: code => reviews.get(code),
    sources: code => reviews.get(code)?.group.list.map(it=>it.code) || [code],
    time: code => state.uiPrefs?.[gradeKey(reviews.get(code)?.group.id)]?.t || 0,
    grade(review) {
      const saved = v7Pref(gradeKey(review.group.id), null);
      return saved?.members === review.members ? saved.stage || '' : '';
    },
    mark(review, stage, t) {
      state.uiPrefs[gradeKey(review.group.id)] = {value:{members:review.members,stage}, t};
    },
    open(review) { v10OpenReview(review.item.sec, review.group.id); }
  });

  // The Cloud marks list and text-only packs use the generic Open button.
  // A review lives in the quiz dialog, with no separate reader document.
  const bind = bindRows;
  bindRows = function (root) {
    bind(root);
    for (const button of root.querySelectorAll('[data-open]')) {
      const review = reviews.get(button.dataset.open);
      if (review) button.onclick = () => StudyReviews.open(review);
    }
  };

  const draw = renderSec;
  renderSec = function () {
    draw();
    const section = SECBYID[curSec];
    if (section) StudyNewView.mount(section,StudyShelf.groups(section));
  };
  index();
})();
