// This self-contained comparison is shared by the app and its offline lesson frames.
function studyAnswerMatches(typed, expected, lang) {
  if (lang !== 'fr' && lang !== 'ba') return null;
  const clean = value => String(value ?? '').normalize('NFC').toLowerCase().replace(/[\s\p{P}ʼ]+/gu, '');
  const answer = clean(typed), target = clean(expected);
  if (!answer || !target) return false;
  const bashkir = {ә:'аэ', ө:'о', ү:'у', ғ:'г', ҡ:'к', ң:'н', ҙ:'з', ҫ:'с', һ:'хh', ё:'е'};
  let offset = 0;
  for (const letter of target) {
    if (answer.startsWith(letter, offset)) {
      offset += letter.length;
      continue;
    }
    if (lang === 'ba') {
      const actual = answer[offset];
      if (!actual || !(bashkir[letter]?.includes(actual) || bashkir[actual]?.includes(letter))) return false;
      offset++;
    } else {
      if (!/\p{Script=Latin}/u.test(letter)) return false;
      const fallback = letter === 'œ' ? 'oe' : letter === 'æ' ? 'ae'
        : letter.normalize('NFD').replace(/\p{M}/gu, '');
      if (!fallback || !answer.startsWith(fallback, offset)) return false;
      offset += fallback.length;
    }
  }
  return offset === answer.length;
}

function studyWordLanguage(word, section) {
  if (['ru', 'en', 'fr', 'ba'].includes(word.lang)) return word.lang;
  if (section && (section.id === 'ba' || /башкир|bashkir/i.test(section.title))) return 'ba';
  if (section && (section.id === 'fr' || /français|french|француз/i.test(section.title))) return 'fr';
  return /[а-яё]/i.test(word.target) ? 'ru' : 'en';
}

function studyPackGrade(typed, right, word) {
  const lesson = !word.lang && ALL.find(item => item.code === word.code);
  const lang = studyWordLanguage(word, lesson && SECBYID[lesson.sec]);
  const matches = studyAnswerMatches(typed, right, lang);
  if (matches === null) return chkGrade(typed, right);
  if (matches) return 2;
  // Preserve the existing near-miss score without dropping accented letters.
  const letters = value => String(value || '').normalize('NFC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
  const answer = letters(typed), target = letters(right);
  return answer && chkDist(answer, target) <= Math.max(1, Math.floor(target.length / 6)) ? 1 : 0;
}

function studyLessonKeyboardAnswers(html) {
  if (typeof html !== 'string' || !html.includes('function checkOne') || html.includes('function studyAnswerMatches(')) return html;
  // Study templates share this entry point, including standalone lessons from imported projects.
  const entry = /(^[ \t]*)function checkOne\(\s*inp\s*,\s*target\s*\)\s*\{/m;
  return html.replace(entry, declaration => studyAnswerMatches.toString() + '\n' + declaration + `
    const keyboardMatch = studyAnswerMatches(inp, target, typeof LANG === 'object' && LANG && LANG.code);
    if (keyboardMatch !== null) return {ok:keyboardMatch, exact:inp.trim().normalize('NFC').toLowerCase() === target.trim().normalize('NFC').toLowerCase()};
  `);
}
