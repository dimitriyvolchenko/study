/* A text-only view of the live Sudak queue. Leave the ordinary page and its
   scroll position in place. Nothing hidden here is written to study progress. */
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = document.getElementById('nav');
  const screen = document.getElementById('scr-all');
  const cards = document.getElementById('allBox');
  const theme = document.getElementById('themeBtn');
  const ring = document.getElementById('ringBtn');
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.id = 'srollButton';
  toggle.className = 'icobtn';
  toggle.setAttribute('aria-controls','srollView');
  toggle.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="M7 3h12a2.5 2.5 0 0 1 2.5 2.5V8H17M7 3a2.5 2.5 0 0 0-2.5 2.5V16M19 3a2 2 0 0 0-2 2v13.5a2.5 2.5 0 0 1-5 0V16H2v2.5A2.5 2.5 0 0 0 4.5 21h10"/>' +
    '<path d="M8 8h5.5M8 12h4"/></svg>';
  theme.before(toggle);
  const mode = document.createElement('button');
  mode.type = 'button';
  mode.id = 'srollMode';
  mode.setAttribute('aria-controls','srollList');
  mode.innerHTML = '<b></b><svg aria-hidden="true" viewBox="0 0 38 38"><circle cx="19" cy="19" r="17" pathLength="100"/></svg>';
  ring.after(mode);

  const view = document.createElement('section');
  view.id = 'srollView';
  view.hidden = true;
  view.setAttribute('aria-label','Sudak · Word list');
  view.innerHTML = '<div id="srollList" role="region" aria-label="Sudak words" tabindex="0"></div>' +
    '<p id="srollEmpty" hidden>No words in Sudak today.<br><span lang="ko">오늘의 단어가 없습니다.</span></p>' +
    '<div class="sroll-mark" role="slider" tabindex="0"></div><div class="sroll-mark" role="slider" tabindex="0"></div>' +
    '<div id="srollTip" role="status" hidden></div>';
  nav.after(view);
  const list = view.querySelector('#srollList');
  const empty = view.querySelector('#srollEmpty');
  const tip = view.querySelector('#srollTip');
  const marks = view.querySelectorAll('.sroll-mark');
  const locked = () => !!window.StudyTouchLock?.isLocked();
  const clamp = (n,min,max) => Math.max(min,Math.min(n,max));
  let hide = false, savedPosition = null, hintTimer, pinned = null, drag = null;
  let manual = null, shape = '', lead = 0, tail = 0, guide = 0, frame = 0;
  const hidden = new Set();
  const buttonLabel = (button,label) => {
    button.title = label;
    button.setAttribute('aria-label',label);
  };
  function setToggle(on) {
    toggle.setAttribute('aria-pressed',String(on));
    buttonLabel(toggle, on ? 'Close word list · 단어 목록 닫기' : 'Word list · 단어 목록');
  }
  function setMode(next) {
    hide = next;
    tip.hidden = true;
    mode.querySelector('b').textContent = hide ? 'H' : 'S';
    mode.setAttribute('aria-pressed',String(hide));
    buttonLabel(mode, hide ? 'Hide · Tap words to hide. Hold 5 s for See' : 'See · Tap blanks to reveal. Hold 5 s for Hide');
  }
  // A short press gives a hint, without switching modes or moving the list.
  mode.addEventListener('pointerup', () => {
    if (!mode.classList.contains('sg-holding')) return;
    tip.textContent = hide ? 'Hold H for 5 s to reveal words' : 'Hold S for 5 s to hide words';
    tip.hidden = false;
    clearTimeout(hintTimer);
    hintTimer = setTimeout(()=>{ tip.hidden = true; },1800);
  });
  SudakGlass.bindHold(mode,5000,()=>{ if (!view.hidden && !locked()) setMode(!hide); });
  setToggle(false);
  setMode(false);

  function conceal(row,on) {
    row.setAttribute('aria-pressed',String(on));
    if (on) row.setAttribute('aria-label','Hidden word · Tap in See mode to reveal');
    else row.removeAttribute('aria-label');
    row.firstChild.setAttribute('aria-hidden',String(on));
  }
  list.addEventListener('click',event=>{
    const row = event.target.closest('.sroll-row');
    if (!row || locked() || view.hidden || hidden.has(row.dataset.key) === hide) return;
    if (hide) hidden.add(row.dataset.key);
    else hidden.delete(row.dataset.key);
    conceal(row,hide);
  });

  function position() {
    const top = list.scrollTop;
    for (const row of list.children) {
      if (row.offsetTop + row.offsetHeight > top) return {key:row.dataset.key, offset:row.offsetTop - top};
    }
    return null;
  }
  function restore(anchor) {
    const row = anchor && Array.from(list.children).find(item=>item.dataset.key===anchor.key);
    list.scrollTop = row ? row.offsetTop - anchor.offset : lead;
  }
  function updateRows() {
    if (view.hidden || locked()) return;
    const words = [];
    // The DOM order reflects Arrange, other days and mixed subjects. A review
    // can contain the same term as a lesson. Keep both instances independent.
    for (const card of cards.querySelectorAll('#sudakSortList > .v9-sort-card[data-v9-code]')) {
      const code = card.dataset.v9Code;
      for (const entry of v10Entries(code)) {
        const target = entry.target.trim();
        if (!target) continue;
        const key = JSON.stringify([code,entry.sourceId || entry.id,target]);
        words.push({key,code,target,lang:entry.lang});
      }
    }
    if (list.children.length === words.length && words.every((word,i)=>list.children[i].dataset.key===word.key)) return;
    const anchor = position();
    const fragment = document.createDocumentFragment();
    for (const word of words) {
      const row = document.createElement('button');
      row.type = 'button';
      row.className = 'sroll-row';
      row.dataset.code = word.code;
      row.dataset.key = word.key;
      const span = document.createElement('span');
      span.lang = word.lang === 'en-kids' ? 'en' : word.lang || 'ru';
      span.textContent = word.target;
      if (word.target.length > 17) row.classList.add('sroll-long');
      row.append(span);
      conceal(row,hidden.has(word.key));
      fragment.append(row);
    }
    list.replaceChildren(fragment);
    empty.hidden = !!words.length;
    restore(anchor);
  }
  const monitor = new MutationObserver(changes=>{
    if (changes.some(c=>c.target === cards || c.target.id==='sudakSortList' ||
        [...c.addedNodes,...c.removedNodes].some(n=>n.id==='sudakSortList'||n.querySelector?.('#sudakSortList')))) updateRows();
  });

  // The system video is external to Study. Start at the lower edge of the
  // calibrated video, excluding its decorative ring. Both handles move together.
  function setGuide(y) {
    const limit = Math.max(22,view.clientHeight-22);
    guide = Math.round(clamp(y,22,limit));
    view.style.setProperty('--sroll-guide',guide+'px');
    for (const mark of marks) {
      mark.setAttribute('aria-valuemax',String(limit));
      mark.setAttribute('aria-valuenow',String(guide));
    }
  }
  function reserveRoom() {
    // Give the first AND the last word enough travel to reach the mark.
    // Add space outside the viewport, never displacing what the reader sees.
    const top = list.scrollTop - lead;
    lead = Math.max(lead,guide);
    list.style.setProperty('--sroll-lead',lead+'px');
    tail = Math.max(tail,list.clientHeight-guide-48);
    list.style.setProperty('--sroll-tail',tail+'px');
    list.scrollTop = top + lead;
  }
  function layout(reopening=false) {
    if (view.hidden || locked()) return;
    const vp = window.visualViewport;
    const width = vp?.width || innerWidth, height = vp?.height || innerHeight;
    const inset = getComputedStyle(view);
    const safe = Object.fromEntries(['top','right','bottom','left'].map(k=>[k,parseFloat(inset.getPropertyValue('padding-'+k)) || 0]));
    const top = nav.getBoundingClientRect().bottom;
    const next = [width,height,top,...Object.values(safe)].join(':');
    if (next === shape && !reopening) return;
    const anchor = position();
    // Preserve the scrollable range when returning to an extreme position.
    if (next !== shape) lead = tail = 0;
    if (shape && shape.split(':')[0] !== String(width)) manual = null;
    shape = next;
    view.style.top = top+'px';
    const {video} = StudyPipFrame.layout(width,height,safe);
    setGuide((manual ?? video.y + video.height) - top);
    reserveRoom();
    restore(anchor);
  }
  function resized() {
    if (frame || view.hidden || locked()) return;
    frame = requestAnimationFrame(()=>{ frame = 0; layout(); });
  }
  function moveGuide(y) {
    const top = view.getBoundingClientRect().top;
    setGuide(y-top);
    manual = top+guide;
  }
  for (const mark of marks) {
    mark.setAttribute('aria-label','Bottom of PiP video · Drag to adjust');
    mark.setAttribute('aria-orientation','vertical');
    mark.setAttribute('aria-valuemin','22');
    mark.addEventListener('pointerdown',e=>{
      if (locked() || !e.isPrimary || e.button !== 0) return;
      drag = {id:e.pointerId,offset:mark.getBoundingClientRect().top + mark.offsetHeight/2 - e.clientY};
      try { mark.setPointerCapture(e.pointerId); } catch (_) {}
    });
    mark.addEventListener('pointermove',e=>{
      if (drag?.id===e.pointerId && !locked()) moveGuide(e.clientY+drag.offset);
    });
    const finish = e=>{
      if (drag?.id!==e.pointerId) return;
      drag = null;
      if (!locked()) reserveRoom();
    };
    for (const type of ['pointerup','lostpointercapture','pointercancel']) mark.addEventListener(type,finish);
    mark.addEventListener('keydown',e=>{
      if (locked() || !['ArrowUp','ArrowDown','Home','End'].includes(e.key)) return;
      e.preventDefault();
      const delta = e.key==='ArrowUp' ? -1 : 1;
      const y = e.key==='Home' ? 0 : e.key==='End' ? view.clientHeight : guide+delta*(e.shiftKey ? 10 : 1);
      moveGuide(view.getBoundingClientRect().top + y);
      reserveRoom();
    });
  }
  // Stop a still-coasting inner scroll when the existing screen lock engages.
  document.addEventListener('click',event=>{
    if (!view.hidden && event.target.closest?.('#studyFreezeButton')) {
      pinned = list.scrollTop;
      drag = null;
    }
  },true);
  list.addEventListener('scroll',()=>{
    if (locked() && pinned !== null && Math.abs(list.scrollTop-pinned)>.5) list.scrollTop = pinned;
  },{passive:true});
  document.addEventListener('study-touch-unlocked',()=>{
    if (view.hidden) return;
    if (pinned !== null) list.scrollTop = pinned;
    pinned = null;
    layout();
    updateRows();
  });

  function open() {
    if (!screen.classList.contains('on') || locked()) return;
    if (!savedPosition) shape = '';
    pinned = drag = manual = null;
    hidden.clear();
    setMode(false);
    setToggle(true);
    root.classList.toggle('sroll-gutter',innerWidth>root.clientWidth);
    root.classList.add('sroll-open');
    sudakListTheme = 'night';
    applyTheme();
    view.hidden = false;
    empty.hidden = false;
    layout(true);
    updateRows();
    restore(savedPosition);
    monitor.observe(cards,{childList:true,subtree:true});
  }
  function close() {
    if (view.hidden) return;
    monitor.disconnect();
    savedPosition = position();
    view.hidden = true;
    root.classList.remove('sroll-open','sroll-gutter');
    setToggle(false);
    sudakListTheme = null;
    applyTheme();
    list.replaceChildren();
    hidden.clear();
  }
  toggle.onclick = ()=>{ if (!locked()) view.hidden ? open() : close(); };
  document.getElementById('back').addEventListener('click',event=>{
    if (view.hidden) return;
    event.stopImmediatePropagation();
    close();
  },true);
  document.addEventListener('keydown',event=>{
    if (!view.hidden && !locked() && !event.defaultPrevented && event.key==='Escape' &&
        document.getElementById('themeLayer').hidden) {
      event.preventDefault();
      close();
      toggle.focus({preventScroll:true});
    }
  });
  function visibility() {
    toggle.hidden = !screen.classList.contains('on') || document.body.classList.contains('reading');
    if (toggle.hidden) { close(); savedPosition = null; }
  }
  new MutationObserver(visibility).observe(screen,{attributes:true,attributeFilter:['class']});
  window.addEventListener('hashchange',()=>{
    if (location.hash!=='#/all') { close(); savedPosition = null; }
  },true);
  if (window.ResizeObserver) new ResizeObserver(resized).observe(nav);
  window.addEventListener('resize',resized);
  window.visualViewport?.addEventListener('resize',resized);
  visibility();
})();
