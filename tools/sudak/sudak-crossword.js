(function () {
  'use strict';
  const mounted = new WeakSet();
  const memory = new Map();
  let source, launcher, dialog, view, game, entriesById, boardCells, selected;
  let cursor = 0;
  let profile, sessionId = 0, databasePromise, storageIssue = false, refs = {};
  const engine = () => window.SudakCrosswordEngine;
  const wordKey = entry => 'w:' + entry.id;
  const byNumber = (a, b) => a.number - b.number || (a.direction === 'across' ? -1 : 1);
  const languageNames = {en: ['English', '영어'], fr: ['French', '프랑스어'], ba: ['Bashkir', '바시키르어'], ru: ['Russian', '러시아어']};
  const savedLabel = ['Saved', '저장됨'], saveLabel = ['Save', '저장'];
  const solvedLabel = ['Puzzle solved.', '모두 풀었어요.'];
  const alphabets = {
    en: ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'],
    fr: ['azertyuiop', 'qsdfghjklm', 'wxcvbn'],
    ru: ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю'],
    ba: ['йцукенгшщзхъ', 'фывапролджэ', 'ячсмитьбю']
  };
  const extraLetters = {en: '', fr: 'àâæçéèêëîïôœùûüÿ', ru: 'ё', ba: 'ёәғҙҡңөҫүһ'};
  const direction = e => e.direction === 'down' ? 'down, 세로' : 'across, 가로';
  const emptyProgress = () => ({solved: {}, drafts: {}, selected: null});
  const solved = e => game.progress.solved[wordKey(e)] === e.letters.join('');
  const finished = () => game.grid.entries.length > 0 && game.grid.entries.every(solved);
  const readKey = () => String((typeof source.storageKey === 'function' ? source.storageKey() : source.storageKey) || 'study.sudak.crossword.v1');
  const locationOf = (e, i) => [e.x + (e.direction === 'down' ? 0 : i), e.y + (e.direction === 'down' ? i : 0)];

  // Only UI labels are bilingual. Keep the vocabulary, clues and typed answers as plain text.
  function setLabel(el, value) {
    if (!Array.isArray(value)) { el.textContent = value; return; }
    const ko = document.createElement('small');
    ko.lang = 'ko';
    ko.className = 'sdx-ko';
    ko.textContent = value[1];
    el.replaceChildren(value[0], ko);
  }
  function element(tag, cls, value) {
    const el = document.createElement(tag);
    if (cls) el.className = cls;
    if (value != null) setLabel(el, value);
    return el;
  }
  function button(label, cls, onClick) {
    const el = element('button', cls, label);
    el.type = 'button';
    el.addEventListener('click', onClick);
    return el;
  }
  function showMessage(text, kind) {
    if (!refs.status) return;
    setLabel(refs.status, text);
    refs.status.dataset.kind = kind || '';
  }
  function storageWarning() {
    storageIssue = true;
    if (refs.storage) {
      refs.storage.hidden = false;
      setLabel(refs.storage, ['Storage unavailable. Changes will be lost when you close this page.', '저장 공간을 사용할 수 없어 이 페이지를 닫으면 변경 사항이 사라집니다.']);
    }
  }
  function readLocal(key) {
    if (memory.has(key)) return memory.get(key);
    try { return JSON.parse(localStorage.getItem(key) || 'null'); }
    catch (err) { storageWarning(); return null; }
  }
  function writeLocal(key, data) {
    try {
      localStorage.setItem(key, JSON.stringify(data));
      memory.delete(key);
      return true;
    } catch (err) {
      memory.set(key, data);
      storageWarning();
      return false;
    }
  }
  function readProgress(key) {
    const stored = readLocal(key);
    return stored && stored.solved && stored.drafts ? stored : emptyProgress();
  }
  function saveProgress() {
    if (!game) return;
    game.progress.selected = selected ? String(selected.id) : null;
    writeLocal(game.key, game.progress);
  }

  // Keep large immutable layouts in IndexedDB. Partial answers use small, synchronous writes.
  function archiveDB() {
    if (databasePromise) return databasePromise;
    databasePromise = new Promise(resolve => {
      let request;
      try { request = indexedDB.open('study.sudak.crosswords', 1); }
      catch (err) { resolve(null); return; }
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('puzzles', {keyPath: 'key'});
        const index = db.createObjectStore('titles', {keyPath: 'key'});
        index.createIndex('profile', 'profile');
      };
      request.onerror = request.onblocked = () => resolve(null);
      request.onsuccess = () => {
        request.result.onversionchange = () => { request.result.close(); databasePromise = null; };
        resolve(request.result);
      };
    });
    return databasePromise;
  }
  async function dbRead(store, run) {
    const db = await archiveDB();
    if (!db) return null;
    return new Promise(resolve => {
      try {
        const request = run(db.transaction(store).objectStore(store));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
      } catch (err) { resolve(null); }
    });
  }
  async function storeSnapshot(snapshot) {
    const {key, profile: owner, id, date, count} = snapshot;
    const meta = {key, profile: owner, id, date, count};
    const db = await archiveDB();
    if (db) {
      const success = await new Promise(resolve => {
        try {
          const tx = db.transaction(['puzzles', 'titles'], 'readwrite');
          tx.oncomplete = () => resolve(true);
          tx.onabort = tx.onerror = () => resolve(false);
          tx.objectStore('titles').put(meta);
          tx.objectStore('puzzles').put(snapshot);
        } catch (err) { resolve(false); }
      });
      if (success) return true;
    }
    const k = owner + '.saved';
    const archive = readLocal(k) || {};
    archive[id] = snapshot;
    return writeLocal(k, archive);
  }
  async function archiveTitles(owner) {
    const records = await dbRead('titles', s => s.index('profile').getAll(owner)) || [];
    const all = new Map(records.map(v => [v.id, v]));
    Object.values(readLocal(owner + '.saved') || {}).forEach(v => all.set(v.id, v));
    return Array.from(all.values()).sort((a, b) => b.date - a.date);
  }
  async function readSnapshot(owner, id) {
    return (readLocal(owner + '.saved') || {})[id] ||
      await dbRead('puzzles', s => s.get(owner + ':' + id));
  }

  function canonicalEntries() {
    const entries = [], ids = new Map();
    for (const item of source.getEntries() || []) {
      if (!item || !engine().normalizeAnswer(item.answer || '')) continue;
      const base = String(item.id == null ? [item.section, item.lang, item.answer, item.clue].join('/') : item.id);
      let id = base, n = ids.get(base) || 0;
      while (ids.has(id)) id = base + '#' + (++n);
      ids.set(id, 1);
      entries.push({id, answer: String(item.answer), clue: String(item.clue || ''),
        lang: String(item.lang || ''), section: String(item.section || ''), ipa: String(item.ipa || '')});
    }
    return entries;
  }
  function signature(entries) {
    const text = JSON.stringify(entries);
    let a = 2166136261, b = 23;
    for (let i = 0; i < text.length; i++) {
      a = Math.imul(a ^ text.charCodeAt(i), 16777619);
      b = Math.imul(b, 31) + text.charCodeAt(i) | 0;
    }
    return entries.length + '-' + (a >>> 0).toString(36) + (b >>> 0).toString(36);
  }
  function setGame(grid, id, archived) {
    const key = profile + (archived ? '.replay.' + id : '.live');
    const progress = readProgress(key);
    // Old archives can contain disconnected entries. Keep each surviving word's progress by ID.
    const keep = emptyProgress();
    keep.signature = id;
    keep.selected = progress.selected;
    keep.archived = !archived && progress.signature === id && !!progress.archived;
    grid.entries.forEach(e => {
      const k = wordKey(e), answer = e.letters.join('');
      if (progress.solved[k] === answer) keep.solved[k] = answer;
      if (progress.drafts[k] && progress.drafts[k][0] === answer) keep.drafts[k] = progress.drafts[k];
    });
    game = {id, grid, archived, key, progress: keep};
    entriesById = new Map(grid.entries.map(e => [String(e.id), e]));
    selected = entriesById.get(String(game.progress.selected)) || grid.entries.slice().sort(byNumber).find(e => !solved(e)) || grid.entries[0];
    saveProgress();
  }
  function loadCurrent(force) {
    const currentProfile = readKey(), entries = canonicalEntries(), sig = signature(entries), id = 'complete-' + sig;
    if (view === 'puzzle' && game && !game.archived && game.id === id && profile === currentProfile) {
      if (force) showMessage(['Already up to date.', '이미 최신 상태입니다.'], 'ok');
      return;
    }
    profile = currentProfile;
    const layoutKey = profile + '.live-layout', previous = readLocal(layoutKey);
    const grid = engine().buildAll(entries, 'connected-' + sig, previous && previous.layout);
    if (!previous || previous.signature !== sig) writeLocal(layoutKey, {signature:sig, layout:engine().layoutFor(grid)});
    setGame(grid, id, false);
    renderPuzzle();
  }
  function refreshFromCards() {
    const previous = game;
    loadCurrent(true);
    if (game !== previous && refs.status) {
      const before = new Set(previous.grid.entries.map(entry => entry.id));
      const added = game.grid.entries.filter(entry => !before.has(entry.id)).length;
      showMessage(added ? [added + (added === 1 ? ' word added.' : ' words added.'), '단어 ' + added + '개를 추가했습니다.'] : ['Puzzle updated.', '퍼즐을 업데이트했습니다.'], 'ok');
    }
  }
  function erasePuzzle() {
    const archived = game.progress.archived;
    game.progress = {...emptyProgress(), signature:game.id, archived};
    selected = game.grid.entries[0];
    saveProgress();
    renderPuzzle();
    showMessage(['Answers cleared.', '답을 모두 지웠습니다.'], 'ok');
  }
  function clearView(next) {
    ++sessionId;
    if(refs.boardObserver) refs.boardObserver.disconnect();
    if (refs.cancelHolds) refs.cancelHolds.forEach(stop => stop());
    view = next;
    dialog.replaceChildren();
    dialog.dataset.view = next;
    refs = {};
  }
  function makeHeader(title, fromArchive) {
    const header = element('header', 'sdx-header');
    const back = button(fromArchive ? ['Archive', '보관함'] : ['Sudak', '수다크'], 'sdx-text-btn', fromArchive ? renderArchive : close);
    header.append(back, element('h2', '', title));
    if (view === 'puzzle') header.append(button(['Archive', '보관함'], 'sdx-text-btn', renderArchive));
    else header.append(button(['Current', '현재 퍼즐'], 'sdx-text-btn', () => loadCurrent(true)));
    dialog.append(header);
    if (fromArchive && view === 'puzzle') header.lastChild.hidden = true;
    refs.storage = element('p', 'sdx-storage');
    refs.storage.hidden = true;
    dialog.append(refs.storage);
    if (storageIssue) storageWarning();
  }
  function archiveDate(ms) {
    return new Date(ms).toLocaleString('en-GB', {day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit'});
  }
  async function renderArchive() {
    clearView('archive');
    makeFilmStage(false);
    makeHeader(['Archive', '보관함'], false);
    const list = element('div', 'sdx-archive-list');
    const msg = element('p', 'sdx-empty', ['Loading archive…', '보관함 불러오는 중…']);
    list.append(msg);
    dialog.append(list);
    const token = sessionId, owner = profile;
    const rows = await archiveTitles(owner);
    if (token !== sessionId) return;
    if (!rows.length) { setLabel(msg, ['Saved crosswords will appear here.', '저장한 퍼즐이 여기에 표시됩니다.']); return; }
    list.replaceChildren();
    for (const row of rows) {
      const tile = element('article', 'sdx-archive-row'), labels = element('div', 'sdx-archive-title');
      const p = readProgress(owner + '.replay.' + row.id);
      const done = Object.keys(p.solved).length;
      const started = done > 0 || Object.keys(p.drafts).length > 0;
      labels.append(element('strong', '', archiveDate(row.date)), element('span', '', [
        row.count + (row.count === 1 ? ' word' : ' words') + (started ? ' · ' + done + ' solved' : ''),
        '단어 ' + row.count + '개' + (started ? ' · ' + done + '개 완료' : '')
      ]));
      tile.append(labels);
      const openSaved = async restart => {
        const snap = await readSnapshot(owner, row.id);
        if (token !== sessionId) return;
        if (!snap) { setLabel(msg, ['Puzzle unavailable on this device.', '이 기기에서는 퍼즐을 열 수 없습니다.']); list.prepend(msg); return; }
        if (restart) writeLocal(owner + '.replay.' + row.id, emptyProgress());
        const grid = engine().connectedGrid(snap.grid, row.id);
        if (snap.count !== grid.entries.length) {
          // Retain the original archive and correct the count for its connected playing layout.
          await storeSnapshot({...snap, count: grid.entries.length});
          if (token !== sessionId) return;
        }
        setGame(grid, row.id, true);
        renderPuzzle();
      };
      if (started && done < row.count) tile.append(button(['Resume', '이어서 풀기'], 'sdx-text-btn', () => openSaved(false)));
      tile.append(button(started ? ['Restart', '다시 풀기'] : ['Solve', '풀기'], 'sdx-solid-btn', () => openSaved(true)));
      list.append(tile);
    }
  }
  async function archiveCurrent() {
    if (!game || game.archived || !game.grid.entries.length || game.saving) return;
    const snapshotGame = game, owner = profile;
    const id = game.id;
    const snap = {key: owner + ':' + id, profile: owner, id, date: Date.now(), count: game.grid.entries.length, grid: game.grid};
    game.saving = true;
    if (refs.save) refs.save.disabled = true;
    let ok = false;
    try { ok = await storeSnapshot(snap); }
    finally { snapshotGame.saving = false; }
    if (ok) {
      snapshotGame.progress.archived = true;
      const saved = readProgress(snapshotGame.key);
      if (saved.signature === snapshotGame.id) {
        saved.archived = true;
        writeLocal(snapshotGame.key, saved);
      }
    }
    if (game === snapshotGame && view === 'puzzle') {
      if (refs.save) { refs.save.disabled = ok; setLabel(refs.save, ok ? savedLabel : saveLabel); }
      showMessage(ok ? (finished() ? ['Puzzle solved and saved.', '퍼즐을 완성하고 저장했습니다.'] : ['Saved to archive.', '보관함에 저장했습니다.']) : ['Could not save on this device.', '이 기기에 저장하지 못했습니다.'], ok ? 'ok' : 'error');
    }
  }

  function buildSheet(entry) {
    const sheet = entry.sheet || 0;
    const size = game.grid.sheets ? game.grid.sheets[sheet] : game.grid;
    refs.sheet = sheet;
    refs.painted = false;
    if (refs.boardObserver) refs.boardObserver.disconnect();
    boardCells = new Map();
    const scroll = element('div', 'sdx-grid-scroll');
    scroll.tabIndex = 0;
    scroll.setAttribute('role','region');
    scroll.setAttribute('aria-label','Crossword grid. Tap a cell or choose a clue. 칸을 누르거나 힌트를 선택하세요.');
    const board = element('div', 'sdx-grid');
    board.style.setProperty('--sdx-cols', String(size.width));
    board.style.setProperty('--sdx-rows', String(size.height));
    for (const entry of game.grid.entries) {
      if ((entry.sheet || 0) !== sheet) continue;
      entry.letters.forEach((_, offset) => {
        const [x,y] = locationOf(entry, offset), key = x + ',' + y;
        if (!boardCells.has(key)) boardCells.set(key, {x, y, refs: [], number: null});
        const cell = boardCells.get(key);
        cell.refs.push({entry, offset});
        if (offset === 0) cell.number = entry.number;
      });
    }
    const frag = document.createDocumentFragment();
    boardCells.forEach(cell => {
      const square = element('button', 'sdx-cell');
      square.type = 'button';
      square.tabIndex = -1;
      square.style.setProperty('--sdx-x', String(cell.x));
      square.style.setProperty('--sdx-y', String(cell.y));
      square.dataset.xy = cell.x + ',' + cell.y;
      square.setAttribute('aria-label', cell.refs.map(v => v.entry.number + ' ' + direction(v.entry)).join(', '));
      if (cell.number != null) square.append(element('small','',cell.number));
      const glyph = element('span', 'sdx-letter');
      square.append(glyph);
      cell.el = square; cell.glyph = glyph;
      frag.append(square);
    });
    board.append(frag);
    board.addEventListener('click', evt => {
      const cell = evt.target.closest('[data-xy]');
      if (!cell) return;
      const refsHere=boardCells.get(cell.dataset.xy).refs;
      const active=refsHere.find(r=>r.entry===selected);
      const target=active && active.offset===cursor && refsHere.length===2
        ? refsHere.find(r=>r!==active) : active || refsHere.find(r=>!solved(r.entry)) || refsHere[0];
      activate(target.entry,{focus:true,offset:target.offset});
    });
    const frame = element('div', 'sdx-grid-frame');
    frame.append(board);
    scroll.append(frame);
    refs.scroll = scroll; refs.board = board;
    // Keep letters legible even when a legacy grid is wider than the phone.
    const resize = () => {
      if (!scroll.isConnected) return;
      const styles = getComputedStyle(scroll);
      const width = scroll.clientWidth - parseFloat(styles.paddingLeft) - parseFloat(styles.paddingRight);
      const cellSize = Math.max(14, Math.min(16, (width - 2) / Math.max(1, size.width)));
      board.style.setProperty('--sdx-cell', cellSize + 'px');
    };
    refs.fitBoard=resize;
    if(window.ResizeObserver){ refs.boardObserver=new ResizeObserver(resize);refs.boardObserver.observe(scroll); }
    requestAnimationFrame(resize);

    return scroll;
  }
  function makeBoard() {
    const pane = element('div', 'sdx-board-pane');
    refs.wordList = element('nav', 'sdx-word-list');
    refs.wordList.id = 'sdx-word-list';
    refs.wordList.setAttribute('aria-label', 'Clue list, 힌트 목록');
    refs.wordList.hidden = true;
    refs.wordOptions = new Map();
    for (const entry of game.grid.entries) {
      const option = element('button', '', optionLabel(entry));
      option.type = 'button';
      option.dataset.wordId = String(entry.id);
      refs.wordOptions.set(String(entry.id), option);
      refs.wordList.append(option);
    }
    refs.wordList.addEventListener('click', event => {
      const option = event.target.closest('[data-word-id]');
      if (!option) return;
      setWordListOpen(false, true);
      activate(entriesById.get(option.dataset.wordId), {center:true});
    });
    refs.wordList.addEventListener('keydown', event => {
      const options = refs.wordList.children, option = event.target;
      const index = Array.prototype.indexOf.call(options, option);
      let target;
      if (event.key === 'ArrowDown') target = options[Math.min(index + 1, options.length - 1)];
      if (event.key === 'ArrowUp') target = options[Math.max(index - 1, 0)];
      if (event.key === 'Home') target = options[0];
      if (event.key === 'End') target = options[options.length - 1];
      if (target) { event.preventDefault(); target.focus(); }
    });
    pane.append(buildSheet(selected),refs.wordList);
    return pane;
  }
  function setWordListOpen(open, returnFocus = false) {
    refs.wordList.hidden = !open;
    refs.scroll.style.visibility = open ? 'hidden' : '';
    refs.select.setAttribute('aria-expanded', String(open));
    if (open) {
      const current = refs.wordOptions.get(String(selected.id));
      current.focus({preventScroll:true});
      refs.wordList.scrollTop = current.offsetTop - (refs.wordList.clientHeight - current.offsetHeight) / 2;
    } else if (returnFocus) refs.select.focus({preventScroll:true});
  }
  function draftSlots(e) {
    const draft = game.progress.drafts[wordKey(e)];
    if (!draft || draft[0] !== e.letters.join('')) return [];
    // Old versions saved the native input string. New drafts preserve holes after editing a cell.
    return Array.isArray(draft[2]) ? draft[2] : Array.from(engine().normalizeAnswer(draft[1] || ''));
  }

  function refAt(entry, i) { return boardCells.get(locationOf(entry, i).join(',')); }
  function confirmed(cell) { return cell.refs.find(r => solved(r.entry)); }
  function displayedLetter(entry, i) {
    if (confirmed(refAt(entry, i))) return entry.letters[i];
    return draftSlots(entry)[i] || '';
  }
  function nextWritable(start, step, emptyOnly) {
    for (let i=start; i>=0 && i<selected.letters.length; i+=step) {
      if (!confirmed(refAt(selected,i)) && (!emptyOnly || !draftSlots(selected)[i])) return i;
    }
    return -1;
  }
  function paintCells(cells) {
    for (const cell of cells) {
      const active = cell.refs.find(r => r.entry === selected);
      const checked = confirmed(cell);
      const ownDraft = active || cell.refs.find(r => draftSlots(r.entry)[r.offset]);
      const glyph = checked ? (active || checked).entry.letters[(active || checked).offset] :
        ownDraft ? draftSlots(ownDraft.entry)[ownDraft.offset] || '' : '';
      if (cell.glyph.textContent !== glyph) cell.glyph.textContent = glyph;
      cell.el.classList.toggle('sdx-active', !!active);
      cell.el.classList.toggle('sdx-cursor', !!active && active.offset===cursor && !solved(selected));
      cell.el.classList.toggle('sdx-known', !!checked);
    }
  }
  function keepCursorVisible() {
    if (!selected || !refs.scroll) return;
    const cell = refAt(selected,cursor);
    if (!cell) return;
    const pane=refs.scroll, viewport=pane.getBoundingClientRect(), square=cell.el.getBoundingClientRect(), inset=8;
    if (square.left < viewport.left+inset) pane.scrollLeft += square.left-viewport.left-inset;
    else if (square.right > viewport.right-inset) pane.scrollLeft += square.right-viewport.right+inset;
    if (square.top < viewport.top+inset) pane.scrollTop += square.top-viewport.top-inset;
    else if (square.bottom > viewport.bottom-inset) pane.scrollTop += square.bottom-viewport.bottom+inset;
  }
  function changeCursor(offset, follow) {
    const old=cursor;
    cursor=Math.max(0,Math.min(selected.letters.length-1,offset));
    paintCells([refAt(selected,old),refAt(selected,cursor)].filter(Boolean));
    if (follow) keepCursorVisible();
  }
  function nativeOffset(index) {
    return Array.from(refs.input.value).slice(0,index).join('').length;
  }
  function selectionOffsets() {
    const input=refs.input;
    return [input.selectionStart,input.selectionEnd].map(pos=>Array.from(input.value.slice(0,pos == null ? input.value.length : pos)).length);
  }
  function showInput() {
    const input=refs.input;
    input.value=selected.letters.map((_,i)=>displayedLetter(selected,i)||'·').join('');
    input.setSelectionRange(nativeOffset(cursor),nativeOffset(cursor+1));
  }
  function rememberSlots(slots) {
    const key=wordKey(selected);
    if (slots.some(Boolean)) game.progress.drafts[key]=[selected.letters.join(''),slots.join(''),slots];
    else delete game.progress.drafts[key];
    saveProgress();
  }
  function wordMatches() {
    return selected.letters.every((expected, index) => {
      const typed = displayedLetter(selected, index);
      return typed === expected || studyAnswerMatches(typed, expected, selected.lang) === true;
    });
  }
  function writeLetters(text,start,end,advance) {
    const letters=Array.from(engine().normalizeAnswer(text));
    if (!letters.length || solved(selected)) { showInput(); return; }
    const n=selected.letters.length, slots=Array.from({length:n},(_,i)=>draftSlots(selected)[i]||'');
    let i=Math.min(start,n-1),written=i,pending=false;
    // A pasted French word may contain two keyboard letters for one cell (œ → oe).
    const fullMatch = letters.length > n ? studyAnswerMatches(text, selected.letters.join(''), selected.lang) : null;
    if (fullMatch === false) {
      showMessage(['Check the length and spelling.', '글자 수와 철자를 확인하세요.'],'error');
      return;
    }
    if (fullMatch) {
      selected.letters.forEach((ch,j)=>{if(!confirmed(refAt(selected,j))) slots[j]=ch;});
      written=n-1;
    } else if (letters.length===n && n>1) {
      letters.forEach((ch,j)=>{if(!confirmed(refAt(selected,j))) slots[j]=ch;});
      written=n-1;
    } else {
      if(end-start>1) for(let j=start;j<Math.min(end,n);j++) slots[j]='';
      for (const letter of letters) {
        i=nextWritable(i,1,false);
        if(i<0)break;
        const prefix = selected.lang==='fr' && ({Œ:'O', Æ:'A'})[selected.letters[i]];
        slots[i]=prefix && slots[i]===prefix && letter==='E' ? selected.letters[i] : letter;
        pending=Boolean(prefix && slots[i]===prefix);
        written=i;
        if(!pending)i++;
      }
    }
    rememberSlots(slots);
    const next=nextWritable(written+1,1,true), first=nextWritable(0,1,true);
    changeCursor(pending?written:next>=0?next:first>=0?first:written,true);
    showInput(); paintCells(selected.letters.map((_,j)=>refAt(selected,j)));
    showMessage('');
    if(advance && wordMatches()) acceptWord();
  }
  function eraseLetters(start,end,backward) {
    if (solved(selected)) return;
    const slots=Array.from({length:selected.letters.length},(_,i)=>draftSlots(selected)[i]||'');
    let pos=Math.min(start,slots.length-1);
    if(end-start>1){
      for(let i=start; i<Math.min(end,slots.length); i++) slots[i]='';
    } else {
      if (backward && (!slots[pos] || confirmed(refAt(selected,pos)))) pos=nextWritable(pos-1,-1,false);
      else if (!backward && confirmed(refAt(selected,pos))) pos=nextWritable(pos+1,1,false);
      if(pos<0)return;
      slots[pos]='';
    }
    rememberSlots(slots);
    changeCursor(pos,true);showInput();paintCells(selected.letters.map((_,j)=>refAt(selected,j)));
    showMessage('');
  }
  function switchWord(delta, focus) {
    const entries=game.grid.entries, i=entries.indexOf(selected);
    if(i<0||entries.length<2)return;
    activate(entries[(i+delta+entries.length)%entries.length],{center:true,focus});
  }
  function translatedClue(e) {
    if (e.lang !== 'fr' || !solved(e)) return e.clue;
    // The display gloss is intentionally excluded from layout signatures and saved grids.
    const divider = String(e.id).lastIndexOf(':');
    if (divider < 0) return e.clue;
    const code = e.id.slice(0, divider);
    const row = v10Entries(code).find(word => word.id === e.id && word.target === e.answer);
    return studyPairedWord(e.clue || '', row && row.ba);
  }
  function optionLabel(e) {
    return (solved(e)?'✓ ':'')+e.number+(e.direction==='down'?' ↓ ':' → ')+(languageNames[e.lang]||[]).join(' / ')+' · '+(translatedClue(e)||'No clue / 힌트 없음');
  }
  function keyboardLayout(entry) {
    if (Object.prototype.hasOwnProperty.call(alphabets, entry.lang)) return entry.lang;
    return /[а-яё]/iu.test(entry.answer) ? 'ru' : 'en';
  }
  function paintKeyboard(entry, alternate = false) {
    const lang = keyboardLayout(entry);
    const keyboard = refs.keyboard;
    if (keyboard.lang === lang && keyboard.dataset.alternate === String(alternate)) return;
    keyboard.lang = lang;
    keyboard.dataset.alternate = String(alternate);
    const extras = Array.from(extraLetters[lang]);
    const split = Math.ceil(extras.length / 2);
    const symbols = extras.length > 5
      ? ['1234567890', extras.slice(0, split), extras.slice(split)]
      : ['12345', '67890', extras];
    const rows = alternate ? symbols : alphabets[lang];
    const content = document.createDocumentFragment();
    rows.forEach((letters, index) => {
      const row = element('div', 'sdx-key-row');
      for (const letter of letters) {
        const key = element('button', 'sdx-key', letter.toLocaleUpperCase(lang));
        key.type = 'button';
        key.dataset.letter = letter;
        row.append(key);
      }
      if (index === 2) {
        const layer = element('button', 'sdx-key sdx-function-key', alternate ? (lang === 'ba' || lang === 'ru' ? 'АБВ' : 'ABC') : extras.length ? '123 / ' + extras[0].toLocaleUpperCase(lang) : '123');
        layer.type = 'button';
        layer.dataset.layer = '';
        layer.setAttribute('aria-label', alternate ? 'Letters, 기본 문자' : 'Numbers and more letters, 숫자 및 추가 문자');
        const erase = element('button', 'sdx-key sdx-function-key', '⌫');
        erase.type = 'button';
        erase.dataset.erase = '';
        erase.setAttribute('aria-label', 'Delete letter, 글자 지우기');
        row.prepend(layer);
        row.append(erase);
      }
      content.append(row);
    });
    keyboard.replaceChildren(content);
  }
  function makeKeyboard() {
    const keyboard = element('div', 'sdx-keyboard');
    keyboard.id = 'sdx-keyboard';
    keyboard.setAttribute('role', 'group');
    keyboard.setAttribute('aria-label', 'Crossword keyboard, 퍼즐 키보드');
    keyboard.addEventListener('pointerdown', event => {
      if (event.target.closest('button')) event.preventDefault();
    });
    keyboard.addEventListener('click', event => {
      const key = event.target.closest('button');
      if (!key || !selected) return;
      if (key.hasAttribute('data-layer')) {
        paintKeyboard(selected, keyboard.dataset.alternate !== 'true');
        return;
      }
      if (solved(selected)) return;
      const [start, end] = selectionOffsets();
      if (key.hasAttribute('data-erase')) eraseLetters(start, end, true);
      else writeLetters(key.dataset.letter, start, end, true);
    });
    refs.keyboard = keyboard;
    return keyboard;
  }
  function activate(entry, opts={}) {
    if(!entry)return;
    const previous = selected;
    selected=entry;
    if ((entry.sheet || 0) !== refs.sheet) {
      const old = refs.scroll;
      old.replaceWith(buildSheet(entry));
    }
    if (refs.nativeMode) refs.input.readOnly = solved(entry);
    const first=nextWritable(0,1,true);
    cursor=Number.isInteger(opts.offset)?opts.offset:first>=0?first:0;
    refs.input.setAttribute('aria-disabled', String(solved(entry)));
    refs.input.lang=languageNames[entry.lang]?entry.lang:'';
    refs.submit.disabled=solved(entry);
    refs.nativeButton.disabled = finished();
    if (!refs.wordList.hidden) setWordListOpen(false, refs.wordList.contains(document.activeElement));
    if (previous) refs.wordOptions.get(String(previous.id)).removeAttribute('aria-current');
    refs.wordOptions.get(String(entry.id)).setAttribute('aria-current', 'true');
    refs.select.value=String(entry.id);
    refs.number.textContent=entry.number+(entry.direction==='down'?' ↓':' →');
    refs.number.setAttribute('aria-label',entry.number+' '+direction(entry));
    setLabel(refs.language, languageNames[entry.lang] || entry.section || '');
    const length = entry.letters.length;
    setLabel(refs.length, [length + (length === 1 ? ' letter' : ' letters'), length + '글자']);
    refs.clueDetails.open = false;
    setLabel(refs.clue, translatedClue(entry) || ['No clue in Sudak.', '수다크에 힌트가 없습니다.']);
    const total=game.grid.entries.length, done=Object.keys(game.progress.solved).length;
    refs.progress.textContent=done+' / '+total;
    refs.meter.value=done; refs.meter.max=total;
    refs.meter.setAttribute('aria-label',done+' of '+total+' solved, '+total+'개 중 '+done+'개 완료');
    showMessage(finished()?solvedLabel:solved(entry)?['Solved.', '정답입니다.']:'',solved(entry)?'ok':'');
    if (refs.painted && previous) {
      const changed = new Set();
      for (const word of [previous, entry]) {
        word.letters.forEach((_, offset) => changed.add(refAt(word, offset)));
      }
      paintCells(changed);
    } else {
      paintCells(boardCells.values());
      refs.painted = true;
    }
    paintKeyboard(entry, previous && keyboardLayout(previous) === keyboardLayout(entry) && refs.keyboard.dataset.alternate === 'true');
    showInput();saveProgress();
    if(opts.center)keepCursorVisible();
    if(opts.focus&&!solved(entry)){refs.input.focus({preventScroll:true});showInput();}
  }
  function acceptWord() {
    if(!selected||solved(selected))return;
    const k=wordKey(selected);
    game.progress.solved[k]=selected.letters.join('');
    delete game.progress.drafts[k];
    refs.wordOptions.get(String(selected.id)).textContent=optionLabel(selected);
    const all=game.grid.entries,i=all.indexOf(selected);
    const next=all.slice(i+1).concat(all.slice(0,i)).find(e=>!solved(e));
    activate(next||selected,{center:true,focus:!!next && document.activeElement===refs.input});
    if(next)showMessage(['Correct. Next word.', '정답입니다. 다음 단어를 풀어 보세요.'],'ok');
    else{
      if (refs.nativeMode) setNativeKeyboard(false);
      refs.input.blur();
      if(!game.archived&&!game.progress.archived)archiveCurrent();
      else showMessage(solvedLabel,'ok');
    }
  }
  function submit(event) {
    event.preventDefault();
    if(!selected||solved(selected))return;
    if(wordMatches()){acceptWord();return;}
    const blank=nextWritable(0,1,true);
    if(blank>=0){changeCursor(blank,true);showMessage(['Fill the empty cells.', '빈칸을 채우세요.'],'error');}
    else showMessage(['Check the spelling.', '철자를 확인하세요.'],'error');
    refs.input.focus({preventScroll:true});showInput();
  }
  function bindTyping(input) {
    // The on-screen iPhone keyboard can send beforeinput without a keydown.
    // Leave IME composition in the field until the user commits their text.
    let composing = false, compositionRange, pendingEdit;
    function applyNative(type, data, range) {
      const [start, end] = range;
      if (type.startsWith('delete')) eraseLetters(start, end, !type.includes('Forward'));
      else if (type === 'insertLineBreak' || type === 'insertParagraph') submit({preventDefault() {}});
      else if (data) writeLetters(data, start, end, true);
      showInput();
    }
    input.addEventListener('compositionstart', () => {
      if (!refs.nativeMode) return;
      composing = true;
      compositionRange = selectionOffsets();
    });
    input.addEventListener('compositionend', event => {
      if (!composing) return;
      composing = false;
      pendingEdit = null;
      applyNative('insertText', event.data, compositionRange);
    });
    input.addEventListener('beforeinput', event => {
      if (!refs.nativeMode || composing || event.isComposing) return;
      const type = event.inputType || 'insertText';
      if (type === 'insertFromComposition') { if (event.cancelable) event.preventDefault(); return; }
      const range = selectionOffsets();
      if (event.cancelable && (type.startsWith('delete') || event.data != null || /LineBreak|Paragraph/.test(type))) {
        event.preventDefault();
        applyNative(type, event.data, range);
      } else {
        pendingEdit = {range, value:input.value, start:input.selectionStart, end:input.selectionEnd};
      }
    });
    input.addEventListener('input', event => {
      if (!refs.nativeMode || composing || event.isComposing) return;
      const edit = pendingEdit;
      pendingEdit = null;
      const type = event.inputType || 'insertText';
      if (type === 'insertFromComposition') { showInput(); return; }
      let data = event.data;
      if (edit && data == null && type.startsWith('insert')) {
        data = input.value.slice(edit.start, input.value.length - (edit.value.length - edit.end));
      }
      applyNative(type, data, edit ? edit.range : [cursor, cursor + 1]);
    });
    input.addEventListener('paste',event=>{
      if(!event.clipboardData || solved(selected))return;
      event.preventDefault();
      const [start,end]=selectionOffsets();
      writeLetters(event.clipboardData.getData('text'),start,end,true);
    });
    input.addEventListener('click',()=>{
      if(solved(selected))return;
      const [start,end]=selectionOffsets();
      if(end-start>1)return;
      changeCursor(start,true);showInput();
    });
    input.addEventListener('keydown',event=>{
      if(event.isComposing || event.metaKey || event.ctrlKey || event.altKey)return;
      const [start,end]=selectionOffsets();
      if(event.key==='Enter') { submit(event); return; }
      if(event.key==='Backspace' || event.key==='Delete'){
        event.preventDefault();eraseLetters(start,end,event.key==='Backspace');return;
      }
      if(Array.from(event.key).length===1 && engine().normalizeAnswer(event.key)){
        event.preventDefault();writeLetters(event.key,start,end,true);return;
      }
      const backwards=event.key==='ArrowLeft'||event.key==='ArrowUp';
      if(backwards||event.key==='ArrowRight'||event.key==='ArrowDown'){
        if(event.shiftKey||event.metaKey||event.ctrlKey||event.altKey)return;
        event.preventDefault();changeCursor(cursor+(backwards?-1:1),true);showInput();
      }
    });
  }
  function makeEditor() {
    const editor=element('section','sdx-editor');
    const bar=element('div','sdx-cluebar'), labels=element('div','sdx-clue-labels');
    refs.number=element('strong','sdx-number');
    const meta=element('span','sdx-meta');
    refs.language=element('span');refs.length=element('span');meta.append(refs.language,refs.length);
    labels.append(refs.number,meta);
    const navigation=element('div','sdx-direction-controls');
    const prev=button('‹','sdx-step',()=>switchWord(-1,false)),next=button('›','sdx-step',()=>switchWord(1,false));
    for (const step of [prev, next]) {
      step.addEventListener('pointerdown', event => {
        if (document.activeElement === refs.input) event.preventDefault();
      });
    }
    prev.setAttribute('aria-label','Previous clue, 이전 힌트');next.setAttribute('aria-label','Next clue, 다음 힌트');
    refs.select=button(['Clues', '힌트'],'sdx-select',()=>setWordListOpen(refs.wordList.hidden));
    refs.select.setAttribute('aria-label','Choose a clue, 힌트 선택');
    refs.select.setAttribute('aria-expanded','false');
    refs.select.setAttribute('aria-controls','sdx-word-list');
    navigation.append(prev,refs.select,next);
    prev.disabled=next.disabled=game.grid.entries.length<2;
    bar.append(labels,navigation);
    refs.clueDetails=element('details','sdx-clue-detail');
    const clueSummary=element('summary');
    refs.clue=element('span','sdx-clue');refs.clue.id='sdx-current-clue';
    clueSummary.append(refs.clue);refs.clueDetails.append(clueSummary);
    const form=element('form','sdx-form');
    refs.input=element('input','sdx-answer');
    Object.assign(refs.input,{type:'text',readOnly:true,inputMode:'none',autocomplete:'off',spellcheck:false});
    refs.input.setAttribute('autocorrect','off');refs.input.setAttribute('autocapitalize','off');
    refs.input.setAttribute('aria-label','Selected word, 선택한 단어');refs.input.setAttribute('aria-describedby',refs.clue.id);
    bindTyping(refs.input);form.addEventListener('submit',submit);
    refs.submit=element('button','sdx-solid-btn',['Check', '확인']);refs.submit.type='submit';
    form.append(refs.input,refs.submit);
    refs.status=element('p','sdx-feedback');refs.status.setAttribute('role','status');
    editor.append(bar,refs.clueDetails,form,refs.status);
    return editor;
  }
  function setNativeKeyboard(enabled) {
    const input = refs.input;
    if (!input) return;
    if (enabled && solved(selected)) {
      const unanswered = game.grid.entries.find(entry => !solved(entry));
      if (!unanswered) return;
      activate(unanswered, {center:true});
    }
    // An already-focused readonly field must be refocused as an editable field
    // in the trusted release handler for Safari to summon its software keyboard.
    input.blur();
    refs.nativeMode = enabled;
    input.readOnly = !enabled;
    input.inputMode = enabled ? 'text' : 'none';
    refs.nativeButton.setAttribute('aria-pressed', String(enabled));
    syncKeyboardVisibility(enabled || readLocal(profile + '.keyboard-hidden') === true);
    if (enabled) { input.focus({preventScroll:true}); showInput(); }
  }

  function makeFilmControls(hasKeys) {
    const controls = element('div', 'sdx-film-controls');
    controls.setAttribute('role', 'group');
    controls.setAttribute('aria-label', 'Crossword, 십자말풀이');
    refs.cancelHolds = [];
    function add(label, ko, key, seconds, action, onRelease = false) {
      const control = element('button', 'sdx-film-action', label ? [label + ' · ' + seconds + 's', ko + ' · ' + seconds + '초'] : '');
      control.type = 'button';
      control.setAttribute('data-sdx-' + key, '');
      control.setAttribute('aria-label', label + '. Hold for ' + seconds + ' seconds. ' + ko + ', ' + seconds + '초간 길게 누르기');
      control.title = label + ' · ' + seconds + ' s';
      control.style.setProperty('--sdx-hold-time', seconds + 's');
      refs.cancelHolds.push(bindHold(control, seconds * 1000, action, {onRelease}));
      controls.append(control);
      return control;
    }
    add('Refresh', '새로고침', 'refresh', 3, refreshFromCards);
    if (hasKeys) {
      add('Erase', '모두 지우기', 'erase', 5, erasePuzzle);
      refs.nativeButton = add('iPhone keys', '아이폰 키보드', 'native-keyboard', 2, () => {
        setNativeKeyboard(!refs.nativeMode);
      }, true);
      refs.nativeButton.setAttribute('aria-pressed', 'false');
      refs.toggle = add('', '', 'app-keyboard', 2, () => {
        const hidden = !refs.keyboard.hidden;
        if (refs.nativeMode) setNativeKeyboard(false);
        writeLocal(profile + '.keyboard-hidden', hidden);
        syncKeyboardVisibility(hidden);
      });
      refs.toggle.classList.add('sdx-key-toggle');
      refs.toggle.setAttribute('aria-controls', 'sdx-keyboard');
    }
    return controls;
  }
  function makeFilmStage(hasKeys) {
    refs.stage = element('div', 'sdx-film-stage');
    refs.film = element('div', 'sdx-film sudak-video-controls');
    refs.stage.append(refs.film);
    if (view === 'puzzle') refs.film.append(makeFilmControls(hasKeys));
    else refs.film.setAttribute('aria-hidden', 'true');
    dialog.append(refs.stage);
    fitViewport();
  }
  function syncKeyboardVisibility(hidden) {
    refs.keyboard.hidden = hidden;
    const label = (hidden ? 'Show' : 'Hide') + ' keys', ko = '키보드 ' + (hidden ? '표시' : '숨기기');
    setLabel(refs.toggle, [label + ' · 2s', ko + ' · 2초']);
    refs.toggle.title = (hidden ? 'Show' : 'Hide') + ' Study keyboard · 2 s';
    refs.toggle.setAttribute('aria-expanded', String(!hidden));
    refs.toggle.setAttribute('aria-label', refs.toggle.title + '. ' + ko + ', 2초간 길게 누르기');
    fitViewport();
  }
  function renderPuzzle() {
    clearView('puzzle');
    makeFilmStage(!!game.grid.entries.length);
    makeHeader(['Crossword', '십자말풀이'], game.archived);
    if (!game.grid.entries.length) {
      dialog.append(element('p','sdx-empty',game.grid.unplacedCount
        ? ['These words have no letters or sounds in common.', '이 단어들은 공통된 글자나 소리가 없습니다.']
        : ['Add words to Sudak to start a crossword.', '퍼즐을 시작하려면 수다크에 단어를 추가하세요.']));
      return;
    }
    const tools = element('div','sdx-grid-tools');
    const summary=element('div','sdx-summary');
    summary.append(element('span','',game.archived ? ['Archived', '보관함'] : ['Solved', '완료']));
    refs.progress=element('strong','sdx-progress');
    refs.meter=element('progress','sdx-meter');
    summary.append(refs.progress,refs.meter);tools.append(summary);
    if (!game.archived) {
      refs.save = button(game.progress.archived ? savedLabel : saveLabel,'sdx-link',archiveCurrent);
      refs.save.disabled = !!game.progress.archived; tools.append(refs.save);
    }
    const main = element('main','sdx-play');
    const dock = element('div','sdx-dock');
    dock.append(makeEditor(),makeKeyboard());
    main.append(makeBoard(),dock);
    dialog.querySelector('.sdx-header').insertBefore(tools,dialog.querySelector('.sdx-header').lastElementChild);
    dialog.append(main);
    syncKeyboardVisibility(readLocal(profile + '.keyboard-hidden') === true);
    activate(selected);
    const token = sessionId;
    requestAnimationFrame(() => { if (sessionId === token) { refs.fitBoard(); keepCursorVisible(); } });
  }

  function fitViewport() {
    if (!dialog) return;
    const vp = window.visualViewport;
    const height = vp ? vp.height : innerHeight;
    dialog.dataset.compact = String(height < 480);
    dialog.style.setProperty('--sdx-vh', height + 'px');
    dialog.style.setProperty('--sdx-top', (vp ? vp.offsetTop : 0) + 'px');
    const width = vp ? vp.width : innerWidth;
    dialog.style.width = width + 'px';
    dialog.style.left = (vp ? vp.offsetLeft : 0) + 'px';
    if (refs.stage && dialog.hasAttribute('open')) {
      const css = getComputedStyle(dialog);
      const safe = {top: parseFloat(css.paddingTop) || 0, right: parseFloat(css.paddingRight) || 0,
        bottom: parseFloat(css.paddingBottom) || 0, left: parseFloat(css.paddingLeft) || 0};
      const {video} = window.StudyPipFrame.layout(width, height, safe);
      // The floating window stays at the user's calibration. When it is low,
      // the board can use the space above it and leave the editor below it.
      const landscape = width > height && height <= 600;
      const keyHeight = landscape ? Math.max(22, Math.min(height * .065, 32)) : Math.max(33, Math.min(height * .048, 44));
      const dockSpace = (landscape ? 52 : 66) + (refs.keyboard && refs.keyboard.hidden ? 0 : 3 * keyHeight + 12);
      const playSpace = landscape ? 26 + dockSpace : 34 + dockSpace + Math.min(90, height * .16);
      const bottom = video.y + video.height;
      const below = Math.max(0, height - safe.bottom - bottom - 4);
      const above = Math.max(0, video.y - safe.top - 4);
      const split = !!refs.toggle && below < playSpace && above > Math.max(80, below - dockSpace + 8);
      dialog.dataset.split = String(split);
      if (split) {
        dialog.style.setProperty('--sdx-after-board', (height - safe.bottom - video.y + 4) + 'px');
        dialog.style.setProperty('--sdx-dock-space', below + 'px');
      }
      refs.film.dataset.narrow = String(video.width < 200);
      Object.assign(refs.film.style, {top: video.y + 'px', left: video.x + 'px',
        width: video.width + 'px', height: video.height + 'px', borderRadius: video.radius + 'px'});
      refs.stage.style.height = Math.ceil(bottom + 4) + 'px';
    }
    if (refs.fitBoard) refs.fitBoard();
  }
  function ensureDialog() {
    if (dialog) return;
    dialog = element('dialog','sdx-dialog');
    dialog.setAttribute('aria-label','Sudak crosswords, 수다크 십자말풀이');
    dialog.addEventListener('close', afterClose);
    dialog.addEventListener('cancel', event => {
      if (refs.wordList && !refs.wordList.hidden) {
        event.preventDefault();
        setWordListOpen(false, true);
      }
    });
    document.body.append(dialog);
    window.addEventListener('hashchange', () => { if (view) close(); });
    window.addEventListener('resize', fitViewport);
    if (window.visualViewport) {
      visualViewport.addEventListener('resize', fitViewport);
      visualViewport.addEventListener('scroll', fitViewport);
    }
  }
  function afterClose() {
    ++sessionId;
    if(refs.boardObserver) refs.boardObserver.disconnect();
    if (refs.cancelHolds) refs.cancelHolds.forEach(stop => stop());
    view = null; game = null; entriesById = null; boardCells = null; selected = null; refs = {};
    document.documentElement.classList.remove('sdx-open');
    if (dialog) dialog.replaceChildren();
    if (launcher && launcher.isConnected) launcher.focus({preventScroll:true});
  }
  function close() {
    if (!dialog || !view) return;
    if (typeof dialog.close === 'function') dialog.close();
    else { dialog.removeAttribute('open'); afterClose(); }
  }
  function open() {
    if (!source || view) return;
    ensureDialog(); fitViewport();
    view = 'opening';
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open','');
    document.documentElement.classList.add('sdx-open');
    profile = readKey();
    const token = sessionId;
    const busy = element('p','sdx-empty',['Building crossword…', '퍼즐 만드는 중…']);
    dialog.replaceChildren(busy);
    requestAnimationFrame(() => {
      if (token !== sessionId || !view || !dialog.hasAttribute('open')) return;
      loadCurrent(true);
      const heading = dialog.querySelector('h2');
      if (heading) { heading.tabIndex = -1; heading.focus({preventScroll:true}); }
    });
  }
  function mount(el, options) {
    if (!el || !options || typeof options.getEntries !== 'function') return;
    source = options; launcher = el;
    if (mounted.has(el)) return;
    mounted.add(el);
    el.type = 'button'; el.classList.add('sdx-launch');
    el.setAttribute('aria-label','Crossword. Hold for 2 seconds. 십자말풀이, 2초간 길게 누르기');
    const hint = element('small', '', '십자말풀이 · 2초간 길게 누르기');
    hint.lang = 'ko';
    el.replaceChildren(element('strong', '', 'Crossword · 2s'), hint);
    bindHold(el, 2000, open, {assistiveClick:true});
  }

  function bindHold(el, duration, action, {onRelease = false, assistiveClick = false} = {}) {
    let timer = 0, pointer = null, startX, startY, key = null, started = 0, touch = false;
    let waitingForTouchEnd = false, refocusAfterClick = false;
    function additionalPointer(event) {
      if (pointer !== event.pointerId) stop();
    }
    function stop() {
      clearTimeout(timer); timer = 0; pointer = null; key = null; touch = waitingForTouchEnd = false;
      el.classList.remove('sdx-holding');
      document.removeEventListener('pointerdown', additionalPointer, true);
      window.removeEventListener('pagehide', stop);
      window.removeEventListener('blur', stop); document.removeEventListener('visibilitychange', stop);
    }
    function run() {
      stop();
      if (el.isConnected && !el.disabled && !document.hidden) action();
    }
    function start() {
      refocusAfterClick = false;
      started = performance.now();
      el.classList.add('sdx-holding');
      document.addEventListener('pointerdown', additionalPointer, true);
      window.addEventListener('pagehide', stop); window.addEventListener('blur', stop);
      document.addEventListener('visibilitychange', stop);
      if (!onRelease) timer = setTimeout(run, duration);
    }
    function release() {
      if (onRelease && performance.now() - started >= duration) {
        run();
        refocusAfterClick = !!refs.nativeMode;
      } else stop();
    }
    el.addEventListener('pointerdown', e => {
      if (!e.isPrimary || e.button !== 0 || pointer !== null || key !== null) return;
      pointer = e.pointerId; startX = e.clientX; startY = e.clientY;
      try { el.setPointerCapture(pointer); } catch (err) {}
      start();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== pointer) return;
      const box = el.getBoundingClientRect();
      if (Math.hypot(e.clientX-startX, e.clientY-startY)>12 || e.clientX<box.left || e.clientX>box.right || e.clientY<box.top || e.clientY>box.bottom) stop();
    });
    // Use touchend itself for native keyboard focus. Suppress the following
    // compatibility mouse sequence so it cannot move focus back to the button.
    el.addEventListener('touchstart', e => { if (onRelease && pointer !== null && e.touches.length === 1) touch = true; });
    el.addEventListener('touchend', e => {
      if (onRelease && pointer !== null && touch) {
        if (e.cancelable) e.preventDefault();
        release();
      }
    }, {passive:false});
    el.addEventListener('pointerup', e => {
      if (e.pointerId !== pointer) return;
      if (onRelease && touch) waitingForTouchEnd = true;
      else release();
    });
    el.addEventListener('touchcancel', stop);
    el.addEventListener('pointercancel', e => { if (e.pointerId === pointer) stop(); });
    el.addEventListener('lostpointercapture', e => { if (e.pointerId === pointer && !waitingForTouchEnd) stop(); });
    el.addEventListener('contextmenu', e => e.preventDefault());
    el.addEventListener('keydown', e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault();
      if (e.repeat || pointer !== null || key !== null) return;
      key = e.key; start();
    });
    el.addEventListener('keyup', e => {
      if (e.key !== ' ' && e.key !== 'Enter') return;
      e.preventDefault(); if (key === e.key) release();
    });
    el.addEventListener('blur', () => { if (key) stop(); });
    el.addEventListener('click', e => {
      if (refocusAfterClick && refs.nativeMode) {
        refocusAfterClick = false;
        refs.input.focus({preventScroll:true});
        showInput();
      } else if (assistiveClick && e.detail === 0 && pointer === null && !key) action();
    });
    return stop;
  }
  function refresh() {
    if (!view || view === 'opening') return;
    if (readKey() !== profile) { loadCurrent(true); return; }
    if (view === 'puzzle' && game && !game.archived) loadCurrent(false);
  }
  window.SudakCrossword = Object.freeze({mount, refresh, open, close});
}());
