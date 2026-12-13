/* The dated plan uses the same per-lesson, per-date records as Rocket and Habits.
   Working on another day's material must not schedule it again for today. */
(() => {
  'use strict';
  const days = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
  const short = ['Пн','Вт','Ср','Чт','Пт','Сб','Вс'];
  const months = ['янв','фев','мар','апр','мая','июн','июл','авг','сен','окт','ноя','дек'];
  const weekday = date => (habDate(date).getDay() + 6) % 7;
  function shift(date, amount) {
    const d = habDate(date);
    d.setDate(d.getDate() + amount);
    return habISO(d);
  }
  const stamp = date => Number(date.slice(-2)) + ' ' + months[Number(date.slice(5,7)) - 1];
  const dayName = date => days[weekday(date)];
  const tiny = date => short[weekday(date)] + ' ' + date.slice(-2) + '.' + date.slice(5,7);
  function format(n, forms) {
    return n + ' ' + forms[n%100 >= 11 && n%100 <= 14 ? 2 : n%10 === 1 ? 0 : n%10 >= 2 && n%10 <= 4 ? 1 : 2];
  }
  const wordCount = n => format(n, ['слово','слова','слов']);
  const packCount = n => format(n, ['подраздел','подраздела','подразделов']);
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
    const codes = [...new Set(v7Plans(date).map(r => r.code).filter(code => v7Item(code)))];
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
  function assign(code,date,on) {
    const item = v7Item(code);
    if (!item || selected(code,date) === on) return;
    const t = nextProgressTime(), base = markOf(code);
    const previous = v7Record(code,date);
    // A deselection is a sync tombstone. Re-adding restores any completed work.
    const row = previous ? {...previous} : {code, sec:item.sec, title:item.title, day:date,
      base, mark:base, done:false, plannedAt:t, source:'packs'};
    row.selected = on;
    row.t = t;
    state.rocketDays[date+'|'+code] = row;
    indexSchedule();
    autoSave();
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
      button.setAttribute('aria-label','Packs · ' + code + ' · выбрать дни');
      button.title = 'Выбрать дни в Packs';
      button.onclick = () => StudyWeek.pick(code, button);
      const note = button.closest('.row')?.querySelector('.rocket-row-day small');
      const dates = scheduled.get(code) || [];
      if (note) note.textContent = (v7Record(code,todayISO())?.done && selected(code,todayISO()) ? '✓ ' : '') +
        (dates.length ? dates.map(tiny).join(' · ') : 'В Rocket без даты');
    });
  };
  const drawRocket = renderRocket;
  renderRocket = function () {
    drawRocket();
    const root = document.getElementById('rocketList');
    const caption = root?.querySelector('.v10-queue-tools p');
    if (caption) caption.textContent = 'Нажмите 🚀, чтобы выбрать дни. Refresh добавляет выбранное на сегодня, сохраняя план на остальные даты.';
    const empty = root?.querySelector(':scope > .tip');
    if (empty) empty.textContent = 'Нажмите 🚀 рядом с подразделом в Menu и выберите дни в Packs.';
  };
  function showDate(date) {
    week(date);
    StudyWeek.focusDate = date;
    state.scroll['#/packs'] = 0;
    go('#/packs');
  }
  window.StudyWeek = {shift,stamp,short,weekday,dayName,tiny,wordCount,packCount,size,count,selected,week,
    codesOn,datesVisible,visible,reading,extras,saveExtras,assign,pin,pinned,showDate};
})();
