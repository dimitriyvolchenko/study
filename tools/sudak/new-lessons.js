/* A section's unopened blocks. The plane sends all the lessons in one action. */
(() => {
  'use strict';
  const dialog = document.getElementById('v7Dialog');
  const books = '<svg aria-hidden="true" viewBox="0 0 42 38" fill="none" stroke="#241a16" stroke-width="2" stroke-linejoin="round">'+
    '<path d="M4 10l21-5 5 25-21 5z" fill="#ef6256"/><rect x="11" y="6" width="21" height="27" rx="3" fill="#fff5db"/>'+
    '<path d="M16 14h9M16 20h12M16 25h8" stroke-linecap="round"/>'+
    '<path d="M32.5 1l2.2 6.1 6 2.2-6 2.1-2.2 6-2.2-6-6-2.1 6-2.2z" fill="#ffd041"/></svg>';
  const plane = '<svg aria-hidden="true" viewBox="0 0 32 32">'+
    '<path fill="#fff" d="M2.6 14.5 28 3.8q2.2-.9 1.7 1.6l-4.3 21.3q-.4 2.3-2.5.9L15 21.7l-4.3 3.8-.8-7-7.3-2.2q-2.2-.8 0-1.8Z"/>'+
    '<path fill="#b0ddff" d="m9.9 18.5 15-10.4-12.1 12.1-2.1 5.3z"/><path fill="#74baf4" d="m12.8 20.2 2.2 1.5-4.3 3.8z"/></svg>';

  function lesson(item) {
    const words = v10Entries(item.code).filter(w => w.target.trim());
    const details = words.length ? words.slice(0,5).map(w => studyPairedWordHTML(w.target, w.ba)).join(' · ') +
      (words.length > 5 ? '  +' + (words.length - 5) : '') : studyPackDescription(item);
    return '<li><span class="sn-code">' + esc(item.code) + '</span><b>' + esc(item.title) +
      '</b>' + (details ? '<small>' + details + '</small>' : '') + '</li>';
  }
  function card(group) {
    const first = group.list[0].code, last = group.list.at(-1).code;
    const range = first === last ? first : first + ' – ' + last;
    const n = group.list.length;
    return '<article data-new-block="' + esc(group.id) + '"><header><div><b>' + esc(range) + '</b>' +
      '<small>' + n + (n === 1 ? ' lesson' : ' lessons') + ' · <span lang="ko">수업 ' + n + '개</span></small></div>' +
      '<button type="button" data-send-block="' + esc(group.id) + '" aria-label="Send ' + esc(range) +
      ' to Menu · 메뉴에 보내기">' + plane + '</button></header><ol>' +
      group.list.map(lesson).join('') + '</ol></article>';
  }
  function open(section, groups) {
    const title = StudyMenu.title(section.title);
    const intro = groups.length
      ? '<p>Tap the plane to send a whole block to ' + esc(title) + '.</p>'
      : '<p>No new lessons in ' + esc(title) + '.<br><span lang="ko">새 수업이 없습니다.</span></p>';
    v7OpenDialog('New lessons · 새 수업', '<div id="studyNewShelf">' + intro + groups.map(card).join('') + '</div>');
    dialog.querySelector('.v7-dialog').scrollTop = 0;
    const shelf = dialog.querySelector('#studyNewShelf');
    StudySpotlight.preview(shelf);
    shelf.onclick = event => {
      const button = event.target.closest('[data-send-block]');
      if (!button || dialog.hidden) return;
      const id = button.dataset.sendBlock;
      const sent = StudyShelf.activate(section.id, id);
      v7CloseDialog();
      if (!sent) return;
      const block = document.querySelector('#secList [data-block="' + CSS.escape(id) + '"]');
      if (!block) return;
      block.querySelector('[data-block-order]')?.focus({preventScroll:true});
      block.scrollIntoView({block:'start', behavior:'instant'});
      block.classList.add('sn-delivered');
      setTimeout(() => block.classList.remove('sn-delivered'), 2000);
    };
  }
  function mount(section, groups) {
    const button = document.createElement('button');
    button.id = 'studyNewButton';
    button.type = 'button';
    button.dataset.newLessons = section.id;
    button.className = 'wk-btn wk-hold';
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-controls','v7Dialog');
    button.setAttribute('aria-label','New lessons · 새 수업 · ' + groups.length + ' blocks · Hold for 5 seconds');
    button.innerHTML = books + '<strong lang="ko">새 수업</strong><span>' + groups.length +
      '</span><small aria-live="polite">Hold 5 s</small>';
    const earlier = document.getElementById(button.id);
    if (earlier) earlier.replaceWith(button);
    else document.getElementById('secBanner').after(button);
    const hint = button.querySelector('small');
    let timer;
    function remind() {
      if (!button.classList.contains('sg-holding')) return;
      clearTimeout(timer);
      hint.textContent = 'Hold for 5 s';
      hint.classList.add('sn-hint');
      timer = setTimeout(() => {
        hint.textContent = 'Hold 5 s';
        hint.classList.remove('sn-hint');
      }, 1800);
    }
    button.addEventListener('pointerup', remind);
    button.addEventListener('keyup', e => { if (e.key === 'Enter' || e.key === ' ') remind(); });
    SudakGlass.bindHold(button, 5000, () => {
      if (!dialog.hidden) return;
      button.focus({preventScroll:true});
      open(section, groups);
    });
  }

  // The dialog moves focus to Close. Continued key repeats after a long hold
  // must not activate it until the user releases the original key.
  dialog.addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && dialog.querySelector('#studyNewShelf')) e.preventDefault();
  });
  window.addEventListener('hashchange', () => {
    if (!dialog.hidden && dialog.querySelector('#studyNewShelf')) v7CloseDialog();
  });
  window.StudyNewView = Object.freeze({mount});
})();
