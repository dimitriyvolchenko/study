/* Weekly calendar, day assignment, day files and the live Sudak filter. */
(() => {
  'use strict';
  const W = window.StudyWeek;
  const {pair, ko, shift, stamp, short, weekday, dayName, tiny, wordCount, packCount, size, count,
    selected, week, codesOn, datesVisible, extras, assign, showDate} = W;
  const shapes = {
    left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', plus:'M12 5v14M5 12h14',
    tick:'M4 12l5 5L20 6', close:'M6 6l12 12M18 6L6 18',
    save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    next:'M4 12h16m-7-7 7 7-7 7',
    minus:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12h10',
    calendar:'M4 6h16v15H4zM8 3v6m8-6v6M4 11h16M8 15h2m4 0h2',
  };
  const icon = name => '<svg class="wk-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2" aria-hidden="true"><path d="'+shapes[name]+'"/></svg>';
  const mark = on => '<span class="wk-mark">'+icon(on ? 'tick' : 'plus')+'</span>';
  const art = '<svg class="wk-art" viewBox="0 0 100 80" aria-hidden="true"><g stroke="#281c16" stroke-width="2.5" stroke-linejoin="round">'+
    '<rect x="29" y="13" width="54" height="58" rx="9" fill="#d75142" transform="rotate(16 56 42)"/>'+
    '<rect x="19" y="10" width="54" height="59" rx="9" fill="#91c5bf" transform="rotate(4 46 40)"/>'+
    '<g transform="rotate(-10 39 39)"><rect x="10" y="9" width="55" height="60" rx="9" fill="#fff5df"/>'+
    '<path d="M10 25h55M23 5v10M51 5v10M22 37h17M22 46h10M22 55h16" fill="none" stroke-linecap="round"/>'+
    '<circle cx="55" cy="55" r="15" fill="#f6ca26"/><path d="m48 55 5 5 9-10" stroke-width="3" fill="none" stroke-linecap="round"/></g></g></svg>';
  const lessonSection = item => SECBYID[item.sec] || {id:item.sec,title:item.secTitle};
  function words(code) {
    const n = size(code);
    return n ? pair(wordCount(n), ko.wordCount(n)) : pair('Reading','읽기');
  }
  // A section keeps its colour even when cards move or a different week opens.
  // New project sections get a stable fallback based on their id.
  const inks = new Map(Object.entries({
    en:'#5294ce', ba:'#559b6a', 'fr-notes':'#ac7acd', 'pooh_expertology_full':'#e1a02b',
    'phil-terms':'#499a98', 'phil-people':'#cc6e87', map:'#d3844a', law:'#7485c8',
    forensics:'#cc6054', crim:'#a88c50', war:'#728d63', hg:'#5f9db8', arch:'#a86d52', tests:'#8378b4'
  }));
  function ink(id) {
    if (inks.has(id)) return inks.get(id);
    const swatches = ['#548da9','#d18550','#599679','#aa87c4','#c96970','#bb9d43','#528d8b'];
    let h=0;
    for (const c of String(id)) h=(31*h+c.codePointAt(0))>>>0;
    return swatches[h%swatches.length];
  }
  function sourceStyle(section) {
    return ' data-wk-section="'+esc(section.id)+'" style="--wk-accent:'+ink(section.id)+'"';
  }
  function portrait(section) {
    return '<img class="wk-portrait" data-wk-img="'+esc(section.img || 'appBunny')+
      '" alt="" width="40" height="40" decoding="async" draggable="false">';
  }
  function paintImages(root) {
    // Keep large base64 URLs out of the calendar markup and its comparison cache.
    root.querySelectorAll('img[data-wk-img]').forEach(img => {
      const url=IMG[img.dataset.wkImg] || IMG.appBunny;
      if (img.getAttribute('src')!==url) img.src=url;
    });
  }
  function sectionName(section) {
    const en=StudyMenu.title(section.title), kr=StudyMenu.korean(section);
    return kr ? pair(en,kr) : esc(en);
  }
  // Only combine neighbours. The lesson order must still match Sudak and the day's file.
  function sectionsOf(items) {
    const groups=[];
    for (const item of items) {
      const last=groups[groups.length-1];
      if (last && last.section.id===item.sec) last.items.push(item);
      else groups.push({section:lessonSection(item),items:[item]});
    }
    return groups;
  }
  const weekdayBadge=date=>'<span class="wk-weekday">'+pair(dayName(date),ko.dayName(date))+'</span>';
  function sourceBand(section,date) {
    return '<span class="wk-band">'+portrait(section)+'<span class="wk-subject">'+sectionName(section)+'</span>'+
      (date ? weekdayBadge(date) : '')+(section.han ? '<span class="wk-han" aria-hidden="true">'+esc(section.han)+'</span>' : '')+'</span>';
  }
  // Use the same targets and word order as Sudak, including the Bashkir
  // companions in French lessons. Reading-only assignments have no targets.
  function wordPreview(item) {
    const entries = v10Entries(item.code).filter(entry => entry.target.trim());
    if (!entries.length) return '';
    const words = entries.slice(0,5).map(entry =>
      '<bdi lang="'+studyWordLanguage(entry,lessonSection(item))+'">'+
        studyPairedWordHTML(entry.target.trim(),entry.ba)+'</bdi>');
    return '<span class="wk-headwords" data-pack-words="'+esc(item.code)+'">'+
      words.join('<span class="wk-sep" aria-hidden="true"> · </span>')+
      (entries.length>5 ? ' <span class="wk-more-words">+'+(entries.length-5)+'</span>' : '')+'</span>';
  }
  function lessonRow(item, date, adding) {
    const code=item.code, on=adding && selected(code,date);
    const attrs=adding ? 'data-add-code="'+esc(code)+'" aria-pressed="'+on+'"' :
      'data-edit-code="'+esc(code)+'" aria-haspopup="dialog"';
    const lesson='<button type="button" class="'+(adding?'wk-item':'wk-lesson')+'" '+attrs+'>'+
      '<span class="wk-line-copy"><b>'+esc(item.title)+'</b><small><span class="wk-code">'+esc(code)+'</span>'+
      words(code)+'</small></span>'+(adding ? mark(on) :
        '<span class="wk-move-tag">'+icon('calendar')+pair('Move','이동')+'</span>')+wordPreview(item)+'</button>';
    if (adding || !studyCanGrade(item)) return lesson;
    return lesson+'<div class="sg-grade-row wk-grades" data-pack-grade="'+esc(code)+'" role="group" '+
      'aria-label="'+esc(code)+' · '+stamp(date)+' · Study level · 학습 단계">'+
      '<span data-grade-history hidden></span></div>';
  }
  function bindGrades(row) {
    const code=row.dataset.packGrade, date=row.closest('[data-week-day]').dataset.weekDay;
    for (const stage of [...STATUSES.map(s=>s.id),'']) {
      const button=document.createElement('button');
      button.type='button';
      button.className='word-stage-btn';
      button.dataset.wordCode=code;
      button.dataset.wordStage=stage;
      SudakGlass.drawButton(button,stage);
      const apply=()=>StudyGrades.set(code,stage,date);
      if (stage) button.onclick=apply;
      else SudakGlass.bindHold(button,2000,apply);
      row.append(button);
    }
  }
  function paintGrade(row) {
    const code=row.dataset.packGrade, date=row.closest('[data-week-day]').dataset.weekDay;
    const stage=StudyGrades.get(code);
    SudakGlass.updateGrade(row,stage);
    // A later review updates the shared buttons. Retain the original mark as
    // context when opening a past date, without treating a plan as a review.
    const previous=date<todayISO() ? StudyGrades.onDate(code,date) : undefined;
    const history=row.querySelector('[data-grade-history]');
    history.hidden=previous===undefined || previous===stage;
    if (!history.hidden) {
      const [en,kr]=previous ? SudakGlass.gradeName(previous) : ['Cleared','초기화'];
      history.innerHTML=pair(stamp(date)+' · '+en,ko.stamp(date)+' · '+kr);
    }
  }
  function battery(date) {
    const attrs=date ? 'data-pack-progress="'+date+'" role="progressbar" aria-valuemin="0" aria-valuemax="100" '+
      'aria-label="'+dayName(date)+' · '+stamp(date)+' · Study progress · 학습 진도"' : 'aria-hidden="true"';
    return '<span class="wk-charge" '+attrs+'><span class="wk-cell"></span><span class="wk-percent"></span></span>';
  }
  function percent(codes) {
    if (!codes.length) return null;
    // Use Menu weights. Reserve 100% for a complete set, even in a large pack.
    const points=codes.reduce((n,code)=>n+Math.round(100*(ST[StudyGrades.get(code)]?.w || 0)),0);
    if (points===0 || points===100*codes.length) return points ? 100 : 0;
    return Math.min(99,Math.max(1,Math.round(points/codes.length)));
  }
  function paintCharge(meter,value) {
    if (!meter) return;
    meter.style.setProperty('--wk-fill',(value || 0)+'%');
    meter.querySelector('.wk-percent').textContent=value===null ? '—' : value+'%';
    if (meter.hasAttribute('data-pack-progress')) {
      meter.hidden=value===null;
      if (value!==null) meter.setAttribute('aria-valuenow',value);
    }
  }
  // Keep marks outside the static markup cache so a sync or a grade in
  // another view can refresh the same controls without interrupting a hold.
  let gradeLists=[];
  function gradeChanged(code) {
    const page=document.getElementById('pagePacks');
    if (!page || !gradeLists.length) return;
    const selector=code ? '[data-pack-grade="'+CSS.escape(code)+'"]' : '[data-pack-grade]';
    page.querySelectorAll(selector).forEach(paintGrade);
    page.querySelectorAll('[data-jump]').forEach(tile=>{
      const codes=gradeLists[tile.dataset.weekday];
      if (code && !codes.includes(code)) return;
      const value=percent(codes);
      if (!tile.dataset.dayLabel) tile.dataset.dayLabel=tile.getAttribute('aria-label');
      tile.setAttribute('aria-label',tile.dataset.dayLabel+(value===null?'':', '+value+'% progress'));
      paintCharge(tile.querySelector('.wk-charge'),value);
      paintCharge(page.querySelector('[data-pack-progress="'+tile.dataset.jump+'"]'),value);
    });
  }
  function lessonGroups(items,date,adding=false) {
    return sectionsOf(items).map(({section,items}) =>
      '<section class="wk-group"'+sourceStyle(section)+' aria-label="'+esc(sectionLabel(section))+'">'+
      sourceBand(section, adding ? null : date)+items.map(item=>lessonRow(item,date,adding)).join('')+'</section>').join('');
  }
  function subjects(codes) {
    return Array.from(new Set(codes.map(c=>v7Item(c).sec)), id=>SECBYID[id]).filter(Boolean);
  }
  function calendarIcons(sections) {
    // Keep all seven columns aligned. A tap always shows the complete list.
    const limit=sections.length>3 ? 2 : 3;
    return '<span class="wk-stack" aria-hidden="true">'+sections.slice(0,limit).map(section =>
      '<span class="wk-mini"'+sourceStyle(section)+'>'+portrait(section)+'</span>').join('')+
      (sections.length>limit?'<span class="wk-rest">+'+(sections.length-limit)+'</span>':'')+'</span>';
  }
  function sectionLabel(section) {
    return [StudyMenu.title(section.title), StudyMenu.korean(section)].filter(Boolean).join(' · ');
  }
  function totals(codes) {
    const n = count(codes);
    return pair(packCount(codes.length)+' · '+wordCount(n), ko.packCount(codes.length)+' · '+ko.wordCount(n));
  }
  function dateLabel(date) {
    const today = date === todayISO();
    return pair(stamp(date)+(today ? ' · Today' : ''), ko.stamp(date)+(today ? ' · 오늘' : ''));
  }
  function weekNav(dates) {
    const today = todayISO();
    const firstYear = dates[0].slice(0,4), endYear = dates[6].slice(0,4);
    const label = stamp(dates[0])+(firstYear === endYear ? '' : ' '+firstYear)+' – '+stamp(dates[6])+' '+endYear;
    const koLabel = firstYear+'년 '+ko.stamp(dates[0])+' – '+
      (firstYear === endYear ? '' : endYear+'년 ')+ko.stamp(dates[6]);
    const offset = dates.includes(today) ? pair('This week','이번 주') :
      dates[0] === shift(habWeek(today)[0],7) ? pair('Next week','다음 주') : pair('Back to this week','이번 주로');
    return '<div class="wk-nav"><button type="button" data-week-offset="-7" aria-label="Previous week">'+icon('left')+'</button>'+
      '<button type="button" data-week-offset="0" aria-label="Go to this week"><small>'+offset+'</small><b>'+pair(label,koLabel)+'</b></button>'+
      '<button type="button" data-week-offset="7" aria-label="Next week">'+icon('right')+'</button></div>';
  }
  function bindNav(root, dates, redraw) {
    root.querySelectorAll('[data-week-offset]').forEach(b => b.onclick = () => {
      const move = Number(b.dataset.weekOffset);
      redraw(habWeek(move ? shift(dates[0], move) : todayISO()));
    });
  }
  function afterChange() {
    const y = scrollY;
    renderAll();
    if (scrollY !== y) window.scrollTo(0,y);
  }
  let current = null;
  function modal(id, titleHTML, captionHTML, opener, onDismiss) {
    if (current) current.finish();
    const dlg = document.createElement('dialog');
    dlg.id = id; dlg.lang = 'en'; dlg.className = 'wk-dialog';
    dlg.setAttribute('aria-labelledby',id+'-title');
    dlg.innerHTML = '<header><div><h2 tabindex="-1" id="'+id+'-title">'+titleHTML+'</h2><p>'+captionHTML+'</p></div>'+
      '<button type="button" data-week-close aria-label="Close">'+icon('close')+'</button></header>'+
      '<div class="wk-fixed"></div><div class="wk-body"></div><footer><span role="status"></span>'+
      '<button type="button" class="wk-btn wk-primary" data-week-done>'+pair('Done','완료')+'</button></footer>';
    const d = {dlg, fixed:dlg.querySelector('.wk-fixed'), body:dlg.querySelector('.wk-body'),
      status:dlg.querySelector('[role=status]'), dirty:false};
    function finish() {
      if (current !== d) return;
      current = null;
      d.cleanup?.();
      if (dlg.open && dlg.close) dlg.close();
      dlg.remove();
      document.documentElement.classList.remove('wk-open');
      if (d.dirty) afterChange();
      const button = opener?.isConnected ? opener : d.restore?.();
      button?.focus({preventScroll:true});
    }
    function dismiss() {
      if (current !== d) return;
      finish();
      onDismiss?.();
    }
    current = d; d.finish = finish;
    dlg.querySelectorAll('[data-week-close],[data-week-done]').forEach(b => b.onclick = dismiss);
    dlg.oncancel = e => {e.preventDefault();dismiss();};
    document.body.append(dlg);
    document.documentElement.classList.add('wk-open');
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open','');
    dlg.querySelector('h2').focus({preventScroll:true});
    return d;
  }
  window.addEventListener('hashchange', () => current?.finish());
  function summary(codes, focusCode) {
    return sectionsOf(codes.map(v7Item)).map(({section,items}) =>
      '<span class="wk-outline"'+sourceStyle(section)+'>'+
        '<span class="wk-mini-heading">'+portrait(section)+sectionName(section)+'</span>'+
        items.map(it=>'<span class="wk-short-lesson'+(focusCode===it.code?' wk-current':'')+'">'+
          '<b class="wk-code">'+esc(it.code)+'</b><span>'+esc(it.title)+'</span></span>').join('')+
      '</span>').join('');
  }
  function dayTile(date, codes, active, key, focusCode) {
    return '<button type="button" class="wk-tile" '+key+'="'+date+'" aria-pressed="'+active+'">'+
      '<span class="wk-tile-head"><span><strong>'+pair(dayName(date),ko.dayName(date))+'</strong><small>'+dateLabel(date)+'</small></span>'+
      mark(active)+'</span><small>'+(codes.length ? totals(codes) : pair('No lessons','수업 없음'))+'</small>'+
      (codes.length ? '<span class="wk-chips">'+summary(codes,focusCode)+'</span>' : '')+'</button>';
  }
  const dotsFor = codes => subjects(codes).slice(0,3).map(s=>'<i style="background:'+ink(s.id)+'"></i>').join('');
  const months = ['January','February','March','April','May','June','July','August',
    'September','October','November','December'];
  const moveStamp=(date, showYear)=>'<strong>'+dayName(date)+'</strong><span>'+
    stamp(date)+(showYear?' '+date.slice(0,4):'')+'</span><span class="wk-ko" lang="ko">'+ko.dayName(date)+'</span>';
  function lessonCaption(item,showWords) {
    const section=lessonSection(item);
    const subtitle=showWords ? '<span class="wk-r-sub">'+words(item.code)+'</span>' : '';
    const badge=showWords ? '' : '<span class="wk-weekday" data-selected-weekday></span>';
    return '<span class="wk-picked"'+sourceStyle(section)+'>'+portrait(section)+
      '<span><span class="wk-picked-source">'+sectionName(section)+'</span><b>'+esc(item.title)+'</b>'+subtitle+
      '</span>'+badge+'</span>';
  }
  // The Menu action covers the current and future plan. Opening Move from
  // one lesson in Packs always targets just that occurrence.
  function removal(d, code, from, onRemoved) {
    const footer=d.dlg.querySelector('footer');
    const remove=document.createElement('button');
    remove.type='button';
    remove.dataset.removePacks='';
    remove.innerHTML=icon('minus')+pair('Remove from Packs','팩에서 삭제');
    footer.insertBefore(remove,footer.querySelector('[data-week-done]'));
    const upcoming=()=>W.lessonDates(code).filter(day=>day>=todayISO());
    const scope=()=>from ? (selected(code,from) ? [from] : []) : upcoming();
    const refresh=()=>{ remove.hidden=!scope().length; };
    refresh();
    remove.onclick=()=>{
      const dates=scope();
      if (!dates.length) { refresh(); return; }
      const question=dates.length===1 ?
        pair('Remove from '+dayName(dates[0])+', '+stamp(dates[0])+' only?',
          ko.stamp(dates[0])+' '+ko.dayName(dates[0])+' 일정에서만 삭제할까요?') :
        pair('Remove all '+dates.length+' dates from today onward?',
          '오늘부터 예정된 일정 '+dates.length+'개를 모두 삭제할까요?');
      const ask=document.createElement('div');
      ask.className='wk-r-confirm wk-remove-confirm';
      ask.innerHTML='<b>'+question+'</b><div>'+
        '<button type="button" data-cancel-packs>'+pair('Cancel','취소')+'</button>'+
        '<button type="button" data-confirm-packs>'+pair('Remove','삭제')+'</button></div>';
      footer.append(ask);
      footer.classList.add('wk-confirming');
      d.body.inert=true;
      const cancel=ask.querySelector('[data-cancel-packs]');
      const previous=d.dlg.oncancel;
      function reset() {
        d.dlg.oncancel=previous;
        d.body.inert=false;
        footer.classList.remove('wk-confirming');
        ask.remove();
        refresh();
        remove.focus({preventScroll:true});
      }
      d.dlg.oncancel=e=>{e.preventDefault();reset();};
      cancel.onclick=reset;
      cancel.focus({preventScroll:true});
      ask.querySelector('[data-confirm-packs]').onclick=()=>{
        // A cloud update or midnight can change the removal scope while
        // the confirmation is open. Never include an unconfirmed date.
        if (scope().join()!==dates.join() || !W.removeDates(code, dates)) {
          reset();
          d.status.innerHTML=pair('Plan changed. Reopen the lesson.','일정이 변경되었습니다. 수업을 다시 여세요.');
          return;
        }
        reset();
        onRemoved();
      };
    };
    return refresh;
  }
  // Keep the action for changing an existing date separate from adding another one.
  function rocketDateRow(date, active, removing) {
    const year=date.slice(0,4), label=stamp(date)+' '+year;
    const koDate=year+'년 '+ko.stamp(date);
    const day=dayName(date), name=day+', '+label;
    const hint=date===todayISO() ? '<small class="wk-r-today">Today · <span lang="ko">오늘</span></small>' :
      '<small>'+year+'</small>';
    if (removing) {
      return '<div class="wk-r-confirm">'+
        '<b>'+pair('Remove '+name+' from Packs?',koDate+' '+ko.dayName(date)+' 일정을 삭제할까요?')+'</b>'+
        '<div><button type="button" data-cancel-remove>'+pair('Cancel','취소')+'</button>'+
        '<button type="button" data-confirm-remove="'+date+'">'+pair('Remove date','날짜 삭제')+'</button></div></div>';
    }
    return '<div class="wk-r-date'+(active?' wk-r-saved':'')+'">'+
      '<button type="button" data-change-date="'+date+'" aria-label="Change date · '+name+'">'+
        '<span class="wk-r-leaf" aria-hidden="true"><b>'+stamp(date).split(' ')[1]+'</b><strong>'+Number(date.slice(-2))+'</strong></span>'+
        '<span class="wk-r-label">'+pair(day,ko.dayName(date))+hint+'</span>'+
        '<span class="wk-r-change">'+pair('Change date','날짜 변경')+'</span></button>'+
      '<button type="button" data-remove-date="'+date+'" aria-label="Remove from Packs · '+name+'" title="Remove date · 날짜 삭제">'+
        icon('minus')+'</button></div>';
  }
  function openRocket(code,opener,focusDate='',message='') {
    const item=v7Item(code);
    if (!item) return;
    const d=modal('week-rocket',pair('Packs','팩')+' · '+esc(code),lessonCaption(item,true),opener);
    paintImages(d.dlg.querySelector('header'));
    d.restore=()=>document.querySelector('.screen.on [data-rocket="'+CSS.escape(code)+'"]');
    let removing='', historyOpen=false;
    const refreshRemoval=removal(d,code,null,()=>{
      removing='';
      afterChange();
      draw(pair('Removed from Packs','팩에서 삭제했습니다'));
    });
    function draw(text='', highlight='') {
      const dates=W.lessonDates(code), today=todayISO();
      const upcoming=dates.filter(day=>day>=today);
      const past=dates.filter(day=>day<today).reverse();
      // Make yesterday's date directly movable when there is no next lesson.
      const pastOnly=!upcoming.length && past.length>0;
      if (pastOnly) upcoming.push(past.shift());
      if (past.includes(highlight)) historyOpen=true;
      const row=day=>rocketDateRow(day,day===highlight,day===removing);
      const top=d.body.scrollTop;
      d.body.innerHTML='<div class="wk-r-heading">'+(pastOnly ? pair('Previous date','지난 일정') :
        pair('Dates in Packs','팩 일정'))+'</div>'+
        (dates.length ? upcoming.map(row).join('') :
          '<p class="wk-r-empty">'+pair('No date yet','아직 날짜가 없어요')+'</p>')+
        '<div class="wk-r-actions"><button type="button" data-add-date>'+icon('plus')+
          (dates.length?pair('Add date','날짜 추가'):pair('Choose date','날짜 선택'))+'</button>'+
          '<button type="button" data-multi-day>'+icon('calendar')+pair('Multiple dates','여러 날짜')+'</button></div>'+
        (past.length?'<details class="wk-r-past"'+(historyOpen?' open':'')+'><summary>'+
          pair('Past dates','지난 날짜')+' · '+past.length+'</summary>'+past.map(row).join('')+'</details>':'');
      const historyList=d.body.querySelector('details');
      if (historyList) historyList.ontoggle=()=>{if(historyList.isConnected)historyOpen=historyList.open;};
      refreshRemoval();
      d.status.innerHTML=text || (dates.some(day=>day>=today) ?
        pair('Today and future dates only','오늘부터 예정된 일정만') :
        pair('Choose a date to plan this lesson.','이 수업을 공부할 날짜를 선택하세요.'));
      d.body.scrollTop=top;
      if (highlight) {
        const button=d.body.querySelector('[data-change-date="'+highlight+'"]');
        button?.focus({preventScroll:true});
        button?.scrollIntoView({block:'nearest'});
      }
    }
    d.body.onclick=e=>{
      const b=e.target.closest('button');
      if (!b) return;
      const {changeDate,removeDate,confirmRemove}=b.dataset;
      if (removeDate) {
        removing=removeDate;
        draw();
        const cancel=d.body.querySelector('[data-cancel-remove]');
        cancel?.focus({preventScroll:true});
        cancel?.parentElement.scrollIntoView({block:'nearest'});
      } else if (b.hasAttribute('data-cancel-remove')) {
        const day=removing;
        removing=''; draw();
        d.body.querySelector('[data-remove-date="'+day+'"]')?.focus({preventScroll:true});
      } else if (confirmRemove && removing===confirmRemove) {
        removing='';
        assign(code,confirmRemove,false);
        afterChange();
        draw(pair('Removed '+dayName(confirmRemove)+', '+stamp(confirmRemove),ko.stamp(confirmRemove)+' '+ko.dayName(confirmRemove)+' 일정을 삭제했습니다'));
      } else if (b.hasAttribute('data-multi-day')) {
        d.finish();
        pick(code,opener,()=>openRocket(code,opener));
      } else if (changeDate || b.hasAttribute('data-add-date')) {
        if (changeDate && !selected(code,changeDate)) { draw(); return; }
        d.finish();
        moveCalendar(code,changeDate || '',opener,(to='',removed=false)=>{
          const info=removed ? pair('Removed from Packs','팩에서 삭제했습니다') :
            to ? pair((changeDate?'Moved to ':'Added ')+dayName(to)+', '+stamp(to),
              ko.stamp(to)+' '+ko.dayName(to)+(changeDate?'로 옮겼습니다':'에 추가했습니다')) : '';
          openRocket(code,opener,to || (removed?'':changeDate),info);
        });
      }
    };
    draw(message,focusDate);
  }
  function moveCalendar(code, from, opener, back) {
    const item=v7Item(code);
    const adding=!from;
    if (!item || (!adding && !selected(code,from))) return;
    const title=adding ? pair('Add date','날짜 추가') : pair('Move lesson','수업 이동');
    const d=modal('week-move',title+' · '+esc(code),lessonCaption(item,false),opener,back);
    if (!adding) {
      d.dlg.classList.add('wk-can-remove');
      d.restore=()=>document.querySelector('[data-catalog="'+from+'"]') ||
        document.querySelector('[data-jump="'+from+'"]');
      removal(d,code,from,()=>{
        d.dirty=true;
        d.finish();
        if (back) back('',true);
      });
    }
    paintImages(d.dlg.querySelector('header'));
    const confirm=d.dlg.querySelector('[data-week-done]');
    const start=from || todayISO();
    let month=start.slice(0,7)+'-01', target='', merge=false;
    const calendar = document.createElement('div');
    calendar.className='wk-month';
    if (!adding) d.body.innerHTML='<div class="wk-trip"><span class="wk-from"></span>'+
      icon('next')+'<span class="wk-to"></span></div>';
    d.body.append(calendar);
    d.body.insertAdjacentHTML('beforeend','<div class="wk-move-options">'+
      '<span>'+icon('tick')+pair('Scheduled','예정됨')+'</span>'+
      '<button type="button" data-manage-days>'+pair('Manage days','요일 관리')+icon('right')+'</button></div>');
    d.dlg.querySelector('[data-manage-days]').onclick=()=>{
      d.finish();
      pick(code,opener,back);
    };
    function update() {
      const date=target || from;
      d.dlg.querySelector('[data-selected-weekday]').innerHTML=date ? pair(dayName(date),ko.dayName(date)) :
        pair('Pick a date','날짜 선택');
      if (!adding) {
        const acrossYears=month.slice(0,4)!==from.slice(0,4);
        d.body.querySelector('.wk-from').innerHTML=moveStamp(from,acrossYears);
        const to=d.body.querySelector('.wk-to');
        to.classList.toggle('chosen',!!target);
        to.innerHTML=target ? moveStamp(target,acrossYears) : pair('Pick a date','날짜 선택');
      }
      merge=!!target && selected(code,target);
      const stale=!adding && !selected(code,from);
      confirm.disabled=!target || stale || (adding && merge);
      confirm.innerHTML=adding ? pair('Add','추가') : merge ? pair('Merge','합치기') : pair('Move','이동');
      if (stale) {
        d.status.innerHTML=pair('This plan has changed. Reopen the day.','일정이 변경되었습니다. 날짜를 다시 여세요.');
      } else if (!target) {
        d.status.innerHTML=adding ? pair('Choose a date','날짜를 선택하세요') : pair('Choose a new date','옮길 날짜를 선택하세요');
      } else if (adding && merge) {
        d.status.innerHTML=pair('Already on '+dayName(target)+', '+stamp(target),ko.stamp(target)+' '+ko.dayName(target)+'에 이미 있어요');
      } else if (merge) {
        d.status.innerHTML=pair('Already on '+stamp(target)+'. Remove from '+stamp(from)+'?',
          ko.stamp(target)+'에 있어요. '+ko.stamp(from)+'에서 뺄까요?');
      } else {
        const next=codesOn(target).concat(code);
        const n=count(next);
        d.status.innerHTML=adding ? pair(dayName(target)+', '+stamp(target)+' · '+wordCount(n),
          ko.stamp(target)+' '+ko.dayName(target)+' · '+ko.wordCount(n)) :
          pair(packCount(next.length)+' · '+wordCount(n),ko.packCount(next.length)+' · '+ko.wordCount(n));
      }
    }
    function drawMonth(focus) {
      const first=habDate(month);
      const y=first.getFullYear(), m=first.getMonth();
      const days=new Date(y,m+1,0,12).getDate();
      const today=todayISO();
      const label=pair(months[m]+' '+y, y+'년 '+(m+1)+'월');
      let cells='';
      for (let i=0;i<days;i++) {
        const date=shift(month,i);
        const assigned=selected(code,date);
        const codes=codesOn(date);
        const dots=dotsFor(codes);
        const dayTitle=dayName(date)+', '+stamp(date)+' '+y+
          (date===from?', current date':assigned?', already scheduled':'')+', '+packCount(codes.length);
        cells+='<button type="button" data-move-date="'+date+'" aria-label="'+dayTitle+'"'+
          (i===0?' style="grid-column-start:'+(weekday(month)+1)+'"':'')+
          (date===today?' aria-current="date"':'')+(date===from?' disabled':'')+
          ' aria-pressed="'+(date===target)+'">'+(assigned && date!==from ? icon('tick'):'')+
          '<b>'+(i+1)+'</b><span class="wk-dots">'+dots+'</span></button>';
      }
      calendar.innerHTML='<div class="wk-month-nav">'+
        '<button type="button" data-month-offset="-1" aria-label="Previous month">'+icon('left')+'</button>'+
        '<strong aria-live="polite">'+label+'</strong>'+
        '<button type="button" data-month-offset="1" aria-label="Next month">'+icon('right')+'</button></div>'+
        '<div class="wk-grid">'+short.map((s,i)=>'<small>'+pair(s,ko.short[i])+'</small>').join('')+cells+'</div>';
      if (focus) calendar.querySelector(focus)?.focus({preventScroll:true});
      update();
    }
    calendar.onclick=e=>{
      const nav=e.target.closest('[data-month-offset]');
      if (nav) {
        const date=habDate(month);
        date.setMonth(date.getMonth()+Number(nav.dataset.monthOffset));
        if (date.getFullYear()<1000 || date.getFullYear()>9999) return;
        month=habISO(date); target='';
        drawMonth('[data-month-offset="'+nav.dataset.monthOffset+'"]');
        return;
      }
      const b=e.target.closest('[data-move-date]');
      if (!b || b.disabled) return;
      calendar.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed','false');
      b.setAttribute('aria-pressed','true');
      target=b.dataset.moveDate;
      update();
    };
    confirm.onclick=()=>{
      // Do not silently combine dates if a sync changed the destination while the dialog was open.
      if (!target || merge!==selected(code,target)) { drawMonth(); return; }
      if (adding) {
        if (merge) return;
        assign(code,target,true);
      } else if (!W.moveLesson(code,from,target)) {
        drawMonth();
        return;
      }
      d.dirty=!!back;
      d.finish();
      if (back) back(target); else openDay(target,code);
    };
    drawMonth();
  }
  function pick(code, opener, back) {
    const item = v7Item(code);
    if (!item) return;
    const section=lessonSection(item);
    const d = modal('week-picker',pair('Packs','팩')+' · '+esc(code),
      '<span class="wk-picked"'+sourceStyle(section)+'>'+portrait(section)+
      '<span><span class="wk-picked-source">'+sectionName(section)+'</span><b>'+esc(item.title)+'</b> · '+words(code)+'</span></span>',opener,back);
    paintImages(d.dlg.querySelector('header'));
    const day=opener?.closest('[data-week-day]')?.dataset.weekDay;
    d.restore = () => day
      ? document.querySelector('[data-week-day="'+day+'"] [data-edit-code="'+CSS.escape(code)+'"]') ||
        document.querySelector('[data-catalog="'+day+'"],[data-jump="'+day+'"]')
      : document.querySelector('.screen.on [data-rocket="'+CSS.escape(code)+'"]');
    function draw(dates, focus) {
      const top = focus ? d.body.scrollTop : 0;
      const previousTop = focus && d.body.querySelector(focus)?.getBoundingClientRect().top;
      d.fixed.innerHTML = weekNav(dates);
      bindNav(d.fixed,dates, next => { d.dirty = true; draw(week(next[0])); });
      d.body.innerHTML = '<div class="wk-tiles">'+dates.map(date =>
        dayTile(date,codesOn(date),selected(code,date),'data-assign-date',code)).join('')+'</div>';
      paintImages(d.body);
      const chosen = dates.filter(date => selected(code,date));
      const summary = names => chosen.map(date => names[weekday(date)]).join(' · ');
      d.status.innerHTML = chosen.length ? pair(summary(short),summary(ko.short)) : pair('Choose one or more days','하루 이상 선택하세요');
      d.body.querySelectorAll('[data-assign-date]').forEach(b => b.onclick = () => {
        const date = b.dataset.assignDate;
        assign(code,date,!selected(code,date)); d.dirty = true;
        draw(dates,'[data-assign-date="'+date+'"]');
      });
      d.body.scrollTop = top;
      if (focus) {
        const target=d.body.querySelector(focus);
        if (target && Number.isFinite(previousTop)) d.body.scrollTop+=target.getBoundingClientRect().top-previousTop;
        target?.focus({preventScroll:true});
      }
    }
    draw(week());
  }
  function catalog(date, opener) {
    const d = modal('week-catalog',pair(dayName(date)+' · '+stamp(date), ko.stamp(date)+' '+ko.dayName(date)),
      pair('Add lessons to this pack.','이 팩에 수업을 추가하세요.'),opener);
    d.fixed.innerHTML = '<input type="search" aria-label="Find a lesson" placeholder="Title, word or code · 제목, 단어, 코드" autocomplete="off">'+
      '<select aria-label="Section"><option value="">All sections · 모든 섹션</option>'+SECTIONS.filter(s=>StudyShelf.items(s).length).map(s =>
        '<option value="'+esc(s.id)+'">'+esc(sectionLabel(s))+'</option>').join('')+'</select>';
    const input = d.fixed.querySelector('input'), select = d.fixed.querySelector('select');
    const update = () => {d.status.innerHTML = totals(codesOn(date));};
    function draw() {
      const q = input.value.toLowerCase().trim();
      const items = StudyShelf.catalogue().filter(it => (!select.value || it.sec === select.value) &&
        (!q || [it.code,it.title,it.desc,it.secTitle,sectionLabel(lessonSection(it))].join(' ').toLowerCase().includes(q)));
      d.body.innerHTML = lessonGroups(items,date,true) ||
        '<p class="wk-info">'+pair('No matches. Try another title.','검색 결과가 없습니다. 다른 제목으로 검색하세요.')+'</p>';
      paintImages(d.body);
      d.body.scrollTop = 0;
      update();
    }
    d.body.onclick = e => {
      const b = e.target.closest('[data-add-code]');
      if (!b) return;
      const code = b.dataset.addCode, on = !selected(code,date);
      assign(code,date,on); d.dirty = true;
      b.setAttribute('aria-pressed',String(on)); b.querySelector('.wk-mark').outerHTML = mark(on);
      update();
    };
    select.onchange = input.oninput = draw;
    draw();
  }
  const exported = new Map();
  // The export's day name stays in the language of the story prompt.
  const exportDays = ['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье'];
  const downloadStarted = pair('Download started.','다운로드가 시작되었습니다.');
  function exportStatus(date, html) {
    const node = document.querySelector('[data-export-status="'+date+'"]');
    if (node) node.innerHTML = html;
  }
  async function exportDay(date) {
    const codes = codesOn(date);
    if (!codes.length) return;
    exportStatus(date,pair('Preparing file…','파일을 준비하는 중…'));
    try {
      await StudyDayExport.download(codes,exportDays[weekday(date)],date);
      exported.set(date,codes.join('|'));
      exportStatus(date,downloadStarted);
    } catch (_) {
      exportStatus(date,pair('Export failed. Please try again.','내보내기에 실패했습니다. 다시 시도하세요.'));
    }
  }
  // Keep the existing #/packs tab and one browser history entry for a day.
  // Switching dates or moving a lesson replaces that entry.
  const currentDay=()=>location.hash==='#/packs' && history.state?.packDay;
  function openDay(date,movedCode) {
    if (!movedCode && currentDay()===date) return;
    const state={packDay:date};
    if (currentDay()) history.replaceState(state,'');
    else history.pushState(state,'');
    week(date);
    if (movedCode) renderAll(); else renderPacks();
    window.scrollTo(0,0);
    const page=document.getElementById('pagePacks');
    const moved=movedCode && page.querySelector('[data-edit-code="'+CSS.escape(movedCode)+'"]');
    if (moved) {
      moved.classList.add('wk-moved');
      const badge=moved.querySelector('.wk-move-tag');
      const original=badge.innerHTML;
      badge.innerHTML=icon('tick')+pair('Moved','이동 완료');
      moved.focus({preventScroll:true});
      // Only scroll as far as needed. Keep the day and date in view for short lists.
      const bottom=document.getElementById('tabs').getBoundingClientRect().top-12;
      const overflow=moved.getBoundingClientRect().bottom-bottom;
      if (overflow>0) window.scrollBy(0,overflow);
      setTimeout(()=>{
        moved.classList.remove('wk-moved');
        badge.innerHTML=original;
      },3000);
    } else page.querySelector('.wk-day h2')?.focus({preventScroll:true});
  }
  function backToWeek() {
    if (currentDay()) history.back();
  }
  window.addEventListener('popstate',()=>{
    // The app router owns the scroll position when changing tabs.
    if (location.hash!=='#/packs' || !document.querySelector('#scr-packs.on')) return;
    current?.finish();
    renderPacks();
    if (scrollY) window.scrollTo(0,0);
  });
  for (const id of ['back','tabPacks']) {
    document.getElementById(id)?.addEventListener('click',e=>{
      if (!currentDay()) return;
      e.preventDefault(); e.stopImmediatePropagation();
      backToWeek();
    },true);
  }
  function dayView(date, dates, lists) {
    return '<div class="wk-single"><div class="wk-tools">'+
      '<button type="button" data-back-week>'+icon('left')+pair('Week','주간 보기')+'</button>'+
      '<button type="button" data-today>'+pair('Today','오늘')+'</button>'+
      '<button type="button" data-day-step="-1" aria-label="Previous day">'+icon('left')+'</button>'+
      '<button type="button" data-day-step="1" aria-label="Next day">'+icon('right')+'</button></div>'+
      '<div class="wk-strip">'+dates.map((day,i)=>
        '<button type="button" data-jump="'+day+'" data-weekday="'+i+'" aria-pressed="'+(day===date)+'" aria-label="'+dayName(day)+', '+stamp(day)+', '+packCount(lists[i].length)+'">'+
          pair(short[i],ko.short[i])+'<b>'+Number(day.slice(-2))+'</b>'+
          '<span class="wk-dots">'+dotsFor(lists[i])+'</span>'+battery()+'</button>'
      ).join('')+'</div>'+dayBlock(date, lists[weekday(date)], true)+'</div>';
  }
  function dayBlock(date, codes, detail=false) {
    const today=date===todayISO(), year=date.slice(0,4);
    const title=detail ?
      '<div><small>'+pair(stamp(date)+' '+year+(today?' · Today':''),year+'년 '+ko.stamp(date)+(today?' · 오늘':''))+'</small>'+
      '<h2 tabindex="-1">'+pair(dayName(date),ko.dayName(date))+'</h2>' :
      '<button type="button" data-open-day="'+date+'"><small>'+dateLabel(date)+'</small>'+
      '<strong>'+pair(dayName(date),ko.dayName(date))+icon('right')+'</strong>';
    const add='type="button" data-catalog="'+date+'" aria-label="Add lessons for '+stamp(date)+'"';
    return '<section class="wk-day'+(today?' wk-today':'')+'" data-week-day="'+date+'" data-weekday="'+weekday(date)+'">'+
      '<header>'+title+'<small>'+totals(codes)+'</small>'+(detail?'</div>':'</button>')+battery(date)+'</header>'+
      checkingButton(count(codes),date)+
      (!codes.length ? '<div class="wk-free">'+art+'<h2>'+pair('No lessons yet','아직 수업이 없어요')+'</h2>'+
        '<button class="wk-btn wk-primary" '+add+'>'+icon('plus')+pair('Add lessons','수업 추가')+'</button></div>' :
        '<div class="wk-lessons">'+lessonGroups(codes.map(v7Item),date)+'</div>'+
        (detail?'<button class="wk-btn wk-catalog-link" '+add+'>'+pair('Add lessons','수업 추가')+'</button>':'')+
        '<button type="button" class="wk-btn wk-hold wk-export" data-week-export="'+date+
        '" aria-label="export for em · '+stamp(date)+' · Hold for 3 seconds">'+icon('save')+
        '<b>'+pair('export for em','em용으로 내보내기')+'</b>'+pair('Hold 3s','3초 누르기')+'</button>'+
        '<p role="status" data-export-status="'+date+'">'+(exported.get(date)===codes.join('|') ? downloadStarted : '')+'</p>')+'</section>';
  }
  function weekView(dates, lists) {
    const amount = lists.map(count);
    const filled = lists.filter(list => list.length).length;
    const sections=lists.map(subjects);
    const rows=Math.min(3,Math.max(1,...sections.map(s=>s.length)));
    const total = amount.reduce((a,b)=>a+b,0);
    const stats = pair(filled+' of 7 days · '+wordCount(total), '7일 중 '+filled+'일 · '+ko.wordCount(total));
    return '<header class="wk-hero"><div><h1>'+pair('Packs','팩')+'</h1><p>'+stats+
      '</p></div>'+art+'</header><section class="wk-calendar">'+weekNav(dates)+'<div class="wk-bars" style="--wk-rows:'+rows+'">'+dates.map((date,i) =>
        '<button type="button" data-jump="'+date+'" data-weekday="'+i+'" aria-label="'+dayName(date)+', '+stamp(date)+', '+
        (lists[i].length ? packCount(lists[i].length)+', '+wordCount(amount[i])+', '+esc(sections[i].map(sectionLabel).join(', ')) : 'Add lessons')+'"'+
        (date===todayISO()?' aria-current="date"':'')+'><small>'+pair(short[i],ko.short[i])+'</small><strong>'+Number(date.slice(-2))+'</strong>'+
        calendarIcons(sections[i])+
        '<b>'+(lists[i].length ? amount[i] || 'Aa' : icon('plus'))+'</b>'+battery()+'</button>').join('')+'</div>'+
      '<p class="wk-info">'+pair('Words and progress · Tap a date to open it','단어 수와 학습 진도 · 날짜를 눌러 열기')+'</p></section>'+
      (filled ? dates.map((date,i) => lists[i].length ? dayBlock(date,lists[i]) : '').join('') :
        '<section class="wk-empty"><h2>'+pair('Create your first pack','첫 팩 만들기')+'</h2><p>'+
        pair('Choose a date above, or tap 🚀 beside a lesson in Menu to add it to several days.',
          '위에서 날짜를 고르거나 메뉴에서 수업 옆의 🚀를 눌러 여러 날에 추가하세요.')+'</p>'+
        '<button type="button" class="wk-btn wk-primary" data-menu>'+pair('Open Menu','메뉴 열기')+icon('right')+'</button></section>');
  }
  function renderPacks() {
    const page = document.getElementById('pagePacks');
    if (!page) return;
    page.lang = 'en';
    const day=currentDay(), dates=week(day), lists=dates.map(codesOn);
    const nextHTML=day ? dayView(day,dates,lists) : weekView(dates,lists);
    // A sync acknowledgment must not interrupt an export hold or move keyboard focus.
    if (page._weekMarkup !== nextHTML) {
      page.innerHTML = nextHTML; page._weekMarkup = nextHTML;
      paintImages(page);
      bindNav(page, dates, next => {week(next[0]);renderPacks();window.scrollTo(0,0);});
      page.querySelectorAll('[data-jump],[data-open-day]').forEach(b => b.onclick = () => openDay(b.dataset.jump || b.dataset.openDay));
      if (day) {
        page.querySelector('[data-back-week]').onclick = backToWeek;
        page.querySelector('[data-today]').onclick = () => openDay(todayISO());
        page.querySelectorAll('[data-day-step]').forEach(b => b.onclick = () => openDay(shift(day, Number(b.dataset.dayStep))));
      }
      page.querySelectorAll('[data-edit-code]').forEach(b => b.onclick = () =>
        moveCalendar(b.dataset.editCode,b.closest('[data-week-day]').dataset.weekDay,b));
      page.querySelectorAll('[data-pack-grade]').forEach(bindGrades);
      page.querySelectorAll('[data-pack-checking]:enabled').forEach(b => {
        const date = b.dataset.packChecking;
        SudakGlass.bindHold(b,3000,() => StudyChecking.open(codesOn(date),date,b));
      });
      page.querySelectorAll('[data-catalog]').forEach(b => b.onclick = () => catalog(b.dataset.catalog,b));
      page.querySelectorAll('[data-week-export]').forEach(b => SudakGlass.bindHold(b,3000,() => exportDay(b.dataset.weekExport)));
      const menu = page.querySelector('[data-menu]');
      if (menu) menu.onclick = () => go('#/');
    }
    gradeLists=lists.map(codes=>codes.filter(code=>studyCanGrade(v7Item(code))));
    gradeChanged();
    if (W.focusDate) {
      const date = W.focusDate; W.focusDate = '';
      requestAnimationFrame(() => {
        if (location.hash !== '#/packs') return;
        const block = page.querySelector('[data-week-day="'+date+'"]');
        if (block) block.scrollIntoView({block:'start'});
        else page.querySelector('[data-jump="'+date+'"]')?.focus({preventScroll:true});
      });
    }
  }

  function moreDays(opener) {
    const d = modal('week-extra',pair('Other days','다른 요일'),
      pair('Add packs for today only.', '오늘만 다른 요일의 팩을 추가하세요.'),opener);
    d.restore = () => document.querySelector('[data-more-days]');
    function draw(dates) {
      const y = d.body.scrollTop;
      d.fixed.innerHTML = weekNav(dates);
      bindNav(d.fixed,dates,next => {d.body.scrollTop=0;draw(next);});
      const available = dates.filter(date => date !== todayISO() && codesOn(date).length);
      d.body.innerHTML = '<div class="wk-tiles">'+available.map(date => dayTile(date,codesOn(date),extras.has(date),'data-extra-date')).join('')+
        '</div>'+(available.length ? '' : '<p class="wk-info">'+
          pair('No other packs this week. Switch weeks or add lessons in Packs.',
            '이번 주에는 다른 팩이 없습니다. 다른 주를 선택하거나 팩에서 수업을 추가하세요.')+'</p>')+
        '<button type="button" class="wk-btn wk-reset" data-today-only '+(!extras.size?'disabled':'')+'>'+pair('Today only','오늘만')+'</button>';
      paintImages(d.body);
      d.status.innerHTML = extras.size ?
        pair('Added · '+[...extras].map(tiny).join(', '), '추가됨 · '+[...extras].map(ko.tiny).join(', ')) : pair('Today only','오늘만');
      d.body.querySelectorAll('[data-extra-date]').forEach(b => b.onclick = () => {
        const date = b.dataset.extraDate;
        if (extras.has(date)) extras.delete(date); else extras.add(date);
        W.saveExtras(); d.dirty = true; draw(dates);
        d.body.querySelector('[data-extra-date="'+date+'"]').focus({preventScroll:true});
      });
      d.body.querySelector('[data-today-only]').onclick = () => {extras.clear();W.saveExtras();d.dirty=true;draw(dates);};
      d.body.scrollTop = y;
    }
    const now = habWeek(todayISO());
    draw(now.some(date => date!==todayISO() && codesOn(date).length) ? now : week());
  }
  // The disclosure belongs to this profile and date. Keep it open across a
  // redraw after choosing extra days, but close it when leaving Sudak.
  let summaryOpenFor = '';
  window.addEventListener('hashchange', () => {
    if (location.hash !== '#/all') summaryOpenFor = '';
  });
  function checkingButton(n,date) {
    const attrs = date ? 'data-pack-checking="'+date+'"' : 'data-week-checking';
    return '<button type="button" class="wk-btn wk-hold wk-check" aria-haspopup="dialog" '+
      attrs+(n?'':' disabled')+'><strong>Checking <span lang="ko">복습 테스트</span></strong><small>'+
      (n ? pair(wordCount(n)+' · Hold for 3s',ko.wordCount(n)+' · 3초간 누르기') :
        pair('No words to check','복습할 단어가 없습니다'))+'</small></button>';
  }
  function mountSudak(panel, crossword) {
    const currentDates = datesVisible(), today = currentDates[0];
    const active = () => Array.from(panel.querySelectorAll('#sudakSortList > [data-v9-code]'),card => card.dataset.v9Code);
    const codes = active(), n = count(codes);
    const sign = panel.querySelector('.lv-sign');
    sign.querySelector('small').innerHTML = 'Memory palace <span lang="ko">기억의 궁전</span>';
    sign.querySelector('b').innerHTML = 'Sudak <span lang="ko">수다크</span>';
    sign.querySelector('p').innerHTML = pair(dayName(today)+' · '+stamp(today),ko.stamp(today)+' '+ko.dayName(today));
    const notice = panel.querySelector(':scope > .tip');
    if (notice && codes.length) notice.remove();
    else if (notice) notice.innerHTML = pair('No lessons today. Hold Expand to open Packs or add other days.',
      '오늘 예정된 수업이 없습니다. 펼치기를 길게 눌러 팩을 열거나 다른 요일을 추가하세요.');
    const hud = panel.querySelector('.lv-hud');
    if (hud) {
      hud.querySelector('.av i').textContent = '×'+codes.length;
      const coin = hud.querySelector('.coin');
      if (coin) coin.replaceChildren(document.createElement('i'),'×'+n);
    }

    const summary = panel.querySelector('.v9-section-summary');
    const key = CURP + '|' + today;
    const shell = document.createElement('section');
    shell.className = 'v12-summary-shell';
    shell.innerHTML = '<div class="v12-summary-head"><div class="v12-summary-copy"><b></b><span lang="ko">선택한 학습 단원 목록</span></div>'+
      '<button type="button" class="v12-summary-expand wk-hold" aria-controls="sudak-days">Expand · 3s<small lang="ko">3초간 눌러 펼치기</small></button>'+
      '<button type="button" class="v12-summary-collapse" aria-controls="sudak-days" aria-expanded="true">Collapse<small lang="ko">접기</small></button></div>'+
      '<div class="v12-summary-body" id="sudak-days" hidden><div class="wk-sudak"><div>'+
      '<button type="button" class="wk-btn" data-open-packs>'+icon('calendar')+pair('Packs','팩')+'</button>'+
      '<button type="button" class="wk-btn wk-hold" data-more-days aria-haspopup="dialog">'+pair('Other days · 3s','다른 요일 · 3초')+'</button>'+
      '<button type="button" class="wk-btn" data-export-pdf aria-haspopup="dialog"'+(codes.length?'':' disabled')+'>'+
        icon('save')+pair('Export PDF','PDF 내보내기')+'</button></div>'+
      (extras.size ? '<p>'+pair('Today + '+currentDates.slice(1).map(tiny).join(', '),'오늘 + '+currentDates.slice(1).map(ko.tiny).join(', '))+'</p>' : '')+
      '</div></div>';
    const body = shell.querySelector('.v12-summary-body');
    if (summary) body.append(summary);
    sign.after(shell);
    const expand = shell.querySelector('.v12-summary-expand');
    const collapse = shell.querySelector('.v12-summary-collapse');
    function disclose(open, focus) {
      summaryOpenFor = open ? key : '';
      shell.querySelector('.v12-summary-copy b').textContent = open ? 'Selected subdivisions' : 'Collapsed list of selected subdivisions';
      expand.setAttribute('aria-expanded',String(open));
      body.hidden = collapse.hidden = !open;
      expand.hidden = open;
      if (focus) (open ? collapse : expand).focus({preventScroll:true});
    }
    disclose(summaryOpenFor === key,false);
    SudakGlass.bindHold(expand,3000,() => disclose(true,true));
    // On iOS a synthetic click after a long press can hit the new button in
    // the same position. Closing requires a fresh tap or keyboard activation.
    let pressOnCollapse = false;
    collapse.onpointerdown = () => { pressOnCollapse = true; };
    collapse.onpointercancel = () => { pressOnCollapse = false; };
    collapse.onclick = e => {
      if (pressOnCollapse || e.detail === 0) disclose(false,true);
      pressOnCollapse = false;
    };
    shell.querySelector('[data-open-packs]').onclick = () => showDate(today);
    SudakGlass.bindHold(shell.querySelector('[data-more-days]'),3000,moreDays);
    const exportPDF=shell.querySelector('[data-export-pdf]');
    exportPDF.onclick=()=>SudakPDFDialog.open(exportPDF,modal,icon);
    const other = document.createElement('details');
    other.className = 'wk-other';
    other.innerHTML = '<summary>Crossword <span lang="ko">십자말풀이</span></summary>';
    other.append(crossword);
    panel.append(other);
    panel.insertAdjacentHTML('beforeend',checkingButton(n));
    const check=panel.lastElementChild;
    SudakGlass.bindHold(check,3000,() => StudyChecking.open(active(),null,check));
  }
  Object.assign(W,{renderPacks,gradeChanged,pick,openRocket,mountSudak});
})();
