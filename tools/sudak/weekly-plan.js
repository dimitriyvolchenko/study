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
  // A scheduled lesson joins Rocket until its last upcoming date. Legacy pinned
  // lessons stay in Rocket, without being added to every new day.
  const pinned = rocketOn;
  const scheduled = new Map();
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
  rocketOn = code => pinned(code) || scheduled.has(code);
  const recordMark = v7RecordMark;
  v7RecordMark = function (code, old, mark) {
    if (selected(code,todayISO())) recordMark(code,old,mark);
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
  function pin(code) {
    state.rockets = state.rockets || {};
    state.rockets[code] = {on:!pinned(code), day:todayISO(), base:markOf(code), t:nextProgressTime()};
    autoSave();
  }
  bindRockets = function (root) {
    root.querySelectorAll('[data-rocket]').forEach(button => {
      const code = button.dataset.rocket;
      button.setAttribute('aria-haspopup','dialog');
      button.setAttribute('aria-label','Packs · ' + code + ' · Choose days');
      button.title = 'Choose days in Packs · 팩에서 요일 선택';
      button.onclick = () => StudyWeek.pick(code, button);
      const note = button.closest('.row')?.querySelector('.rocket-row-day small');
      const dates = scheduled.get(code) || [];
      if (note) {
        const done = v7Record(code,todayISO())?.done && selected(code,todayISO()) ? '✓ ' : '';
        note.innerHTML = dates.length ?
          pair(done + dates.map(tiny).join(' · '), dates.map(ko.tiny).join(' · ')) :
          pair('Pinned in Rocket', '로켓에 고정됨');
      }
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
      'Tap 🚀 to choose days. Refresh adds selected lessons to today and keeps the rest of the week as planned.',
      '🚀를 눌러 요일을 선택하세요. 오늘 목록에 수업을 추가해도 다른 날의 계획은 유지됩니다.');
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
    codesOn,datesVisible,visible,reading,extras,saveExtras,assign,moveLesson,pin,pinned,showDate};
})();
