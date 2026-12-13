/* Weekly calendar, day assignment, day files and the live Sudak filter. */
(() => {
  'use strict';
  const W = window.StudyWeek;
  const {shift, stamp, short, weekday, dayName, tiny, wordCount, packCount, size, count,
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
  const words = code => size(code) ? wordCount(size(code)) : 'Чтение';
  const totals = codes => packCount(codes.length)+' · '+wordCount(count(codes));
  function weekNav(dates) {
    const today = todayISO();
    const firstYear = dates[0].slice(0,4), endYear = dates[6].slice(0,4);
    const label = stamp(dates[0])+(firstYear === endYear ? '' : ' '+firstYear)+' – '+stamp(dates[6])+' '+endYear;
    const offset = dates.includes(today) ? 'Эта неделя' : dates[0] === shift(habWeek(today)[0],7) ? 'Следующая неделя' : 'Вернуться к этой неделе';
    return '<div class="wk-nav"><button type="button" data-week-offset="-7" aria-label="Предыдущая неделя">'+icon('left')+'</button>'+
      '<button type="button" data-week-offset="0" aria-label="К текущей неделе"><small>'+offset+'</small><b>'+label+'</b></button>'+
      '<button type="button" data-week-offset="7" aria-label="Следующая неделя">'+icon('right')+'</button></div>';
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
  function modal(id, title, caption, opener) {
    if (current) current.finish();
    const dlg = document.createElement('dialog');
    dlg.id = id; dlg.lang = 'ru'; dlg.className = 'wk-dialog';
    dlg.setAttribute('aria-labelledby',id+'-title');
    dlg.innerHTML = '<header><div><h2 tabindex="-1" id="'+id+'-title">'+esc(title)+'</h2><p>'+esc(caption)+'</p></div>'+
      '<button type="button" data-week-close aria-label="Закрыть">'+icon('close')+'</button></header>'+
      '<div class="wk-fixed"></div><div class="wk-body"></div><footer><span role="status"></span>'+
      '<button type="button" class="wk-btn wk-primary" data-week-done>Готово</button></footer>';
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
  function summary(codes) {
    return codes.map(code => '<span><b>'+esc(code)+'</b> '+esc(v7Item(code)?.title || '')+'</span>').join('');
  }
  function dayTile(date, codes, active, key) {
    const today = date === todayISO();
    return '<button type="button" class="wk-tile" '+key+'="'+date+'" aria-pressed="'+active+'">'+
      '<span class="wk-tile-head"><span><strong>'+dayName(date)+'</strong><small>'+stamp(date)+(today?' · сегодня':'')+'</small></span>'+
      mark(active)+'</span><small>'+(codes.length ? totals(codes) : 'Свободно')+'</small>'+
      (codes.length ? '<span class="wk-chips">'+summary(codes)+'</span>' : '')+'</button>';
  }
  function pick(code, opener) {
    const item = v7Item(code);
    if (!item) return;
    const d = modal('week-picker','Packs · '+code, item.title+' · '+words(code),opener);
    d.restore = () => document.querySelector('.screen.on [data-rocket="'+CSS.escape(code)+'"]');
    function draw(dates, focus) {
      const top = focus ? d.body.scrollTop : 0;
      d.fixed.innerHTML = weekNav(dates);
      bindNav(d.fixed,dates, next => { d.dirty = true; draw(week(next[0])); });
      d.body.innerHTML = '<div class="wk-tiles">'+dates.map(date =>
        dayTile(date,codesOn(date),selected(code,date),'data-assign-date')).join('')+'</div>'+
        '<button type="button" class="wk-pin" aria-pressed="'+pinned(code)+'">'+mark(pinned(code))+
        '<span>Закрепить в Rocket<small>Оставить в очереди и после выбранных дат</small></span></button>';
      const chosen = dates.filter(date => selected(code,date));
      d.status.textContent = chosen.length ? chosen.map(date => short[weekday(date)]).join(' · ') : 'Выберите один или несколько дней';
      d.body.querySelectorAll('[data-assign-date]').forEach(b => b.onclick = () => {
        const date = b.dataset.assignDate;
        assign(code,date,!selected(code,date)); d.dirty = true;
        draw(dates,'[data-assign-date="'+date+'"]');
      });
      d.body.querySelector('.wk-pin').onclick = () => {pin(code);d.dirty=true;draw(dates,'.wk-pin');};
      d.body.scrollTop = top;
      if (focus) d.body.querySelector(focus)?.focus({preventScroll:true});
    }
    draw(week());
  }
  function catalog(date, opener) {
    const d = modal('week-catalog',dayName(date)+' · '+stamp(date),'Добавьте подразделы в пак на этот день.',opener);
    d.fixed.innerHTML = '<input type="search" aria-label="Найти подраздел" placeholder="Название, слово или код" autocomplete="off">'+
      '<select aria-label="Раздел"><option value="">Все разделы</option>'+SECTIONS.filter(s=>s.live.some(i=>i.c)).map(s =>
        '<option value="'+esc(s.id)+'">'+esc(s.title)+'</option>').join('')+'</select>';
    const input = d.fixed.querySelector('input'), select = d.fixed.querySelector('select');
    const update = () => {d.status.textContent = totals(codesOn(date));};
    function draw() {
      const q = input.value.toLowerCase().trim();
      const items = ALL.filter(it => (!select.value || it.sec === select.value) &&
        (!q || [it.code,it.title,it.desc,it.secTitle].join(' ').toLowerCase().includes(q)));
      d.body.innerHTML = items.map(it => '<button type="button" class="wk-item" data-add-code="'+esc(it.code)+
          '" aria-pressed="'+selected(it.code,date)+'"><span><small>'+esc(it.secTitle)+'</small><b>'+esc(it.title)+
          '</b><small>'+esc(it.code)+' · '+words(it.code)+'</small></span>'+mark(selected(it.code,date))+'</button>').join('') ||
        '<p class="wk-info">Нет совпадений. Попробуйте другое название.</p>';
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
  function exportStatus(date, status) {
    const node = document.querySelector('[data-export-status="'+date+'"]');
    if (node) node.textContent = status;
  }
  async function exportDay(date) {
    const codes = codesOn(date);
    if (!codes.length) return;
    exportStatus(date,'Собираю файл…');
    try {
      await StudyDayExport.download(codes,dayName(date),date);
      exported.set(date,codes.join('|'));
      exportStatus(date,'Файл JSON передан для скачивания.');
    } catch (error) {
      exportStatus(date,error.message || 'Не удалось собрать файл. Повторите выгрузку.');
    }
  }
  function dayBlock(date, codes) {
    return '<section class="wk-day" data-week-day="'+date+'"><header><div><small>'+stamp(date)+(date===todayISO()?' · сегодня':'')+'</small>'+
      '<h2>'+dayName(date)+'</h2><small>'+totals(codes)+'</small></div>'+
      '<button type="button" class="wk-round" data-catalog="'+date+'" aria-label="Добавить подраздел на '+stamp(date)+'">'+icon('plus')+'</button></header>'+
      '<div class="wk-lessons">'+codes.map(code => {
        const item = v7Item(code);
        return '<button type="button" class="wk-lesson" data-edit-code="'+esc(code)+'" aria-label="Изменить дни для '+esc(code)+'">'+
          '<span class="wk-code">'+esc(code)+'</span><span><b>'+esc(item.title)+'</b><small>'+esc(item.secTitle)+' · '+words(code)+'</small></span>'+icon('pencil')+'</button>';
      }).join('')+'</div><button type="button" class="wk-btn wk-hold wk-export" data-week-export="'+date+
      '" aria-label="Выгрузить JSON для ChatGPT за '+stamp(date)+'. Удерживайте 3 секунды">'+icon('save')+'<b>JSON для ChatGPT</b><span>3 с</span></button>'+
      '<p role="status" data-export-status="'+date+'">'+(exported.get(date)===codes.join('|')?'Файл JSON передан для скачивания.':'')+'</p></section>';
  }
  function renderPacks() {
    const page = document.getElementById('pagePacks');
    if (!page) return;
    const dates = week(), lists = dates.map(codesOn), amount = lists.map(count);
    const filled = lists.filter(list => list.length).length;
    const max = Math.max(1,...amount);
    const nextHTML = '<header class="wk-hero"><div><h1>Packs</h1><p>'+formatDays(filled)+' · '+wordCount(amount.reduce((a,b)=>a+b,0))+
      '</p></div>'+art+'</header><section class="wk-calendar">'+weekNav(dates)+'<div class="wk-bars">'+dates.map((date,i) =>
        '<button type="button" data-jump="'+date+'" aria-label="'+dayName(date)+', '+stamp(date)+', '+(lists[i].length?totals(lists[i]):'добавить подразделы')+'"'+
        (date===todayISO()?' aria-current="date"':'')+'><small>'+short[i]+'</small><strong>'+Number(date.slice(-2))+'</strong>'+
        '<span class="wk-bar"><i style="height:'+(amount[i]?Math.max(9,Math.round(100*amount[i]/max)):0)+'%"></i></span>'+
        '<b>'+(lists[i].length ? amount[i] || 'Аа' : icon('plus'))+'</b></button>').join('')+'</div>'+
      '<p class="wk-info">Слов в день · Нажмите на дату, чтобы открыть пак или добавить подразделы.</p></section>'+
      (filled ? '<p class="wk-info wk-guide">Для выгрузки одного дня удерживайте кнопку JSON 3 секунды. Файл можно прикрепить в ChatGPT.</p>'+
        dates.map((date,i) => lists[i].length ? dayBlock(date,lists[i]) : '').join('') :
        '<section class="wk-empty"><h2>Соберите первый пак</h2><p>Выберите дату выше или нажмите 🚀 рядом с подразделом в Menu. Его можно добавить сразу на несколько дней.</p>'+
        '<button type="button" class="wk-btn wk-primary" data-menu>Открыть Menu '+icon('right')+'</button></section>');
    // A sync acknowledgment must not interrupt an export hold or move keyboard focus.
    if (page._weekMarkup !== nextHTML) {
      page.innerHTML = nextHTML; page._weekMarkup = nextHTML;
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
  function formatDays(n) {
    return n+' '+(n===1?'день':n>=2 && n<=4?'дня':'дней')+' из 7';
  }

  function moreDays(opener) {
    const d = modal('week-extra','Другие дни','Добавьте паки к сегодняшнему до конца дня. План в Packs сохранится.',opener);
    d.restore = () => document.querySelector('[data-more-days]');
    function draw(dates) {
      const y = d.body.scrollTop;
      d.fixed.innerHTML = weekNav(dates);
      bindNav(d.fixed,dates,next => {d.body.scrollTop=0;draw(next);});
      const available = dates.filter(date => date !== todayISO() && codesOn(date).length);
      d.body.innerHTML = '<div class="wk-tiles">'+available.map(date => dayTile(date,codesOn(date),extras.has(date),'data-extra-date')).join('')+
        '</div>'+(available.length ? '' : '<p class="wk-info">На этой неделе нет других заполненных дней. Перелистните неделю или добавьте подразделы в Packs.</p>')+
        '<button type="button" class="wk-btn wk-reset" data-today-only '+(!extras.size?'disabled':'')+'>Только сегодня</button>';
      d.status.textContent = extras.size ? 'Добавлено · '+[...extras].map(tiny).join(', ') : 'Только сегодня';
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
  function mountSudak(panel, crossword) {
    const currentDates = datesVisible();
    const active = () => Array.from(panel.querySelectorAll('#sudakSortList > [data-v9-code]'),card => card.dataset.v9Code);
    const codes = active(), n = count(codes);
    const sign = panel.querySelector('.lv-sign');
    const blurb = sign.querySelector('p');
    if (blurb) blurb.textContent = dayName(currentDates[0])+' · '+stamp(currentDates[0]);
    const notice = panel.querySelector(':scope > .tip');
    if (notice && codes.length) notice.remove();
    else if (notice) notice.textContent = 'На сегодня пока нет подразделов. Откройте Packs или добавьте паки из других дней.';
    const hud = panel.querySelector('.lv-hud');
    if (hud) {
      hud.querySelector('.av i').textContent = '×'+codes.length;
      const coin = hud.querySelector('.coin');
      if (coin) coin.replaceChildren(document.createElement('i'),'×'+n);
    }
    const toolbar = document.createElement('div');
    toolbar.className = 'wk-sudak';
    toolbar.innerHTML = '<div><button type="button" class="wk-btn" data-open-packs>'+icon('calendar')+'Packs</button>'+
      '<button type="button" class="wk-btn wk-hold" data-more-days>Другие дни <span>3 с</span></button></div>'+
      (extras.size ? '<p>Сегодня + '+currentDates.slice(1).map(tiny).join(', ')+'</p>' : '');
    sign.after(toolbar);
    toolbar.querySelector('[data-open-packs]').onclick = () => showDate(todayISO());
    SudakGlass.bindHold(toolbar.querySelector('[data-more-days]'),3000,moreDays);
    const hint = panel.querySelector('.v9-sort-tip');
    if (hint) hint.textContent = 'Кнопка C проверяет одну карточку. Checking внизу перемешает все слова.';
    const other = document.createElement('details');
    other.className = 'wk-other';
    other.innerHTML = '<summary>Кроссворд</summary>';
    other.append(crossword);
    const check = document.createElement('button');
    check.type='button'; check.className='wk-btn wk-hold wk-check';
    check.dataset.weekChecking='';
    check.disabled = !n;
    check.innerHTML = '<strong>Checking</strong><small>'+(n ? wordCount(n)+' · Удерживайте 3 секунды' : 'Нет слов для проверки')+'</small>';
    SudakGlass.bindHold(check,3000,() => StudyChecking.open(active()));
    panel.append(other,check);
  }
  Object.assign(W,{renderPacks,pick,mountSudak});
})();
