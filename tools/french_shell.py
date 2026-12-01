"""Add Bashkir equivalents to Study's existing French course and review displays."""


HELPERS = r"""
function studyPairedWord(word, ba) {
  return ba ? word + ' (' + ba + ')' : word;
}
function studyPairedWordHTML(word, ba) {
  return esc(word) + (ba ? ' <span class="study-ba" lang="ba">(' + esc(ba) + ')</span>' : '');
}
function studyPackDescription(item) {
  var rows = PACKS[item.code] || [];
  if (!rows.some(function(row){ return row[3]; }) ||
      item.desc !== rows.map(function(row){ return row[1]; }).join(', ')) return esc(item.desc);
  return rows.map(function(row){ return studyPairedWordHTML(row[1], row[3]); }).join(', ');
}

// Upgrade older, manually imported copies without replacing custom definitions or exercises.
function studyFillFrenchCompanions(project) {
  if (project.id !== 'dad-french' || !project.lessons) return;
  var published;
  Object.keys(project.lessons).forEach(function(code) {
    var cfg = (project.lessons[code] || {}).cfg;
    if (!cfg || !cfg.lang || cfg.lang.code !== 'fr' || !Array.isArray(cfg.words) ||
        !cfg.words.some(function(w){ return w && !w.ba; })) return;
    if (!published) {
      var source = document.querySelector('script[data-study-package="dad-french"]');
      if (!source) return;
      published = JSON.parse(source.textContent).lessons || {};
    }
    var ref = (published[code] || {}).cfg;
    if (!ref || !Array.isArray(ref.words)) return;
    var pairs = new Map();
    cfg.words.forEach(function(w) {
      if (!w) return;
      var match = ref.words.find(function(v){ return v.target === w.target && v.ru === w.ru; });
      if (!match || !match.ba) return;
      if (!w.ba) w.ba = match.ba;
      pairs.set(w.target, w.ba);
      if (w.use === match.use && !w.useBa && match.useBa) w.useBa = match.useBa;
      function translatedText(original, annotated) {
        if (typeof original !== 'string' || typeof annotated !== 'string') return original;
        var stripped = annotated.replace(/ \(<span lang="ba">башк\. [^<]*<\/span>\)| · <span lang="ba">башк\. [^<]*<\/span>/g, '');
        return stripped === original ? annotated : original;
      }
      ['explHtml', 'assocHtml', 'etymHtml'].forEach(function(key) {
        if (typeof w[key] === 'string') w[key] = translatedText(w[key], match[key]);
      });
      if (Array.isArray(w.funny) && Array.isArray(match.funny)) {
        w.funny = w.funny.map(function(line, i){ return translatedText(line, match.funny[i]); });
      }
      (Array.isArray(w.gloss) ? w.gloss : []).forEach(function(example) {
        if (!Array.isArray(example) || example[2]) return;
        var known = (match.gloss || []).find(function(g){ return g[0] === example[0] && g[1] === example[1]; });
        if (known && known[2]) example[2] = known[2];
      });
    });
    (Array.isArray(cfg.dict) ? cfg.dict : []).forEach(function(d) {
      if (!d || d.ba) return;
      var known = (ref.dict || []).find(function(v){ return v.t === d.t && v.r === d.r; });
      if (known && known.ba) d.ba = known.ba;
    });
    function annotateStory(value) {
      if (typeof value !== 'string') return value;
      return value.replace(/\(([^()]+)\)/g, function(original, inside) {
        var word = inside.split(/\s+[-–—]\s+/, 1)[0].trim();
        var ba = pairs.get(word);
        return ba && !/(?: · башк\. |, баш\. )/.test(inside) ? '(' + inside + ' · башк. ' + ba + ')' : original;
      });
    }
    cfg.story = annotateStory(cfg.story);
    var story = project.stories && project.stories[code];
    if (story) story.text = annotateStory(story.text);
  });
}
function studyFrenchWords(lessons, code) {
  var cfg = lessons[code] && lessons[code].cfg;
  return cfg && cfg.lang && cfg.lang.code === 'fr' && Array.isArray(cfg.words) ? cfg.words : [];
}
function studyCompanionRow(row, ba) {
  if (typeof ba === 'string' && ba.trim()) row.push(pkgStr(ba, 320));
  return row;
}
""".lstrip()


def _swap(html, old, new, count=1):
    if new in html:
        return html
    if html.count(old) != count:
        raise ValueError(f"Missing or ambiguous French shell integration: {old[:110]}")
    return html.replace(old, new)


def embed_french_shell(html):
    anchor = 'function pkgNormalize(o){'
    start = html.find('function studyPairedWord(word, ba) {')
    if start >= 0:
        end = html.index(anchor, start)
        html = html[:start] + html[end:]
    html = _swap(html, anchor, HELPERS + '\n' + anchor)
    html = _swap(html, 'var id = pkgStr(o.id, 64);', 'studyFillFrenchCompanions(o);\n  var id = pkgStr(o.id, 64);')
    html = _swap(html, '    stories[c] = {level:pkgStr(s.level, 160),',
                 '    var words = studyFrenchWords(lessons, c);\n    stories[c] = {level:pkgStr(s.level, 160),')
    html = _swap(html, 'return [pkgStr(String(k[0]), 80), pkgStr(String(k[1]), 220)];',
                 '''var word = words.find(function(w){ return w && w.target === k[0]; });
                          return studyCompanionRow([pkgStr(String(k[0]), 80), pkgStr(String(k[1]), 220)], k[2] || (word && word.ba));''')
    html = _swap(html, '    var rows = P[c].filter(function(r){',
                 '    var words = studyFrenchWords(lessons, c);\n    var rows = P[c].filter(function(r){')
    html = _swap(html, 'return [pkgStr(String(r[0]), 140), pkgStr(String(r[1]), 140), pkgStr(String(r[2]), 180)];',
                 '''var word = words.find(function(w){ return w && w.target === r[1]; });
                     return studyCompanionRow([pkgStr(String(r[0]), 140), pkgStr(String(r[1]), 140), pkgStr(String(r[2]), 180)], r[3] || (word && word.ba));''')
    html = _swap(html, 'esc(it.desc)+\'</small></span>\'', 'studyPackDescription(it)+\'</small></span>\'')
    html = _swap(html, "'<b>'+esc(r[1])+'</b>", "'<b>'+studyPairedWordHTML(r[1], r[3])+'</b>", 1)
    html = _swap(html, "</span><b>'+esc(r[1])+'</b>", "</span><b>'+studyPairedWordHTML(r[1], r[3])+'</b>")
    html = _swap(html, ": '<b>'+esc(w)+'</b>'", ": '<b>'+studyPairedWordHTML(w, k[2])+'</b>'")
    html = _swap(html, """'<small class="right">'+esc(r[1])+'</small>'""", """'<small class="right">'+studyPairedWordHTML(r[1], r[3])+'</small>'""")
    html = _swap(html, """(ck.res && gr < 2 ? '<small class="right">'+studyPairedWordHTML(r[1], r[3])+'</small>' : '')""",
                 """(ck.res && gr < 2 ? '<small class="right">'+studyPairedWordHTML(r[1], r[3])+'</small>' :
           ck.res && r[3] ? '<small class="study-ba" lang="ba">'+esc(r[3])+'</small>' : '')""")
    html = _swap(html, "  lang:(cfg.lang&&cfg.lang.code)||'',ipa:w.ipa||'',",
                 "  lang:(cfg.lang&&cfg.lang.code)||'',ipa:w.ipa||'',\n  ba:(cfg.lang&&cfg.lang.code==='fr'&&typeof w.ba==='string')?w.ba:'',")
    html = _swap(html, "target:String(r[1]),translation:v10Text(r[0])", "target:String(r[1]),ba:r[3]||'',translation:v10Text(r[0])")
    html = _swap(html, """class="v10-etym-word">'+esc(w.target)""", """class="v10-etym-word">'+studyPairedWordHTML(w.target, w.ba)""")
    html = _swap(html, """class="v11-target">'+esc(secondary)+'</strong>':'')+'</p>'""",
                 """class="v11-target">'+esc(secondary)+'</strong>':'')+
     (w.ba?' <span class="study-ba" lang="ba">('+esc(w.ba)+')</span>':'')+'</p>'""")
    html = _swap(html, "textContent=g===2?'Correct.':", "textContent=g===2?studyPairedWord('Correct.', r.q[i].ba):")
    html = _swap(html, """(g===1?'Almost — ':'Answer: ')+r.q[i].target;""",
                 """(g===1?'Almost — ':'Answer: ')+studyPairedWord(r.q[i].target, r.q[i].ba);""")
    return html
