"""Update the inline study, dictionary, answer, and results templates."""
from pathlib import Path
import sys

START = '<script type="text/plain" data-tpl-src="tE12">'


def embed_french_lessons(source: str) -> str:
    start = source.index(START) + len(START)
    end = source.index('</script>', start)
    template = source[start:end]

    if 'function bashkirLine(text){' in template:
        return source

    def edit(old, new, count=1):
        nonlocal template
        if template.count(old) != count:
            raise ValueError(f'French lesson template changed around {old!r}')
        template = template.replace(old, new)

    edit('.dictitem .t{', '''
.ba-translation{display:block;margin-top:.2em;font-size:.9em;font-weight:500;line-height:1.35;color:var(--ink);overflow-wrap:anywhere}
.gpill:has(.ba-translation){border-radius:10px}
.dictitem .t{''')
    edit('function shuffle(a){', '''function bashkirLine(text){
  if(LANG.code!=='fr' || typeof text!=='string' || !text.trim())return '';
  return '<span class="ba-translation" lang="ba">Башҡортса · '+esc(text)+'</span>';
}
function shuffle(a){''')
    edit('${esc(e.r)}</div>', '${esc(e.r)}${bashkirLine(e.ba)}</div>')
    edit('<span class="note">[${esc(w.ipa)}]</span>`:\'\'}</div>', '<span class="note">[${esc(w.ipa)}]</span>`:\'\'}${bashkirLine(w.ba)}</div>', count=2)
    edit("esc(w.tr)}]</i>`:'')}</span>", "esc(w.tr)}]</i>`:'')}${bashkirLine(w.ba)}</span>")
    edit('class="chip ${catClass(w.cat)}">${esc(catLabel(w.cat))}</span></div>\n      ${w.use',
         'class="chip ${catClass(w.cat)}">${esc(catLabel(w.cat))}</span>${bashkirLine(w.ba)}</div>\n      ${w.use')
    edit('<b>${esc(w.use)}</b></div>', '<b>${esc(w.use)}</b>${bashkirLine(w.useBa)}</div>')
    edit('<b>${esc(g[0])}</b> = ${esc(g[1])}</span>', '<b>${esc(g[0])}</b> = ${esc(g[1])}${bashkirLine(g[2])}</span>')
    edit('${esc(w.target)}</span></td>', '${esc(w.target)}</span>${bashkirLine(w.ba)}</td>')
    edit('lang="${LANG.code===\'ba\'?\'ba\':\'en\'}"', 'lang="${LANG.code===\'fr\'?\'fr\':LANG.code===\'ba\'?\'ba\':\'en\'}"')
    return source[:start] + template + source[end:]


if __name__ == '__main__':
    path = Path(sys.argv[1])
    path.write_text(embed_french_lessons(path.read_text()))
