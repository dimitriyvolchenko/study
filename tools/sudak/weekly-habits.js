/* Calendar dates, rather than the current Sudak filter, determine a day's history. */
(() => {
  'use strict';
  const fullDate = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'long'});
  const shortDate = new Intl.DateTimeFormat('en-GB', {day:'numeric', month:'short'});
  const {ko} = StudyWeek;
  const drawRocket = v7RenderRocketTracker;
  let expandedDate;

  function make(tag, cls, label) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (label != null) el.textContent = label;
    return el;
  }

  function label(tag, cls, english, korean) {
    const el = make(tag, cls, english);
    const sub = make('small', 'wh-ko', korean);
    sub.lang = 'ko';
    el.append(sub);
    return el;
  }

  function action(cls, text, korean, onClick) {
    const button = label('button', cls, text, korean);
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
    head.append(label('strong', '', info.label, ko.stamp(date) + ' ' + ko.dayName(date)));
    if (records.length) head.append(label('span', '', done + ' of ' + records.length + ' done',
      records.length + '개 중 ' + done + '개 완료'));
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
      details.append(label('summary', '', StudyWeek.packCount(records.length) + ' · ' + StudyWeek.wordCount(words),
        ko.packCount(records.length) + ' · ' + ko.wordCount(words)));
      records.forEach(r => {
        const row = make('div', 'wh-row');
        const status = make('span', r.done ? 'wh-done' : '', r.done ? '✓' : '○');
        status.setAttribute('aria-label', r.done ? 'Done · 완료' : 'Planned · 예정');
        const name = make('span');
        const sec = SECBYID[r.sec];
        const meta = sec ? label('small', '', r.code + ' · ' + StudyMenu.title(sec.title), StudyMenu.korean(sec)) :
          make('small', '', r.code);
        name.append(meta, make('b', '', r.title));
        row.append(status, name, r.words ? make('span', '', r.words) : label('span', '', 'Reading', '읽기'));
        details.append(row);
      });
      section.append(details);
    } else {
      section.append(label('p', 'wh-empty', 'No lessons planned for this day.', '이날 계획한 수업이 없습니다.'));
    }
    const check = (state.checks || {})['sudak-weekly|' + date];
    if (check && check.n > 0) {
      const result = make('div', 'wh-check');
      result.append(label('b', '', 'Checking', '확인'), label('span', '',
        check.ok + ' of ' + check.n + ' correct' + (check.near ? ' · ' + check.near + ' close' : ''),
        check.n + '개 중 ' + check.ok + '개 정답' + (check.near ? ' · 거의 정답 ' + check.near + '개' : '')));
      const tested = new Set(Array.isArray(check.codes) ? check.codes : []);
      if (check.n !== words || (tested.size && records.some(r => r.words && !tested.has(r.code)))) {
        result.append(label('small', '', 'Results reflect the Sudak list at the time of the check.',
          '확인 당시의 수다크 목록을 기준으로 한 결과입니다.'));
      }
      section.append(result);
    } else if (words && date <= todayISO()) {
      section.append(label('p', 'wh-empty', 'No Sudak check yet.', '아직 수다크에서 확인하지 않았습니다.'));
    }
    const buttons = make('div', 'wh-actions');
    buttons.append(action('wh-plan', 'Open Packs', '팩 열기', () => StudyWeek.showDate(date)));
    if (date === todayISO()) buttons.append(action('wh-study', 'Open Sudak', '수다크 열기', () => go('#/all')));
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
    previous.setAttribute('aria-label', 'Previous week · 지난주');
    next.setAttribute('aria-label', 'Next week · 다음 주');
    nav.append(previous, label('strong', '', period(week), ko.stamp(week[0]) + ' – ' + ko.stamp(week[6])), next);
    const caption = make('div', 'wh-caption');
    caption.append(label('b', '', 'Packs', '팩'));
    if (habSel !== todayISO()) {
      caption.append(action('wh-now', 'Today', '오늘', () => { habSel = todayISO(); renderHabits(); }));
    } else {
      caption.append(label('span', '', 'Today', '오늘'));
    }
    const grid = make('div', 'wh-grid');
    const key = make('div', 'wh-key');
    key.append(label('span', '', 'Packs', '팩'), label('span', '', 'Words', '단어'));
    grid.append(key);
    const max = Math.max(1, ...days.map(d => d.words));
    days.forEach((d, i) => {
      const button = box.querySelector('[data-hbd="' + d.date + '"]');
      button.setAttribute('aria-pressed', String(d.date === habSel));
      button.setAttribute('aria-label', [d.label, StudyWeek.packCount(d.records.length), StudyWeek.wordCount(d.words),
        ko.tiny(d.date), ko.packCount(d.records.length), ko.wordCount(d.words)].join(', '));
      button.querySelector('small').replaceWith(label('span', 'wh-dow', StudyWeek.short[i], ko.short[i]));
      const graph = make('span', 'wh-bar');
      graph.setAttribute('aria-hidden', 'true');
      const bar = make('i');
      bar.style.height = d.words ? Math.max(9, Math.round(100 * d.words / max)) + '%' : '0';
      graph.append(bar);
      button.append(graph, make('span', 'wh-packs', d.records.length || '–'), make('span', 'wh-words', d.words || '–'));
      grid.append(button);
    });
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
        const plan = make('span', '', 'Planned');
        plan.prepend(make('i', 'wh-future'));
        tracker.querySelector('.rocket-legend').append(plan);
      }
      const captions = {red:'오늘 예정', green:'1개 이상 완료', blue:'2개 이상 모두 완료', missed:'미완료', 'wh-future':'예정'};
      tracker.querySelectorAll('.rocket-legend i').forEach(dot => {
        const text = dot.parentElement;
        text.replaceChildren(dot, label('b', '', text.textContent, captions[dot.className]));
      });
    }
    document.querySelectorAll('#habZone .hb-cols').forEach(row => {
      Array.from(row.children).forEach((day, i) => day.replaceChildren(label('span', '', HAB_COLS[i], ko.short[i])));
    });
    drawWeek(week);
  };
})();
