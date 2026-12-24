function studyCanGrade(item) {
  return !item.guide || studyExpertReading(item.sec, {c: item.code, guide: true});
}

// Menu is another view of the same grades as Sudak. Keep the lesson, review
// and scheduling controls attached when a block enters or leaves Learnt.
(function () {
  'use strict';
  const list = document.getElementById('secList');
  const renderCourse = renderSec, drawHome = renderHome;
  const prefKey = id => 'learnt.visible.' + id;
  const originalRows = new WeakMap();
  let folder, blocks = [], byCode = new Map();

  function bindGradeRow(row, label, stage, write) {
    row.className = 'sg-grade-row sl-grades';
    row.setAttribute('role', 'group');
    row.setAttribute('aria-label', label + ' · Study level · 학습 단계');
    row.querySelectorAll('button').forEach(button => {
      const value = button.dataset.st;
      button.className = 'word-stage-btn';
      button.type = 'button';
      if (button.dataset.code) button.dataset.wordCode = button.dataset.code;
      button.dataset.wordStage = value;
      SudakGlass.drawButton(button, value);
      const apply = () => { if (row.isConnected) write(value); };
      if (value) button.onclick = apply;
      else SudakGlass.bindHold(button, 2000, apply);
    });
    SudakGlass.updateGrade(row, stage);
  }

  function registerGrades(block, row, code) {
    bindGradeRow(row, code, StudyGrades.get(code), stage => StudyGrades.set(code, stage));
    byCode.set(code, {row, block});
  }

  // Keep the original quiz button, including its handler, and the score.
  // The card itself shares the regular lesson layout and calendar controls.
  function decorateReview(block, count) {
    const slot = block.querySelector('.v10-review-slot');
    if (!slot) return;
    const code = StudyReviews.code(block.dataset.block);
    const item = v7Item(code);
    const template = document.createElement('template');
    template.innerHTML = rowHTML(item, false);
    const card = template.content.firstElementChild;
    card.classList.add('v10-review-slot');
    card.dataset.reviewCode = code;
    card.querySelector('.code').textContent = String(count + 1);
    card.querySelector('.meta b').textContent = 'Review all ' + count + ' subdivisions';
    card.querySelector('.meta small').replaceWith(slot.querySelector('small'));
    const check = slot.querySelector('[data-block-review]');
    check.className = 'open';
    check.innerHTML = 'Check →<span class="sm-sub" lang="ko">확인</span>';
    check.setAttribute('aria-label', 'Check all ' + count + ' subdivisions · 전체 복습');
    card.querySelector('.acts').replaceChildren(check);
    const row = card.querySelector('.marks');
    row.dataset.reviewGrade = block.dataset.block;
    const hint = document.createElement('small');
    hint.className = 'sl-review-hint';
    hint.innerHTML = StudyWeek.pair('Mark Review all as Got it to move this group to Learnt.',
      '전체 복습을 완료로 표시하면 이 블록이 학습 완료로 이동합니다.');
    row.before(hint);
    slot.replaceWith(card);
    bindRows(card);
    registerGrades(block, row, code);
  }

  function decorateGrades(block) {
    const rows = [];
    originalRows.set(block, rows);
    block.querySelectorAll('.list > .row').forEach(lesson => {
      const row = lesson.querySelector('.marks');
      if (!row) {
        rows.push({lesson}); // Ungraded instructions stay with the group.
        return;
      }
      const code = row.querySelector('[data-code]').dataset.code;
      rows.push({lesson, code});
      registerGrades(block, row, code);
    });
    decorateReview(block, rows.length);
  }

  // An override is valid only for these lessons and this set of grades.
  // A subsequent mark, including one from another device, ends the override.
  function signature(codes) {
    return codes.map(code => code + ':' + Math.max(state.marks?.[code]?.t || 0,
      state.wordMarks?.[code]?.t || 0)).join('|');
  }

  function moveBlock(block, parent) {
    if (block.parentElement === parent) return;
    const next = blocks.slice(blocks.indexOf(block) + 1).find(b => b.parentElement === parent);
    // The folder is always the last child, even when the last block is restored.
    parent.insertBefore(block, next || (parent === list ? folder : null));
  }

  function refreshBlock(block) {
    const id = block.dataset.block;
    // Only the visible order changes. Reviews, Restore and a later downgrade
    // all use the source order, including for a shorter final group.
    const codes = [], pending = [], done = [];
    for (const {lesson, code} of originalRows.get(block)) {
      if (code) codes.push(code);
      if (code && StudyGrades.get(code) === 'done') done.push(lesson);
      else pending.push(lesson);
    }
    const body = block.querySelector('.list');
    pending.concat(done).forEach((lesson, index) => {
      const current = body.children[index];
      if (current !== lesson) body.insertBefore(lesson, current);
    });
    const lessonsDone = codes.length > 0 && done.length === codes.length;
    const review = block.querySelector('.v10-review-slot');
    const reviewCode = review.dataset.reviewCode;
    const complete = lessonsDone && StudyGrades.get(reviewCode) === 'done';
    const reviewOnly = lessonsDone && !complete;
    review.querySelector('.sl-review-hint').hidden = !reviewOnly;
    // Keep the review outside the lesson list. Reordering it must never
    // change the five quiz sources or create a review of the review.
    if (reviewOnly && review.nextElementSibling !== body) body.before(review);
    if (!reviewOnly && body.nextElementSibling !== review) body.after(review);
    const stamp = complete && signature(codes) + '|review:' + StudyReviews.time(reviewCode);
    const archived = complete && v7Pref(prefKey(id), '') !== stamp;
    const parent = archived ? folder : list;
    moveBlock(block, parent);
    let actions = block.querySelector('.sl-block-action');
    if (!complete) {
      actions?.remove();
      return;
    }
    if (!actions) {
      // The action belongs to the whole block, below the review's date strip.
      actions = document.createElement('button');
      actions.type = 'button';
      actions.className = 'sl-block-action';
      actions.innerHTML = '<span></span><span lang="ko"></span>';
      block.append(actions);
    }
    const button = actions;
    button.toggleAttribute('data-restore-block', !!archived);
    if (archived) button.dataset.restoreBlock = id;
    button.firstChild.textContent = archived ? 'Restore' : 'Back to Learnt';
    button.lastChild.textContent = archived ? '복원' : '학습 완료로 이동';
    button.setAttribute('aria-label', button.firstChild.textContent + ' · ' + button.lastChild.textContent +
      ' · ' + codes[0] + (codes.length > 1 ? ' – ' + codes.at(-1) : ''));
    button.onclick = () => {
      state.uiPrefs = state.uiPrefs || {};
      state.uiPrefs[prefKey(id)] = {value: archived ? stamp : '', t: nextProgressTime()};
      autoSave();
      folder.open = false;
      refreshBlock(block);
      refreshCount();
      if (archived) {
        const position = block.querySelector('[data-block-order]');
        position?.focus({preventScroll: true});
        block.scrollIntoView({block: 'start', behavior: 'instant'});
      } else reveal(folder.querySelector('summary'));
    };
  }

  function reveal(target) {
    target.focus({preventScroll: true});
    const r = target.getBoundingClientRect();
    if (r.top < 110 || r.bottom > innerHeight - 80) {
      target.scrollIntoView({block: 'center', behavior: 'instant'});
    }
  }

  function refreshCount() {
    const count = folder.childElementCount - 1;
    folder.hidden = !count;
    if (!count) folder.open = false;
    const badge = folder.querySelector('.sl-count');
    if (badge.textContent !== String(count)) badge.textContent = count;
  }

  renderSec = function () {
    const keepOpen = folder?.open && folder.dataset.sec === curSec && state.route === '#/s/' + curSec;
    renderCourse();
    if (!SECBYID[curSec]) return;
    folder = document.createElement('details');
    folder.dataset.learnt = '';
    folder.dataset.sec = curSec;
    folder.open = !!keepOpen;
    folder.innerHTML = '<summary><span class="sl-check" aria-hidden="true">' + CHECK +
      '</span><span>Learnt<span lang="ko">학습 완료</span></span>' +
      '<span class="sl-count" aria-live="polite"></span></summary>';
    list.append(folder);
    byCode.clear();
    blocks = Array.from(list.querySelectorAll('.study-block'));
    blocks.forEach(block => { decorateGrades(block); refreshBlock(block); });
    refreshCount();
  };

  function paintTile(tile) {
    const ss = secStats(tile.dataset.sec);
    const fresh = StudyShelf.groups(SECBYID[tile.dataset.sec]).length;
    const left = ss.total - ss.by.done;
    tile.classList.toggle('is-low', !fresh && left < 3);
    const label = tile.querySelector('small');
    if (fresh && left < 3) {
      label.textContent = fresh + (fresh === 1 ? ' new block' : ' new blocks') + ' · 새 수업';
      label.title = 'Hold 새 수업 for 5 seconds to choose a block';
    } else if (left < 3) {
      label.textContent = left + (left === 1 ? ' card left' : ' cards left') + ' · ' + left + '개 남음';
      label.title = 'Add more lessons · 학습 자료 추가';
    } else {
      label.textContent = ss.total + ' cards · ' + ss.marked + ' marked';
      label.removeAttribute('title');
    }
    const pct = tile.querySelector('.pct');
    pct.textContent = ss.pct + '%';
    pct.classList.toggle('z', ss.pct === 0);
    pct.classList.toggle('full', ss.pct === 100);
  }

  renderHome = function () {
    drawHome();
    // Use the same artwork and wording for the Menu totals as for the buttons.
    document.querySelectorAll('#pcLegend > span').forEach((entry, index) => {
      const example = document.createElement('button');
      SudakGlass.drawButton(example, STATUSES[index].id);
      entry.replaceChildren(...Array.from(example.children), entry.querySelector('b'));
    });
    document.querySelectorAll('#homeCards .dish[data-sec]').forEach(paintTile);
  };

  function gradeChanged(code) {
    const item = v7Item(code);
    if (!item) return;
    const tile = document.querySelector('#homeCards .dish[data-sec="' + CSS.escape(item.sec) + '"]');
    if (tile) paintTile(tile);
    const ref = byCode.get(code);
    if (!ref || !ref.row.isConnected) return;
    const {block, row} = ref;
    SudakGlass.updateGrade(row, StudyGrades.get(code));
    const lesson = row.closest('.row');
    bindRockets(lesson);
    const visible = curSec === item.sec && location.hash === '#/s/' + item.sec;
    if (visible) {
      const bar = document.querySelector('#secBanner .prog .bar');
      if (bar) {
        const ss = secStats(item.sec);
        bar.innerHTML = barHTML(ss.by, ss.total);
        bar.nextElementSibling.textContent = ss.marked + ' of ' + ss.total + ' · ' + ss.pct + '%';
      }
    }
    updateLocation(block, row);
  }

  function updateLocation(block, row) {
    const visible = curSec === folder.dataset.sec && location.hash === '#/s/' + curSec;
    // Keep the next lesson in place as the last row gets marked. If it
    // was off screen, bring the next block into the vacated space.
    const before = block.parentElement;
    const review = block.querySelector('.v10-review-slot');
    const wasFirst = review.nextElementSibling === block.querySelector('.list');
    const next = block.nextElementSibling;
    const anchor = visible && before === list && next ? next.getBoundingClientRect().top : 0;
    refreshBlock(block);
    refreshCount();
    if (!visible) return;
    if (before === block.parentElement) {
      if (!wasFirst && review.nextElementSibling === block.querySelector('.list')) {
        reveal(review.querySelector('[data-block-review]'));
      }
      return;
    }
    if (before === folder) {
      folder.open = false;
      reveal(row.querySelector('[aria-pressed="true"]') || row.querySelector('button'));
    } else if (next === folder) {
      reveal(folder.querySelector('summary'));
    } else if (next) {
      const top = Math.max(110, Math.min(innerHeight - 245, anchor));
      window.scrollBy(0, next.getBoundingClientRect().top - top);
    }
  }

  window.StudyLessons = Object.freeze({gradeChanged});
})();
