/* The dated plan uses the same per-lesson, per-date records as Habits.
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
    window.SudakBadge?.refresh();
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
    for (const {code} of StudyShelf.catalogue()) if (wanted.delete(code)) codes.push(code);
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
    return StudyShelf.catalogue().filter(it => visible(it.code) && !(PACKS[it.code] || []).length &&
      !studyExpertReading(it.sec, {c:it.code, guide:it.guide}));
  }
  // Keep legacy pins and exclusions intact for sync. Only real pack dates
  // determine the state of a rocket button in Menu.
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
      if (!r?.selected || !validDay(r.day)) continue;
      if (!scheduled.has(r.code)) scheduled.set(r.code, []);
      scheduled.get(r.code).push(r.day);
    }
    for (const dates of scheduled.values()) dates.sort();
  }
  const originalRebuild = rebuild;
  rebuild = function () { originalRebuild(); indexSchedule(); };
  indexSchedule();
  // A past assignment remains visible in Menu without becoming a new plan.
  rocketOn = code => scheduled.get(code)?.at(-1) >= clock;
  v7RecordMark = function (code, old, mark, day = todayISO()) {
    const row = v7Record(code,day);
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
    window.SudakBadge?.refresh();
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
  // One timestamp and one saved snapshot. Never delete the completion
  // details or write tombstones for dates that no longer match the plan.
  function removeDates(code, dates) {
    const item=v7Item(code);
    if (!item || !Array.isArray(dates) || !dates.length ||
        dates.some(day=>!validDay(day) || !selected(code,day))) return false;
    const t=nextProgressTime();
    savePlan([...new Set(dates)].map(day=>planRow(item,day,false,t)));
    return true;
  }
  bindRockets = function (root) {
    checkDate();
    // The Menu week is always Monday through Sunday, independently of
    // the week currently browsed in Packs (which advances on Sunday).
    const current = habWeek(clock);
    root.querySelectorAll('[data-rocket]').forEach(button => {
      const code = button.dataset.rocket;
      button.setAttribute('aria-haspopup','dialog');
      button.title = 'Manage dates in Packs · 팩 일정 관리';
      button.setAttribute('aria-label',code+' · '+button.title);
      button.onclick = () => StudyWeek.openRocket(code, button);
      const row = button.closest('.row');
      if (!row) return;
      const inMenu = row.closest('#secList');
      const assignments = scheduled.get(code) || [];
      const dates = inMenu ? assignments.filter(date => date >= current[0] && date <= current[6]) :
        assignments.filter(date => date >= clock);
      // Only a plan with no later assignment is overdue. A future date is
      // still scheduled, but its weekday belongs to a different week.
      const last = assignments.at(-1);
      let status = '';
      if (inMenu) {
        row.classList.remove('v10-rocket-active');
        // A completed card keeps all its dates in Packs. Clearing the mark
        // immediately reveals the current scheduling state again.
        if (StudyGrades.get(code) === 'done') status = 'learnt';
        else if (!last) status = 'unscheduled';
        else if (last < current[0] &&
                 !(row.classList.contains('guide') && v7Record(code,last)?.mark === 'done')) {
          status = 'overdue';
        }
      }
      if (status) row.dataset.packStatus = status;
      else delete row.dataset.packStatus;
      const next = dates.find(date => date >= clock);
      const showDates = inMenu && !status && dates.length;
      row.toggleAttribute('data-pack-past', status === 'overdue' || (showDates && !next));
      if (showDates) row.dataset.weekday = weekday(next || dates.at(-1));
      else delete row.dataset.weekday;
      const today = v7Record(code,clock);
      let info = row.querySelector('.rocket-row-day');
      if (inMenu && !dates.length && !status && !info?.querySelector('button')) {
        info?.remove();
        return;
      }
      // Some lesson templates omit the date row. Keep the same badge and
      // reading action in those sections as well.
      if (!info && (dates.length || status)) {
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
      const label = info.querySelector('small');
      if (status) {
        label.innerHTML = status === 'learnt' ? pair('learnt','학습 완료')
          : status === 'overdue' ? pair('needed learning last week','지난주 미완료')
          : pair('unscheduled','일정 미정');
        return;
      }
      label.innerHTML = dates.map(date => {
        const prefix = date === clock ? done : '';
        const year = date.slice(0,4);
        const same = year === clock.slice(0,4);
        if (inMenu) {
          return '<span data-pack-date="'+date+'" data-weekday="'+weekday(date)+'"'+
            (date < clock ? ' data-pack-past' : '')+'>'+
            pair(prefix+dayName(date),ko.dayName(date))+
            pair(stamp(date)+(same?'':' '+year),(same?'':year+'년 ')+ko.stamp(date))+'</span>';
        }
        return '<span data-pack-date="'+date+'">'+
          pair(prefix+dayName(date)+' · '+stamp(date)+(same?'':' '+year),
            ko.dayName(date)+' · '+(same?'':year+'년 ')+ko.stamp(date))+'</span>';
      }).join('');
      const add = info.querySelector('[data-plan-today]');
      if (add) add.innerHTML = pair('+ Today','오늘 추가');
      const read = info.querySelector('[data-guide-done]');
      if (read) read.innerHTML = done ? pair('Undo read','읽음 취소') : pair('✓ Read today','오늘 읽음');
    });
  };
  function showDate(date) {
    week(date);
    StudyWeek.focusDate = date;
    state.scroll['#/packs'] = 0;
    go('#/packs');
  }
  window.StudyWeek = {pair,ko,shift,stamp,short,weekday,dayName,tiny,wordCount,packCount,size,count,selected,week,
    codesOn,datesVisible,visible,reading,extras,saveExtras,assign,moveLesson,lessonDates,removeDates,showDate};
})();
