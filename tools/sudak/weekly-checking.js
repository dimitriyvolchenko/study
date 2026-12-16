// Mixed, per-day practice. Lesson attempts and individual pack scores stay independent.
(function () {
  'use strict';
  const {pair} = window.StudyWeek;
  const labels = {
    en:pair('English','영어'), fr:pair('French','프랑스어'),
    ba:pair('Bashkir','바시키르어'), ru:pair('Russian','러시아어')
  };
  let active;

  function mixed(indices) {
    const copy = indices.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  // A few definitions contain the answer verbatim. Keep the rest of the clue.
  // Avoid compiling a different Unicode expression for every item in large packs.
  function conceal(text, alternatives) {
    const value = String(text || '').trim(), lower = value.toLowerCase();
    const found = alternatives.filter(a => a.trim() && lower.includes(a.toLowerCase()));
    if (!found.length) return value;
    const pattern = found.map(a => a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const exposed = new RegExp('(^|[^\\p{L}\\p{N}])(?:' + pattern + ')(?=$|[^\\p{L}\\p{N}])', 'giu');
    return value.replace(exposed, '$1…');
  }

  function collect(codes) {
    const words = [], missing = [], lessons = [];
    for (const code of new Set(codes)) {
      const entries = v10Entries(code);
      const before = words.length;
      const section = SECBYID[v7Item(code)?.sec];
      const source = PKG_MEM[PKG_CODE[code]]?.[code] || EMBED[code]?.textContent;
      const originals = v10CFG(source)?.words;
      entries.forEach((entry, i) => {
        if (!entry.target.trim()) return;
        const original = originals?.[Number(entry.id.slice(entry.id.lastIndexOf(':') + 1))];
        const clar = original?.target === entry.target ? v10Text(original.clar) : '';
        const lang = studyWordLanguage(entry, section);
        const answers = [entry.target, ...(entry.alt || [])];
        let cue = conceal(entry.translation, answers), hint = conceal(clar, answers);
        if (!cue || cue === '…') {
          cue = hint || conceal(PACKS[code]?.[i]?.[0], answers) || 'Word ' + (i + 1) + ' · 단어 ' + (i + 1);
          hint = '';
        }
        words.push({...entry, lang, cue, hint: hint === cue || hint === '…' ? '' : hint});
      });
      (words.length > before ? lessons : missing).push(code);
    }
    return {words, lessons, missing};
  }

  function grade(typed, word) {
    // The English lesson reader accepts infinitives with or without "to".
    const normalize = text => word.lang === 'en' ? text.trim().replace(/^to\s+/i, '') : text;
    const answer = normalize(typed);
    let best = 0;
    for (const target of [word.target, ...(word.alt || [])]) {
      if (target.trim()) best = Math.max(best, studyPackGrade(answer, normalize(target), word));
    }
    return best;
  }

  function open(codes, packDay, opener) {
    if (active) active();
    const {words, lessons, missing} = collect(codes);
    const profile = CURP, day = packDay || todayISO(), signature = v10Signature(words);
    // A dated review must not replace a paused Sudak round or another date's draft.
    const key = packDay ? 'study.packs.checking.v1.' + profile + '.' + day :
      'study.sudak.checking.v1.' + profile;
    const origin = opener || document.activeElement;
    const back = packDay ? ['Back to Packs','팩으로 돌아가기'] : ['Back to Sudak','수다크로 돌아가기'];
    const dateLine = packDay ? '<small class="wc28-date">'+
      pair(StudyWeek.dayName(day)+' · '+StudyWeek.stamp(day)+' '+day.slice(0,4),
        day.slice(0,4)+'년 '+StudyWeek.ko.stamp(day)+' '+StudyWeek.ko.dayName(day))+'</small>' : '';
    const dialog = document.createElement('dialog');
    dialog.id = 'sudak-checking';
    dialog.lang = 'en';
    dialog.setAttribute('aria-labelledby', 'wc28-heading');
    dialog.setAttribute('aria-modal', 'true');
    dialog.innerHTML = '<div class="wc28-wrap">' +
      '<header><h2 id="wc28-heading">'+pair('Checking','복습 테스트')+dateLine+'</h2>' +
      '<button type="button" data-checking="close" aria-label="'+back[0]+'">✕</button></header>' +
      '<div class="wc28-stage"></div></div>';
    const stage = dialog.querySelector('.wc28-stage');
    const button = name => dialog.querySelector('[data-checking="' + name + '"]');
    const refocus = el => el?.focus({preventScroll: true});
    const note = missing.length ? '<p class="wc28-note">' + pair('No questions for','문제가 없는 수업') + ' · ' +
      missing.map(esc).join(', ') + '</p>' : '';
    const viewport = window.visualViewport;
    let round, restored = false;
    const all = words.map((_, i) => i);

    // A draft belongs only to this device, profile, date and exact set of questions.
    // The shared progress payload receives a score only after the entire round.
    function saveDraft() {
      try {
        if (round) localStorage.setItem(key, JSON.stringify({day, signature, round}));
        else localStorage.removeItem(key);
      } catch (_) {}
    }

    function restoreDraft() {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        if (data?.day !== day || data.signature !== signature) return;
        const r = data.round;
        if (!Array.isArray(r.order) || !Array.isArray(r.marks) || r.marks.length !== words.length ||
            !Number.isInteger(r.index) || r.index < 0 || r.index >= r.order.length ||
            new Set(r.order).size !== r.order.length || !r.order.every(i => Number.isInteger(i) && words[i]) ||
            (!r.retry && r.order.length !== words.length) ||
            !r.marks.every(g => [null, 0, 1, 2].includes(g)) || !Number.isInteger(r.tries) ||
            ![0, 1].includes(r.miss) || typeof r.text !== 'string') return;
        const pending = new Set(r.order.slice(r.index));
        if (r.marks.some((mark, i) => mark === null && !pending.has(i))) return;
        round = r;
        restored = true;
      } catch (_) {}
    }

    function fit() {
      if (!viewport || !dialog.isConnected) return;
      dialog.style.height = viewport.height + 'px';
      dialog.style.top = viewport.offsetTop + 'px';
      dialog.style.left = viewport.offsetLeft + 'px';
      dialog.style.width = viewport.width + 'px';
      const input = stage.querySelector('input');
      if (input && input === document.activeElement) {
        const bottom = input.getBoundingClientRect().bottom - dialog.getBoundingClientRect().bottom;
        if (bottom > -8) dialog.scrollTop += bottom + 8;
      }
    }
    function close() {
      if (active !== close) return;
      if (round) saveDraft();
      active = null;
      viewport?.removeEventListener('resize', fit);
      viewport?.removeEventListener('scroll', fit);
      window.removeEventListener('hashchange', close);
      window.removeEventListener('popstate', close);
      window.removeEventListener('pagehide', saveDraft);
      document.removeEventListener('visibilitychange', background);
      document.documentElement.classList.remove('wc28-open');
      if (dialog.open && dialog.close) dialog.close();
      dialog.remove();
      if (origin?.isConnected) refocus(origin);
    }
    function background() {
      if (document.hidden) saveDraft();
      else if (profile !== CURP || (!packDay && day !== todayISO())) close();
    }

    function showQuestion() {
      const r = round;
      const idx = r.order[r.index], word = words[idx], done = r.marks[idx] !== null;
      const position = r.index + 1, total = r.order.length;
      const label = labels[word.lang] || pair('Answer','답');
      stage.innerHTML = '<div class="wc28-meta"><span>' +
        (r.retry ? pair('Review mistakes','오답 복습') : pair('Word quiz','단어 퀴즈')) +
        '</span><b>' + position + ' / ' + total + '</b></div>' +
        '<progress aria-label="Quiz progress" value="' + (r.index + Number(done)) + '" max="' + total + '"></progress>' +
        '<section class="wc28-card"><div class="wc28-tags">' + label + '<b>' + esc(word.code) + '</b></div>' +
        '<label id="wc28-cue" for="wc28-answer"' + (word.cue.length > 54 ? ' class="wc28-long"' : '') + '>' + esc(word.cue) + '</label>' +
        (word.hint ? '<p class="wc28-hint">' + esc(word.hint) + '</p>' : '') +
        '<div class="wc28-row"><input type="text" id="wc28-answer" autocomplete="off" autocapitalize="off" ' +
        'autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Answer · 답" lang="' + esc(word.lang) + '">' +
        '<button data-checking="submit" type="button" aria-label="Check answer">✓</button>' +
        '<button data-checking="next" type="button" aria-label="Skip">→</button></div>' +
        '<div role="status" aria-live="polite" class="wc28-feedback"></div>' +
        '<button type="button" data-checking="reveal">' + pair('Show answer','정답 보기') + '</button></section>' +
        '<p class="wc28-note wc28-guide">' + pair('✓ Check · → Skip','✓ 확인 · → 건너뛰기') + '</p>' + note +
        (restored ? '<button type="button" data-checking="reset">' + pair('Start over','처음부터 다시 시작') + '</button>' : '');
      const input = stage.querySelector('input');
      const submit = button('submit'), next = button('next'), reveal = button('reveal');
      const feed = stage.querySelector('.wc28-feedback');
      const guide = stage.querySelector('.wc28-guide');
      input.value = r.text;
      dialog.scrollTop = 0;

      function showAnswer(mark) {
        r.marks[idx] = mark;
        submit.disabled = input.disabled = reveal.hidden = true;
        next.classList.add('wc28-ready');
        const [en,ko] = position === total ? ['View results','결과 보기'] : ['Next word','다음 단어'];
        next.setAttribute('aria-label', en);
        guide.innerHTML = '→ ' + pair(en, ko);
        stage.querySelector('progress').value = position;
        feed.className = 'wc28-feedback ' + (mark === 2 ? 'wc28-ok' : 'wc28-error');
        feed.innerHTML = '<span>' + (mark === 2 ? pair('Correct!', '정답입니다!') : pair('Correct answer', '정답')) + '</span>' +
          '<strong lang="' + esc(word.lang) + '">' + studyPairedWordHTML(word.target, word.ba) + '</strong>' +
          (word.ipa ? '<small>[' + esc(word.ipa) + ']</small>' : '');
        if (!document.hidden) refocus(next);
        feed.scrollIntoView({block: 'nearest'});
        saveDraft();
      }

      function check() {
        if (input.disabled) return;
        if (!input.value.trim()) { input.focus(); return; }
        r.text = input.value;
        r.tries++;
        const mark = grade(input.value, word);
        if (mark === 2) { showAnswer(mark); return; }
        r.miss = mark;
        input.setAttribute('aria-invalid', 'true');
        feed.className = 'wc28-feedback wc28-error';
        feed.innerHTML = pair(
          (mark === 1 ? 'Almost! Check your spelling.' : 'Try again.') + ' · Attempt ' + r.tries,
          (mark === 1 ? '거의 맞았어요! 철자를 확인하세요.' : '다시 시도하세요.') + ' · ' + r.tries + '번째 시도');
        input.focus();
        feed.scrollIntoView({block: 'nearest'});
      }
      input.oninput = () => {
        r.text = input.value;
        input.removeAttribute('aria-invalid');
        feed.textContent = '';
      };
      input.onkeydown = event => {
        if (event.key === 'Enter' && !event.isComposing) {
          event.preventDefault();
          if (!event.repeat) check();
        }
      };
      submit.onclick = check;
      reveal.onclick = () => showAnswer(r.miss);
      next.onclick = () => {
        if (r.marks[idx] === null) r.marks[idx] = r.miss;
        r.index++;
        r.tries = r.miss = 0;
        r.text = '';
        if (r.index === total) finish();
        else { saveDraft(); showQuestion(); }
      };
      if (restored) button('reset').onclick = () => start();
      if (done) showAnswer(r.marks[idx]);
      else { refocus(input); fit(); }
    }

    function start(mistakes, previous) {
      const marks = previous ? previous.slice() : all.map(() => null);
      if (mistakes) mistakes.forEach(i => { marks[i] = null; });
      round = {order: mixed(mistakes || all), index: 0, retry: !!mistakes, marks, tries: 0, miss: 0, text: ''};
      restored = false;
      showQuestion();
    }

    function finish() {
      const marks = round.marks;
      round = null;
      saveDraft();
      const missed = all.filter(i => marks[i] !== 2);
      const ok = words.length - missed.length;
      const result = {d: day, ok, near: marks.filter(g => g === 1).length, n: words.length,
        codes: lessons, lessons, t: nextProgressTime()};
      if (profile === CURP) {
        state.checks = state.checks || {};
        state.checks['sudak-weekly|' + day] = result;
        if (day === todayISO() && ok >= Math.ceil(words.length * .8)) actMark('check');
        save();
        autoSave();
        window.dispatchEvent(new CustomEvent('study-checking-complete', {detail: result}));
      }
      stage.innerHTML = '<section class="wc28-card wc28-results"><h3 tabindex="-1">' + pair('Quiz complete','퀴즈 완료') + '</h3>' +
        '<div class="wc28-score">' + ok + ' / ' + words.length + '</div><p>' + pair('Correct answers','맞힌 문제 수') + '</p>' +
        (missed.length ? '<button type="button" data-checking="retry">' + pair('Retry mistakes · ' + missed.length, '오답 다시 풀기 · ' + missed.length) + '</button>' : '') +
        '<button type="button" data-checking="restart">' + pair('Take the quiz again','다시 풀기') + '</button>' +
        '<button type="button" data-checking="return">' + pair(...back) + '</button></section>' + note +
        (missed.length ? '<h3>' + pair('Words to review','복습할 단어') + '</h3><ul>' + missed.map(i => {
          const word = words[i];
          return '<li><b lang="' + esc(word.lang) + '">' + studyPairedWordHTML(word.target, word.ba) + '</b>' +
            '<small>' + esc(word.code) + ' · ' + esc(word.translation || word.cue) + '</small></li>';
        }).join('') + '</ul>' : '');
      if (missed.length) button('retry').onclick = () => start(missed, marks);
      button('restart').onclick = () => start();
      button('return').onclick = close;
      dialog.scrollTop = 0;
      refocus(stage.querySelector('h3'));
    }

    active = close;
    button('close').onclick = close;
    dialog.addEventListener('cancel', e => { e.preventDefault(); close(); });
    dialog.addEventListener('keydown', e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); }
    });
    window.addEventListener('hashchange', close);
    if (packDay) window.addEventListener('popstate', close);
    window.addEventListener('pagehide', saveDraft);
    document.addEventListener('visibilitychange', background);
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    document.body.append(dialog);
    document.documentElement.classList.add('wc28-open');
    if (dialog.showModal) dialog.showModal();
    else { dialog.setAttribute('role', 'dialog'); dialog.setAttribute('open', ''); }
    fit();
    if (!words.length) {
      stage.innerHTML = '<section class="wc28-card"><h3>' + pair('No words to review','복습할 단어가 없습니다') + '</h3>' +
        '<p>' + (packDay ? pair('Add a lesson with words to this day.','이 날짜에 단어가 있는 수업을 추가하세요.') :
          pair('Add a lesson with words to Sudak.','단어가 있는 수업을 수다크에 추가하세요.')) + '</p></section>' + note;
      return;
    }
    restoreDraft();
    if (round) showQuestion();
    else start();
  }

  window.StudyChecking = Object.freeze({open});
})();
