/* The dated plan uses the same per-lesson, per-date records as Rocket and Habits.
   Working on another day's material must not schedule it again for today. */
(() => {
  'use strict';
  const days = ['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'];
  const short = days.map(day => day.slice(0,3));
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const weekday = date => (habDate(date).getDay() + 6) % 7;
  function shift(date, amount) {
    const d = habDate(date);
    d.setDate(d.getDate() + amount);
    return habISO(d);
  }
  const stamp = date => Number(date.slice(-2)) + ' ' + months[Number(date.slice(5,7)) - 1];
  const dayName = date => days[weekday(date)];
  const tiny = date => short[weekday(date)] + ' ' + stamp(date);
  const wordCount = n => n + (n === 1 ? ' word' : ' words');
  const packCount = n => n + (n === 1 ? ' lesson' : ' lessons');
  const ko = {
    short: ['월','화','수','목','금','토','일'],
    dayName: date => ko.short[weekday(date)] + '요일',
    stamp: date => Number(date.slice(5,7)) + '월 ' + Number(date.slice(-2)) + '일',
    tiny: date => ko.stamp(date) + '(' + ko.short[weekday(date)] + ')',
    wordCount: n => '단어 ' + n + '개',
    packCount: n => '수업 ' + n + '개'
  };
  const pair = (en, korean) => '<span class="wk-pair" lang="en"><span class="wk-en">' +
    esc(en) + '</span><span class="wk-ko" lang="ko">' + esc(korean) + '</span></span>';
  const size = code => v10Entries(code).filter(w => w.target.trim()).length;
  const count = codes => codes.reduce((sum, code) => sum + size(code), 0);
  const selected = (code, date) => !!v7Record(code, date)?.selected;
  const weekOf = date => habWeek(date)[0];
  const defaultWeek = () => weekOf(shift(todayISO(), weekday(todayISO()) === 6 ? 1 : 0));
  let planning = defaultWeek();
  const extras = new Set();
  let clock = todayISO();
  // Additional days are a viewing choice on this device, independent of the
  // synced lesson plan. An iOS relaunch on the same date should restore them.
  const extraKey = 'study.sudak.extra-days.v1.' + (CURP || 'guest');
  try {
    const settings = JSON.parse(localStorage.getItem(extraKey));
    if (settings?.today === clock && Array.isArray(settings.dates)) {
      for (const date of settings.dates) {
        if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && date !== clock) extras.add(date);
      }
    }
  } catch (_) {}
  function saveExtras() {
    try {
      if (extras.size) localStorage.setItem(extraKey, JSON.stringify({today:clock, dates:[...extras]}));
      else localStorage.removeItem(extraKey);
    } catch (_) {}
  }
  function checkDate() {
    const today = todayISO();
    if (clock !== today) {
      extras.clear();
      saveExtras();
      planning = defaultWeek();
      clock = today;
    }
  }
  function week(start) {
    checkDate();
    if (start) planning = weekOf(start);
    return habWeek(planning);
  }
  function codesOn(date) {
    // Sync can replay records in key order. Start from Menu order, as in
    // Sudak, and give the user's saved card positions priority below.
    const wanted = new Set(v7Plans(date).map(r => r.code));
    if (!wanted.size) return [];
    const codes = [];
    for (const {code} of ALL) if (wanted.delete(code)) codes.push(code);
    return StudyBoxOrder.ordered(codes, 'sudak', code => code);
  }
  function datesVisible() {
    checkDate();
    return [todayISO(), ...extras];
  }
  function visible(code) {
    return datesVisible().some(date => selected(code, date));
  }
  function reading() {
    return ALL.filter(it => visible(it.code) && !(PACKS[it.code] || []).length &&
      !studyExpertReading(it.sec, {c:it.code, guide:it.guide}));
  }
  // Each lesson can be pinned, follow its schedule or be explicitly excluded.
  // The queue choice must never cancel an assignment or erase a completion.
  const pinned = rocketOn;
  const scheduled = new Map();
  function lessonDates(code) {
    return Object.values(state.rocketDays || {})
      .filter(r => r?.selected && r.code === code && validDay(r.day))
      .map(r => r.day).sort();
  }
  function indexSchedule() {
    checkDate();
    scheduled.clear();
    for (const r of Object.values(state.rocketDays || {})) {
      if (!r?.selected || r.day < clock) continue;
      if (!scheduled.has(r.code)) scheduled.set(r.code, []);
      scheduled.get(r.code).push(r.day);
    }
    for (const dates of scheduled.values()) dates.sort();
  }
  const originalRebuild = rebuild;
  rebuild = function () { originalRebuild(); indexSchedule(); };
  indexSchedule();
  rocketOn = code => !state.rockets?.[code]?.excluded && (pinned(code) || scheduled.has(code));
  v7RecordMark = function (code, old, mark) {
    // A grade belongs to today's pack, even when the lesson is out of Rocket.
    const row = v7Record(code,todayISO());
    if (!row?.selected) return;
    row.mark = mark || null;
    row.done = !!mark && mark !== (row.base || null);
    row.t = nextProgressTime();
  };
  function planRow(item,date,on,t) {
    const code = item.code, previous = v7Record(code,date);
    // A deselection is a sync tombstone. Re-adding restores any completed work.
    if (previous) return {...previous, selected:on, t};
    const base = markOf(code);
    return {code, sec:item.sec, title:item.title, day:date, selected:on, t,
      base, mark:base, done:false, plannedAt:t, source:'packs'};
  }
  function savePlan(rows) {
    // Capture both sides of a move in one progress snapshot.
    for (const row of rows) state.rocketDays[row.day+'|'+row.code] = row;
    indexSchedule();
    autoSave();
  }
  function assign(code,date,on) {
    const item = v7Item(code);
    if (!item || selected(code,date) === on) return;
    savePlan([planRow(item,date,on,nextProgressTime())]);
  }
  function validDay(date) {
    return typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date) && habISO(habDate(date)) === date;
  }
  function moveLesson(code,from,to) {
    if (from === to || !validDay(from) || !validDay(to)) return false;
    const item = v7Item(code);
    if (!item || !selected(code,from)) return false;
    const t = nextProgressTime(), rows = [planRow(item,from,false,t)];
    // Completion is date-specific. Keep an existing destination exactly as it is.
    if (!selected(code,to)) rows.push(planRow(item,to,true,t));
    savePlan(rows);
    return true;
  }
  function writeRocket(code, on, excluded) {
    // Old "on: false" rows only removed a pin. Store an explicit exclusion
    // in the same timestamped sync record so other devices see that choice.
    state.rockets = state.rockets || {};
    state.rockets[code] = {on, excluded, day:todayISO(), base:markOf(code), t:nextProgressTime()};
    autoSave();
  }
  function setInRocket(code, on) {
    if (typeof on !== 'boolean' || !v7Item(code)) return false;
    indexSchedule();
    if (rocketOn(code) === on) return false;
    writeRocket(code, on && !scheduled.has(code), !on);
    return true;
  }
  function pin(code) {
    if (v7Item(code)) writeRocket(code, !pinned(code), false);
  }
  bindRockets = function (root) {
    root.querySelectorAll('[data-rocket]').forEach(button => {
      const code = button.dataset.rocket;
      button.setAttribute('aria-haspopup','dialog');
      button.title = 'Manage Rocket and dates · 로켓 및 날짜 관리';
      button.setAttribute('aria-label',code+' · '+button.title);
      button.onclick = () => StudyWeek.openRocket(code, button);
      const row = button.closest('.row');
      if (!row) return;
      const dates = scheduled.get(code) || [];
      const today = v7Record(code,todayISO());
      let info = row.querySelector('.rocket-row-day');
      // The original row template only renders these controls for Rocket members.
      // Keep the plan visible and the reading action available after removal.
      if (!info && dates.length) {
        info = document.createElement('div');
        info.className = 'rocket-row-day';
        info.append(document.createElement('small'));
        if (row.classList.contains('guide') && today?.selected) {
          const read = document.createElement('button');
          read.type = 'button';
          read.dataset.guideDone = code;
          info.append(read);
        }
        row.append(info);
      }
      if (!info) return;
      const done = today?.selected && today.done ? '✓ ' : '';
      const outside = !rocketOn(code);
      info.querySelector('small').innerHTML = dates.length ?
        pair(done + (outside ? 'Packs · ' : '') + dates.map(tiny).join(' · '),
          (outside ? '팩 · ' : '') + dates.map(ko.tiny).join(' · ')) :
        pair('Pinned in Rocket', '로켓에 고정됨');
      const add = info.querySelector('[data-plan-today]');
      if (add) add.innerHTML = pair('+ Today','오늘 추가');
      const read = info.querySelector('[data-guide-done]');
      if (read) read.innerHTML = done ? pair('Undo read','읽음 취소') : pair('✓ Read today','오늘 읽음');
    });
  };
  const drawRocket = renderRocket;
  renderRocket = function () {
    drawRocket();
    const root = document.getElementById('rocketList');
    const refreshAll = root?.querySelector('#rocketRefreshAll');
    if (refreshAll) refreshAll.innerHTML = pair('Refresh all for today','오늘 목록에 모두 추가');
    root?.querySelectorAll('[data-refresh-rocket]').forEach(button => {
      button.innerHTML = pair('Refresh','오늘 목록에 추가');
    });
    const caption = root?.querySelector('.v10-queue-tools p');
    if (caption) caption.innerHTML = pair(
      'Tap 🚀 to change dates or remove a lesson from Rocket. Refresh adds lessons to today’s plan.',
      '🚀를 눌러 날짜를 바꾸거나 로켓에서 수업을 빼세요. 새로고침하면 오늘 계획에 수업이 추가됩니다.');
    const empty = root?.querySelector(':scope > .tip');
    if (empty) empty.innerHTML = pair('In Menu, tap 🚀 beside a lesson to choose days in Packs.',
      '메뉴에서 수업 옆의 🚀를 눌러 팩에 넣을 요일을 선택하세요.');
  };
  function showDate(date) {
    week(date);
    StudyWeek.focusDate = date;
    state.scroll['#/packs'] = 0;
    go('#/packs');
  }
  window.StudyWeek = {pair,ko,shift,stamp,short,weekday,dayName,tiny,wordCount,packCount,size,count,selected,week,
    codesOn,datesVisible,visible,reading,extras,saveExtras,assign,moveLesson,lessonDates,setInRocket,pin,pinned,showDate};
})();
