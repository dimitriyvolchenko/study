/* Calendar dates, rather than the current Sudak filter, determine a day's history. */
(() => {
  'use strict';
  const fullDate = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'long'});
  const shortDate = new Intl.DateTimeFormat('ru-RU', {day:'numeric', month:'short'});
  const drawRocket = v7RenderRocketTracker;
  let expandedDate, rocketExpanded = false;

  function make(tag, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label != null) el.textContent = label;
    return el;
  }

  function action(cls, text, onClick) {
    const button = make('button', cls, text);
    button.type = 'button';
    button.onclick = onClick;
    return button;
  }

  function period(week) {
    const first = habDate(week[0]), last = habDate(week[6]);
    if (first.getMonth() === last.getMonth()) {
      return first.getDate() + '–' + fullDate.format(last) + ' ' + last.getFullYear();
    }
    const year = first.getFullYear() === last.getFullYear() ? '' : ' ' + first.getFullYear();
    return shortDate.format(first) + year + ' – ' + shortDate.format(last) + ' ' + last.getFullYear();
  }

  function dayInfo(date) {
    const records = v7Plans(date).map(r => ({
      code: r.code, title: r.title || r.code, sec: r.sec,
      done: !!r.done || wordDoneOn(r.code, date), words: StudyWeek.size(r.code)
    }));
    return {
      date, records, label: StudyWeek.dayName(date) + ', ' + fullDate.format(habDate(date)),
      words: records.reduce((n, record) => n + record.words, 0),
      done: records.filter(record => record.done).length
    };
  }

  function dayDetails(info) {
    const {date, records, done, words} = info;
    const section = make('section', 'wh-details');
    section.setAttribute('aria-live', 'polite');
    const head = make('div', 'wh-title');
    head.append(make('strong', '', info.label));
    if (records.length) head.append(make('span', '', 'Сделано ' + done + ' из ' + records.length));
    section.append(head);
    if (records.length) {
      const track = make('div', 'wh-progress');
      track.setAttribute('aria-hidden', 'true');
      const bar = make('i');
      bar.style.width = (100 * done / records.length) + '%';
      track.append(bar);
      section.append(track);
      const details = make('details', 'wh-list');
      details.open = expandedDate === date;
      details.ontoggle = () => {
        if (details.isConnected && date === habSel) expandedDate = details.open ? date : null;
      };
      details.append(make('summary', '', StudyWeek.packCount(records.length) + ' · ' + StudyWeek.wordCount(words)));
      records.forEach(r => {
        const row = make('div', 'wh-row');
        const status = make('span', r.done ? 'wh-done' : '', r.done ? '✓' : '○');
        status.setAttribute('aria-label', r.done ? 'Выполнено' : 'В плане');
        const name = make('span');
        const sec = SECBYID[r.sec];
        name.append(make('small', '', r.code + (sec ? ' · ' + sec.title : '')), make('b', '', r.title));
        row.append(status, name, make('span', '', r.words || 'Чтение'));
        details.append(row);
      });
      section.append(details);
    } else {
      section.append(make('p', 'wh-empty', 'На этот день заданий нет.'));
    }
    const check = (state.checks || {})['sudak-weekly|' + date];
    if (check && check.n > 0) {
      const result = make('div', 'wh-check');
      result.append(make('b', '', 'Checking'), make('span', '', 'Верно ' + check.ok + ' из ' + check.n +
        (check.near ? ' · Почти верно ' + check.near : '')));
      const tested = new Set(Array.isArray(check.codes) ? check.codes : []);
      if (check.n !== words || (tested.size && records.some(r => r.words && !tested.has(r.code)))) {
        result.append(make('small', '', 'Результат по подборке Судака на момент проверки.'));
      }
      section.append(result);
    } else if (words && date <= todayISO()) {
      section.append(make('p', 'wh-empty', 'Проверка в Судаке ещё не пройдена.'));
    }
    const buttons = make('div', 'wh-actions');
    buttons.append(action('wh-plan', 'Открыть Packs', () => StudyWeek.showDate(date)));
    if (date === todayISO()) buttons.append(action('wh-study', 'В Судак', () => go('#/all')));
    section.append(buttons);
    return section;
  }

  function drawWeek(week) {
    const box = document.getElementById('habWeek');
    if (!box) return;
    const days = week.map(dayInfo);
    const chosen = days.find(day => day.date === habSel);
    if (!chosen) return;
    const nav = make('div', 'wh-nav');
    const previous = box.querySelector('[data-hbw="-7"]'), next = box.querySelector('[data-hbw="7"]');
    previous.setAttribute('aria-label', 'Предыдущая неделя');
    next.setAttribute('aria-label', 'Следующая неделя');
    nav.append(previous, make('strong', '', period(week)), next);
    const caption = make('div', 'wh-caption');
    caption.append(make('b', '', 'Packs'));
    if (habSel !== todayISO()) {
      caption.append(action('wh-now', 'Сегодня', () => { habSel = todayISO(); renderHabits(); }));
    } else {
      caption.append(make('span', '', 'Сегодня'));
    }
    const grid = make('div', 'wh-grid');
    const key = make('div', 'wh-key');
    key.append(make('span', '', 'Паки'), make('span', '', 'Слова'));
    grid.append(key);
    const max = Math.max(1, ...days.map(d => d.words));
    days.forEach((d, i) => {
      const button = box.querySelector('[data-hbd="' + d.date + '"]');
      button.setAttribute('aria-pressed', String(d.date === habSel));
      button.setAttribute('aria-label', d.label + '. Подразделов ' + d.records.length + ', слов ' + d.words);
      button.querySelector('small').textContent = StudyWeek.short[i];
      const graph = make('span', 'wh-bar');
      graph.setAttribute('aria-hidden', 'true');
      const bar = make('i');
      bar.style.height = d.words ? Math.max(9, Math.round(100 * d.words / max)) + '%' : '0';
      graph.append(bar);
      button.append(graph, make('span', 'wh-packs', d.records.length || '–'), make('span', 'wh-words', d.words || '–'));
      grid.append(button);
    });
    box.lang = 'ru';
    box.replaceChildren(nav, caption, grid, dayDetails(chosen));
  }

  v7RenderRocketTracker = function (week) {
    drawRocket(week);
    const current = todayISO();
    const tracker = document.getElementById('rocketTracker');
    // Keep older Rocket entries and their per-section dialogs available below the planner.
    if (tracker) {
      const future = Array.from(tracker.querySelectorAll('[data-rocket-day]')).filter(button =>
        button.dataset.rocketDay > current && button.classList.contains('missed'));
      if (future.length) {
        future.forEach(button => button.classList.replace('missed', 'wh-future'));
        const label = make('span', '', 'В плане');
        label.prepend(make('i', 'wh-future'));
        tracker.querySelector('.rocket-legend').append(label);
      }
    }
    if (location.hash === '#/habits') drawWeek(week);
    else {
      document.getElementById('habWeek').removeAttribute('lang');
      if (tracker && tracker.firstElementChild) {
        const compact = make('details', 'wh-rocket');
        compact.open = rocketExpanded;
        compact.ontoggle = () => { if (compact.isConnected) rocketExpanded = compact.open; };
        compact.append(make('summary', '', 'Rocket · ' + period(week)), tracker.firstElementChild);
        tracker.append(compact);
      }
    }
  };
})();
