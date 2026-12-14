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
  let folder, blocks = [], byCode = new Map();

  function decorateGrades(block) {
    block.querySelectorAll('.row .marks').forEach(row => {
      const code = row.querySelector('[data-code]').dataset.code;
      row.className = 'sg-grade-row sl-grades';
      row.setAttribute('role', 'group');
      row.setAttribute('aria-label', code + ' · Study level · 학습 단계');
      row.querySelectorAll('button').forEach(button => {
        const stage = button.dataset.st;
        button.className = 'word-stage-btn';
        button.type = 'button';
        button.dataset.wordCode = code;
        button.dataset.wordStage = stage;
        SudakGlass.drawButton(button, stage);
        const apply = () => StudyGrades.set(code, stage);
        if (stage) button.onclick = apply;
        else SudakGlass.bindHold(button, 2000, apply);
      });
      SudakGlass.updateGrade(row, StudyGrades.get(code));
      byCode.set(code, {row, block});
    });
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
    const codes = Array.from(block.querySelectorAll('.sl-grades [data-word-stage="done"]'),
      button => button.dataset.wordCode);
    const complete = codes.length && codes.every(code => StudyGrades.get(code) === 'done');
    const stamp = complete && signature(codes);
    const archived = complete && v7Pref(prefKey(id), '') !== stamp;
    const parent = archived ? folder : list;
    moveBlock(block, parent);
    let actions = block.querySelector('.sl-block-action');
    if (!complete) {
      actions?.remove();
      return;
    }
    if (!actions) {
      // Use the regular card as-is. Its existing review footer is the only
      // place that needs an extra control, with no second header or code strip.
      actions = document.createElement('button');
      actions.type = 'button';
      actions.className = 'sl-block-action';
      actions.innerHTML = '<span></span><span lang="ko"></span>';
      (block.querySelector('.v10-review-slot') || block).append(actions);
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
    if (!ss.total) return;
    const left = ss.total - ss.by.done;
    tile.classList.toggle('is-low', left < 3);
    const label = tile.querySelector('small');
    if (left < 3) {
      label.textContent = left + (left === 1 ? ' lesson left' : ' lessons left') + ' · ' + left + '개 남음';
      label.title = 'Add more lessons · 학습 자료 추가';
    } else {
      label.textContent = ss.total + ' lessons · ' + ss.marked + ' marked';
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
    if (lesson.querySelector('[data-pack-date="' + todayISO() + '"]')) bindRockets(lesson);
    const visible = curSec === item.sec && location.hash === '#/s/' + item.sec;
    // Keep the next lesson in place as the last row gets marked. If it
    // was off screen, bring the next block into the vacated space.
    const before = block.parentElement;
    const next = block.nextElementSibling;
    const anchor = visible && before === list && next ? next.getBoundingClientRect().top : 0;
    refreshBlock(block);
    refreshCount();
    if (!visible) return;
    const bar = document.querySelector('#secBanner .prog .bar');
    if (bar) {
      const ss = secStats(item.sec);
      bar.innerHTML = barHTML(ss.by, ss.total);
      bar.nextElementSibling.textContent = ss.marked + ' of ' + ss.total + ' · ' + ss.pct + '%';
    }
    if (before === block.parentElement) return;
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
