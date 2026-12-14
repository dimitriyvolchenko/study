/* Connect both study modes to the same ordered packs and entries as the Sudak cards. */
(function () {
  function crosswordEntries() {
    var packs = [];
    allGroups().forEach(function (group) {
      group.list.forEach(function (pack) {
        packs.push({code: pack.it.c, section: group.s});
      });
    });
    var ordered = StudyBoxOrder.ordered(packs, 'sudak', function (pack) { return pack.code; });
    var entries = [];
    ordered.forEach(function (pack) {
      v10Entries(pack.code).forEach(function (word, index) {
        var lang = studyWordLanguage(word, pack.section);
        var row = (PACKS[pack.code] || [])[index] || [];
        var clue = word.translation || word.etymology || v10Text(row[0]) || v10Text(row[2]);
        entries.push({
          id: word.id, answer: word.target, lang: lang, ipa: word.ipa || '', ba: word.ba || '',
          clue: clue || (pack.code + ' · Word ' + (index + 1)),
          section: pack.section.title + ' · ' + pack.code
        });
      });
    });
    return entries;
  }

  // Sync records are replaced on change. Keep a shallow snapshot so an upload
  // acknowledgment or a second tab's grade can update the existing card in place.
  var paintedOps = null;
  var learnedPref = 'sudak.learned.';

  var positionPicker = null;

  function findCard(code) {
    return document.querySelector('#allBox .v9-sort-card[data-v9-code="' + CSS.escape(code) + '"]');
  }

  function paintLearned(card) {
    var code = card.dataset.v9Code, learned = v7Pref(learnedPref + code, false) === true;
    card.classList.toggle('s23-learned', learned);
    card.querySelector('[data-sudak-learned]').setAttribute('aria-pressed', String(learned));
    var pipRow = document.querySelector('#sudak-pip [data-sudak-actions-for]');
    if (pipRow && pipRow.dataset.sudakActionsFor === code) {
      pipRow.querySelector('[data-sudak-learned]').setAttribute('aria-pressed', String(learned));
    }
  }

  function choosePosition(code, opener) {
    if (positionPicker) positionPicker.close();
    var dialog = document.createElement('dialog');
    dialog.id = 'sudak-arrange-dialog';
    dialog.lang = 'en';
    dialog.setAttribute('aria-labelledby', 'sudak-arrange-title');
    dialog.innerHTML = '<header><h2 id="sudak-arrange-title" tabindex="-1">Choose card position <small lang="ko">카드 위치 선택</small></h2>' +
      '<button type="button" data-cancel>Cancel <small lang="ko">취소</small></button></header><div class="s24-positions"></div>';
    var grid = dialog.querySelector('.s24-positions');
    var profile = CURP, lastPosition = '';
    // A touch released after the long press can generate a click on this new dialog.
    // Only a fresh press in the picker may select a number or dismiss its backdrop.
    var pressedHere = null;
    dialog.addEventListener('pointerdown', function (event) { pressedHere = event.target; }, true);
    dialog.addEventListener('pointercancel', function () { pressedHere = null; });
    dialog.addEventListener('click', function (event) {
      if (event.detail > 0 && event.target !== pressedHere) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
      pressedHere = null;
    }, true);

    function close() {
      positionPicker = null;
      if (dialog.open && dialog.close) dialog.close();
      dialog.remove();
      if (opener.isConnected) opener.focus({preventScroll: true});
    }
    function refresh() {
      var card = findCard(code);
      if (!card || CURP !== profile || location.hash !== '#/all') { close(); return; }
      var position = card.querySelector('.v9-position').textContent;
      if (position === lastPosition) return;
      lastPosition = position;
      var parts = position.split('/').map(Number);
      var buttons = document.createDocumentFragment();
      for (var i = 1; i <= parts[1]; i++) {
        var button = document.createElement('button');
        button.type = 'button';
        button.dataset.position = String(i);
        button.textContent = String(i);
        if (i === parts[0]) button.setAttribute('aria-current', 'true');
        buttons.appendChild(button);
      }
      grid.replaceChildren(buttons);
      var current = grid.querySelector('[aria-current]');
      if (dialog.open && current) current.scrollIntoView({block: 'nearest'});
    }
    grid.addEventListener('click', function (event) {
      var chosen = event.target.closest('button[data-position]');
      if (!chosen) return;
      var index = Number(chosen.dataset.position) - 1;
      var card = findCard(code);
      if (!card || CURP !== profile) { close(); return; }
      var glass = card.closest('#sudak-glass-dialog');
      close();
      if (glass) SudakGlass.close();
      var list = document.getElementById('sudakSortList');
      var cards = Array.from(list.querySelectorAll(':scope > .v9-sort-card'));
      if (cards[index] && card.parentElement === list) {
        StudyBoxOrder.move('sudak', list, card, cards[index], index < cards.indexOf(card));
      }
      if (glass) card.querySelector('.sudak-glass-toggle').click();
      if (opener.isConnected) opener.focus({preventScroll: true});
    });
    dialog.querySelector('[data-cancel]').onclick = close;
    dialog.addEventListener('cancel', function (event) { event.preventDefault(); close(); });
    dialog.addEventListener('click', function (event) { if (event.target === dialog) close(); });
    positionPicker = {close: close, refresh: refresh};
    document.body.appendChild(dialog);
    if (dialog.showModal) dialog.showModal();
    else { dialog.setAttribute('open', ''); dialog.setAttribute('role', 'dialog'); }
    dialog.querySelector('h2').focus({preventScroll: true});
    refresh();
  }
  window.addEventListener('hashchange', function () { if (positionPicker) positionPicker.close(); });

  function createCardActions(card) {
    var code = card.dataset.v9Code;
    var source = card.querySelector('a.s19-source-link');
    var story = STORIES[code] && !(PACKS[code] || []).length;
    var destination = source ? source.getAttribute('href') : (story ? '#/n/' : '#/l/') + encodeURIComponent(code);
    var row = document.createElement('div');
    row.className = 's23-card-actions';
    row.dataset.sudakActionsFor = code;
    row.lang = 'en';
    function addButton(attribute, label, seconds, action) {
      var button = document.createElement('button');
      button.type = 'button';
      button.lang = 'en';
      button.setAttribute(attribute, '');
      var korean = {'Open lesson':'수업 열기', 'Open assignment':'과제 열기', 'Open chapter':'장 열기',
        'Learned':'학습 완료', 'Arrange':'순서 변경'};
      button.textContent = label + ' · ' + seconds + 's';
      var subtitle = document.createElement('small');
      subtitle.lang = 'ko';
      subtitle.textContent = korean[label] || '열기';
      button.appendChild(subtitle);
      button.setAttribute('aria-label', label + '. Hold for ' + seconds + ' seconds');
      button.style.setProperty('--s23-hold-time', seconds + 's');
      SudakGlass.bindHold(button, seconds * 1000, action);
      row.appendChild(button);
      return button;
    }
    addButton('data-sudak-open-lesson', source ? source.firstChild.textContent : (story ? 'Open assignment' : 'Open lesson'), 5, function () {
      go(destination);
    });
    var learned = addButton('data-sudak-learned', 'Learned', 3, function () {
      var live = findCard(code);
      if (!live) return;
      v7SetPref(learnedPref + code, !v7Pref(learnedPref + code, false));
      paintLearned(live);
    });
    learned.setAttribute('aria-pressed', String(v7Pref(learnedPref + code, false) === true));
    var arrange = addButton('data-sudak-arrange', 'Arrange', 3, function (button) {
      choosePosition(code, button);
    });
    arrange.setAttribute('aria-haspopup', 'dialog');
    return row;
  }
  window.SudakCardActions = Object.freeze({create: createCardActions});

  function addCardActions(card) {
    if (card.querySelector('[data-sudak-learned]')) return;
    var row = createCardActions(card);
    var controls = card.querySelector('.v9-sort-controls');
    var oldLabel = controls && controls.querySelector('.v9-source');
    if (oldLabel) oldLabel.replaceWith(row.querySelector('[data-sudak-arrange]'));
    card.insertBefore(row, controls);
    paintLearned(card);
  }

  function paintGrade(card, stage) {
    var row = card.querySelector('.word-stage-marks');
    if (!row) return;
    SudakGlass.updateGrade(row, stage);
    var header = card.querySelector('.kh');
    var marker = header.querySelector('.mnow');
    if (!marker) {
      marker = document.createElement('span');
      marker.className = 'big-emoji mnow';
      header.insertBefore(marker, header.querySelector('.cdone, .cbtn'));
    }
    SudakGlass.paintMarker(marker, stage);
  }

  function applyGrade(button) {
    var card = button.closest('.apack[data-apcode]');
    if (!card || !card.isConnected) return;
    var code = card.getAttribute('data-apcode');
    var stage = button.getAttribute('data-word-stage') || '';
    var mark = {s: stage || null, t: Date.now()};
    var dayKey = todayISO() + '|' + code;
    state.wordMarks[code] = mark;
    state.wordLog[dayKey] = mark;
    paintGrade(card, stage);
    // autoSave persists locally before scheduling sync. Home and Habits redraw their trackers on entry.
    autoSave();
    if (paintedOps && state.syncOps) {
      [['wordMarks', code], ['wordLog', dayKey]].forEach(function (path) {
        var key = JSON.stringify(path);
        paintedOps[key] = state.syncOps[key];
      });
    }
  }

  // Acknowledgments need no DOM work. Another device can change the order
  // without replacing the photo, open menu, or any of the lesson cards.
  function syncCardOrder() {
    var list = document.getElementById('sudakSortList');
    if (!list) return;
    var cards = Array.from(list.querySelectorAll('.v9-sort-card[data-v9-code]'));
    cards.sort(function (a, b) { return a.dataset.v9DefaultIndex - b.dataset.v9DefaultIndex; });
    var order = StudyBoxOrder.ordered(cards, 'sudak', function (card) { return card.dataset.v9Code; });
    if (order.every(function (card, i) {
      return card.querySelector('.v9-position').textContent === (i + 1) + '/' + order.length;
    })) return;
    var glass = list.querySelector('#sudak-glass-dialog .v9-sort-card');
    if (glass) SudakGlass.close();
    order.forEach(function (card, i) {
      if (list.children[i] !== card) list.insertBefore(card, list.children[i]);
    });
    StudyBoxOrder.recount(list);
    if (glass) glass.querySelector('.sudak-glass-toggle').click();
    if (positionPicker) positionPicker.refresh();
  }

  var syncRender = v10RenderSyncResult;
  v10RenderSyncResult = function () {
    if (location.hash !== '#/all' || !paintedOps) return syncRender();
    var current = state.syncOps || {}, changedCodes = new Set(), learnedCodes = new Set();
    var orderChanged = false;
    var keys = new Set(Object.keys(paintedOps).concat(Object.keys(current)));
    for (var key of keys) {
      var old = paintedOps[key], now = current[key];
      if (old === now || ProgressSync.same(old && old.v, now && now.v)) continue;
      var path = JSON.parse(key);
      // Opening Study can register daily activity after the initial Sudak draw.
      if (path[0] === 'activity') continue;
      if (path[0] === 'uiPrefs' && path[1] === 'sudakBoxOrder') {
        orderChanged = true;
        continue;
      }
      if (path[0] === 'uiPrefs' && path[1].startsWith(learnedPref)) {
        learnedCodes.add(path[1].slice(learnedPref.length));
        continue;
      }
      if (path[0] !== 'wordMarks' && path[0] !== 'wordLog') return syncRender();
      if (path[0] === 'wordMarks') changedCodes.add(path[1]);
    }
    if (orderChanged) syncCardOrder();
    if (changedCodes.size) {
      document.querySelectorAll('#allBox .apack[data-apcode]').forEach(function (card) {
        var code = card.getAttribute('data-apcode');
        if (changedCodes.has(code)) paintGrade(card, (state.wordMarks[code] || {}).s || '');
      });
    }
    if (learnedCodes.size) {
      document.querySelectorAll('#allBox .v9-sort-card[data-v9-code]').forEach(function (card) {
        if (learnedCodes.has(card.dataset.v9Code)) paintLearned(card);
      });
    }
    paintedOps = Object.assign({}, current);
    v10DeferredRender = false;
    refreshSaveMark();
  };

  var startNavigation = v7StartNavigation;
  v7StartNavigation = function () {
    var url = new URL(location.href);
    if (url.searchParams.get('open') !== 'sudak-widget' || url.hash !== '#/all') {
      return startNavigation();
    }
    v7ApplyPrefs();
    url.searchParams.delete('open');
    history.replaceState(null, '', url.href);
    state.route = '#/all';
  };

  var drawSudak = renderAllN;
  renderAllN = function () {
    drawSudak();
    var root = document.getElementById('allBox');
    var panel = root && root.querySelector('.lv.all');
    if (!panel) return;
    SudakGlass.enhance(root, applyGrade);
    root.querySelectorAll('.v9-sort-card[data-v9-code]').forEach(addCardActions);
    root.querySelectorAll('.apack[data-apcode]').forEach(function (card) {
      var current = state.wordMarks[card.getAttribute('data-apcode')];
      paintGrade(card, (current && current.s) || '');
      card.querySelectorAll('[data-word-stage]:not([data-word-stage=""])').forEach(function (button) {
        button.onclick = function () { applyGrade(button); };
      });
    });
    if (positionPicker) positionPicker.refresh();
    paintedOps = Object.assign({}, state.syncOps);
    SudakWidgets.mount(panel, crosswordEntries);
    var launch = document.createElement('button');
    launch.type = 'button';
    StudyWeek.mountSudak(panel, launch);
    SudakCrossword.mount(launch, {
      getEntries: crosswordEntries,
      storageKey: 'study.sudak.crossword.v1.' + (CURP || 'guest')
    });
    SudakCrossword.refresh();
  };
})();
