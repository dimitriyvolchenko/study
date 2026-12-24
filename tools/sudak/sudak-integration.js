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
    var review = StudyReviews.find(code);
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
      var korean = {'Open review':'전체 복습','Open lesson':'수업 열기', 'Open assignment':'과제 열기', 'Open chapter':'장 열기',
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
    addButton('data-sudak-open-lesson', review ? 'Open review' : source ? source.firstChild.textContent : (story ? 'Open assignment' : 'Open lesson'), 5, function () {
      if (review) StudyReviews.open(review);
      else go(destination);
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
    if (!header) return;
    var marker = header.querySelector('.mnow');
    if (!marker) {
      marker = document.createElement('span');
      marker.className = 'big-emoji mnow';
      header.insertBefore(marker, header.querySelector('.cdone, .cbtn'));
    }
    SudakGlass.paintMarker(marker, stage);
  }

  // Older builds tracked Menu and Sudak independently. A newer clear wins
  // over a previous grade too. Reading old progress never rewrites history.
  function latestGrade(menu, sudak) {
    return sudak && (!menu || (+sudak.t || 0) >= (+menu.t || 0)) ? sudak : menu;
  }
  function getGrade(code) {
    var review = window.StudyReviews?.find(code);
    if (review) return StudyReviews.grade(review);
    return latestGrade(state.marks?.[code], state.wordMarks?.[code])?.s || '';
  }
  function gradeOnDate(code, date) {
    var key = date + '|' + code;
    var logged = latestGrade(state.stageLog?.[key], state.wordLog?.[key]);
    // Older plans may predate the logs. A baseline copied when scheduling
    // a lesson is not evidence of study on that day.
    var plan = v7Record(code, date);
    if (!logged && !plan?.done) return;
    var stage = logged ? logged.s : plan.mark;
    if (!stage || Object.prototype.hasOwnProperty.call(ST, stage)) return stage || '';
  }

  // Cloud can contain hundreds of rows. Rebuild its filtered list on
  // entry, keeping the active control and scroll anchor for ordinary taps.
  var cloudGradesDirty = false, drawCloud = renderSync, drawMarks = renderMarks;
  renderMarks = function () {
    drawMarks();
    cloudGradesDirty = false;
  };
  renderSync = function () {
    if (cloudGradesDirty) renderMarks();
    drawCloud();
  };

  function refreshCloudGrades(codes) {
    if (location.hash !== '#/sync' && location.hash !== '#/marks') {
      cloudGradesDirty = true;
      return;
    }
    if (filter !== 'all') return renderMarks();
    var summary = stats();
    document.querySelectorAll('#filters [data-f]').forEach(function (chip) {
      var key = chip.dataset.f;
      if (key === 'all') return;
      var n = key === 'none' ? summary.total - summary.marked : summary.by[key];
      var label = chip.lastChild;
      label.nodeValue = label.nodeValue.replace(/\d+$/, String(n));
    });
    codes.forEach(function (code) {
      var current = getGrade(code);
      document.querySelectorAll('#marksList .mk[data-code="' + CSS.escape(code) + '"]').forEach(function (button) {
        button.classList.toggle('on', !!current && current === button.dataset.st);
      });
    });
  }

  function refreshGrades(codes) {
    codes.forEach(function (code) {
      var card = findCard(code);
      if (card) paintGrade(card, getGrade(code));
      window.StudyLessons?.gradeChanged?.(code);
      window.StudyWeek?.gradeChanged?.(code);
    });
    renderRing();
    refreshCloudGrades(codes);
    var counts = document.querySelectorAll('#allBox .v9-section-summary .all-sec i');
    if (!counts.length) return;
    allGroups().forEach(function (group, i) {
      var text = group.learned + ' of ' + group.total + ' learned · 학습 완료';
      if (counts[i] && counts[i].textContent !== text) counts[i].textContent = text;
    });
  }

  function setGrade(code, stage, packDate) {
    if (!v7Item(code)) return false;
    if (stage == null) stage = '';
    if (typeof stage !== 'string' || (stage && !Object.prototype.hasOwnProperty.call(ST, stage))) return false;
    // A move or a sync may have removed the occurrence during a long press.
    if (packDate !== undefined && !StudyWeek.selected(code, packDate)) return false;
    var day = packDate || todayISO();
    var mark = {s: stage || null, t: nextProgressTime()};
    // Keep the real edit timestamp for sync, and the chosen study date for
    // Habits. Revising a past pack must not create another session today.
    if (packDate) mark.day = day;
    var dayKey = day + '|' + code;
    v7RecordMark(code, markOf(code), mark.s, day);
    var review = StudyReviews.find(code);
    if (review) StudyReviews.mark(review,stage,mark.t);
    else state.marks[code] = state.wordMarks[code] = mark;
    state.stageLog[dayKey] = state.wordLog[dayKey] = mark;
    // Persist one snapshot before scheduling sync. Keep the current card,
    // any open Glass dialog and the user's scroll position intact.
    autoSave();
    if (paintedOps && state.syncOps) {
      var paths = review ? [['uiPrefs','blockReviewGrade:'+review.group.id]] : [['marks',code],['wordMarks',code]];
      paths.concat([['stageLog', dayKey],
        ['wordLog', dayKey], ['rocketDays', dayKey]]).forEach(function (path) {
        var key = JSON.stringify(path);
        paintedOps[key] = state.syncOps[key];
      });
    }
    refreshGrades([code]);
    return true;
  }
  window.StudyGrades = Object.freeze({get: getGrade, set: setGrade, onDate: gradeOnDate});
  markOf = function (code) { return getGrade(code) || null; };
  setMark = setGrade;

  function applyGrade(button) {
    var card = button.closest('.v9-sort-card[data-v9-code]');
    if (!card || !card.isConnected) return;
    setGrade(card.dataset.v9Code, button.getAttribute('data-word-stage'));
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
      if (path[0] === 'wordLog' || path[0] === 'stageLog') continue;
      // Completion changes with grades. Actual schedule changes still
      // require updating the list of visible lessons.
      if (path[0] === 'rocketDays' && old?.v && now?.v &&
          old.v.selected === now.v.selected && old.v.code === now.v.code &&
          old.v.day === now.v.day) continue;
      if (path[0] !== 'wordMarks' && path[0] !== 'marks') return syncRender();
      changedCodes.add(path[1]);
    }
    if (orderChanged) syncCardOrder();
    if (changedCodes.size) refreshGrades(changedCodes);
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
    SudakWidgets.mount(crosswordEntries);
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
    // Reading-only lessons in imported courses use a simpler card without
    // a word list. Offer the same five grading controls as in Menu.
    root.querySelectorAll('.v9-story-only[data-v9-code]').forEach(function (card) {
      var code = card.dataset.v9Code, item = v7Item(code);
      if (!item) return;
      var note = card.querySelector('.v11-no-list');
      if (note) note.textContent = item.title + ' · Reading · 읽기';
      if (item.guide || card.querySelector('.word-stage-marks')) return;
      var footer = document.createElement('div');
      footer.className = 'ap-foot';
      footer.innerHTML = wordPackButtons(code);
      card.insertBefore(footer, card.querySelector('.v9-sort-controls'));
    });
    SudakGlass.enhance(root, applyGrade);
    root.querySelectorAll('.v9-sort-card[data-v9-code]').forEach(function (card) {
      addCardActions(card);
      paintGrade(card, getGrade(card.dataset.v9Code));
    });
    if (positionPicker) positionPicker.refresh();
    paintedOps = Object.assign({}, state.syncOps);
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
