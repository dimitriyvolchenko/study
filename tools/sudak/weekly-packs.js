/* Weekly calendar, day assignment, day files and the live Sudak filter. */
(() => {
  'use strict';
  const W = window.StudyWeek;
  const {pair, ko, shift, stamp, short, weekday, dayName, tiny, wordCount, packCount, size, count,
    selected, week, codesOn, datesVisible, extras, assign, pin, pinned, showDate} = W;
  const shapes = {
    left:'M15 5l-7 7 7 7', right:'M9 5l7 7-7 7', plus:'M12 5v14M5 12h14',
    tick:'M4 12l5 5L20 6', close:'M6 6l12 12M18 6L6 18',
    save:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
    pencil:'m4 16 12-12 4 4-12 12H4v-4Zm10-10 4 4',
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
  function sourceBand(section) {
    return '<span class="wk-band">'+portrait(section)+'<span class="wk-subject">'+sectionName(section)+'</span>'+
      (section.han ? '<span class="wk-han" aria-hidden="true">'+esc(section.han)+'</span>' : '')+'</span>';
  }
  function lessonRow(item, date, adding) {
    const code=item.code, on=adding && selected(code,date);
    const attrs=adding ? 'data-add-code="'+esc(code)+'" aria-pressed="'+on+'"' :
      'data-edit-code="'+esc(code)+'" aria-haspopup="dialog"';
    return '<button type="button" class="'+(adding?'wk-item':'wk-lesson')+'" '+attrs+'>'+
      '<span class="wk-line-copy"><b>'+esc(item.title)+'</b><small><span class="wk-code">'+esc(code)+'</span>'+
      words(code)+'</small></span>'+(adding ? mark(on) : icon('pencil'))+'</button>';
  }
  function lessonGroups(items,date,adding=false) {
    return sectionsOf(items).map(({section,items}) =>
      '<section class="wk-group"'+sourceStyle(section)+' aria-label="'+esc(sectionLabel(section))+'">'+
      sourceBand(section)+items.map(item=>lessonRow(item,date,adding)).join('')+'</section>').join('');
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
  function modal(id, titleHTML, captionHTML, opener) {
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
      if (dlg.open && dlg.close) dlg.close();
      dlg.remove();
      document.documentElement.classList.remove('wk-open');
      if (d.dirty) afterChange();
      const button = opener?.isConnected ? opener : d.restore?.();
      button?.focus({preventScroll:true});
    }
    current = d; d.finish = finish;
    dlg.querySelectorAll('[data-week-close],[data-week-done]').forEach(b => b.onclick = finish);
    dlg.oncancel = e => {e.preventDefault();finish();};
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
  function pick(code, opener) {
    const item = v7Item(code);
    if (!item) return;
    const section=lessonSection(item);
    const d = modal('week-picker',pair('Packs','팩')+' · '+esc(code),
      '<span class="wk-picked"'+sourceStyle(section)+'>'+portrait(section)+
      '<span><span class="wk-picked-source">'+sectionName(section)+'</span><b>'+esc(item.title)+'</b> · '+words(code)+'</span></span>',opener);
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
        dayTile(date,codesOn(date),selected(code,date),'data-assign-date',code)).join('')+'</div>'+
        '<button type="button" class="wk-pin" aria-pressed="'+pinned(code)+'">'+mark(pinned(code))+
        '<span>'+pair('Pin in Rocket','로켓에 고정')+
        '<small>'+pair('Keep this lesson in the queue after the last date.','마지막 날이 지나도 이 수업을 목록에 남겨 둡니다.')+'</small></span></button>';
      paintImages(d.body);
      const chosen = dates.filter(date => selected(code,date));
      const summary = names => chosen.map(date => names[weekday(date)]).join(' · ');
      d.status.innerHTML = chosen.length ? pair(summary(short),summary(ko.short)) : pair('Choose one or more days','하루 이상 선택하세요');
      d.body.querySelectorAll('[data-assign-date]').forEach(b => b.onclick = () => {
        const date = b.dataset.assignDate;
        assign(code,date,!selected(code,date)); d.dirty = true;
        draw(dates,'[data-assign-date="'+date+'"]');
      });
      d.body.querySelector('.wk-pin').onclick = () => {pin(code);d.dirty=true;draw(dates,'.wk-pin');};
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
      '<select aria-label="Section"><option value="">All sections · 모든 섹션</option>'+SECTIONS.filter(s=>s.live.some(i=>i.c)).map(s =>
        '<option value="'+esc(s.id)+'">'+esc(sectionLabel(s))+'</option>').join('')+'</select>';
    const input = d.fixed.querySelector('input'), select = d.fixed.querySelector('select');
    const update = () => {d.status.innerHTML = totals(codesOn(date));};
    function draw() {
      const q = input.value.toLowerCase().trim();
      const items = ALL.filter(it => (!select.value || it.sec === select.value) &&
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
  function dayBlock(date, codes) {
    const today=date===todayISO();
    return '<section class="wk-day'+(today?' wk-today':'')+'" data-week-day="'+date+'">'+
      '<header><div><small>'+dateLabel(date)+'</small><h2>'+pair(dayName(date),ko.dayName(date))+'</h2>'+
      '<small>'+totals(codes)+'</small></div>'+
      '<button type="button" class="wk-round" data-catalog="'+date+'" aria-label="Add lesson for '+stamp(date)+'">'+icon('plus')+'</button></header>'+
      '<div class="wk-lessons">'+lessonGroups(codes.map(v7Item),date)+'</div>'+
      '<button type="button" class="wk-btn wk-hold wk-export" data-week-export="'+date+
      '" aria-label="export for em · '+stamp(date)+' · Hold for 3 seconds">'+icon('save')+
      '<b>'+pair('export for em','em용으로 내보내기')+'</b>'+pair('Hold 3s','3초 누르기')+'</button>'+
      '<p role="status" data-export-status="'+date+'">'+(exported.get(date)===codes.join('|') ? downloadStarted : '')+'</p></section>';
  }
  function renderPacks() {
    const page = document.getElementById('pagePacks');
    if (!page) return;
    page.lang = 'en';
    const dates = week(), lists = dates.map(codesOn), amount = lists.map(count);
    const filled = lists.filter(list => list.length).length;
    const sections=lists.map(subjects);
    const rows=Math.min(3,Math.max(1,...sections.map(s=>s.length)));
    const max = Math.max(1,...amount);
    const total = amount.reduce((a,b)=>a+b,0);
    const stats = pair(filled+' of 7 days · '+wordCount(total), '7일 중 '+filled+'일 · '+ko.wordCount(total));
    const nextHTML = '<header class="wk-hero"><div><h1>'+pair('Packs','팩')+'</h1><p>'+stats+
      '</p></div>'+art+'</header><section class="wk-calendar">'+weekNav(dates)+'<div class="wk-bars" style="--wk-rows:'+rows+'">'+dates.map((date,i) =>
        '<button type="button" data-jump="'+date+'" aria-label="'+dayName(date)+', '+stamp(date)+', '+
        (lists[i].length ? packCount(lists[i].length)+', '+wordCount(amount[i])+', '+esc(sections[i].map(sectionLabel).join(', ')) : 'Add lessons')+'"'+
        (date===todayISO()?' aria-current="date"':'')+'><small>'+pair(short[i],ko.short[i])+'</small><strong>'+Number(date.slice(-2))+'</strong>'+
        calendarIcons(sections[i])+
        '<b>'+(lists[i].length ? amount[i] || 'Aa' : icon('plus'))+'</b>'+
        '<span class="wk-bar"><i style="width:'+(amount[i]?Math.max(8,Math.round(100*amount[i]/max)):0)+'%"></i></span></button>').join('')+'</div>'+
      '<p class="wk-info">'+pair('Words per day · Tap a date to plan','일별 단어 수 · 날짜를 눌러 계획하기')+'</p></section>'+
      (filled ? dates.map((date,i) => lists[i].length ? dayBlock(date,lists[i]) : '').join('') :
        '<section class="wk-empty"><h2>'+pair('Create your first pack','첫 팩 만들기')+'</h2><p>'+
        pair('Choose a date above, or tap 🚀 beside a lesson in Menu to add it to several days.',
          '위에서 날짜를 고르거나 메뉴에서 수업 옆의 🚀를 눌러 여러 날에 추가하세요.')+'</p>'+
        '<button type="button" class="wk-btn wk-primary" data-menu>'+pair('Open Menu','메뉴 열기')+icon('right')+'</button></section>');
    // A sync acknowledgment must not interrupt an export hold or move keyboard focus.
    if (page._weekMarkup !== nextHTML) {
      page.innerHTML = nextHTML; page._weekMarkup = nextHTML;
      paintImages(page);
      bindNav(page, dates, next => {week(next[0]);renderPacks();window.scrollTo(0,0);});
      page.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => {
        const date = b.dataset.jump, block = page.querySelector('[data-week-day="'+date+'"]');
        if (block) block.scrollIntoView({block:'start'}); else catalog(date,b);
      });
      page.querySelectorAll('[data-edit-code]').forEach(b => b.onclick = () => pick(b.dataset.editCode,b));
      page.querySelectorAll('[data-catalog]').forEach(b => b.onclick = () => catalog(b.dataset.catalog,b));
      page.querySelectorAll('[data-week-export]').forEach(b => SudakGlass.bindHold(b,3000,() => exportDay(b.dataset.weekExport)));
      const menu = page.querySelector('[data-menu]');
      if (menu) menu.onclick = () => go('#/');
    }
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
      '<button type="button" class="wk-btn wk-hold" data-more-days aria-haspopup="dialog">'+pair('Other days · 3s','다른 요일 · 3초')+'</button></div>'+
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
    const other = document.createElement('details');
    other.className = 'wk-other';
    other.innerHTML = '<summary>Crossword <span lang="ko">십자말풀이</span></summary>';
    other.append(crossword);
    const check = document.createElement('button');
    check.type='button'; check.className='wk-btn wk-hold wk-check';
    check.dataset.weekChecking='';
    check.disabled = !n;
    check.innerHTML = '<strong>Checking <span lang="ko">복습 테스트</span></strong><small>'+
      (n ? pair(wordCount(n)+' · Hold for 3s',ko.wordCount(n)+' · 3초간 누르기') : pair('No words to check','복습할 단어가 없습니다'))+'</small>';
    SudakGlass.bindHold(check,3000,() => StudyChecking.open(active()));
    panel.append(other,check);
  }
  Object.assign(W,{renderPacks,pick,mountSudak});
})();
