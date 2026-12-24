/* Each subject keeps its own Spotlight. The saved position, dim toggle,
   marks and review order remain independent of the selected block. */
(() => {
  'use strict';
  const screen = document.getElementById('scr-sec');
  const list = document.getElementById('secList');
  const drawSection = renderSec;
  const cut = '<span class="spot-cut" aria-hidden="true"><svg viewBox="0 0 42 28" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M12 9 38 20Q34 22 30 20L13 12M12 19 38 8Q34 6 30 8L13 16" stroke-width="1.8" fill="#c6d6de"/>' +
    '<path d="m11 10 5 2m-5 6 5-2" stroke-width="3"/><g stroke-width="3.3"><circle cx="7.5" cy="7" r="4.7"/><circle cx="7.5" cy="21" r="4.7"/></g>' +
    '<circle cx="21" cy="14" r="2" fill="#ffd050" stroke-width="1.6"/></svg></span>';
  const lamp = '<svg aria-hidden="true" viewBox="0 0 44 34" stroke="#241a16" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9" fill="none">' +
    '<path d="m23 9 15-7 4 14-17 1z" fill="#ffe991" stroke="#b58318" stroke-width="1.3"/>' +
    '<path d="M29 11 38 8M30 14l9-1" stroke="#fff"/>' +
    '<path d="M5 19q2 8 11 6l7-2 2-7M15 25v5M7 31h16" stroke-width="2.7"/>' +
    '<g transform="rotate(-17 15 15)"><rect x="3" y="9" width="18" height="13" rx="4" fill="#568ebc"/>' +
    '<path d="m19 10 6-3v17l-6-3z" fill="#e1e9ed"/><path d="M8 13v5m4-5v5" stroke="#142c43"/></g>' +
    '<circle cx="15" cy="21" r="3" fill="#ffc047"/></svg>';

  const blockID = block => block.dataset.block || block.dataset.newBlock;
  function install(block, select) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'wk-btn wk-hold';
    button.dataset.spotlight = blockID(block);
    button.innerHTML = lamp + '<strong>Spotlight</strong><small lang="ko">집중</small><span>Hold 5 s</span>';
    SudakGlass.bindHold(button, 5000, () => select(block));
    const header = block.querySelector('.study-block-head, header');
    // Keep block siblings untouched. CSS shows the cut only after another block.
    header.insertAdjacentHTML('beforeend', cut);
    header.append(button);
  }

  function mark(block,on) {
    block.classList.toggle('is-spotlit', on);
    const button = block.querySelector('[data-spotlight]');
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', 'Spotlight · ' + blockID(block).split('|').at(-1) +
      ' · Hold 5 seconds to ' + (on ? 'turn off' : 'focus on this block'));
    button.querySelector('small').textContent = on ? '✓ On' : '집중';
    button.querySelector('small').lang = on ? 'en' : 'ko';
  }

  // Previewing unopened lessons must not displace a focus in the course.
  window.StudySpotlight = Object.freeze({preview(shelf) {
    const cards = Array.from(shelf.querySelectorAll('[data-new-block]'));
    let active = null;
    function select(card) {
      active = active === card ? null : card;
      shelf.toggleAttribute('data-previewing', !!active);
      cards.forEach(item => mark(item, item === active));
    }
    for (const card of cards) {
      install(card,select);
      mark(card,false);
    }
  }});

  let observer;
  renderSec = function () {
    observer?.disconnect();
    drawSection();
    const folder = list.querySelector('[data-learnt]');
    if (!folder || !SECBYID[curSec]) return;
    const key = 'spotlight.' + curSec;
    const blocks = Array.from(list.querySelectorAll('.study-block'));
    const saved = v7Pref(key,null);
    let active = blocks.find(block => block.dataset.block === saved?.id &&
      folder.contains(block) === saved.archived);
    if (active && saved.archived) folder.open = true;

    function paint() {
      if (active) screen.dataset.spotlightBlock = active.dataset.block;
      else delete screen.dataset.spotlightBlock;
      for (const block of blocks) {
        const on = active === block;
        mark(block,on);
        // Never brighten the black-and-white status of a completed or past lesson.
        const dim = block.querySelector('[data-block-toggle]').getAttribute('aria-pressed') === 'true';
        block.querySelector('.list').classList.toggle('old', dim && !on);
      }
    }
    function select(block) {
      active = active === block ? null : block;
      v7SetPref(key, active ? {id:active.dataset.block, archived:folder.contains(active)} : null);
      paint();
    }
    blocks.forEach(block => install(block, select));
    paint();

    // A grade or Restore can move a block without a new render. Do not
    // leave the entire screen dimmed when the selected block disappears.
    observer = new MutationObserver(() => {
      if (!active) return;
      const archived = folder.contains(active);
      if ((archived && !folder.open) || archived !== v7Pref(key,null)?.archived) select(null);
    });
    observer.observe(list,{childList:true});
    observer.observe(folder,{attributes:true,attributeFilter:['open']});
  };
})();
