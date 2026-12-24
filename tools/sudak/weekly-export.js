/* One local, readable file per date. Only copy authored course content, never Study state. */
(function () {
  'use strict';

  const request = [
    'Напиши по материалам этого дня одну связную учебную историю на русском языке для прослушивания в Speechify.',
    'В духе «Экспертологии с Винни-Пухом» придумай новое дело в лесной лаборатории. Пусть Пух, Пятачок и Сова через диалоги и наблюдения разберутся в нём шаг за шагом.',
    'Введи в сюжет все слова и термины из массивов words. Раскрой их смысл на конкретных примерах, сохрани точные определения и различия между похожими понятиями. Учти содержание выбранных глав и заданий для чтения.',
    'Для каждого иностранного слова дай русский перевод. После французского слова или фразы сразу приведи башкирский эквивалент из материала.',
    'Проверь полноту охвата и выдай только готовый текст рассказа с короткими абзацами, без таблиц, списков и служебных кодов.'
  ].join(' ');

  // Parse formatted material in an inert template. Keep paragraph and table boundaries
  // so adjacent terms and definitions remain separate in the exported text.
  function fragment(html) {
    const template = document.createElement('template');
    template.innerHTML = html;
    return template.content;
  }
  function text(value) {
    if (typeof value !== 'string') return '';
    let s = value;
    if (/<[a-z!/]|&(?:#\d+|#x[\da-f]+|\w+);/i.test(s)) {
      const root = fragment(s);
      root.querySelectorAll('script,style,noscript,svg,button,iframe,form,nav,template').forEach(e => e.remove());
      root.querySelectorAll('br,p,li,h1,h2,h3,h4,h5,h6,div,tr,blockquote,dt,dd,section,figure,figcaption').forEach(e => e.after('\n'));
      root.querySelectorAll('td,th').forEach(e => e.after(' '));
      s = root.textContent;
    }
    return s.replace(/[^\S\n]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }
  function rows(list) { return Array.isArray(list) ? list : []; }
  function clean(obj) {
    return Object.fromEntries(Object.entries(obj).filter(([key,v]) => v !== undefined && v !== null && v !== '' &&
      (!Array.isArray(v) || v.length || key === 'words')));
  }

  function reading(raw, code) {
    if (typeof raw !== 'string' || !/^\s*</.test(raw)) return;
    const root = fragment(raw);
    const book = root.getElementById('book-data');
    if (!book) return text(root.querySelector('article,main')?.innerHTML || raw);
    const page = rows(JSON.parse(book.textContent).pages).find(p => p.code === code);
    if (!page) throw new Error('В книге не найдена глава ' + code + '.');
    return clean({
      page: page.page, title: text(page.title), text: text(page.html),
      questions: rows(page.questions).map(q => ({question: text(q.question), answer: text(q.answer)}))
    });
  }

  function wordInfo(entry, word, row, cfg, item) {
    const lang = studyWordLanguage(entry, SECBYID[item.sec]);
    const meaning = text(word.ru || entry.translation);
    const clue = text(row[0]);
    return clean({
      target: entry.target, ba: text(word.ba || entry.ba || row[3]), lang,
      translation: meaning,
      definition: text(word.defHtml) || (lang === 'ru' && !meaning.includes('?') ? meaning : ''),
      source: text(word.defSrc), explanation: text(word.explHtml), clarification: text(word.clar),
      shortMeaning: text(word.short), reviewClue: !word.target || clue !== meaning ? clue : '',
      category: text(cfg.catLabels?.[word.cat] || word.cat), alternatives: rows(entry.alt).map(text),
      ipa: text(word.ipa), pronunciation: text(word.tr), usage: text(word.use), usageBa: text(word.useBa),
      examples: rows(word.gloss).map(g => clean({text: text(g[0]), ba: text(g[2]), translation: text(g[1])})),
      association: text(word.assocHtml), memoryCue: text(row[2]),
      etymology: text(word.etymHtml || entry.etymology), origin: text(word.originHtml),
      morphology: rows(word.morph).map(part => rows(part).map(text)),
      application: text(word.inexpHtml), background: text(word.whoHtml), distinctions: rows(word.confuse).map(text),
      theses: rows(word.theses).map(text), terms: rows(word.terms).map(text), quote: text(word.quote),
      expressions: rows(word.famous).map(text), joke: text(word.joke), mnemonics: rows(word.funny).map(text)
    });
  }

  function lesson(code) {
    const item = v7Item(code);
    if (!item) throw new Error('Подраздел ' + code + ' недоступен в этом профиле.');
    if (item.reviewId) {
      const sources = StudyReviews.sources(code).map(lesson);
      return clean({code, section:item.secTitle, title:item.title, description:item.desc,
        words:sources.flatMap(source=>source.words || []),
        readings:sources.filter(source=>source.reading).map(source=>source.reading)});
    }
    const pid = PKG_CODE[code];
    const raw = PKG_MEM[pid]?.[code] || EMBED[code]?.textContent;
    if (pid && !raw) throw new Error('Не удалось загрузить ' + code + '. Открой урок и повтори выгрузку.');
    const cfg = v10CFG(raw) || {};
    const source = rows(cfg.words).filter(w => w && w.target);
    const pack = PACKS[code] || [];
    const words = v10Entries(code).map((entry, i) =>
      wordInfo(entry, source[i] || {}, pack[i] || [], cfg, item));
    const story = STORIES[code];
    const description = item.desc === words.map(w => w.target).join(', ') ? '' : text(item.desc);
    return clean({
      code, section: item.secTitle, title: item.title, description, topic: text(cfg.themeRu),
      subtitle: text(cfg.subtitle), notes: text(cfg.pronNote), applicationTopic: text(cfg.inexpLabel),
      words,
      dictionary: rows(cfg.dict).map(d => clean({target: text(d.t), ba: text(d.ba), translation: text(d.r), kind: text(d.k)})),
      review: rows(cfg.traps).map(q => clean({prompt: text(q.stmt), correctAnswer: text(q.opts?.[q.ok]), explanation: text(q.why)})),
      periods: rows(cfg.epochs).map(e => ({title: text(e.title), years: text(e.years), names: rows(e.names).map(i => words[i]?.target)})),
      debates: rows(cfg.disputes).map(d => ({author: text(d.a), opponent: text(d.b), topic: text(d.about)})),
      lessonStory: text(cfg.story),
      story: story && clean({
        level: text(story.level), introduction: text(story.hook_in), text: text(story.text), ending: text(story.hook_out),
        keys: rows(story.keys).map(k => clean({target: text(k[0]), ba: text(k[2]), cue: text(k[1])}))
      }),
      reading: !cfg.words && raw ? reading(raw, code) : undefined
    });
  }

  function build(codes, label, date) {
    const unique = Array.from(new Set(codes));
    if (!unique.length) throw new Error('Сначала добавь подразделы на этот день.');
    const packs = unique.map(lesson);
    return {
      format: 'study-day-v1', date, day: label, packCount: packs.length,
      wordCount: packs.reduce((n, pack) => n + (pack.words?.length || 0), 0),
      request, packs
    };
  }

  async function download(codes, label, date) {
    const selection = Array.from(new Set(codes));
    // Bundled courses are ready synchronously. A manually installed project can still
    // be in IndexedDB after relaunch. Fetch its authored lessons before serializing.
    const pending = new Set(selection.flatMap(StudyReviews.sources).map(code => PKG_CODE[code]).filter(id => id && !PKG_MEM[id]));
    if (pending.size) {
      const profile = CURP;
      await Promise.all(Array.from(pending, id => new Promise(resolve => pkgFiles(id, resolve))));
      if (profile !== CURP) throw new Error('Профиль изменился. Повтори выгрузку.');
    }
    const data = build(selection, label, date);
    const weekday = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'][new Date(date + 'T12:00:00').getDay()];
    downloadText(JSON.stringify(data, null, 2) + '\n', 'Study_Packs_' + date + '_' + weekday + '.json');
    return true;
  }

  window.StudyDayExport = Object.freeze({build, download});
})();
