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
          id: word.id, answer: word.target, lang: lang, ipa: word.ipa || '',
          clue: clue || (pack.code + ' · слово ' + (index + 1)),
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

  function paintLearned(card) {
    var learned = v7Pref(learnedPref + card.dataset.v9Code, false) === true;
    card.classList.toggle('s23-learned', learned);
    card.querySelector('[data-sudak-learned]').setAttribute('aria-pressed', String(learned));
  }

  function addCardActions(card) {
    if (card.querySelector('[data-sudak-learned]')) return;
    var code = card.dataset.v9Code;
    var source = card.querySelector('a.s19-source-link');
    var story = STORIES[code] && !(PACKS[code] || []).length;
    var destination = source ? source.getAttribute('href') : (story ? '#/n/' : '#/l/') + encodeURIComponent(code);
    var footer = document.createElement('div');
    footer.className = 's23-card-actions';
    function addButton(attribute, label, seconds, action) {
      var button = document.createElement('button');
      button.type = 'button';
      button.setAttribute(attribute, '');
      button.textContent = label + ' · ' + seconds + ' с';
      button.setAttribute('aria-label', label + '. Удерживайте ' + seconds + (seconds === 5 ? ' секунд' : ' секунды'));
      button.style.setProperty('--s23-hold-time', seconds + 's');
      SudakGlass.bindHold(button, seconds * 1000, action);
      footer.appendChild(button);
    }
    addButton('data-sudak-open-lesson', source ? source.textContent : (story ? 'Открыть задание' : 'Открыть урок'), 5, function () {
      go(destination);
    });
    addButton('data-sudak-learned', 'Выучено', 3, function () {
      v7SetPref(learnedPref + code, !v7Pref(learnedPref + code, false));
      paintLearned(card);
    });
    card.insertBefore(footer, card.querySelector('.v9-sort-controls'));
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
    var status = ST[stage];
    marker.style.visibility = status ? 'visible' : 'hidden';
    marker.textContent = status ? status.e : '';
    marker.title = status ? status.name : '';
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

  var syncRender = v10RenderSyncResult;
  v10RenderSyncResult = function () {
    if (location.hash !== '#/all' || !paintedOps) return syncRender();
    var current = state.syncOps || {}, changedCodes = new Set(), learnedCodes = new Set();
    var keys = new Set(Object.keys(paintedOps).concat(Object.keys(current)));
    for (var key of keys) {
      var old = paintedOps[key], now = current[key];
      if (old === now || ProgressSync.same(old && old.v, now && now.v)) continue;
      var path = JSON.parse(key);
      // Opening Study can register daily activity after the initial Sudak draw.
      if (path[0] === 'activity') continue;
      if (path[0] === 'uiPrefs' && path[1].startsWith(learnedPref)) {
        learnedCodes.add(path[1].slice(learnedPref.length));
        continue;
      }
      if (path[0] !== 'wordMarks' && path[0] !== 'wordLog') return syncRender();
      if (path[0] === 'wordMarks') changedCodes.add(path[1]);
    }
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
    paintedOps = Object.assign({}, state.syncOps);
    SudakWidgets.mount(panel, crosswordEntries);
    var launch = document.createElement('button');
    launch.type = 'button';
    panel.appendChild(launch);
    SudakCrossword.mount(launch, {
      getEntries: crosswordEntries,
      storageKey: 'study.sudak.crossword.v1.' + (CURP || 'guest')
    });
    SudakCrossword.refresh();
  };
})();
